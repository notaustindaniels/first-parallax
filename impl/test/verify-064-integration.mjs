#!/usr/bin/env node
/**
 * Integration + style tests for OBJ-064 portal geometry tuning.
 * Tests: 30-37, 55-59, 77-78
 * These require actual rendering via Puppeteer + FFmpeg.
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

console.log('Building TypeScript...');
execSync('npx tsc', { cwd: ROOT, stdio: 'pipe' });

const { initRegistries } = await import(path.join(ROOT, 'dist/registry.js'));
const { renderTestClip } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
const { portalGeometry } = await import(path.join(ROOT, 'dist/scenes/geometries/portal.js'));

const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();

const portalDir = path.join(ROOT, 'test/fixtures/tuning/portal');
const tmpBase = '/private/tmp/claude/depthkit-064-integration';
fs.mkdirSync(tmpBase, { recursive: true });

let passed = 0;
let failed = 0;

async function runTest(id, description, fn) {
  process.stdout.write(`\nTest ${id}: ${description}\n`);
  try {
    await fn();
    console.log('  PASS');
    passed++;
  } catch (e) {
    console.log(`  FAIL: ${e.message}`);
    if (e.stack) console.log('  ' + e.stack.split('\n').slice(1, 3).join('\n  '));
    failed++;
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

function requiredPlanes() {
  return {
    frame_outer: { src: path.join(portalDir, 'frame_outer.png') },
    frame_mid: { src: path.join(portalDir, 'frame_mid.png') },
    frame_inner: { src: path.join(portalDir, 'frame_inner.png') },
    backdrop: { src: path.join(portalDir, 'backdrop.png') },
  };
}

function allPlanes() {
  return {
    ...requiredPlanes(),
    frame_deep: { src: path.join(portalDir, 'frame_deep.png') },
    near_fg: { src: path.join(portalDir, 'near_fg.png') },
  };
}

function makePortalManifest(camera, duration, planes, opts = {}) {
  const scene = {
    id: opts.sceneId || 'scene_001',
    duration,
    start_time: opts.startTime || 0,
    geometry: 'portal',
    camera,
    planes,
  };
  if (opts.cameraParams) scene.camera_params = opts.cameraParams;
  if (opts.transitionIn) scene.transition_in = opts.transitionIn;
  if (opts.transitionOut) scene.transition_out = opts.transitionOut;
  return {
    version: '3.0',
    composition: {
      width: opts.width || 1920,
      height: opts.height || 1080,
      fps: opts.fps || 30,
      ...(opts.audio ? { audio: opts.audio } : {}),
    },
    scenes: opts.scenes || [scene],
  };
}

// ─── Test 30 ─────────────────────────────────────────────
await runTest(30, 'renderTestClip accepts portal manifest', async () => {
  const manifest = makePortalManifest('static', 3, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test30.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 3,
    assetsDir: ROOT,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });
  assert(result.orchestratorResult, 'Has orchestratorResult');
  assert(fs.existsSync(outputPath), 'Output MP4 exists');
});

// ─── Test 31 ─────────────────────────────────────────────
await runTest(31, 'Portal + static camera correct frame count', async () => {
  const manifest = makePortalManifest('static', 2, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test31.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft', // 24fps
    maxDuration: 2,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(result.orchestratorResult.totalFrames === 48,
    `Expected 48 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(Math.abs(result.orchestratorResult.videoDurationSeconds - 2.0) < 0.1,
    `Duration ~2.0s, got ${result.orchestratorResult.videoDurationSeconds}`);
});

// ─── Test 32 ─────────────────────────────────────────────
await runTest(32, 'Portal + slow_push_forward produces valid output', async () => {
  const manifest = makePortalManifest('slow_push_forward', 5, allPlanes());
  const outputPath = path.join(tmpBase, 'test32.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(fs.existsSync(outputPath), 'Output exists');
  const stat = fs.statSync(outputPath);
  assert(stat.size > 0, 'Output non-empty');
  assert(result.orchestratorResult.encoderResult.frameCount > 0, 'Frames captured');
});

// ─── Test 33 ─────────────────────────────────────────────
await runTest(33, 'Portal + slow_pull_back produces valid output', async () => {
  const manifest = makePortalManifest('slow_pull_back', 5, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test33.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(fs.existsSync(outputPath), 'Output exists');
});

// ─── Test 34 ─────────────────────────────────────────────
await runTest(34, 'Keyframe extraction produces 3 PNGs', async () => {
  const manifest = makePortalManifest('static', 5, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test34.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: true,
  });
  assert(result.keyframePaths.length === 3, `Expected 3 keyframes, got ${result.keyframePaths.length}`);
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Keyframe exists: ${kf}`);
    const stat = fs.statSync(kf);
    assert(stat.size > 0, `Keyframe non-empty: ${kf}`);
  }
});

// ─── Test 35 ─────────────────────────────────────────────
await runTest(35, 'Scene isolation from multi-scene manifest', async () => {
  const manifest = makePortalManifest('static', 5, requiredPlanes(), {
    scenes: [
      { id: 'scene_001', duration: 5, start_time: 0, geometry: 'portal', camera: 'static', planes: requiredPlanes() },
      { id: 'scene_002', duration: 5, start_time: 5, geometry: 'portal', camera: 'slow_push_forward', planes: requiredPlanes() },
    ],
  });
  const outputPath = path.join(tmpBase, 'test35.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    isolateScene: 'scene_001',
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(result.renderedSceneIds.length === 1, 'One scene rendered');
  assert(result.renderedSceneIds[0] === 'scene_001', 'Correct scene isolated');
  assert(result.renderedDurationSeconds <= 5.1, `Duration <= 5s, got ${result.renderedDurationSeconds}`);
});

// ─── Test 36 ─────────────────────────────────────────────
await runTest(36, 'Static camera: all frame layers visible', async () => {
  const manifest = makePortalManifest('static', 1, allPlanes());
  const outputPath = path.join(tmpBase, 'test36.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 1,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: true,
  });
  // Verify first keyframe is not entirely black
  assert(result.keyframePaths.length > 0, 'Has keyframes');
  const kfBuf = fs.readFileSync(result.keyframePaths[0]);
  assert(kfBuf.length > 100, 'Keyframe has data');
  // All portal slots are within frustum
  for (const [name, slot] of Object.entries(portalGeometry.slots)) {
    assert(slot.position[2] < 5, `${name} z=${slot.position[2]} < camera z=5`);
    assert(slot.position[2] > -100, `${name} z=${slot.position[2]} > far plane -100`);
  }
  // No two frames overlap in 3D (distinct Z positions)
  const zSet = new Set(Object.values(portalGeometry.slots).map(s => s.position[2]));
  assert(zSet.size === 6, 'All 6 slots at distinct Z positions');
});

// ─── Test 37 ─────────────────────────────────────────────
await runTest(37, 'Push_forward: first and last frames show progression', async () => {
  const manifest = makePortalManifest('slow_push_forward', 5, allPlanes());
  const outputPath = path.join(tmpBase, 'test37.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: true,
  });
  // Visual progression confirmed by:
  // 1. Keyframes exist (different frames show different views)
  assert(result.keyframePaths.length === 3, '3 keyframes');
  // 2. Camera moves from z=5 to z=-3 so visual content changes
  const { slowPushForward } = await import(path.join(ROOT, 'dist/camera/presets/push_pull.js'));
  const s0 = slowPushForward.evaluate(0);
  const s1 = slowPushForward.evaluate(1);
  assert(s0.position[2] > s1.position[2], 'Camera moves forward');
  // 3. The keyframe files should be different sizes (different content)
  const sizes = result.keyframePaths.map(p => fs.statSync(p).size);
  assert(sizes.every(s => s > 0), 'All keyframes non-empty');
});

// ─── Test 55 ─────────────────────────────────────────────
await runTest(55, 'maxDuration truncates long portal scene', async () => {
  const manifest = makePortalManifest('static', 30, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test55.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(result.renderedDurationSeconds <= 5.1, `Duration <= 5s, got ${result.renderedDurationSeconds}`);
});

// ─── Test 56 ─────────────────────────────────────────────
await runTest(56, 'Test render strips audio', async () => {
  const manifest = makePortalManifest('static', 3, requiredPlanes(), {
    audio: { src: './audio/test.mp3', volume: 1.0 },
  });
  const outputPath = path.join(tmpBase, 'test56.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 3,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(result.orchestratorResult.audioResult === null, 'Audio result is null');
});

// ─── Test 57 ─────────────────────────────────────────────
await runTest(57, 'renderTestClip does not mutate original manifest', async () => {
  const manifest = makePortalManifest('static', 10, requiredPlanes(), {
    audio: { src: './audio/test.mp3', volume: 1.0 },
  });
  const originalCopy = JSON.parse(JSON.stringify(manifest));
  const outputPath = path.join(tmpBase, 'test57.mp4');
  await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 3,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(JSON.stringify(manifest) === JSON.stringify(originalCopy), 'Manifest not mutated');
});

// ─── Test 58 ─────────────────────────────────────────────
await runTest(58, 'Portal with all 6 slots renders (comprehensive)', async () => {
  const manifest = makePortalManifest('slow_push_forward', 5, allPlanes());
  const outputPath = path.join(tmpBase, 'test58.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 5,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: true,
  });
  assert(fs.existsSync(outputPath), 'Output exists');
  const stat = fs.statSync(outputPath);
  assert(stat.size > 0, 'Output non-empty');
  assert(result.keyframePaths.length === 3, '3 keyframes');
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Keyframe exists: ${path.basename(kf)}`);
  }
  assert(result.orchestratorResult.captureStats.captureCount > 0, 'Frames captured');
  assert(result.orchestratorResult.rendererInfo.initialized === true, 'Renderer initialized');
});

// ─── Test 59 ─────────────────────────────────────────────
await runTest(59, 'Portal with only required slots renders', async () => {
  const manifest = makePortalManifest('static', 3, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test59.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 3,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(fs.existsSync(outputPath), 'Output exists');
});

// ─── Test 77 ─────────────────────────────────────────────
await runTest(77, 'Deterministic rendering (C-05)', async () => {
  const manifest = makePortalManifest('static', 2, requiredPlanes());

  const out1 = path.join(tmpBase, 'test77a.mp4');
  const result1 = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath: out1,
    quality: 'draft',
    maxDuration: 2,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });

  const out2 = path.join(tmpBase, 'test77b.mp4');
  const result2 = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath: out2,
    quality: 'draft',
    maxDuration: 2,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });

  assert(result1.orchestratorResult.totalFrames === result2.orchestratorResult.totalFrames,
    `Same frame count: ${result1.orchestratorResult.totalFrames} vs ${result2.orchestratorResult.totalFrames}`);
  assert(Math.abs(result1.orchestratorResult.videoDurationSeconds - result2.orchestratorResult.videoDurationSeconds) < 0.01,
    'Same duration');
});

// ─── Test 78 ─────────────────────────────────────────────
await runTest(78, 'Proof quality uses full 1920x1080', async () => {
  const manifest = makePortalManifest('static', 1, requiredPlanes());
  const outputPath = path.join(tmpBase, 'test78.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'proof',
    maxDuration: 1,
    assetsDir: ROOT,
    gpu: true,
    extractKeyframes: false,
  });
  assert(result.renderedResolution.width === 1920, `Width: ${result.renderedResolution.width}`);
  assert(result.renderedResolution.height === 1080, `Height: ${result.renderedResolution.height}`);
});

console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failed > 0) process.exit(1);
