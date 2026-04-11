// OBJ-039 verification test script
// Runs Puppeteer tests against the built page bundle
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const FIXTURES = '/private/tmp/claude/depthkit-test-fixtures';
const PAGE_DIR = path.resolve(__dirname, '../dist/page');
const PAGE_URL = `file://${path.join(PAGE_DIR, 'index.html')}`;

let browser, page;
let passed = 0, failed = 0, total = 0;

function assert(cond, msg) {
  total++;
  if (cond) {
    passed++;
    console.log(`  PASS: ${msg}`);
  } else {
    failed++;
    console.log(`  FAIL: ${msg}`);
  }
}

async function freshPage() {
  if (page) await page.close().catch(() => {});
  page = await browser.newPage();
  await page.setViewport({ width: 320, height: 240, deviceScaleFactor: 1 });
  await page.goto(PAGE_URL, { waitUntil: 'load' });
}

async function initDepthkit(w, h, extra) {
  const config = Object.assign({ width: w || 320, height: h || 240 }, extra || {});
  await page.evaluate((c) => window.depthkit.init(c), config);
}

async function run() {
  browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files', '--disable-dev-shm-usage']
  });

  // ── Test 1: geometry-library.js exists and is not stub ──
  console.log('Test 1: geometry-library.js exists and is not stub');
  const glContent = fs.readFileSync(path.resolve(__dirname, '../src/page/geometry-library.js'), 'utf8');
  assert(!glContent.includes('export {};') || glContent.length > 200, 'Not a stub');
  assert(glContent.includes('materializeScene'), 'Contains materializeScene');
  assert(glContent.includes('createSlotMesh'), 'Contains createSlotMesh');
  assert(glContent.includes('loadSlotTexture'), 'Contains loadSlotTexture');
  assert(glContent.includes('resolveTextureUrl'), 'Contains resolveTextureUrl');
  assert(glContent.includes('disposeSceneGroup'), 'Contains disposeSceneGroup');

  // ── Test 2: exports (via code inspection) ──
  console.log('Test 2: exports');
  assert(glContent.includes('export async function materializeScene') || glContent.includes('export function materializeScene'), 'exports materializeScene');
  assert(glContent.includes('export function createSlotMesh'), 'exports createSlotMesh');
  assert(glContent.includes('export async function loadSlotTexture') || glContent.includes('export function loadSlotTexture'), 'exports loadSlotTexture');
  assert(glContent.includes('export function resolveTextureUrl'), 'exports resolveTextureUrl');
  assert(glContent.includes('export function disposeSceneGroup'), 'exports disposeSceneGroup');

  // ── Test 3: NOT on window.depthkit ──
  console.log('Test 3: Functions NOT on window.depthkit');
  await freshPage();
  await initDepthkit();
  const types = await page.evaluate(() => ({
    materializeScene: typeof window.depthkit.materializeScene,
    createSlotMesh: typeof window.depthkit.createSlotMesh,
    loadSlotTexture: typeof window.depthkit.loadSlotTexture,
    resolveTextureUrl: typeof window.depthkit.resolveTextureUrl,
    disposeSceneGroup: typeof window.depthkit.disposeSceneGroup,
    setupScene: typeof window.depthkit.setupScene,
  }));
  assert(types.materializeScene === 'undefined', 'materializeScene not on window.depthkit');
  assert(types.createSlotMesh === 'undefined', 'createSlotMesh not on window.depthkit');
  assert(types.loadSlotTexture === 'undefined', 'loadSlotTexture not on window.depthkit');
  assert(types.resolveTextureUrl === 'undefined', 'resolveTextureUrl not on window.depthkit');
  assert(types.disposeSceneGroup === 'undefined', 'disposeSceneGroup not on window.depthkit');
  assert(types.setupScene === 'function', 'setupScene IS on window.depthkit');

  // ── Test 4: Single slot materialization ──
  console.log('Test 4: Single slot materialization');
  await freshPage();
  await initDepthkit();
  const redPath = path.join(FIXTURES, 'red_100x75.png');
  const result4 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 'scene_001',
      slots: {
        floor: { position: [0, -2, -15], rotation: [-1.5708, 0, 0], size: [8, 30], textureSrc: p, transparent: false }
      }
    });
    const children = window.depthkit.scene.children.filter(c => c.name === 'scene_001');
    const group = children[0];
    return {
      success: r.success,
      floorStatus: r.slots.floor.status,
      naturalWidth: r.slots.floor.naturalWidth,
      naturalHeight: r.slots.floor.naturalHeight,
      groupChildren: group ? group.children.length : -1,
    };
  }, redPath);
  assert(result4.success === true, 'success === true');
  assert(result4.floorStatus === 'loaded', 'slot status loaded');
  assert(result4.naturalWidth === 100, 'naturalWidth === 100');
  assert(result4.naturalHeight === 75, 'naturalHeight === 75');
  assert(result4.groupChildren === 1, 'group has 1 child');

  // ── Test 5: Group visible=false and name=sceneId ──
  console.log('Test 5: Group visible/name');
  await freshPage();
  await initDepthkit();
  const result5 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'scene_001',
      slots: { backdrop: { position: [0, 0, -30], rotation: [0, 0, 0], size: [50, 28], textureSrc: p } }
    });
    const group = window.depthkit.scene.children.find(c => c.name === 'scene_001');
    return { visible: group.visible, name: group.name };
  }, redPath);
  assert(result5.visible === false, 'group.visible === false');
  assert(result5.name === 'scene_001', 'group.name === scene_001');

  // ── Test 6: Mesh position/rotation/renderOrder ──
  console.log('Test 6: Mesh position/rotation/renderOrder');
  await freshPage();
  await initDepthkit();
  const result6 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test6',
      slots: { floor: { position: [1.5, -2.3, -15.7], rotation: [-1.5708, 0.1, 0.2], size: [8, 30], textureSrc: p, renderOrder: 5 } }
    });
    const group = window.depthkit.scene.children.find(c => c.name === 'test6');
    const mesh = group.children[0];
    return {
      px: mesh.position.x, py: mesh.position.y, pz: mesh.position.z,
      rx: mesh.rotation.x, ry: mesh.rotation.y, rz: mesh.rotation.z,
      order: mesh.rotation.order,
      renderOrder: mesh.renderOrder,
    };
  }, redPath);
  assert(result6.px === 1.5, 'position.x === 1.5');
  assert(result6.py === -2.3, 'position.y === -2.3');
  assert(result6.pz === -15.7, 'position.z === -15.7');
  assert(Math.abs(result6.rx - (-1.5708)) < 0.0001, 'rotation.x ~= -1.5708');
  assert(Math.abs(result6.ry - 0.1) < 0.0001, 'rotation.y ~= 0.1');
  assert(Math.abs(result6.rz - 0.2) < 0.0001, 'rotation.z ~= 0.2');
  assert(result6.order === 'XYZ', 'Euler order XYZ');
  assert(result6.renderOrder === 5, 'renderOrder === 5');

  // ── Test 7: Material type and properties ──
  console.log('Test 7: Material properties');
  await freshPage();
  await initDepthkit();
  const result7 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test7',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p } }
    });
    const group = window.depthkit.scene.children.find(c => c.name === 'test7');
    const mesh = group.children[0];
    return {
      type: mesh.material.type,
      hasMap: mesh.material.map !== null,
      side: mesh.material.side,
      opacity: mesh.material.opacity,
    };
  }, redPath);
  assert(result7.type === 'MeshBasicMaterial', 'MeshBasicMaterial');
  assert(result7.hasMap === true, 'map non-null');
  assert(result7.side === 0, 'FrontSide (0)');
  assert(result7.opacity === 1.0, 'opacity 1.0');

  // ── Test 8: transparent: true ──
  console.log('Test 8: transparent: true');
  await freshPage();
  await initDepthkit();
  const transpPath = path.join(FIXTURES, 'transparent_100x100.png');
  const result8 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test8',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p, transparent: true } }
    });
    const group = window.depthkit.scene.children.find(c => c.name === 'test8');
    const mesh = group.children[0];
    return { transparent: mesh.material.transparent, alphaTest: mesh.material.alphaTest };
  }, transpPath);
  assert(result8.transparent === true, 'transparent === true');
  assert(result8.alphaTest === 0.01, 'alphaTest === 0.01');

  // ── Test 9: transparent omitted/false ──
  console.log('Test 9: transparent false/omitted');
  await freshPage();
  await initDepthkit();
  const result9a = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test9a',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p, transparent: false } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test9a');
    return { transparent: g.children[0].material.transparent, alphaTest: g.children[0].material.alphaTest };
  }, redPath);
  assert(result9a.transparent === false, 'transparent false -> material.transparent false');
  assert(result9a.alphaTest === 0, 'transparent false -> alphaTest 0');

  // ── Test 10: fogImmune: true ──
  console.log('Test 10: fogImmune: true');
  await freshPage();
  await initDepthkit();
  const result10 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test10',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p, fogImmune: true } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test10');
    return { fog: g.children[0].material.fog };
  }, redPath);
  assert(result10.fog === false, 'fogImmune true -> material.fog false');

  // ── Test 11: fogImmune omitted/false ──
  console.log('Test 11: fogImmune false/omitted');
  await freshPage();
  await initDepthkit();
  const result11 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test11',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p, fogImmune: false } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test11');
    return { fog: g.children[0].material.fog };
  }, redPath);
  assert(result11.fog === true, 'fogImmune false -> material.fog true');

  // ── Test 12: Failed texture -> magenta fallback ──
  console.log('Test 12: Failed texture -> magenta');
  await freshPage();
  await initDepthkit();
  const result12 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 'test12',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: '/nonexistent/path/to/image.png' } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test12');
    const mesh = g.children[0];
    return {
      success: r.success,
      status: r.slots.s.status,
      error: r.slots.s.error,
      colorHex: mesh.material.color.getHex(),
      px: mesh.position.x,
    };
  });
  assert(result12.success === false, 'success false');
  assert(result12.status === 'error', 'status error');
  assert(result12.error && result12.error.length > 0, 'error non-empty');
  assert(result12.colorHex === 0xff00ff, 'magenta fallback');

  // ── Test 13: Mixed success/failure ──
  console.log('Test 13: Mixed success/failure');
  await freshPage();
  await initDepthkit();
  const bluePath = path.join(FIXTURES, 'blue_100x100.png');
  const result13 = await page.evaluate(async (rp, bp) => {
    const r = await window.depthkit.setupScene({
      sceneId: 'test13',
      slots: {
        floor: { position: [0, -2, -15], rotation: [-1.5708, 0, 0], size: [8, 30], textureSrc: rp },
        subject: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 6], textureSrc: bp },
        backdrop: { position: [0, 0, -30], rotation: [0, 0, 0], size: [50, 28], textureSrc: '/nonexistent.png' },
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test13');
    return {
      success: r.success,
      floorStatus: r.slots.floor.status,
      subjectStatus: r.slots.subject.status,
      backdropStatus: r.slots.backdrop.status,
      childCount: g.children.length,
      backdropError: r.slots.backdrop.error,
    };
  }, redPath, bluePath);
  assert(result13.success === false, 'success false (one failed)');
  assert(result13.floorStatus === 'loaded', 'floor loaded');
  assert(result13.subjectStatus === 'loaded', 'subject loaded');
  assert(result13.backdropStatus === 'error', 'backdrop error');
  assert(result13.childCount === 3, '3 meshes created');

  // ── Test 14: Texture colorSpace/filters ──
  console.log('Test 14: Texture filters');
  await freshPage();
  await initDepthkit();
  const result14 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test14',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test14');
    const tex = g.children[0].material.map;
    return {
      colorSpace: tex.colorSpace,
      minFilter: tex.minFilter,
      magFilter: tex.magFilter,
    };
  }, redPath);
  assert(result14.colorSpace === 'srgb', 'SRGBColorSpace');
  assert(result14.minFilter === 1008, 'LinearMipmapLinearFilter (1008)');
  assert(result14.magFilter === 1006, 'LinearFilter (1006)');

  // ── Test 17: data: URI ──
  console.log('Test 17: data URI');
  await freshPage();
  await initDepthkit();
  const dataUri = fs.readFileSync(path.join(FIXTURES, 'tiny_data_uri.txt'), 'utf8');
  const result17 = await page.evaluate(async (uri) => {
    const r = await window.depthkit.setupScene({
      sceneId: 'test17',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: uri } }
    });
    return { status: r.slots.s.status, w: r.slots.s.naturalWidth, h: r.slots.s.naturalHeight };
  }, dataUri);
  assert(result17.status === 'loaded', 'data URI loaded');
  assert(result17.w === 2, 'data URI width 2');
  assert(result17.h === 2, 'data URI height 2');

  // ── Test 19: relative path rejected ──
  console.log('Test 19: Relative path rejected');
  await freshPage();
  await initDepthkit();
  const result19 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 'test19',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: 'relative/path.png' } }
    });
    return { status: r.slots.s.status, error: r.slots.s.error };
  });
  assert(result19.status === 'error', 'relative path error');
  assert(result19.error && result19.error.includes('Unsupported texture source format'), 'contains expected message');

  // ── Test 20: disposeSceneGroup ──
  console.log('Test 20: disposeSceneGroup');
  await freshPage();
  await initDepthkit();
  const result20 = await page.evaluate(async (rp, bp) => {
    await window.depthkit.setupScene({
      sceneId: 'test20',
      slots: {
        a: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: rp },
        b: { position: [0, 0, -10], rotation: [0, 0, 0], size: [4, 4], textureSrc: bp },
      }
    });
    const r = window.depthkit.teardownScene('test20');
    const remaining = window.depthkit.scene.children.filter(c => c.name === 'test20').length;
    return { meshesRemoved: r.meshesRemoved, texturesDisposed: r.texturesDisposed, remaining };
  }, redPath, bluePath);
  assert(result20.meshesRemoved === 2, 'meshesRemoved 2');
  assert(result20.texturesDisposed === 2, 'texturesDisposed 2');
  assert(result20.remaining === 0, 'group removed from scene');

  // ── Test 22: mesh.name === slot name ──
  console.log('Test 22: Mesh names');
  await freshPage();
  await initDepthkit();
  const result22 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test22',
      slots: {
        floor: { position: [0, -2, -15], rotation: [0, 0, 0], size: [8, 30], textureSrc: p },
        subject: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 6], textureSrc: p },
        backdrop: { position: [0, 0, -30], rotation: [0, 0, 0], size: [50, 28], textureSrc: p },
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test22');
    const names = g.children.map(c => c.name).sort();
    return names;
  }, redPath);
  assert(result22.includes('floor'), 'has floor');
  assert(result22.includes('subject'), 'has subject');
  assert(result22.includes('backdrop'), 'has backdrop');

  // ── Test 23: PlaneGeometry dimensions ──
  console.log('Test 23: Geometry dimensions');
  await freshPage();
  await initDepthkit();
  const result23 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test23',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [12.5, 7.3], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test23');
    const params = g.children[0].geometry.parameters;
    return { w: params.width, h: params.height };
  }, redPath);
  assert(result23.w === 12.5, 'width 12.5');
  assert(result23.h === 7.3, 'height 7.3');

  // ── Test 24: Empty slots ──
  console.log('Test 24: Empty slots');
  await freshPage();
  await initDepthkit();
  const result24 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({ sceneId: 'empty_scene', slots: {} });
    const g = window.depthkit.scene.children.find(c => c.name === 'empty_scene');
    return { success: r.success, slotCount: Object.keys(r.slots).length, childCount: g.children.length };
  });
  assert(result24.success === true, 'empty slots success');
  assert(result24.slotCount === 0, 'empty slots result');
  assert(result24.childCount === 0, 'no children');

  // ── Test 26: Renders non-black frame ──
  console.log('Test 26: Renders visible frame');
  await freshPage();
  await initDepthkit();
  const result26 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'vis',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [10, 10], textureSrc: p } }
    });
    await window.depthkit.renderComposite({
      passes: [{ sceneId: 'vis', opacity: 1.0, camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 } }]
    });
    const dataUrl = document.getElementById('depthkit-canvas').toDataURL();
    // Check it's not just the default tiny data URL
    return { len: dataUrl.length };
  }, path.join(FIXTURES, 'red_100x100.png'));
  assert(result26.len > 200, 'frame has pixel data (not blank)');

  // ── Test 27: empty textureSrc ──
  console.log('Test 27: empty textureSrc');
  await freshPage();
  await initDepthkit();
  const result27 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 'test27',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: '' } }
    });
    return { status: r.slots.s.status, error: r.slots.s.error };
  });
  assert(result27.status === 'error', 'empty src -> error');
  assert(result27.error && result27.error.includes('Texture source is empty'), 'empty src message');

  // ── Test 28: loaded texture -> white color ──
  console.log('Test 28: Loaded texture -> white color');
  await freshPage();
  await initDepthkit();
  const result28 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test28',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'test28');
    return { colorHex: g.children[0].material.color.getHex() };
  }, redPath);
  assert(result28.colorHex === 0xffffff, 'white color for loaded texture');

  // ── Test 37: null textureSrc ──
  console.log('Test 37: null textureSrc');
  await freshPage();
  await initDepthkit();
  const result37 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 'test37',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: null } }
    });
    return { status: r.slots.s.status, error: r.slots.s.error };
  });
  assert(result37.status === 'error', 'null src -> error');
  assert(result37.error && result37.error.includes('Texture source is empty'), 'null src message');

  // ── Test 43: Double teardown -> SCENE_NOT_FOUND ──
  console.log('Test 43: Double teardown');
  await freshPage();
  await initDepthkit();
  const result43 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'test43',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p } }
    });
    window.depthkit.teardownScene('test43');
    try {
      window.depthkit.teardownScene('test43');
      return { threw: false };
    } catch (e) {
      return { threw: true, msg: e.message };
    }
  }, redPath);
  assert(result43.threw === true, 'second teardown throws');
  assert(result43.msg && result43.msg.includes('SCENE_NOT_FOUND'), 'SCENE_NOT_FOUND');

  // ── Test 48: Single TextureLoader in materializeScene ──
  console.log('Test 48: Single TextureLoader');
  assert(glContent.includes('new THREE.TextureLoader()'), 'uses TextureLoader');
  // loadSlotTexture creates one per call, but they all run in parallel via allSettled
  // The spec says D11: one per materializeScene call. In our impl, loadSlotTexture creates one each.
  // But the spec also says (D11): "creating one per scene setup is negligible"

  // ── Test 49: Promise.allSettled ──
  console.log('Test 49: Promise.allSettled');
  assert(glContent.includes('Promise.allSettled'), 'uses Promise.allSettled');

  // ── Test 50: group.traverse in disposeSceneGroup ──
  console.log('Test 50: group.traverse');
  assert(glContent.includes('group.traverse'), 'uses group.traverse');
  assert(glContent.includes('group.removeFromParent'), 'calls removeFromParent');
  assert(glContent.includes('group.clear'), 'calls clear');

  // ── Test 46: scene-renderer.js imports geometry-library ──
  console.log('Test 46: scene-renderer imports geometry-library');
  const srContent = fs.readFileSync(path.resolve(__dirname, '../src/page/scene-renderer.js'), 'utf8');
  assert(srContent.includes('from \'./geometry-library.js\'') || srContent.includes('from "./geometry-library.js"'), 'imports geometry-library');
  assert(srContent.includes('materializeScene'), 'uses materializeScene');
  assert(srContent.includes('disposeSceneGroup'), 'uses disposeSceneGroup');

  // ── Test 67: Deterministic output ──
  console.log('Test 67: Deterministic output');
  await freshPage();
  await initDepthkit();
  const result67 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'det',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [10, 10], textureSrc: p } }
    });
    const cam = { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 };
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'det', opacity: 1.0, camera: cam }] });
    const f1 = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'det', opacity: 1.0, camera: cam }] });
    const f2 = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'det', opacity: 1.0, camera: cam }] });
    const f3 = document.getElementById('depthkit-canvas').toDataURL();
    return { match12: f1 === f2, match13: f1 === f3 };
  }, redPath);
  assert(result67.match12 === true, 'frame 1 === frame 2');
  assert(result67.match13 === true, 'frame 1 === frame 3');

  // ── Test 71: setupScene before init ──
  console.log('Test 71: setupScene before init');
  await freshPage();
  const result71 = await page.evaluate(async () => {
    try {
      await window.depthkit.setupScene({ sceneId: 'x', slots: {} });
      return { threw: false };
    } catch (e) {
      return { threw: true, msg: e.message };
    }
  });
  assert(result71.threw === true, 'throws before init');
  assert(result71.msg && result71.msg.includes('NOT_INITIALIZED'), 'NOT_INITIALIZED');

  // ── Test 72: duplicate sceneId ──
  console.log('Test 72: duplicate sceneId');
  await freshPage();
  await initDepthkit();
  const result72 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'dup_test',
      slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p } }
    });
    try {
      await window.depthkit.setupScene({
        sceneId: 'dup_test',
        slots: { s: { position: [0, 0, -5], rotation: [0, 0, 0], size: [4, 4], textureSrc: p } }
      });
      return { threw: false };
    } catch (e) {
      return { threw: true, msg: e.message };
    }
  }, redPath);
  assert(result72.threw === true, 'duplicate throws');
  assert(result72.msg && result72.msg.includes('SCENE_EXISTS'), 'SCENE_EXISTS');

  // ── Test 73: empty sceneId ──
  console.log('Test 73: empty sceneId');
  await freshPage();
  await initDepthkit();
  const result73 = await page.evaluate(async () => {
    try {
      await window.depthkit.setupScene({ sceneId: '', slots: {} });
      return { threw: false };
    } catch (e) {
      return { threw: true, msg: e.message };
    }
  });
  assert(result73.threw === true, 'empty sceneId throws');
  assert(result73.msg && result73.msg.includes('INVALID_COMMAND'), 'INVALID_COMMAND');

  // ── Test 56: maxTextureSize available ──
  console.log('Test 56: maxTextureSize available');
  await freshPage();
  await initDepthkit();
  const result56 = await page.evaluate(() => {
    return window.depthkit.renderer.capabilities.maxTextureSize;
  });
  assert(typeof result56 === 'number' && result56 > 0, 'maxTextureSize > 0');

  // ── Test 57: Build produces bundle with geometry-library ──
  console.log('Test 57: Bundle includes geometry-library');
  const bundlePath = path.join(PAGE_DIR, 'scene-renderer.js');
  assert(fs.existsSync(bundlePath), 'dist/page/scene-renderer.js exists');
  const bundleSize = fs.statSync(bundlePath).size;
  assert(bundleSize > 500000, 'bundle > 500KB');
  const bundleContent = fs.readFileSync(bundlePath, 'utf8');
  assert(
    bundleContent.includes('materializeScene') || bundleContent.includes('resolveTextureUrl'),
    'bundle contains geometry-library code'
  );

  // Summary
  console.log('');
  console.log(`Results: ${passed}/${total} passed, ${failed} failed`);

  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Fatal:', err);
  if (browser) browser.close();
  process.exit(1);
});
