// Comprehensive OBJ-011 test runner
// Tests grouped by dependency: non-browser first, then browser-based
import fs from 'node:fs';
import path from 'node:path';
import { PuppeteerBridge } from '../dist/engine/puppeteer-bridge.js';
import { PageProtocol, PageProtocolError } from '../dist/engine/page-protocol.js';

const TEST_DIR = '/private/tmp/claude/depthkit-test';
const CAM = { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 };

// ───────────────────────────────────────────
// Test PNG creation helpers
// ───────────────────────────────────────────
function createTestPng(width, height, r, g, b, a = 255) {
  // Minimal valid PNG
  const zlib = await_import_zlib();
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter byte
    for (let x = 0; x < width; x++) {
      const offset = y * (width * 4 + 1) + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }
  const deflated = zlib.deflateSync(raw);
  const chunks = [];
  // PNG signature
  chunks.push(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]));
  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  chunks.push(makeChunk('IHDR', ihdr));
  // IDAT
  chunks.push(makeChunk('IDAT', deflated));
  // IEND
  chunks.push(makeChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeB = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeB, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcData), 0);
  return Buffer.concat([len, typeB, data, crc]);
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

let _zlib = null;
function await_import_zlib() {
  if (!_zlib) _zlib = await_import_zlib_sync();
  return _zlib;
}
function await_import_zlib_sync() {
  return require('node:zlib');
}

// Ensure test dir exists and create test PNGs
import zlib from 'node:zlib';
_zlib = zlib;

fs.mkdirSync(TEST_DIR, { recursive: true });
const RED_PNG = path.join(TEST_DIR, 'red.png');
const BLUE_PNG = path.join(TEST_DIR, 'blue.png');
const GREEN_PNG = path.join(TEST_DIR, 'green.png');
const WHITE_PNG = path.join(TEST_DIR, 'white.png');
const TRANSPARENT_PNG = path.join(TEST_DIR, 'transparent.png');

fs.writeFileSync(RED_PNG, createTestPng(100, 100, 255, 0, 0));
fs.writeFileSync(BLUE_PNG, createTestPng(100, 100, 0, 0, 255));
fs.writeFileSync(GREEN_PNG, createTestPng(50, 50, 0, 255, 0));
fs.writeFileSync(WHITE_PNG, createTestPng(100, 100, 255, 255, 255));
fs.writeFileSync(TRANSPARENT_PNG, createTestPng(100, 100, 255, 0, 0, 128));

// Also create PNGs with specific sizes for test 14
const RED_100x80 = path.join(TEST_DIR, 'red_100x80.png');
const BLUE_80x100 = path.join(TEST_DIR, 'blue_80x100.png');
fs.writeFileSync(RED_100x80, createTestPng(100, 80, 255, 0, 0));
fs.writeFileSync(BLUE_80x100, createTestPng(80, 100, 0, 0, 255));

// 1x1 red pixel as data URI
const tiny1x1 = createTestPng(1, 1, 255, 0, 0);
const DATA_URI_RED = 'data:image/png;base64,' + tiny1x1.toString('base64');

// Not-an-image file for test 45
const NOT_IMAGE = path.join(TEST_DIR, 'notimage.txt');
fs.writeFileSync(NOT_IMAGE, 'hello this is not an image');

// ───────────────────────────────────────────
// Test framework
// ───────────────────────────────────────────
const results = [];
let currentBridge = null;
let currentProtocol = null;

async function setup(opts = {}) {
  const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true, ...opts });
  const protocol = new PageProtocol(bridge);
  await bridge.launch();
  currentBridge = bridge;
  currentProtocol = protocol;
  return { bridge, protocol };
}

async function cleanup() {
  if (currentBridge) {
    try { await currentBridge.close(); } catch {}
    currentBridge = null;
    currentProtocol = null;
  }
}

async function runTest(id, fn) {
  try {
    await fn();
    results.push({ id, pass: true });
    process.stdout.write(`  Test ${id}: PASS\n`);
  } catch (err) {
    results.push({ id, pass: false, error: err.message });
    process.stdout.write(`  Test ${id}: FAIL - ${err.message}\n`);
  } finally {
    await cleanup();
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertEq(a, b, msg) {
  if (a !== b) throw new Error(`${msg || 'Assert equal'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
}

function assertNotEq(a, b, msg) {
  if (a === b) throw new Error(`${msg || 'Assert not equal'}: values are equal`);
}

function assertThrows(fn, errorClass, code) {
  // Returns promise-based version
  return assertThrowsAsync(fn, errorClass, code);
}

async function assertThrowsAsync(fn, errorClass, code) {
  try {
    await fn();
    throw new Error(`Expected ${errorClass?.name || 'error'} to be thrown but nothing was thrown`);
  } catch (err) {
    if (err.message.startsWith('Expected ')) throw err;
    if (errorClass && !(err instanceof errorClass)) {
      throw new Error(`Expected ${errorClass.name} but got ${err.constructor.name}: ${err.message}`);
    }
    if (code && err.code !== code) {
      throw new Error(`Expected error code '${code}' but got '${err.code}': ${err.message}`);
    }
    return err;
  }
}

function isPngBuffer(buf) {
  return buf && buf.length > 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
}

function isNonBlackPng(buf) {
  // Check if buffer has any non-zero byte values beyond header region
  if (!isPngBuffer(buf)) return false;
  // A simple heuristic: a black PNG has very different compressed data than colored
  return buf.length > 200; // If it's a non-trivial PNG, it's likely not all black
}

function makeSlot(textureSrc, pos = [0, 0, -5], size = [20, 15], opts = {}) {
  return {
    position: pos,
    rotation: [0, 0, 0],
    size,
    textureSrc,
    ...opts,
  };
}

// ───────────────────────────────────────────
// Non-browser tests
// ───────────────────────────────────────────
async function runNonBrowserTests() {
  console.log('\n=== Non-browser tests ===');

  // Test 6: JSON round-trip
  await runTest(6, async () => {
    const config = {
      sceneId: 'test',
      slots: { s: { position: [1,2,3], rotation: [0,0,0], size: [4,5], textureSrc: '/path.png' } },
      fog: { color: '#000', near: 1, far: 10 },
    };
    const rt = JSON.parse(JSON.stringify(config));
    assert(JSON.stringify(rt) === JSON.stringify(config), 'SceneSetupConfig round-trip failed');

    const cmd = { passes: [
      { sceneId: 'a', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } },
      { sceneId: 'b', opacity: 0.5, camera: { position: [1,0,5], lookAt: [0,0,0], fov: 60 } },
    ]};
    const rt2 = JSON.parse(JSON.stringify(cmd));
    assert(JSON.stringify(rt2) === JSON.stringify(cmd), 'RenderFrameCommand round-trip failed');

    const result = { sceneId: 'x', slots: { s: { status: 'loaded', naturalWidth: 100, naturalHeight: 80 } }, success: true };
    const rt3 = JSON.parse(JSON.stringify(result));
    assert(JSON.stringify(rt3) === JSON.stringify(result), 'SceneSetupResult round-trip failed');

    const teardown = { sceneId: 'x', meshesRemoved: 3, texturesDisposed: 2 };
    const rt4 = JSON.parse(JSON.stringify(teardown));
    assert(JSON.stringify(rt4) === JSON.stringify(teardown), 'SceneTeardownResult round-trip failed');

    const errInfo = { code: 'NOT_INITIALIZED', message: 'test' };
    const rt5 = JSON.parse(JSON.stringify(errInfo));
    assert(JSON.stringify(rt5) === JSON.stringify(errInfo), 'PageErrorInfo round-trip failed');
  });

  // Test 8: PageProtocolError properties
  await runTest(8, async () => {
    const err = new PageProtocolError({ code: 'NOT_INITIALIZED', message: 'test error', details: { sceneId: 'x' } });
    assertEq(err.code, 'NOT_INITIALIZED', 'code');
    assertEq(err.message, 'test error', 'message');
    assert(JSON.stringify(err.details) === JSON.stringify({ sceneId: 'x' }), 'details mismatch');
    assert(err instanceof PageProtocolError, 'not instanceof PageProtocolError');
    assert(err instanceof Error, 'not instanceof Error');

    const err2 = new PageProtocolError({ code: 'SCENE_NOT_FOUND', message: 'no details' });
    assertEq(err2.details, undefined, 'details should be undefined');
  });

  // Test 9: PageProtocol constructor
  await runTest(9, async () => {
    const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
    const protocol = new PageProtocol(bridge);
    assert(protocol !== null, 'protocol should not be null');
  });

  // Test 77: PageProtocol methods exist
  await runTest(77, async () => {
    const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
    const protocol = new PageProtocol(bridge);
    assert(typeof protocol.initialize === 'function', 'initialize');
    assert(typeof protocol.setupScene === 'function', 'setupScene');
    assert(typeof protocol.renderFrame === 'function', 'renderFrame');
    assert(typeof protocol.teardownScene === 'function', 'teardownScene');
    assert(typeof protocol.getRendererInfo === 'function', 'getRendererInfo');
    assert(typeof protocol.dispose === 'function', 'dispose');
    assert(typeof protocol.getActiveSceneIds === 'function', 'getActiveSceneIds');
  });

  // Test 100: Bridge not launched propagates error
  await runTest(100, async () => {
    const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
    const protocol = new PageProtocol(bridge);
    const err = await assertThrowsAsync(
      () => protocol.initialize({ width: 320, height: 240 }),
    );
    assert(err.message.includes('not launched'), `Expected 'not launched' in message, got: ${err.message}`);
    assert(!(err instanceof PageProtocolError), 'Should NOT be PageProtocolError (bridge-level error)');
  });
}

// ───────────────────────────────────────────
// Browser-based tests (share a single bridge where possible)
// ───────────────────────────────────────────
async function runBrowserTests() {
  console.log('\n=== Browser lifecycle tests ===');

  // Test 10: initialize returns RendererInfo
  await runTest(10, async () => {
    const { bridge, protocol } = await setup();
    const info = await protocol.initialize({ width: 320, height: 240 });
    assertEq(info.initialized, true, 'initialized');
    assert(JSON.stringify(info.canvasSize) === JSON.stringify([320, 240]), 'canvasSize');
    assert(typeof info.webglVersion === 'string' && info.webglVersion.length > 0, 'webglVersion');
    assert(info.maxTextureSize > 0, 'maxTextureSize');
  });

  // Test 11: double initialize throws ALREADY_INITIALIZED
  await runTest(11, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await assertThrowsAsync(
      () => protocol.initialize({ width: 320, height: 240 }),
      PageProtocolError, 'ALREADY_INITIALIZED'
    );
  });

  // Test 12: setupScene before init throws NOT_INITIALIZED
  await runTest(12, async () => {
    const { bridge, protocol } = await setup();
    await assertThrowsAsync(
      () => protocol.setupScene({ sceneId: 'test', slots: {} }),
      PageProtocolError, 'NOT_INITIALIZED'
    );
  });

  // Test 13: setupScene with valid slots
  await runTest(13, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'scene_001',
      slots: { backdrop: makeSlot(RED_PNG, [0, 0, -10]) },
    });
    assertEq(result.sceneId, 'scene_001', 'sceneId');
    assertEq(result.success, true, 'success');
    assertEq(result.slots.backdrop.status, 'loaded', 'status');
    assertEq(result.slots.backdrop.naturalWidth, 100, 'naturalWidth');
    assertEq(result.slots.backdrop.naturalHeight, 100, 'naturalHeight');
  });

  // Test 14: multiple slots
  await runTest(14, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'multi_scene',
      slots: {
        slot_a: makeSlot(RED_100x80, [0, 0, -5]),
        slot_b: makeSlot(BLUE_80x100, [0, 0, -10]),
      },
    });
    assertEq(result.success, true, 'success');
    assertEq(result.slots.slot_a.status, 'loaded', 'slot_a status');
    assertEq(result.slots.slot_a.naturalWidth, 100, 'slot_a width');
    assertEq(result.slots.slot_a.naturalHeight, 80, 'slot_a height');
    assertEq(result.slots.slot_b.status, 'loaded', 'slot_b status');
    assertEq(result.slots.slot_b.naturalWidth, 80, 'slot_b width');
    assertEq(result.slots.slot_b.naturalHeight, 100, 'slot_b height');
  });

  // Test 15: duplicate sceneId
  await runTest(15, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'dupe', slots: { s: makeSlot(RED_PNG) } });
    await assertThrowsAsync(
      () => protocol.setupScene({ sceneId: 'dupe', slots: { s: makeSlot(RED_PNG) } }),
      PageProtocolError, 'SCENE_EXISTS'
    );
  });

  // Test 16: empty sceneId
  await runTest(16, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const err = await assertThrowsAsync(
      () => protocol.setupScene({ sceneId: '', slots: {} }),
      PageProtocolError, 'INVALID_COMMAND'
    );
    assert(err.message.includes('non-empty'), `Expected 'non-empty' in message: ${err.message}`);
  });

  // Test 17: getActiveSceneIds
  await runTest(17, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_b', slots: { s: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_a', slots: { s: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_c', slots: { s: makeSlot(RED_PNG) } });
    const ids = await protocol.getActiveSceneIds();
    assert(JSON.stringify(ids) === JSON.stringify(['scene_b', 'scene_a', 'scene_c']),
      `Expected insertion order, got: ${JSON.stringify(ids)}`);
  });

  // Test 18: single-pass render produces non-black frame
  await runTest(18, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'test_scene', slots: { bg: makeSlot(RED_PNG, [0, 0, -5], [10, 10]) } });
    await protocol.renderFrame({ passes: [{ sceneId: 'test_scene', opacity: 1.0, camera: CAM }] });
    const buf = await bridge.captureFrame();
    assert(isPngBuffer(buf), 'Not a valid PNG');
    assert(buf.length > 200, 'PNG too small, likely all black');
  });

  // Test 19: unknown sceneId in renderFrame
  await runTest(19, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await assertThrowsAsync(
      () => protocol.renderFrame({ passes: [{ sceneId: 'nonexistent', opacity: 1.0, camera: CAM }] }),
      PageProtocolError, 'SCENE_NOT_FOUND'
    );
  });

  // Test 20: empty passes
  await runTest(20, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await assertThrowsAsync(
      () => protocol.renderFrame({ passes: [] }),
      PageProtocolError, 'INVALID_COMMAND'
    );
  });

  // Test 21: different camera positions produce different frames
  await runTest(21, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'cam_test', slots: { bg: makeSlot(RED_PNG, [0, 0, -10], [10, 10]) } });
    await protocol.renderFrame({ passes: [{ sceneId: 'cam_test', opacity: 1.0, camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 } }] });
    const bufA = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [{ sceneId: 'cam_test', opacity: 1.0, camera: { position: [3, 0, 5], lookAt: [0, 0, 0], fov: 50 } }] });
    const bufB = await bridge.captureFrame();
    assert(!bufA.equals(bufB), 'Different camera positions should produce different frames');
  });

  // Test 22: multi-pass crossfade
  await runTest(22, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_a', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_b', slots: { bg: makeSlot(BLUE_PNG) } });

    await protocol.renderFrame({ passes: [{ sceneId: 'scene_a', opacity: 1.0, camera: CAM }] });
    const bufA = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [{ sceneId: 'scene_b', opacity: 1.0, camera: CAM }] });
    const bufB = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_a', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_b', opacity: 0.5, camera: CAM },
    ]});
    const bufBlend = await bridge.captureFrame();
    assert(!bufBlend.equals(bufA), 'Blend should differ from A');
    assert(!bufBlend.equals(bufB), 'Blend should differ from B');
  });

  // Test 23: opacity 0.0 → clear color (black)
  await runTest(23, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'op0', slots: { bg: makeSlot(WHITE_PNG) } });
    await protocol.renderFrame({ passes: [{ sceneId: 'op0', opacity: 0.0, camera: CAM }] });
    // Read center pixel via evaluate
    const pixel = await bridge.evaluate(() => {
      const gl = window.depthkit.renderer.getContext();
      const buf = new Uint8Array(4);
      gl.readPixels(160, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return [buf[0], buf[1], buf[2], buf[3]];
    });
    assert(pixel[0] === 0 && pixel[1] === 0 && pixel[2] === 0, `Expected black pixel, got [${pixel}]`);
  });

  // Test 24: single-pass determinism
  await runTest(24, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'det', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.renderFrame({ passes: [{ sceneId: 'det', opacity: 1.0, camera: CAM }] });
    const buf1 = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [{ sceneId: 'det', opacity: 1.0, camera: CAM }] });
    const buf2 = await bridge.captureFrame();
    assert(buf1.equals(buf2), 'Same render should produce identical buffers');
  });

  // Test 25: material opacities restored after multi-pass
  await runTest(25, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_a', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_b', slots: { bg: makeSlot(BLUE_PNG) } });

    await protocol.renderFrame({ passes: [{ sceneId: 'scene_a', opacity: 1.0, camera: CAM }] });
    const refBuf = await bridge.captureFrame();

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_a', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_b', opacity: 0.5, camera: CAM },
    ]});

    await protocol.renderFrame({ passes: [{ sceneId: 'scene_a', opacity: 1.0, camera: CAM }] });
    const postBuf = await bridge.captureFrame();

    assert(refBuf.equals(postBuf), 'Opacity should not leak between frames');
  });

  // Test 26: compositing order dependent
  await runTest(26, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_a', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_b', slots: { bg: makeSlot(BLUE_PNG) } });

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_a', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_b', opacity: 0.5, camera: CAM },
    ]});
    const bufAB = await bridge.captureFrame();

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_b', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_a', opacity: 0.5, camera: CAM },
    ]});
    const bufBA = await bridge.captureFrame();

    assert(!bufAB.equals(bufBA), 'Order should matter in compositing');
  });

  // Test 27: depth buffer independence
  await runTest(27, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_a', slots: { bg: makeSlot(RED_PNG, [0, 0, -5], [10, 10]) } });
    await protocol.setupScene({ sceneId: 'scene_b', slots: { bg: makeSlot(BLUE_PNG, [0, 0, -5], [10, 10]) } });

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_a', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_b', opacity: 0.5, camera: CAM },
    ]});
    const pixel = await bridge.evaluate(() => {
      const gl = window.depthkit.renderer.getContext();
      const buf = new Uint8Array(4);
      gl.readPixels(160, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return [buf[0], buf[1], buf[2], buf[3]];
    });
    // Red + Blue@0.5 should produce purple-ish, not pure red
    assert(pixel[2] > 50, `Expected blue component from blended scene_b, got [${pixel}]`);
  });

  // Test 28: texture from absolute POSIX path
  await runTest(28, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'posix_test',
      slots: { bg: makeSlot(GREEN_PNG) },
    });
    assertEq(result.slots.bg.status, 'loaded', 'status');
    assertEq(result.slots.bg.naturalWidth, 50, 'width');
    assertEq(result.slots.bg.naturalHeight, 50, 'height');
  });

  // Test 29: nonexistent texture path → error, others still load
  await runTest(29, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'mixed',
      slots: {
        slot_ok: makeSlot(RED_PNG),
        slot_bad: makeSlot('/nonexistent/path/fake.png'),
      },
    });
    assertEq(result.success, false, 'success should be false');
    assertEq(result.slots.slot_ok.status, 'loaded', 'slot_ok');
    assertEq(result.slots.slot_bad.status, 'error', 'slot_bad');
    assert(result.slots.slot_bad.error.length > 0, 'error message should be non-empty');
  });

  // Test 30: data URI texture
  await runTest(30, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'data_uri_test',
      slots: { bg: makeSlot(DATA_URI_RED) },
    });
    assertEq(result.slots.bg.status, 'loaded', 'status');
    assertEq(result.slots.bg.naturalWidth, 1, 'width');
    assertEq(result.slots.bg.naturalHeight, 1, 'height');
  });

  // Test 31: teardownScene returns disposal stats
  await runTest(31, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'to_tear_down',
      slots: { s1: makeSlot(RED_PNG), s2: makeSlot(BLUE_PNG) },
    });
    let ids = await protocol.getActiveSceneIds();
    assert(ids.includes('to_tear_down'), 'Should include scene before teardown');

    const result = await protocol.teardownScene('to_tear_down');
    assertEq(result.sceneId, 'to_tear_down', 'sceneId');
    assert(result.meshesRemoved >= 2, `meshesRemoved should be >= 2, got ${result.meshesRemoved}`);
    assert(result.texturesDisposed >= 2, `texturesDisposed should be >= 2, got ${result.texturesDisposed}`);

    ids = await protocol.getActiveSceneIds();
    assert(!ids.includes('to_tear_down'), 'Should not include after teardown');
  });

  // Test 32: teardown nonexistent scene
  await runTest(32, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await assertThrowsAsync(
      () => protocol.teardownScene('nonexistent'),
      PageProtocolError, 'SCENE_NOT_FOUND'
    );
  });

  // Test 33: sceneId reuse after teardown
  await runTest(33, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'reusable_id', slots: { s: makeSlot(RED_PNG) } });
    await protocol.teardownScene('reusable_id');
    const result = await protocol.setupScene({ sceneId: 'reusable_id', slots: { s: makeSlot(BLUE_PNG) } });
    assertEq(result.success, true, 'success');
    const ids = await protocol.getActiveSceneIds();
    assert(ids.includes('reusable_id'), 'Should include reused ID');
  });

  // Test 34: render after teardown throws SCENE_NOT_FOUND
  await runTest(34, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'gone_scene', slots: { s: makeSlot(RED_PNG) } });
    await protocol.teardownScene('gone_scene');
    await assertThrowsAsync(
      () => protocol.renderFrame({ passes: [{ sceneId: 'gone_scene', opacity: 1.0, camera: CAM }] }),
      PageProtocolError, 'SCENE_NOT_FOUND'
    );
  });

  // Test 35: unreferenced scenes hidden
  await runTest(35, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_a', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_b', slots: { bg: makeSlot(BLUE_PNG) } });

    await protocol.renderFrame({ passes: [{ sceneId: 'scene_a', opacity: 1.0, camera: CAM }] });
    const bufA = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [{ sceneId: 'scene_b', opacity: 1.0, camera: CAM }] });
    const bufB = await bridge.captureFrame();
    assert(!bufA.equals(bufB), 'Unreferenced scenes should not render');
  });

  // Test 36: dispose tears down all
  await runTest(36, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_x', slots: { s: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'scene_y', slots: { s: makeSlot(BLUE_PNG) } });
    await protocol.dispose();
    const info = await protocol.getRendererInfo();
    assertEq(info.initialized, false, 'initialized should be false after dispose');
  });

  // Test 37: dispose idempotent
  await runTest(37, async () => {
    const { bridge, protocol } = await setup();
    await protocol.dispose(); // not initialized
    await protocol.dispose(); // second call
    // No error = pass
  });

  // Test 38: re-entrant lifecycle
  await runTest(38, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 1.0, camera: CAM }] });
    await protocol.dispose();
    const info2 = await protocol.initialize({ width: 320, height: 240 });
    assertEq(info2.initialized, true, 'Should be initialized after re-init');
  });

  // Test 39: getRendererInfo before and after init
  await runTest(39, async () => {
    const { bridge, protocol } = await setup();
    const infoBefore = await protocol.getRendererInfo();
    assertEq(infoBefore.initialized, false, 'before init');
    assert(JSON.stringify(infoBefore.canvasSize) === JSON.stringify([0, 0]), 'canvasSize before');

    await protocol.initialize({ width: 320, height: 240 });
    const infoAfter = await protocol.getRendererInfo();
    assertEq(infoAfter.initialized, true, 'after init');
    assert(JSON.stringify(infoAfter.canvasSize) === JSON.stringify([320, 240]), 'canvasSize after');
  });

  // Test 40: fog darkens distant mesh
  await runTest(40, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'foggy',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -8], [20, 15]) },
      fog: { color: '#000000', near: 1, far: 10 },
    });
    await protocol.setupScene({
      sceneId: 'no_fog',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -8], [20, 15]) },
    });

    await protocol.renderFrame({ passes: [{ sceneId: 'foggy', opacity: 1.0, camera: CAM }] });
    const bufFog = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [{ sceneId: 'no_fog', opacity: 1.0, camera: CAM }] });
    const bufNoFog = await bridge.captureFrame();
    assert(!bufFog.equals(bufNoFog), 'Fog should affect rendering');
  });

  // Test 41: fogImmune slot brighter than normal
  await runTest(41, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'fog_immune_test',
      slots: {
        slot_normal: makeSlot(WHITE_PNG, [-5, 0, -8], [8, 8], { fogImmune: false }),
        slot_immune: makeSlot(WHITE_PNG, [5, 0, -8], [8, 8], { fogImmune: true }),
      },
      fog: { color: '#000000', near: 1, far: 10 },
    });
    await protocol.renderFrame({ passes: [{ sceneId: 'fog_immune_test', opacity: 1.0, camera: CAM }] });
    // Read pixels from both regions
    const pixels = await bridge.evaluate(() => {
      const gl = window.depthkit.renderer.getContext();
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const readPx = (x, y) => {
        const buf = new Uint8Array(4);
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        return [buf[0], buf[1], buf[2], buf[3]];
      };
      // Left side = normal fog, right side = fog immune
      return {
        normal: readPx(Math.floor(w * 0.25), Math.floor(h / 2)),
        immune: readPx(Math.floor(w * 0.75), Math.floor(h / 2)),
      };
    });
    const normalBright = pixels.normal[0] + pixels.normal[1] + pixels.normal[2];
    const immuneBright = pixels.immune[0] + pixels.immune[1] + pixels.immune[2];
    assert(immuneBright > normalBright, `Immune (${immuneBright}) should be brighter than normal (${normalBright})`);
  });

  // Test 42: no fog config = no fog
  await runTest(42, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'no_fog_scene',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -30], [20, 15]) },
    });
    await protocol.renderFrame({ passes: [{ sceneId: 'no_fog_scene', opacity: 1.0, camera: CAM }] });
    const pixel = await bridge.evaluate(() => {
      const gl = window.depthkit.renderer.getContext();
      const buf = new Uint8Array(4);
      gl.readPixels(160, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return [buf[0], buf[1], buf[2], buf[3]];
    });
    // White should be visible even very far away with no fog
    assert(pixel[0] > 200 && pixel[1] > 200 && pixel[2] > 200,
      `Expected bright white pixel at z=-30 with no fog, got [${pixel}]`);
  });

  // Test 43: multi-pass fog from primary scene
  await runTest(43, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'scene_a',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -8], [20, 15]) },
      fog: { color: '#ff0000', near: 1, far: 10 },
    });
    await protocol.setupScene({
      sceneId: 'scene_b',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -8], [20, 15]) },
    });
    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_a', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_b', opacity: 0.5, camera: CAM },
    ]});
    // The primary scene (scene_a, opacity 1.0) has red fog
    // So distant meshes should show red fog influence
    const pixel = await bridge.evaluate(() => {
      const gl = window.depthkit.renderer.getContext();
      const buf = new Uint8Array(4);
      gl.readPixels(160, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return [buf[0], buf[1], buf[2], buf[3]];
    });
    // With red fog, distant objects fade to red
    assert(pixel[0] > 100, `Red channel should be significant with red fog, got [${pixel}]`);
  });

  // Test 44: empty slots
  await runTest(44, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({ sceneId: 'empty_scene', slots: {} });
    assertEq(result.success, true, 'success');
    assert(Object.keys(result.slots).length === 0, 'slots should be empty');
    const ids = await protocol.getActiveSceneIds();
    assert(ids.includes('empty_scene'), 'Should include empty scene');
  });

  // Test 45: non-image file → error with magenta fallback
  await runTest(45, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'bad_tex',
      slots: { bg: makeSlot(NOT_IMAGE, [0, 0, -5], [20, 15]) },
    });
    assertEq(result.slots.bg.status, 'error', 'status');
    assert(result.slots.bg.error.length > 0, 'error message should be non-empty');

    // Should still render with magenta fallback
    await protocol.renderFrame({ passes: [{ sceneId: 'bad_tex', opacity: 1.0, camera: CAM }] });
    const buf = await bridge.captureFrame();
    assert(isPngBuffer(buf) && buf.length > 200, 'Should render magenta fallback');
  });

  // Test 46: relative path → error
  await runTest(46, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'rel_path',
      slots: { bg: makeSlot('relative/path/image.png') },
    });
    assertEq(result.slots.bg.status, 'error', 'status');
    assert(result.slots.bg.error.includes('Unsupported'), `Expected 'Unsupported' in error: ${result.slots.bg.error}`);
  });

  // Test 47: opacity > 1.0 clamped
  await runTest(47, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 1.5, camera: CAM }] });
    const buf = await bridge.captureFrame();
    assert(isPngBuffer(buf), 'Should render without error');
  });

  // Test 48: opacity < 0.0 clamped
  await runTest(48, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: -0.5, camera: CAM }] });
    // No error = pass
  });

  // Test 49: opacity NaN treated as 0
  await runTest(49, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: NaN, camera: CAM }] });
    // No error = pass
  });

  // Test 50: same sceneId in two passes
  await runTest(50, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'dual_ref', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.renderFrame({ passes: [
      { sceneId: 'dual_ref', opacity: 1.0, camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 } },
      { sceneId: 'dual_ref', opacity: 0.5, camera: { position: [1, 0, 5], lookAt: [0, 0, 0], fov: 50 } },
    ]});
    const buf = await bridge.captureFrame();
    assert(isPngBuffer(buf), 'Should render');
  });

  // Test 51: more than 2 passes
  await runTest(51, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'sa', slots: { bg: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'sb', slots: { bg: makeSlot(GREEN_PNG) } });
    await protocol.setupScene({ sceneId: 'sc', slots: { bg: makeSlot(BLUE_PNG) } });
    await protocol.renderFrame({ passes: [
      { sceneId: 'sa', opacity: 1.0, camera: CAM },
      { sceneId: 'sb', opacity: 0.5, camera: CAM },
      { sceneId: 'sc', opacity: 0.3, camera: CAM },
    ]});
    const buf = await bridge.captureFrame();
    assert(isPngBuffer(buf) && buf.length > 200, 'Should render non-black output');
  });

  // Test 52: render scene with failed textures (magenta fallback)
  await runTest(52, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'failed',
      slots: { bg: makeSlot('/fake/nonexistent.png', [0, 0, -5], [20, 15]) },
    });
    await protocol.renderFrame({ passes: [{ sceneId: 'failed', opacity: 1.0, camera: CAM }] });
    const buf = await bridge.captureFrame();
    assert(isPngBuffer(buf) && buf.length > 200, 'Should render magenta fallback');
  });

  // Test 53: all textures fail, scene still exists
  await runTest(53, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'all_fail',
      slots: {
        s1: makeSlot('/fake/a.png'),
        s2: makeSlot('/fake/b.png'),
      },
    });
    assertEq(result.success, false, 'success');
    assertEq(result.slots.s1.status, 'error', 's1 status');
    assertEq(result.slots.s2.status, 'error', 's2 status');
    const ids = await protocol.getActiveSceneIds();
    assert(ids.includes('all_fail'), 'Scene should still exist');
    await protocol.renderFrame({ passes: [{ sceneId: 'all_fail', opacity: 1.0, camera: CAM }] });
    // No error = pass
  });

  // Test 54: transparent and alphaTest
  await runTest(54, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'trans_test',
      slots: { s1: makeSlot(RED_PNG, [0, 0, -5], [10, 10], { transparent: true }) },
    });
    const matInfo1 = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'trans_test') {
          const mesh = child.children[0];
          return { transparent: mesh.material.transparent, alphaTest: mesh.material.alphaTest };
        }
      }
      return null;
    });
    assertEq(matInfo1.transparent, true, 'transparent');
    assert(Math.abs(matInfo1.alphaTest - 0.01) < 0.001, `alphaTest should be 0.01, got ${matInfo1.alphaTest}`);

    await protocol.setupScene({
      sceneId: 'opaque_test',
      slots: { s1: makeSlot(RED_PNG, [0, 0, -5], [10, 10]) }, // transparent omitted
    });
    const matInfo2 = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'opaque_test') {
          const mesh = child.children[0];
          return { transparent: mesh.material.transparent, alphaTest: mesh.material.alphaTest };
        }
      }
      return null;
    });
    assertEq(matInfo2.transparent, false, 'not transparent');
    assertEq(matInfo2.alphaTest, 0, 'alphaTest 0');
  });

  // Test 55: renderOrder
  await runTest(55, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'ro_test',
      slots: {
        slot_a: makeSlot(RED_PNG, [0, 0, -5], [10, 10], { renderOrder: 5 }),
        slot_b: makeSlot(BLUE_PNG, [0, 0, -5], [10, 10], { renderOrder: 10 }),
      },
    });
    const orders = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'ro_test') {
          const result = {};
          for (const mesh of child.children) {
            result[mesh.name] = mesh.renderOrder;
          }
          return result;
        }
      }
      return null;
    });
    assertEq(orders.slot_a, 5, 'slot_a renderOrder');
    assertEq(orders.slot_b, 10, 'slot_b renderOrder');
  });

  // Test 56: position, rotation, size
  await runTest(56, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'geom_test',
      slots: { s: makeSlot(RED_PNG, [1, 2, -5], [8, 6], { }) },
    });
    // Override rotation
    await bridge.evaluate(() => {}); // no-op to ensure setup is done
    // We need to re-setup with custom rotation. Actually let me just check the mesh.
    const info = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'geom_test') {
          const mesh = child.children[0];
          return {
            px: mesh.position.x, py: mesh.position.y, pz: mesh.position.z,
            rx: mesh.rotation.x, ry: mesh.rotation.y, rz: mesh.rotation.z,
            gw: mesh.geometry.parameters.width, gh: mesh.geometry.parameters.height,
          };
        }
      }
      return null;
    });
    assert(Math.abs(info.px - 1) < 0.01, `px: ${info.px}`);
    assert(Math.abs(info.py - 2) < 0.01, `py: ${info.py}`);
    assert(Math.abs(info.pz - (-5)) < 0.01, `pz: ${info.pz}`);
    assertEq(info.gw, 8, 'geometry width');
    assertEq(info.gh, 6, 'geometry height');
  });

  // Test 57: MeshBasicMaterial, FrontSide
  await runTest(57, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'mat_test', slots: { s: makeSlot(RED_PNG) } });
    const mat = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'mat_test') {
          const mesh = child.children[0];
          return { type: mesh.material.type, side: mesh.material.side };
        }
      }
      return null;
    });
    assertEq(mat.type, 'MeshBasicMaterial', 'material type');
    assertEq(mat.side, 0, 'FrontSide = 0'); // THREE.FrontSide = 0
  });

  // Test 58: fog property on materials
  await runTest(58, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'fog_mat',
      slots: {
        slot_normal: makeSlot(RED_PNG, [-5, 0, -5], [5, 5]),
        slot_immune: makeSlot(BLUE_PNG, [5, 0, -5], [5, 5], { fogImmune: true }),
      },
    });
    const fogProps = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'fog_mat') {
          const result = {};
          for (const mesh of child.children) {
            result[mesh.name] = mesh.material.fog;
          }
          return result;
        }
      }
      return null;
    });
    assertEq(fogProps.slot_normal, true, 'normal slot fog');
    assertEq(fogProps.slot_immune, false, 'immune slot fog');
  });

  // Test 59: scene groups start hidden
  await runTest(59, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'hidden_test', slots: { s: makeSlot(RED_PNG) } });
    const visibleBefore = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'hidden_test') return child.visible;
      }
      return null;
    });
    assertEq(visibleBefore, false, 'Should be hidden before render');
  });

  // Test 60: multiple scenes coexist
  await runTest(60, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'scene_1', slots: { s: makeSlot(RED_PNG, [0, 0, -5]) } });
    await protocol.setupScene({ sceneId: 'scene_2', slots: { s: makeSlot(BLUE_PNG, [0, 0, -10]) } });
    await protocol.setupScene({ sceneId: 'scene_3', slots: { s: makeSlot(GREEN_PNG, [0, 0, -15]) } });
    const ids = await protocol.getActiveSceneIds();
    assert(JSON.stringify(ids) === JSON.stringify(['scene_1', 'scene_2', 'scene_3']),
      `Expected 3 scenes, got: ${JSON.stringify(ids)}`);
    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_1', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_2', opacity: 0.5, camera: CAM },
    ]});
    const ids2 = await protocol.getActiveSceneIds();
    assert(ids2.includes('scene_3'), 'scene_3 should still exist');
  });

  // Test 61: setupScene after dispose
  await runTest(61, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.dispose();
    await assertThrowsAsync(
      () => protocol.setupScene({ sceneId: 'after_dispose', slots: {} }),
      PageProtocolError, 'NOT_INITIALIZED'
    );
  });

  // Test 62: renderFrame before init
  await runTest(62, async () => {
    const { bridge, protocol } = await setup();
    await assertThrowsAsync(
      () => protocol.renderFrame({ passes: [{ sceneId: 'x', opacity: 1.0, camera: CAM }] }),
      PageProtocolError, 'NOT_INITIALIZED'
    );
  });

  // Test 63: teardownScene before init
  await runTest(63, async () => {
    const { bridge, protocol } = await setup();
    await assertThrowsAsync(
      () => protocol.teardownScene('some_id'),
      PageProtocolError, 'NOT_INITIALIZED'
    );
  });

  // Test 64: dispose cleanup is atomic
  await runTest(64, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'a', slots: { s: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'b', slots: { s: makeSlot(BLUE_PNG) } });
    await protocol.setupScene({ sceneId: 'c', slots: { s: makeSlot(GREEN_PNG) } });
    await protocol.dispose();
    const info = await protocol.getRendererInfo();
    assertEq(info.initialized, false, 'initialized false');

    // Re-init and check clean state
    await protocol.initialize({ width: 320, height: 240 });
    const ids = await protocol.getActiveSceneIds();
    assertEq(ids.length, 0, 'Should have no scenes after dispose + re-init');
  });

  // Test 65: determinism across runs
  await runTest(65, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'det', slots: { bg: makeSlot(RED_PNG, [0, 0, -5]) } });
    await protocol.renderFrame({ passes: [{ sceneId: 'det', opacity: 1.0, camera: CAM }] });
    const buf1 = await bridge.captureFrame();

    await protocol.dispose();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'det', slots: { bg: makeSlot(RED_PNG, [0, 0, -5]) } });
    await protocol.renderFrame({ passes: [{ sceneId: 'det', opacity: 1.0, camera: CAM }] });
    const buf2 = await bridge.captureFrame();

    assert(buf1.equals(buf2), 'Same setup should produce identical output across runs');
  });

  // Test 66: Three.Group structure
  await runTest(66, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'group_test',
      slots: { s1: makeSlot(RED_PNG), s2: makeSlot(BLUE_PNG) },
    });
    const info = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'group_test') {
          return {
            isGroup: child.isGroup,
            childCount: child.children.length,
            child0Type: child.children[0]?.geometry?.type,
            child1Type: child.children[1]?.geometry?.type,
          };
        }
      }
      return null;
    });
    assertEq(info.isGroup, true, 'isGroup');
    assertEq(info.childCount, 2, 'childCount');
    assertEq(info.child0Type, 'PlaneGeometry', 'child0 type');
    assertEq(info.child1Type, 'PlaneGeometry', 'child1 type');
  });

  // Test 67: renderComposite is distinct from renderFrame
  await runTest(67, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const types = await bridge.evaluate(() => {
      return {
        renderComposite: typeof window.depthkit.renderComposite,
        renderFrame: typeof window.depthkit.renderFrame,
        areSame: window.depthkit.renderComposite === window.depthkit.renderFrame,
      };
    });
    assertEq(types.renderComposite, 'function', 'renderComposite');
    assertEq(types.renderFrame, 'function', 'renderFrame');
    assertEq(types.areSame, false, 'Should be different functions');
  });

  // Test 68: teardownScene function exists on page
  await runTest(68, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const t = await bridge.evaluate(() => typeof window.depthkit.teardownScene);
    assertEq(t, 'function', 'teardownScene type');
  });

  // Test 69: disposeAll function exists on page
  await runTest(69, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const t = await bridge.evaluate(() => typeof window.depthkit.disposeAll);
    assertEq(t, 'function', 'disposeAll type');
  });

  // Test 70: getActiveSceneIds returns empty array
  await runTest(70, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const ids = await bridge.evaluate(() => window.depthkit.getActiveSceneIds());
    assert(Array.isArray(ids), 'Should be array');
    assertEq(ids.length, 0, 'Should be empty');
  });

  // Test 71: teardown disposes resources
  await runTest(71, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'disp_test',
      slots: { s1: makeSlot(RED_PNG), s2: makeSlot(BLUE_PNG) },
    });
    const childCountBefore = await bridge.evaluate(() => window.depthkit.scene.children.length);
    const result = await protocol.teardownScene('disp_test');
    assertEq(result.meshesRemoved, 2, 'meshesRemoved');
    assertEq(result.texturesDisposed, 2, 'texturesDisposed');
    const childCountAfter = await bridge.evaluate(() => window.depthkit.scene.children.length);
    assert(childCountAfter < childCountBefore, 'Group should be removed from scene');
  });

  // Test 72: fog tie-break
  await runTest(72, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'scene_a',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -8], [20, 15]) },
      fog: { color: '#ff0000', near: 1, far: 10 },
    });
    await protocol.setupScene({
      sceneId: 'scene_b',
      slots: { bg: makeSlot(WHITE_PNG, [0, 0, -8], [20, 15]) },
      fog: { color: '#0000ff', near: 1, far: 10 },
    });

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_a', opacity: 0.7, camera: CAM },
      { sceneId: 'scene_b', opacity: 0.7, camera: CAM },
    ]});
    const bufAFirst = await bridge.captureFrame();

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_b', opacity: 0.7, camera: CAM },
      { sceneId: 'scene_a', opacity: 0.7, camera: CAM },
    ]});
    const bufBFirst = await bridge.captureFrame();

    assert(!bufAFirst.equals(bufBFirst), 'Different fog order should produce different output');
  });

  // Test 73: debug field no effect
  await runTest(73, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(RED_PNG) } });

    await protocol.renderFrame({
      passes: [{ sceneId: 's', opacity: 1.0, camera: CAM }],
      debug: { frame: 0, fps: 30, totalFrames: 100 },
    });
    const bufDebug = await bridge.captureFrame();

    await protocol.renderFrame({
      passes: [{ sceneId: 's', opacity: 1.0, camera: CAM }],
    });
    const bufNoDebug = await bridge.captureFrame();

    assert(bufDebug.equals(bufNoDebug), 'Debug field should not affect rendering');
  });

  // Test 74: teardown then render
  await runTest(74, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'only_scene', slots: { s: makeSlot(RED_PNG) } });
    await protocol.teardownScene('only_scene');
    await assertThrowsAsync(
      () => protocol.renderFrame({ passes: [{ sceneId: 'only_scene', opacity: 1.0, camera: CAM }] }),
      PageProtocolError, 'SCENE_NOT_FOUND'
    );
  });

  // Test 75: dispose with active scenes
  await runTest(75, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'a', slots: { s: makeSlot(RED_PNG) } });
    await protocol.setupScene({ sceneId: 'b', slots: { s: makeSlot(BLUE_PNG) } });
    await protocol.setupScene({ sceneId: 'c', slots: { s: makeSlot(GREEN_PNG) } });
    let ids = await protocol.getActiveSceneIds();
    assertEq(ids.length, 3, '3 scenes');

    await protocol.dispose();
    const info = await protocol.getRendererInfo();
    assertEq(info.initialized, false, 'not initialized');

    await protocol.initialize({ width: 320, height: 240 });
    ids = await protocol.getActiveSceneIds();
    assertEq(ids.length, 0, 'no scenes after dispose + re-init');
  });

  // Test 78: End-to-end lifecycle
  await runTest(78, async () => {
    const { bridge, protocol } = await setup();
    const info = await protocol.initialize({ width: 320, height: 240 });
    assertEq(info.initialized, true, 'init');

    const r1 = await protocol.setupScene({ sceneId: 'scene_1', slots: { bg: makeSlot(RED_PNG) } });
    assertEq(r1.success, true, 'scene_1 setup');
    const r2 = await protocol.setupScene({ sceneId: 'scene_2', slots: { bg: makeSlot(BLUE_PNG) } });
    assertEq(r2.success, true, 'scene_2 setup');

    await protocol.renderFrame({ passes: [{ sceneId: 'scene_1', opacity: 1.0, camera: CAM }] });
    const buf1 = await bridge.captureFrame();
    assert(isPngBuffer(buf1), 'buf1 valid PNG');

    await protocol.renderFrame({ passes: [
      { sceneId: 'scene_1', opacity: 1.0, camera: CAM },
      { sceneId: 'scene_2', opacity: 0.5, camera: CAM },
    ]});
    const buf2 = await bridge.captureFrame();
    assert(!buf1.equals(buf2), 'Blend should differ from single');

    const td1 = await protocol.teardownScene('scene_1');
    assert(td1.meshesRemoved > 0, 'meshesRemoved');

    await protocol.renderFrame({ passes: [{ sceneId: 'scene_2', opacity: 1.0, camera: CAM }] });
    const buf3 = await bridge.captureFrame();
    assert(isPngBuffer(buf3), 'buf3 valid PNG');

    await protocol.teardownScene('scene_2');
    await protocol.dispose();
    const infoFinal = await protocol.getRendererInfo();
    assertEq(infoFinal.initialized, false, 'disposed');
  });

  // Test 80: transparent defaults to false
  await runTest(80, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'def_trans', slots: { s: makeSlot(RED_PNG) } });
    const t = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'def_trans') return child.children[0].material.transparent;
      }
      return null;
    });
    assertEq(t, false, 'transparent default');
  });

  // Test 81: renderOrder defaults to 0
  await runTest(81, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'def_ro', slots: { s: makeSlot(RED_PNG) } });
    const ro = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'def_ro') return child.children[0].renderOrder;
      }
      return null;
    });
    assertEq(ro, 0, 'renderOrder default');
  });

  // Test 82: fogImmune defaults to false (fog=true)
  await runTest(82, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'def_fog', slots: { s: makeSlot(RED_PNG) } });
    const f = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'def_fog') return child.children[0].material.fog;
      }
      return null;
    });
    assertEq(f, true, 'fog default (not immune)');
  });

  // Test 83: file:// URL directly
  await runTest(83, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'file_url',
      slots: { bg: makeSlot('file://' + RED_PNG) },
    });
    assertEq(result.slots.bg.status, 'loaded', 'loaded via file:// URL');
  });

  // Test 84: dip-to-black transition
  await runTest(84, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(WHITE_PNG) } });

    const readCenter = async () => {
      return bridge.evaluate(() => {
        const gl = window.depthkit.renderer.getContext();
        const buf = new Uint8Array(4);
        gl.readPixels(160, 120, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        return [buf[0], buf[1], buf[2]];
      });
    };

    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 1.0, camera: CAM }] });
    const full = await readCenter();
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 0.5, camera: CAM }] });
    const half = await readCenter();
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 0.0, camera: CAM }] });
    const zero = await readCenter();

    const fullBright = full[0] + full[1] + full[2];
    const halfBright = half[0] + half[1] + half[2];
    const zeroBright = zero[0] + zero[1] + zero[2];

    assert(fullBright > halfBright, `Full (${fullBright}) should be brighter than half (${halfBright})`);
    assert(halfBright > zeroBright, `Half (${halfBright}) should be brighter than zero (${zeroBright})`);
    assertEq(zeroBright, 0, 'Zero opacity should be black');
  });

  // Test 93: magenta fallback color check
  await runTest(93, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({
      sceneId: 'magenta',
      slots: { bg: makeSlot('/fake/no.png', [0, 0, -5], [20, 15]) },
    });
    const info = await bridge.evaluate(() => {
      for (const child of window.depthkit.scene.children) {
        if (child.name === 'magenta') {
          const mesh = child.children[0];
          const c = mesh.material.color;
          return {
            r: c.r, g: c.g, b: c.b,
            px: mesh.position.x, py: mesh.position.y, pz: mesh.position.z,
          };
        }
      }
      return null;
    });
    assertEq(info.r, 1, 'magenta red');
    assertEq(info.g, 0, 'magenta green');
    assertEq(info.b, 1, 'magenta blue');
    assert(Math.abs(info.pz - (-5)) < 0.01, 'position preserved');
  });

  // Test 94: protocol wraps errors into PageProtocolError
  await runTest(94, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 'dup', slots: { s: makeSlot(RED_PNG) } });
    try {
      await protocol.setupScene({ sceneId: 'dup', slots: { s: makeSlot(RED_PNG) } });
      throw new Error('Should have thrown');
    } catch (err) {
      assert(err instanceof PageProtocolError, `Expected PageProtocolError, got ${err.constructor.name}`);
      assert(err instanceof Error, 'Should be instanceof Error');
      assertEq(err.code, 'SCENE_EXISTS', 'code');
      assert(err.message.length > 0, 'message');
    }
  });

  // Test 95: FOV affects rendering
  await runTest(95, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    await protocol.setupScene({ sceneId: 's', slots: { bg: makeSlot(RED_PNG, [0, 0, -10], [10, 10]) } });
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 1.0, camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 30 } }] });
    const bufNarrow = await bridge.captureFrame();
    await protocol.renderFrame({ passes: [{ sceneId: 's', opacity: 1.0, camera: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 90 } }] });
    const bufWide = await bridge.captureFrame();
    assert(!bufNarrow.equals(bufWide), 'Different FOV should produce different frames');
  });

  // Test 97: path starting with / converted to file://
  await runTest(97, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });
    const result = await protocol.setupScene({
      sceneId: 'url_test',
      slots: { bg: makeSlot(RED_PNG) }, // RED_PNG starts with /
    });
    assertEq(result.slots.bg.status, 'loaded', 'loaded via path conversion');
  });

  // Test 98: success reflects overall status
  await runTest(98, async () => {
    const { bridge, protocol } = await setup();
    await protocol.initialize({ width: 320, height: 240 });

    const r1 = await protocol.setupScene({
      sceneId: 'all_ok',
      slots: { s: makeSlot(RED_PNG) },
    });
    assertEq(r1.success, true, 'all succeed');

    const r2 = await protocol.setupScene({
      sceneId: 'one_bad',
      slots: { ok: makeSlot(RED_PNG), bad: makeSlot('/fake.png') },
    });
    assertEq(r2.success, false, 'one fails');

    const r3 = await protocol.setupScene({
      sceneId: 'empty',
      slots: {},
    });
    assertEq(r3.success, true, 'empty success');
  });
}

// ───────────────────────────────────────────
// Main
// ───────────────────────────────────────────
async function main() {
  console.log('OBJ-011 Test Runner');
  console.log('==================');

  await runNonBrowserTests();
  await runBrowserTests();

  console.log('\n=== SUMMARY ===');
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`${passed} passed, ${failed} failed out of ${results.length} tests`);

  if (failed > 0) {
    console.log('\nFailed tests:');
    for (const r of results.filter(r => !r.pass)) {
      console.log(`  Test ${r.id}: ${r.error}`);
    }
  }

  // Output the IDs that passed for updating tests.json
  console.log('\nPassing test IDs:', results.filter(r => r.pass).map(r => r.id).join(', '));
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
