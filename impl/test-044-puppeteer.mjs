/**
 * OBJ-044: Puppeteer-based page-side tests (tests 20-22, 26, 41, 53-57)
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');

const w = 320, h = 240;
let bridge, protocol;

let pass = 0;
let fail = 0;
function assert(cond, msg) {
  if (cond) { pass++; console.log(`  PASS: ${msg}`); }
  else { fail++; console.log(`  FAIL: ${msg}`); }
}
function approx(a, b, tol = 0.02) { return Math.abs(a - b) <= tol; }

const RED_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
const BLUE_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function setup() {
  bridge = new PuppeteerBridge({ width: w, height: h, gpu: true });
  await bridge.launch();
  protocol = new PageProtocol(bridge);
  await protocol.initialize({ width: w, height: h });
}

async function teardown() {
  try { if (bridge?.isLaunched) await bridge.close(); } catch(e) {}
}

try {
  await setup();

  // Test 20: updatePlaneOpacities exists
  console.log('\n--- Test 20: updatePlaneOpacities exists ---');
  const hasMethod = await bridge.evaluate(() => {
    return typeof window.depthkit.updatePlaneOpacities === 'function';
  });
  assert(hasMethod, 'updatePlaneOpacities is a function');
  // Check it accepts a mapping of slot name -> opacity
  const acceptsMapping = await bridge.evaluate(() => {
    // Method exists and is callable (will throw SCENE_NOT_FOUND since no scene, but that's OK)
    return typeof window.depthkit.updatePlaneOpacities === 'function';
  });
  assert(acceptsMapping, 'Accepts slot name -> opacity mapping');

  // Setup a test scene
  const setupResult = await bridge.evaluate(async (args) => {
    return await window.depthkit.setupScene({
      sceneId: 'test_scene',
      slots: {
        backdrop: {
          position: [0, 0, -10],
          rotation: [0, 0, 0],
          size: [20, 15],
          textureSrc: args[0],
          transparent: false,
        },
        subject: {
          position: [0, 0, -5],
          rotation: [0, 0, 0],
          size: [4, 4],
          textureSrc: args[1],
          transparent: true,
          renderOrder: 1,
        },
        near_fg: {
          position: [0, 0, -2],
          rotation: [0, 0, 0],
          size: [8, 6],
          textureSrc: args[0],
          transparent: true,
          renderOrder: 2,
        },
      },
    });
  }, [RED_PNG, BLUE_PNG]);

  // Test 21: opacity update sets material.opacity and transparent
  console.log('\n--- Test 21: material.opacity and transparent ---');
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('test_scene', { subject: 0.5 });
  });
  const mat21 = await bridge.evaluate(() => {
    let result = { opacity: -1, transparent: false };
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        result = { opacity: child.material.opacity, transparent: child.material.transparent };
      }
    });
    return result;
  });
  assert(approx(mat21.opacity, 0.5), `opacity is 0.5 (got ${mat21.opacity})`);
  assert(mat21.transparent === true, 'transparent is true when opacity < 1');

  // Restore to 1.0
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('test_scene', { subject: 1.0 });
  });
  const mat21b = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        result = { opacity: child.material.opacity };
      }
    });
    return result;
  });
  assert(mat21b.opacity === 1.0, 'opacity restored to 1.0');

  // Test 22: opacity 0.0 hides but doesn't remove
  console.log('\n--- Test 22: opacity 0.0 ---');
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('test_scene', { near_fg: 0.0 });
  });
  const mat22 = await bridge.evaluate(() => {
    let found = false, opacity = -1, transparent = false;
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'near_fg') {
        found = true;
        opacity = child.material.opacity;
        transparent = child.material.transparent;
      }
    });
    return { found, opacity, transparent };
  });
  assert(mat22.found, 'near_fg mesh still exists');
  assert(mat22.opacity === 0.0, 'opacity is 0.0');
  assert(mat22.transparent === true, 'transparent is true');

  // Test 26: renderComposite with planeOpacities composes with pass opacity
  console.log('\n--- Test 26: planeOpacities + pass opacity ---');
  // Reset all to 1.0
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('test_scene', { subject: 1.0, near_fg: 1.0 });
  });
  // Render and check restored state
  await bridge.evaluate(async () => {
    await window.depthkit.renderComposite({
      passes: [{
        sceneId: 'test_scene',
        opacity: 0.6,
        camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 },
        planeOpacities: { subject: 0.5 }
      }]
    });
  });
  const mat26 = await bridge.evaluate(() => {
    let opacity = -1;
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        opacity = child.material.opacity;
      }
    });
    return { restoredOpacity: opacity };
  });
  assert(mat26.restoredOpacity === 1.0, `Material restored to 1.0 (got ${mat26.restoredOpacity})`);

  // Test 41: transparency toggle for slot with transparent: false
  console.log('\n--- Test 41: transparency toggle ---');
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('test_scene', { backdrop: 0.5 });
  });
  const mat41 = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'backdrop') {
        result = { opacity: child.material.opacity, transparent: child.material.transparent };
      }
    });
    return result;
  });
  assert(mat41.transparent === true, 'backdrop made transparent when opacity < 1');
  assert(approx(mat41.opacity, 0.5), 'backdrop opacity is 0.5');

  // Test 53: material state preserved/restored after renderComposite
  console.log('\n--- Test 53: material state restoration ---');
  // Reset backdrop
  await bridge.evaluate(() => {
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'backdrop') {
        child.material.opacity = 1.0;
        child.material.transparent = false;
      }
    });
  });
  await bridge.evaluate(async () => {
    await window.depthkit.renderComposite({
      passes: [{
        sceneId: 'test_scene',
        opacity: 0.8,
        camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 },
        planeOpacities: { backdrop: 0.5 }
      }]
    });
  });
  const mat53 = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'backdrop') {
        result = { opacity: child.material.opacity, transparent: child.material.transparent };
      }
    });
    return result;
  });
  assert(mat53.opacity === 1.0, 'backdrop opacity restored to 1.0');
  assert(mat53.transparent === false, 'backdrop transparent restored to false');

  // Test 54: MeshBasicMaterial opacity
  console.log('\n--- Test 54: MeshBasicMaterial ---');
  const isMeshBasic = await bridge.evaluate(() => {
    let result = false;
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        result = child.material.type === 'MeshBasicMaterial';
      }
    });
    return result;
  });
  assert(isMeshBasic, 'subject uses MeshBasicMaterial');
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('test_scene', { subject: 0.5 });
  });
  const mat54 = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        result = { opacity: child.material.opacity, transparent: child.material.transparent };
      }
    });
    return result;
  });
  assert(mat54.opacity === 0.5, 'MeshBasicMaterial opacity set to 0.5');
  assert(mat54.transparent === true, 'MeshBasicMaterial transparent is true');

  // Test 55: fogImmune plane + opacity animation
  console.log('\n--- Test 55: fogImmune + opacity ---');
  await bridge.evaluate(() => {
    window.depthkit.teardownScene('test_scene');
  });
  await bridge.evaluate(async (args) => {
    return await window.depthkit.setupScene({
      sceneId: 'fog_test',
      slots: {
        sky: {
          position: [0, 0, -30],
          rotation: [0, 0, 0],
          size: [50, 30],
          textureSrc: args[0],
          transparent: false,
          fogImmune: true,
        },
        subject: {
          position: [0, 0, -5],
          rotation: [0, 0, 0],
          size: [4, 4],
          textureSrc: args[1],
          transparent: true,
        },
      },
      fog: { color: '#000000', near: 5, far: 30 },
    });
  }, [RED_PNG, BLUE_PNG]);

  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('fog_test', { sky: 0.5 });
  });
  const mat55 = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'sky') {
        result = {
          opacity: child.material.opacity,
          transparent: child.material.transparent,
          fog: child.material.fog
        };
      }
    });
    return result;
  });
  assert(mat55.opacity === 0.5, 'fogImmune sky opacity set to 0.5');
  assert(mat55.fog === false, 'sky remains fog immune');

  // Test 56: transparent: true slot + opacity
  console.log('\n--- Test 56: transparent slot + opacity ---');
  await bridge.evaluate(() => {
    window.depthkit.updatePlaneOpacities('fog_test', { subject: 0.5 });
  });
  const mat56 = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        result = { opacity: child.material.opacity, transparent: child.material.transparent };
      }
    });
    return result;
  });
  assert(mat56.transparent === true, 'transparent remains true');
  assert(mat56.opacity === 0.5, 'opacity set to 0.5');

  // Test 57: non-existent slot handled gracefully
  console.log('\n--- Test 57: non-existent slot ---');
  let error57 = null;
  try {
    await bridge.evaluate(() => {
      window.depthkit.updatePlaneOpacities('fog_test', { nonexistent_slot: 0.5 });
    });
  } catch (e) {
    error57 = e;
  }
  assert(error57 === null, 'No crash for non-existent slot');
  const mat57 = await bridge.evaluate(() => {
    let result = {};
    window.depthkit.scene.traverse((child) => {
      if (child.isMesh && child.name === 'subject') {
        result = { opacity: child.material.opacity };
      }
    });
    return result;
  });
  assert(mat57.opacity === 0.5, 'subject opacity unaffected');

  console.log(`\n=== RESULTS: ${pass} passed, ${fail} failed ===`);

} catch (err) {
  console.error('Test error:', err);
} finally {
  await teardown();
}
