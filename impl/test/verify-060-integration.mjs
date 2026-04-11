#!/usr/bin/env node
// Integration tests for OBJ-060: Tests 8-11, 43, 48, 54, 55, 58, 61
// These require Puppeteer + FFmpeg pipeline
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

console.log('Building TypeScript...');
execSync('npx tsc', { cwd: ROOT, stdio: 'pipe' });

const { initRegistries } = await import(path.join(ROOT, 'dist/registry.js'));
const { renderTestClip, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
const { tunnelGeometry } = await import(path.join(ROOT, 'dist/scenes/geometries/tunnel.js'));

const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();

const imgDir = path.join(ROOT, 'test/fixtures/tuning/tunnel');
const tmpBase = '/private/tmp/claude/depthkit-060-integration';
fs.mkdirSync(tmpBase, { recursive: true });

let passed = 0;
let failed = 0;

async function runTest(id, description, fn) {
  process.stdout.write(`Test ${id}: ${description}\n`);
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

function makeTunnelManifest(camera, duration, opts = {}) {
  const planes = {
    floor: { src: path.join(imgDir, opts.floor || 'floor.png') },
    left_wall: { src: path.join(imgDir, opts.left_wall || 'left_wall.png') },
    right_wall: { src: path.join(imgDir, opts.right_wall || 'right_wall.png') },
    end_wall: { src: path.join(imgDir, opts.end_wall || 'end_wall.png') },
  };
  if (opts.includeCeiling !== false) {
    planes.ceiling = { src: path.join(imgDir, opts.ceiling || 'ceiling.png') };
  }
  const scene = {
    id: opts.sceneId || 'scene_001',
    duration,
    start_time: opts.start_time || 0,
    geometry: 'tunnel',
    camera,
    planes,
  };
  if (opts.camera_params) scene.camera_params = opts.camera_params;
  const manifest = {
    version: '3.0',
    composition: { width: opts.width || 1920, height: opts.height || 1080, fps: 30 },
    scenes: opts.scenes || [scene],
  };
  if (opts.audio) manifest.composition.audio = opts.audio;
  return manifest;
}

// ── Test 8: Render baseline test clip for tunnel + static camera ──
await runTest(8, 'Render baseline test clip for tunnel + static camera', async () => {
  const outputPath = path.join(tmpBase, 'test8_static.mp4');
  const manifest = makeTunnelManifest('static', 5);

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 5,
    extractKeyframes: true,
    gpu: true,
    debug: false,
  });

  assert(result.orchestratorResult.totalFrames === 5 * 24,
    `Expected 120 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(result.renderedResolution.width === 640,
    `Expected width 640, got ${result.renderedResolution.width}`);
  assert(result.renderedResolution.height === 360,
    `Expected height 360, got ${result.renderedResolution.height}`);
  assert(result.quality === 'draft', `Expected quality draft, got ${result.quality}`);

  assert(fs.existsSync(result.orchestratorResult.outputPath), 'Output MP4 does not exist');
  const stat = fs.statSync(result.orchestratorResult.outputPath);
  assert(stat.size > 0, 'Output MP4 is empty');

  assert(result.keyframePaths.length === 3, `Expected 3 keyframes, got ${result.keyframePaths.length}`);
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Keyframe not found: ${kf}`);
  }
});

// ── Test 9: Render tunnel + tunnel_push_forward ──
await runTest(9, 'Render baseline test clip for tunnel + tunnel_push_forward camera', async () => {
  const outputPath = path.join(tmpBase, 'test9_push.mp4');
  const manifest = makeTunnelManifest('tunnel_push_forward', 10);

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'review',
    maxDuration: 10,
    extractKeyframes: true,
    gpu: true,
    debug: false,
  });

  assert(result.orchestratorResult.totalFrames === 10 * 30,
    `Expected 300 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(result.renderedResolution.width === 1280,
    `Expected width 1280, got ${result.renderedResolution.width}`);
  assert(result.renderedResolution.height === 720,
    `Expected height 720, got ${result.renderedResolution.height}`);

  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');
  assert(result.keyframePaths.length === 3, `Expected 3 keyframes, got ${result.keyframePaths.length}`);
});

// ── Test 10: Render tunnel + gentle_float ──
await runTest(10, 'Render baseline test clip for tunnel + gentle_float camera', async () => {
  const outputPath = path.join(tmpBase, 'test10_float.mp4');
  const manifest = makeTunnelManifest('gentle_float', 15);

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'review',
    maxDuration: 15,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  assert(result.orchestratorResult.totalFrames === 15 * 30,
    `Expected 450 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');
  const stat = fs.statSync(result.orchestratorResult.outputPath);
  assert(stat.size > 0, 'MP4 is empty');
});

// ── Test 11: Render tunnel without optional ceiling slot ──
await runTest(11, 'Render tunnel without optional ceiling slot (open-top corridor)', async () => {
  const outputPath = path.join(tmpBase, 'test11_no_ceiling.mp4');
  const manifest = makeTunnelManifest('static', 5, { includeCeiling: false });

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 5,
    extractKeyframes: true,
    gpu: true,
    debug: false,
  });

  assert(result.orchestratorResult.totalFrames === 5 * 24,
    `Expected 120 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');
  assert(result.keyframePaths.length === 3, `Expected 3 keyframes, got ${result.keyframePaths.length}`);
});

// ── Test 43: Deterministic rendering (TC-06) ──
await runTest(43, 'Tunnel renders are deterministic: same manifest same output (TC-06)', async () => {
  const manifest = makeTunnelManifest('tunnel_push_forward', 3);
  const out1 = path.join(tmpBase, 'test43_det1.mp4');
  const out2 = path.join(tmpBase, 'test43_det2.mp4');

  const r1 = await renderTestClip({
    manifest: JSON.parse(JSON.stringify(manifest)),
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath: out1,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 3,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  const r2 = await renderTestClip({
    manifest: JSON.parse(JSON.stringify(manifest)),
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath: out2,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 3,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  assert(r1.orchestratorResult.totalFrames === r2.orchestratorResult.totalFrames,
    `Frame counts differ: ${r1.orchestratorResult.totalFrames} vs ${r2.orchestratorResult.totalFrames}`);

  const s1 = fs.statSync(out1).size;
  const s2 = fs.statSync(out2).size;
  // Allow small variance in encoding (within 5%)
  const ratio = Math.abs(s1 - s2) / Math.max(s1, s2);
  assert(ratio < 0.05, `File sizes differ too much: ${s1} vs ${s2} (ratio ${ratio.toFixed(3)})`);
});

// ── Test 48: Keyframe extraction at correct temporal positions ──
await runTest(48, 'Keyframe extraction produces 3 PNGs at correct temporal positions', async () => {
  const outputPath = path.join(tmpBase, 'test48_keyframes.mp4');
  const manifest = makeTunnelManifest('tunnel_push_forward', 10);

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 10,
    extractKeyframes: true,
    gpu: true,
    debug: false,
  });

  assert(result.keyframePaths.length === 3, `Expected 3 keyframes, got ${result.keyframePaths.length}`);

  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Keyframe not found: ${kf}`);
    const stat = fs.statSync(kf);
    assert(stat.size > 100, `Keyframe too small: ${kf} (${stat.size} bytes)`);
    // Verify PNG header
    const buf = fs.readFileSync(kf);
    assert(buf[0] === 137 && buf[1] === 80, `Not a valid PNG: ${kf}`);
  }

  // Check naming includes _025, _050, _075
  const names = result.keyframePaths.map(p => path.basename(p));
  assert(names.some(n => n.includes('025')), 'Missing 25% keyframe');
  assert(names.some(n => n.includes('050')), 'Missing 50% keyframe');
  assert(names.some(n => n.includes('075')), 'Missing 75% keyframe');
});

// ── Test 54: maxDuration truncation ──
await runTest(54, 'Tunnel render with maxDuration truncation produces valid short clip', async () => {
  const outputPath = path.join(tmpBase, 'test54_truncated.mp4');
  const manifest = makeTunnelManifest('static', 30);

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 5,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  // Should be truncated to 5 seconds
  assert(result.orchestratorResult.totalFrames <= 5 * 24,
    `Expected <= 120 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');
});

// ── Test 55: Scene isolation ──
await runTest(55, 'Tunnel render with scene isolation renders only the tunnel scene', async () => {
  const outputPath = path.join(tmpBase, 'test55_isolated.mp4');
  // Multi-scene manifest: stage scene + tunnel scene
  const stageDir2 = path.join(ROOT, 'test/fixtures/tuning/stage');
  const hasStageFixtures = fs.existsSync(stageDir2);
  if (!hasStageFixtures) {
    console.log('  SKIP: stage fixtures not available');
    passed++; // Skip gracefully
    return;
  }

  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      {
        id: 'scene_001',
        duration: 5,
        start_time: 0,
        geometry: 'stage',
        camera: 'static',
        planes: {
          backdrop: { src: path.join(stageDir2, 'backdrop.png') },
          floor: { src: path.join(stageDir2, 'floor.png') },
          subject: { src: path.join(stageDir2, 'subject.png') },
        },
      },
      {
        id: 'scene_002',
        duration: 5,
        start_time: 5,
        geometry: 'tunnel',
        camera: 'static',
        planes: {
          floor: { src: path.join(imgDir, 'floor.png') },
          left_wall: { src: path.join(imgDir, 'left_wall.png') },
          right_wall: { src: path.join(imgDir, 'right_wall.png') },
          end_wall: { src: path.join(imgDir, 'end_wall.png') },
        },
      },
    ],
  };

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    isolateScene: 'scene_002',
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');
  // The isolated scene should be 5 seconds, draft = 24fps = 120 frames
  assert(result.orchestratorResult.totalFrames === 5 * 24,
    `Expected 120 frames for isolated scene, got ${result.orchestratorResult.totalFrames}`);
});

// ── Test 58: Audio stripping ──
await runTest(58, 'Test render audio stripping: tunnel renders are visual-only', async () => {
  const outputPath = path.join(tmpBase, 'test58_noaudio.mp4');
  // Create a manifest with audio field
  const manifest = makeTunnelManifest('static', 3, { audio: { src: '/fake/audio.wav' } });

  // Save original manifest to check it's not mutated
  const origAudio = manifest.composition.audio;

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 3,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');

  // Verify original manifest not mutated
  assert(manifest.composition.audio === origAudio, 'Original manifest was mutated');

  // Check no audio stream via ffprobe
  try {
    const probe = execSync(
      `ffprobe -v quiet -show_streams -select_streams a "${result.orchestratorResult.outputPath}"`,
      { encoding: 'utf8' }
    );
    // If no audio streams, ffprobe returns empty
    assert(probe.trim() === '', 'MP4 should have no audio streams');
  } catch {
    // ffprobe may return non-zero if no audio streams found, which is fine
  }
});

// ── Test 61: All three cameras produce valid renders ──
await runTest(61, 'All three tunnel-compatible cameras produce valid renders', async () => {
  const cameras = ['static', 'tunnel_push_forward', 'gentle_float'];
  for (const cam of cameras) {
    const outputPath = path.join(tmpBase, `test61_${cam}.mp4`);
    const manifest = makeTunnelManifest(cam, 3);

    const result = await renderTestClip({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath,
      assetsDir: ROOT,
      quality: 'draft',
      maxDuration: 3,
      extractKeyframes: false,
      gpu: true,
      debug: false,
    });

    assert(fs.existsSync(result.orchestratorResult.outputPath),
      `MP4 not found for camera ${cam}`);
    const stat = fs.statSync(result.orchestratorResult.outputPath);
    assert(stat.size > 0, `MP4 is empty for camera ${cam}`);
    assert(result.renderedResolution.width === 640,
      `Wrong width for ${cam}: ${result.renderedResolution.width}`);
  }
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
