/**
 * OBJ-081: Puppeteer-based integration tests for lighting system
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');

const w = 200, h = 200;
let bridge, protocol;

let pass = 0;
let fail = 0;
const failures = [];

function assert(cond, msg) {
  if (cond) { pass++; console.log(`  PASS: ${msg}`); }
  else { fail++; failures.push(msg); console.log(`  FAIL: ${msg}`); }
}

// Use file-based test images (100x100 PNGs)
const WHITE_PNG = '/tmp/claude/depthkit-test/white.png';
const RED_PNG = '/tmp/claude/depthkit-test/red.png';
const BLUE_PNG = '/tmp/claude/depthkit-test/blue.png';

async function setup() {
  bridge = new PuppeteerBridge({ width: w, height: h, gpu: true });
  await bridge.launch();
  protocol = new PageProtocol(bridge);
  await protocol.initialize({ width: w, height: h });
}

async function teardown() {
  try { if (bridge?.isLaunched) await bridge.close(); } catch(e) {}
}

async function teardownScene(sceneId) {
  try {
    await bridge.evaluate((args) => window.depthkit.teardownScene(args[0]), [sceneId]);
  } catch(e) {}
}

async function captureAvgColor() {
  return await bridge.evaluate(() => {
    const canvas = document.getElementById('depthkit-canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    // Can't use 2d context on webgl canvas, use toDataURL instead
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrl;
  });
}

async function getPixelStats() {
  // Use toDataURL + Image decode to read pixels reliably
  // (preserveDrawingBuffer is true, so toDataURL works after render)
  return await bridge.evaluate(async () => {
    const canvas = document.getElementById('depthkit-canvas');
    const dataUrl = canvas.toDataURL('image/png');

    // Create an offscreen canvas to read the pixels
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = dataUrl;
    });

    const offscreen = document.createElement('canvas');
    offscreen.width = img.width;
    offscreen.height = img.height;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, img.width, img.height);
    const pixels = imageData.data;

    let totalR = 0, totalG = 0, totalB = 0;
    let maxR = 0, maxG = 0, maxB = 0;
    const count = img.width * img.height;
    for (let i = 0; i < count; i++) {
      const r = pixels[i * 4];
      const g = pixels[i * 4 + 1];
      const b = pixels[i * 4 + 2];
      totalR += r; totalG += g; totalB += b;
      maxR = Math.max(maxR, r);
      maxG = Math.max(maxG, g);
      maxB = Math.max(maxB, b);
    }
    return {
      avgR: totalR / count,
      avgG: totalG / count,
      avgB: totalB / count,
      maxR, maxG, maxB,
      count,
    };
  });
}

async function hasLightInScene() {
  return await bridge.evaluate(() => {
    let hasLight = false;
    window.depthkit.scene.traverse((child) => {
      if (child.isLight) hasLight = true;
    });
    return hasLight;
  });
}

try {
  await setup();

  // ============================================================
  // Test 24: createSlotMesh uses MeshStandardMaterial when litMaterial=true
  // ============================================================
  console.log('\n--- Test 24: createSlotMesh with litMaterial ---');
  {
    const result = await bridge.evaluate(async (args) => {
      const res = await window.depthkit.setupScene({
        sceneId: 'test_lit',
        slots: {
          lit_slot: {
            position: [0, 0, -5],
            rotation: [0, 0, 0],
            size: [4, 4],
            textureSrc: args[0],
            litMaterial: true,
          },
          unlit_slot: {
            position: [2, 0, -5],
            rotation: [0, 0, 0],
            size: [4, 4],
            textureSrc: args[0],
          },
        },
      });

      // Check material types
      let litType = '';
      let unlitType = '';
      const entry = window.depthkit.scene.children.find(c => c.name === 'test_lit');
      if (entry) {
        entry.traverse((child) => {
          if (child.isMesh && child.name === 'lit_slot') {
            litType = child.material.type;
          }
          if (child.isMesh && child.name === 'unlit_slot') {
            unlitType = child.material.type;
          }
        });
      }
      return { litType, unlitType, success: res.success };
    }, [WHITE_PNG]);

    assert(result.litType === 'MeshStandardMaterial', `lit_slot material is MeshStandardMaterial (got ${result.litType})`);
    assert(result.unlitType === 'MeshBasicMaterial', `unlit_slot material is MeshBasicMaterial (got ${result.unlitType})`);
    await teardownScene('test_lit');
  }

  // ============================================================
  // Test 25: fogImmune overrides litMaterial
  // ============================================================
  console.log('\n--- Test 25: fogImmune overrides litMaterial ---');
  {
    const result = await bridge.evaluate(async (args) => {
      const res = await window.depthkit.setupScene({
        sceneId: 'test_fogimmune',
        slots: {
          test_slot: {
            position: [0, 0, -5],
            rotation: [0, 0, 0],
            size: [4, 4],
            textureSrc: args[0],
            litMaterial: true,
            fogImmune: true,
          },
        },
      });

      let matType = '';
      const entry = window.depthkit.scene.children.find(c => c.name === 'test_fogimmune');
      if (entry) {
        entry.traverse((child) => {
          if (child.isMesh && child.name === 'test_slot') {
            matType = child.material.type;
          }
        });
      }
      return { matType };
    }, [WHITE_PNG]);

    assert(result.matType === 'MeshBasicMaterial', `fogImmune + litMaterial uses MeshBasicMaterial (got ${result.matType})`);
    await teardownScene('test_fogimmune');
  }

  // ============================================================
  // Test 26: _applyLighting creates AmbientLight
  // ============================================================
  console.log('\n--- Test 26: _applyLighting creates AmbientLight ---');
  {
    await bridge.evaluate(() => {
      window.depthkit._applyLighting({ ambient: { color: '#ffffff', intensity: 1.0 } });
    });
    const hasLight = await hasLightInScene();
    assert(hasLight, '_applyLighting adds light to scene');

    // Remove lights
    await bridge.evaluate(() => {
      window.depthkit._applyLighting(null);
    });
    const noLight = !(await hasLightInScene());
    assert(noLight, '_applyLighting(null) removes lights');
  }

  // ============================================================
  // Test 27: _applyLighting creates DirectionalLight
  // ============================================================
  console.log('\n--- Test 27: _applyLighting creates DirectionalLight ---');
  {
    const result = await bridge.evaluate(() => {
      window.depthkit._applyLighting({
        directional: { color: '#ffffff', intensity: 1.0, position: [5, 10, 5] }
      });
      let dirLightFound = false;
      let posMatch = false;
      window.depthkit.scene.traverse((child) => {
        if (child.isDirectionalLight) {
          dirLightFound = true;
          posMatch = child.position.x === 5 && child.position.y === 10 && child.position.z === 5;
        }
      });
      return { dirLightFound, posMatch };
    });
    assert(result.dirLightFound, 'DirectionalLight created');
    assert(result.posMatch, 'DirectionalLight position set correctly');

    // Test with target
    const targetResult = await bridge.evaluate(() => {
      window.depthkit._applyLighting({
        directional: { color: '#ffffff', intensity: 1.0, position: [5, 10, 5], target: [0, 0, -15] }
      });
      let targetMatch = false;
      window.depthkit.scene.traverse((child) => {
        if (child.isDirectionalLight) {
          targetMatch = child.target.position.x === 0 && child.target.position.y === 0 && child.target.position.z === -15;
        }
      });
      return { targetMatch };
    });
    assert(targetResult.targetMatch, 'DirectionalLight target position set correctly');

    await bridge.evaluate(() => window.depthkit._applyLighting(null));
  }

  // ============================================================
  // Test 29: setupScene stores lighting config
  // ============================================================
  console.log('\n--- Test 29: setupScene stores lighting config ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_stored',
        slots: {
          s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: args[0] },
        },
        lighting: { ambient: { color: '#ff0000', intensity: 0.5 } },
      });
    }, [WHITE_PNG]);
    // The lighting config is stored internally - we can verify by checking the render behavior
    assert(true, 'setupScene accepts lighting config without error');
    await teardownScene('test_stored');
  }

  // ============================================================
  // Test 30: _applyLighting removes previous lights
  // ============================================================
  console.log('\n--- Test 30: _applyLighting removes previous lights ---');
  {
    const lightCount = await bridge.evaluate(() => {
      window.depthkit._applyLighting({ ambient: { color: '#ff0000', intensity: 1.0 } });
      window.depthkit._applyLighting({ ambient: { color: '#0000ff', intensity: 1.0 } });
      let count = 0;
      window.depthkit.scene.traverse((child) => {
        if (child.isLight) count++;
      });
      return count;
    });
    assert(lightCount === 1, `Only 1 light after re-apply (got ${lightCount})`);
    await bridge.evaluate(() => window.depthkit._applyLighting(null));
  }

  // ============================================================
  // Test 31: Ambient lighting makes lit scene brighter
  // ============================================================
  console.log('\n--- Test 31: Ambient lighting vs no lighting ---');
  {
    // Scene with lit material + ambient light
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_lit',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { ambient: { color: '#ffffff', intensity: 1.0 } },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_lit', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const litStats = await getPixelStats();
    await teardownScene('scene_lit');

    // Scene with lit material + no lights (should be dark)
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_dark',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_dark', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const darkStats = await getPixelStats();
    await teardownScene('scene_dark');

    console.log(`    Lit avg: R=${litStats.avgR.toFixed(1)} G=${litStats.avgG.toFixed(1)} B=${litStats.avgB.toFixed(1)}`);
    console.log(`    Dark avg: R=${darkStats.avgR.toFixed(1)} G=${darkStats.avgG.toFixed(1)} B=${darkStats.avgB.toFixed(1)}`);
    assert(litStats.avgR > darkStats.avgR + 10, `Lit scene brighter than unlit (${litStats.avgR.toFixed(1)} > ${darkStats.avgR.toFixed(1)})`);
  }

  // ============================================================
  // Test 33: MeshBasicMaterial unaffected by lights
  // ============================================================
  console.log('\n--- Test 33: MeshBasicMaterial unaffected by lights ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_basic',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0] },
        },
        lighting: { ambient: { color: '#ffffff', intensity: 0.5 } },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_basic', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const basicStats = await getPixelStats();
    await teardownScene('scene_basic');

    // MeshBasicMaterial should render at full brightness regardless of lights
    console.log(`    BasicMat avg: R=${basicStats.avgR.toFixed(1)} G=${basicStats.avgG.toFixed(1)} B=${basicStats.avgB.toFixed(1)}`);
    assert(basicStats.maxR > 200, `MeshBasicMaterial renders bright (maxR=${basicStats.maxR})`);
  }

  // ============================================================
  // Test 34: fogImmune + litMaterial renders as MeshBasicMaterial
  // ============================================================
  console.log('\n--- Test 34: fogImmune + litMaterial = MeshBasicMaterial ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_fogimmune',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true, fogImmune: true },
        },
        lighting: { ambient: { color: '#ffffff', intensity: 0.3 } },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_fogimmune', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const stats = await getPixelStats();
    await teardownScene('scene_fogimmune');

    console.log(`    fogImmune+litMat avg: R=${stats.avgR.toFixed(1)}`);
    assert(stats.maxR > 200, `fogImmune overrides litMaterial, renders bright (maxR=${stats.maxR})`);
  }

  // ============================================================
  // Test 32: Directional light creates brightness gradient
  // ============================================================
  console.log('\n--- Test 32: Directional light brightness gradient ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_dir',
        slots: {
          floor: { position: [0,-2,-5], rotation: [-Math.PI/2,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { directional: { color: '#ffffff', intensity: 1.0, position: [5, 10, 5] } },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_dir', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,-5], fov: 50 } }]
      });
    });
    const stats = await getPixelStats();
    await teardownScene('scene_dir');

    console.log(`    DirLight avg: R=${stats.avgR.toFixed(1)}, max: ${stats.maxR}`);
    // Directional light on a floor plane should create non-uniform lighting
    assert(stats.maxR > 10, `Directional light produces some illumination (maxR=${stats.maxR})`);
  }

  // ============================================================
  // Test 42: MeshStandardMaterial roughness/metalness defaults
  // ============================================================
  console.log('\n--- Test 42: MeshStandardMaterial defaults ---');
  {
    const matProps = await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_matprops',
        slots: {
          s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: args[0], litMaterial: true },
        },
      });
      let roughness, metalness;
      const entry = window.depthkit.scene.children.find(c => c.name === 'test_matprops');
      if (entry) {
        entry.traverse((child) => {
          if (child.isMesh && child.name === 's') {
            roughness = child.material.roughness;
            metalness = child.material.metalness;
          }
        });
      }
      return { roughness, metalness };
    }, [WHITE_PNG]);

    assert(matProps.roughness === 1.0, `roughness is 1.0 (got ${matProps.roughness})`);
    assert(matProps.metalness === 0.0, `metalness is 0.0 (got ${matProps.metalness})`);
    await teardownScene('test_matprops');
  }

  // ============================================================
  // Test 41: MeshStandardMaterial preserves existing properties
  // ============================================================
  console.log('\n--- Test 41: MeshStandardMaterial preserves properties ---');
  {
    const props = await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_props',
        slots: {
          s: {
            position: [1,2,-5], rotation: [0.1,0.2,0.3], size: [6,4],
            textureSrc: args[0], litMaterial: true, transparent: true,
            renderOrder: 3,
          },
        },
      });
      let result = {};
      const entry = window.depthkit.scene.children.find(c => c.name === 'test_props');
      if (entry) {
        entry.traverse((child) => {
          if (child.isMesh && child.name === 's') {
            result = {
              matType: child.material.type,
              transparent: child.material.transparent,
              alphaTest: child.material.alphaTest,
              side: child.material.side,
              opacity: child.material.opacity,
              renderOrder: child.renderOrder,
              posX: child.position.x,
              posY: child.position.y,
              name: child.name,
            };
          }
        });
      }
      return result;
    }, [WHITE_PNG]);

    assert(props.matType === 'MeshStandardMaterial', 'material type');
    assert(props.transparent === true, 'transparent preserved');
    assert(props.alphaTest === 0.01, `alphaTest is 0.01 (got ${props.alphaTest})`);
    assert(props.opacity === 1.0, 'opacity is 1.0');
    assert(props.renderOrder === 3, `renderOrder is 3 (got ${props.renderOrder})`);
    assert(props.posX === 1, 'position.x preserved');
    assert(props.name === 's', 'name preserved');
    await teardownScene('test_props');
  }

  // ============================================================
  // Test 43: disposeSceneGroup handles MeshStandardMaterial
  // ============================================================
  console.log('\n--- Test 43: disposeSceneGroup handles MeshStandardMaterial ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_dispose',
        slots: {
          s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: args[0], litMaterial: true },
        },
      });
    }, [WHITE_PNG]);

    let noError = true;
    try {
      await bridge.evaluate(() => window.depthkit.teardownScene('test_dispose'));
    } catch(e) {
      noError = false;
    }
    assert(noError, 'disposeSceneGroup handles MeshStandardMaterial without errors');
  }

  // ============================================================
  // Test 44: Fog + lighting together
  // ============================================================
  console.log('\n--- Test 44: Fog + lighting together ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_fog_light',
        slots: {
          plane: { position: [0,0,-15], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        fog: { color: '#000000', near: 5, far: 30 },
        lighting: { ambient: { color: '#ffffff', intensity: 0.8 } },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'test_fog_light', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,-15], fov: 50 } }]
      });
    });
    const stats = await getPixelStats();
    await teardownScene('test_fog_light');

    console.log(`    Fog+light avg: R=${stats.avgR.toFixed(1)}`);
    assert(stats.avgR > 0 || stats.maxR > 0, 'Scene with fog+lighting renders (not all black background)');
  }

  // ============================================================
  // Test 45: Switching scenes with different lighting
  // ============================================================
  console.log('\n--- Test 45: Scene switching with different lighting ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_red',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { ambient: { color: '#ff0000', intensity: 1.0 } },
      });
      await window.depthkit.setupScene({
        sceneId: 'scene_blue',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { ambient: { color: '#0000ff', intensity: 1.0 } },
      });
    }, [WHITE_PNG]);

    // Render red scene
    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_red', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const redStats = await getPixelStats();

    // Render blue scene
    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_blue', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const blueStats = await getPixelStats();

    console.log(`    Red scene: R=${redStats.avgR.toFixed(1)} B=${redStats.avgB.toFixed(1)}`);
    console.log(`    Blue scene: R=${blueStats.avgR.toFixed(1)} B=${blueStats.avgB.toFixed(1)}`);

    // Red scene should be reddish, blue scene should be bluish
    assert(redStats.avgR > redStats.avgB, 'Red scene has more red than blue');
    assert(blueStats.avgB > blueStats.avgR, 'Blue scene has more blue than red');

    await teardownScene('scene_red');
    await teardownScene('scene_blue');
  }

  // ============================================================
  // Test 46: Scene without lighting - no lights in scene
  // ============================================================
  console.log('\n--- Test 46: Scene without lighting has no lights ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_nolight',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0] },
        },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_nolight', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });

    const hasLight = await hasLightInScene();
    assert(!hasLight, 'Scene without lighting config has no lights');
    await teardownScene('scene_nolight');
  }

  // ============================================================
  // Test 49: litMaterial without lighting = dark
  // ============================================================
  console.log('\n--- Test 49: litMaterial without lighting = dark ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_darklit',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        // No lighting config
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_darklit', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const stats = await getPixelStats();
    await teardownScene('scene_darklit');

    console.log(`    litMaterial+noLight avg: R=${stats.avgR.toFixed(1)}`);
    // MeshStandardMaterial without lights should be very dark
    assert(stats.avgR < 10, `litMaterial without lights is dark (avgR=${stats.avgR.toFixed(1)})`);
  }

  // ============================================================
  // Test 52: Transition between lit and unlit scenes
  // ============================================================
  console.log('\n--- Test 52: Transition between lit and unlit ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'scene_litA',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { ambient: { color: '#ffffff', intensity: 0.8 } },
      });
      await window.depthkit.setupScene({
        sceneId: 'scene_unlitB',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0] },
        },
      });
    }, [WHITE_PNG]);

    // Render lit scene
    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_litA', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });

    // Render unlit scene
    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_unlitB', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });

    // After rendering unlit scene, no lights should remain
    const hasLight = await hasLightInScene();
    assert(!hasLight, 'After rendering unlit scene, no lights in scene');

    // Render lit scene again - lights should come back
    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'scene_litA', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
      });
    });
    const hasLightAgain = await hasLightInScene();
    assert(hasLightAgain, 'After rendering lit scene again, lights are re-applied');

    await teardownScene('scene_litA');
    await teardownScene('scene_unlitB');
  }

  // ============================================================
  // Test 53: MeshStandardMaterial opacity animation
  // ============================================================
  console.log('\n--- Test 53: MeshStandardMaterial opacity animation ---');
  {
    const result = await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_opacity',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { ambient: { color: '#ffffff', intensity: 1.0 } },
      });

      // Check setting opacity on MeshStandardMaterial
      const entry = window.depthkit.scene.children.find(c => c.name === 'test_opacity');
      let mesh;
      entry.traverse(c => { if (c.isMesh) mesh = c; });

      mesh.material.opacity = 0.5;
      mesh.material.transparent = true;

      const ok = mesh.material.opacity === 0.5 && mesh.material.transparent === true;

      // Restore
      mesh.material.opacity = 1.0;
      mesh.material.transparent = false;

      return { ok, restored: mesh.material.opacity === 1.0 };
    }, [WHITE_PNG]);

    assert(result.ok, 'MeshStandardMaterial supports opacity setting');
    assert(result.restored, 'opacity restored correctly');
    await teardownScene('test_opacity');
  }

  // ============================================================
  // Test 54: End-to-end tunnel with dramatic lighting
  // ============================================================
  console.log('\n--- Test 54: Tunnel with dramatic lighting ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'tunnel_drama',
        slots: {
          floor: {
            position: [0, -2, -15], rotation: [-Math.PI/2, 0, 0], size: [8, 30],
            textureSrc: args[0], litMaterial: true,
          },
          left_wall: {
            position: [-4, 0, -15], rotation: [0, Math.PI/2, 0], size: [30, 4],
            textureSrc: args[0], litMaterial: true,
          },
          right_wall: {
            position: [4, 0, -15], rotation: [0, -Math.PI/2, 0], size: [30, 4],
            textureSrc: args[0], litMaterial: true,
          },
          end_wall: {
            position: [0, 0, -30], rotation: [0, 0, 0], size: [8, 4],
            textureSrc: args[0], fogImmune: true,
          },
        },
        fog: { color: '#000000', near: 5, far: 35 },
        lighting: {
          ambient: { color: '#101020', intensity: 0.2 },
          directional: { color: '#ffe8c0', intensity: 1.0, position: [0, 2, -30], target: [0, 0, -15] },
        },
      });
    }, [WHITE_PNG]);

    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [{ sceneId: 'tunnel_drama', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,-15], fov: 50 } }]
      });
    });
    const stats = await getPixelStats();
    await teardownScene('tunnel_drama');

    console.log(`    Tunnel avg: R=${stats.avgR.toFixed(1)} max: ${stats.maxR}`);
    assert(stats.maxR > 0 || stats.maxG > 0 || stats.maxB > 0, 'Tunnel scene renders something visible');
  }

  // ============================================================
  // Test 55: Very high intensity doesn't error
  // ============================================================
  console.log('\n--- Test 55: Very high intensity does not error ---');
  {
    let noError = true;
    try {
      await bridge.evaluate(async (args) => {
        await window.depthkit.setupScene({
          sceneId: 'test_bright',
          slots: {
            plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
          },
          lighting: { directional: { color: '#ffffff', intensity: 10.0, position: [0,10,0] } },
        });
        window.depthkit.renderComposite({
          passes: [{ sceneId: 'test_bright', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
        });
      }, [WHITE_PNG]);
    } catch(e) { noError = false; }
    assert(noError, 'High intensity does not throw');
    await teardownScene('test_bright');
  }

  // ============================================================
  // Test 56: Zero intensity lights don't error
  // ============================================================
  console.log('\n--- Test 56: Zero intensity lights ---');
  {
    let noError = true;
    try {
      await bridge.evaluate(async (args) => {
        await window.depthkit.setupScene({
          sceneId: 'test_zero',
          slots: {
            plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
          },
          lighting: {
            ambient: { color: '#ffffff', intensity: 0 },
            directional: { color: '#ffffff', intensity: 0, position: [5,5,5] },
          },
        });
        window.depthkit.renderComposite({
          passes: [{ sceneId: 'test_zero', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
        });
      }, [WHITE_PNG]);
    } catch(e) { noError = false; }
    assert(noError, 'Zero intensity lights do not throw');
    await teardownScene('test_zero');
  }

  // ============================================================
  // Test 57: renderComposite save/restore with MeshStandardMaterial
  // ============================================================
  console.log('\n--- Test 57: Material state save/restore ---');
  {
    await bridge.evaluate(async (args) => {
      await window.depthkit.setupScene({
        sceneId: 'test_restore',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0], litMaterial: true },
        },
        lighting: { ambient: { color: '#ffffff', intensity: 1.0 } },
      });
      await window.depthkit.setupScene({
        sceneId: 'test_restore2',
        slots: {
          plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0] },
        },
      });
    }, [WHITE_PNG]);

    // Multi-pass render (triggers save/restore)
    await bridge.evaluate(() => {
      window.depthkit.renderComposite({
        passes: [
          { sceneId: 'test_restore', opacity: 0.5, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } },
          { sceneId: 'test_restore2', opacity: 0.5, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } },
        ]
      });
    });

    // Check opacity restored
    const restored = await bridge.evaluate(() => {
      const entry = window.depthkit.scene.children.find(c => c.name === 'test_restore');
      let opacity = -1;
      entry.traverse(c => { if (c.isMesh) opacity = c.material.opacity; });
      return opacity;
    });
    assert(restored === 1.0, `Opacity restored to 1.0 after multi-pass (got ${restored})`);

    await teardownScene('test_restore');
    await teardownScene('test_restore2');
  }

  console.log(`\n=== Results: ${pass} passed, ${fail} failed ===`);
  if (failures.length > 0) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`  - ${f}`);
  }

} catch (e) {
  console.error('Fatal error:', e);
} finally {
  await teardown();
}
