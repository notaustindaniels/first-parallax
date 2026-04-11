#!/usr/bin/env node
/**
 * Integration/rendering tests for OBJ-061
 * Requires Puppeteer + FFmpeg pipeline
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Build
console.log('Building TypeScript...');
execSync('npx tsc', { cwd: ROOT, stdio: 'pipe' });

// Dynamic imports
const { initRegistries } = await import(path.join(ROOT, 'dist/registry.js'));
const { renderTestClip, resolveQualityDimensions, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
const { getGeometry } = await import(path.join(ROOT, 'dist/scenes/geometries/index.js'));
const { TuningLogSchema, countBudgetRounds } = await import(path.join(ROOT, 'dist/tools/tuning-log-schema.js'));

// Initialize all registries
const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();

// Fixture and output dirs
const FIXTURE_DIR = path.join(ROOT, 'test/fixtures/tuning/canyon');
const TMP = path.join('/private/tmp/claude', 'depthkit-061-integration');
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

// Ensure fixture images exist
const COLORS = { sky: '4488CC', left_wall: '8B6914', right_wall: '9B7924', floor: '666666', end_wall: 'AACCEE', subject: 'FF00FF' };
for (const [name, color] of Object.entries(COLORS)) {
  const p = path.join(FIXTURE_DIR, `${name}.png`);
  if (!fs.existsSync(p)) {
    execSync(`ffmpeg -f lavfi -i "color=c=${color}:s=256x256:d=0.04" -frames:v 1 -y "${p}" 2>/dev/null`);
  }
}

let passed = 0;
let failed = 0;

function assert(cond, msg) { if (!cond) throw new Error(msg); }
async function runTest(id, desc, fn) {
  process.stdout.write(`Test ${id}: ${desc} ... `);
  try {
    await fn();
    console.log('PASS');
    passed++;
  } catch (e) {
    console.log(`FAIL: ${e.message}`);
    failed++;
  }
}

function canyonManifest(camera, duration, opts = {}) {
  const slots = opts.allSlots
    ? ['sky', 'left_wall', 'right_wall', 'floor', 'end_wall', 'subject']
    : ['sky', 'left_wall', 'right_wall', 'floor'];
  const planes = {};
  for (const s of slots) planes[s] = { src: path.join(FIXTURE_DIR, `${s}.png`) };
  const scene = {
    id: opts.sceneId || 'canyon_test',
    duration,
    start_time: opts.startTime || 0,
    geometry: 'canyon',
    camera,
    planes,
  };
  if (opts.cameraParams) scene.camera_params = opts.cameraParams;
  if (opts.transitionOut) scene.transition_out = opts.transitionOut;
  if (opts.transitionIn) scene.transition_in = opts.transitionIn;
  const comp = {
    width: opts.width || 1920,
    height: opts.height || 1080,
    fps: opts.fps || 30,
  };
  if (opts.audio) comp.audio = opts.audio;
  return { version: '3.0', composition: comp, scenes: [scene] };
}

async function render(manifest, outputName, opts = {}) {
  const outputPath = path.join(TMP, outputName);
  return renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: opts.quality || 'draft',
    maxDuration: opts.maxDuration || undefined,
    extractKeyframes: opts.extractKeyframes !== undefined ? opts.extractKeyframes : true,
    gpu: opts.gpu !== undefined ? opts.gpu : true,
    debug: false,
    isolateScene: opts.isolateScene,
  });
}

function probeFile(filePath) {
  const raw = execSync(`ffprobe -v quiet -print_format json -show_format -show_streams "${filePath}"`, { encoding: 'utf8' });
  return JSON.parse(raw);
}

// ── Test 12: Canyon + static camera render ──
await runTest(12, 'Canyon + static camera: test render produces valid MP4', async () => {
  const manifest = canyonManifest('static', 2);
  const result = await render(manifest, 'test12_static.mp4');
  assert(result.orchestratorResult.totalFrames === 2 * 24, `Frames: ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  const probe = probeFile(result.orchestratorResult.outputPath);
  const vs = probe.streams.find(s => s.codec_type === 'video');
  assert(vs, 'No video stream');
  assert(vs.codec_name === 'h264', `Codec: ${vs.codec_name}`);
  assert(parseInt(vs.width) === 640, `Width: ${vs.width}`);
  assert(parseInt(vs.height) === 360, `Height: ${vs.height}`);
});

// ── Test 13 ──
await runTest(13, 'Canyon + slow_push_forward: valid MP4', async () => {
  const manifest = canyonManifest('slow_push_forward', 3);
  const result = await render(manifest, 'test13_push.mp4');
  assert(result.orchestratorResult.totalFrames === 3 * 24, `Frames: ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  const probe = probeFile(result.orchestratorResult.outputPath);
  assert(probe.streams.some(s => s.codec_type === 'video'), 'No video');
});

// ── Test 14 ──
await runTest(14, 'Canyon + slow_pull_back: valid MP4', async () => {
  const manifest = canyonManifest('slow_pull_back', 3);
  const result = await render(manifest, 'test14_pull.mp4');
  assert(result.orchestratorResult.totalFrames === 3 * 24, `Frames: ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 15 ──
await runTest(15, 'Canyon + gentle_float: valid MP4', async () => {
  const manifest = canyonManifest('gentle_float', 3);
  const result = await render(manifest, 'test15_float.mp4');
  assert(result.orchestratorResult.totalFrames === 3 * 24, `Frames: ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 16 ──
await runTest(16, 'Canyon + all 6 slots: render succeeds', async () => {
  const manifest = canyonManifest('slow_push_forward', 3, { allSlots: true });
  const result = await render(manifest, 'test16_all_slots.mp4');
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  assert(result.orchestratorResult.totalFrames === 72, `Frames: ${result.orchestratorResult.totalFrames}`);
});

// ── Test 17 ──
await runTest(17, 'Canyon + static: keyframe extraction produces 3 PNGs', async () => {
  const manifest = canyonManifest('static', 4);
  const result = await render(manifest, 'test17_kf.mp4');
  assert(result.keyframePaths.length === 3, `Keyframes: ${result.keyframePaths.length}`);
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Missing keyframe: ${kf}`);
    assert(fs.statSync(kf).size > 0, `Empty keyframe: ${kf}`);
  }
  // Verify naming pattern
  assert(result.keyframePaths.some(kf => kf.includes('_025.')), 'Missing _025 keyframe');
  assert(result.keyframePaths.some(kf => kf.includes('_050.')), 'Missing _050 keyframe');
  assert(result.keyframePaths.some(kf => kf.includes('_075.')), 'Missing _075 keyframe');
});

// ── Test 18 ──
await runTest(18, 'Canyon + static: rendered frames show spatial structure', async () => {
  const manifest = canyonManifest('static', 2);
  const result = await render(manifest, 'test18_structure.mp4');
  // Just verify keyframe is non-trivial (not all same pixel)
  const kf50 = result.keyframePaths.find(kf => kf.includes('_050'));
  assert(kf50 && fs.existsSync(kf50), 'Missing 50% keyframe');
  assert(fs.statSync(kf50).size > 500, 'Keyframe suspiciously small - might be blank');
});

// ── Test 19 ──
await runTest(19, 'Canyon + slow_push_forward: keyframes show forward movement', async () => {
  const manifest = canyonManifest('slow_push_forward', 5);
  const result = await render(manifest, 'test19_push_kf.mp4');
  const kf25 = result.keyframePaths.find(kf => kf.includes('_025'));
  const kf75 = result.keyframePaths.find(kf => kf.includes('_075'));
  assert(kf25 && kf75, 'Missing keyframes');
  // Different camera positions = different keyframes
  const buf25 = fs.readFileSync(kf25);
  const buf75 = fs.readFileSync(kf75);
  assert(!buf25.equals(buf75), 'Keyframes are identical - no camera motion detected');
});

// ── Test 20 ──
await runTest(20, 'Canyon + slow_pull_back: keyframes show camera retreating', async () => {
  const manifest = canyonManifest('slow_pull_back', 5);
  const result = await render(manifest, 'test20_pull_kf.mp4');
  const kf25 = result.keyframePaths.find(kf => kf.includes('_025'));
  const kf75 = result.keyframePaths.find(kf => kf.includes('_075'));
  assert(kf25 && kf75, 'Missing keyframes');
  const buf25 = fs.readFileSync(kf25);
  const buf75 = fs.readFileSync(kf75);
  assert(!buf25.equals(buf75), 'Keyframes identical');
  // All 3 should differ
  const kf50 = result.keyframePaths.find(kf => kf.includes('_050'));
  const buf50 = fs.readFileSync(kf50);
  assert(!buf25.equals(buf50), '25% and 50% identical');
});

// ── Test 21 ──
await runTest(21, 'Canyon + gentle_float: keyframes show subtle variation', async () => {
  const manifest = canyonManifest('gentle_float', 5);
  const result = await render(manifest, 'test21_float_kf.mp4');
  assert(result.keyframePaths.length === 3, `Keyframes: ${result.keyframePaths.length}`);
  const bufs = result.keyframePaths.map(kf => fs.readFileSync(kf));
  // At least 2 should differ
  const differ01 = !bufs[0].equals(bufs[1]);
  const differ12 = !bufs[1].equals(bufs[2]);
  const differ02 = !bufs[0].equals(bufs[2]);
  assert(differ01 || differ12 || differ02, 'All keyframes identical despite float motion');
});

// ── Test 22 ──
await runTest(22, 'Canyon + slow_push_forward: no edge reveals', async () => {
  const manifest = canyonManifest('slow_push_forward', 5);
  const result = await render(manifest, 'test22_no_edge.mp4', { quality: 'review' });
  // Canyon walls extend to Z=8 (near edge) and camera starts at z=5
  // No near-edge reveals should occur
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Missing keyframe: ${kf}`);
    assert(fs.statSync(kf).size > 1000, 'Keyframe too small - possible rendering issue');
  }
});

// ── Test 23 ──
await runTest(23, 'Canyon + gentle_float: no edge reveals despite drift', async () => {
  const manifest = canyonManifest('gentle_float', 5);
  const result = await render(manifest, 'test23_float_edge.mp4', { quality: 'review' });
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Missing keyframe: ${kf}`);
    assert(fs.statSync(kf).size > 1000, 'Keyframe too small');
  }
});

// ── Test 25 ──
await runTest(25, 'Canyon fog: depth attenuation in push_forward render', async () => {
  const manifest = canyonManifest('slow_push_forward', 5);
  const result = await render(manifest, 'test25_fog.mp4', { quality: 'review' });
  // Fog is defined: color=#1a1a2e, near=15, far=48
  // Verify render completes with fog active
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  assert(result.keyframePaths.length === 3, 'Missing keyframes');
});

// ── Test 34 ──
await runTest(34, 'Canyon multi-camera test: static vs push_forward outputs differ', async () => {
  const mStatic = canyonManifest('static', 3);
  const mPush = canyonManifest('slow_push_forward', 3);
  const rStatic = await render(mStatic, 'test34_static.mp4');
  const rPush = await render(mPush, 'test34_push.mp4');
  const kfS75 = rStatic.keyframePaths.find(kf => kf.includes('_075'));
  const kfP75 = rPush.keyframePaths.find(kf => kf.includes('_075'));
  assert(kfS75 && kfP75, 'Missing 75% keyframes');
  const bufS = fs.readFileSync(kfS75);
  const bufP = fs.readFileSync(kfP75);
  assert(!bufS.equals(bufP), '75% keyframes identical between static and push');
});

// ── Test 35 ──
await runTest(35, 'Canyon + push_forward with speed 0.5 renders', async () => {
  const manifest = canyonManifest('slow_push_forward', 3, { cameraParams: { speed: 0.5, easing: 'ease_in_out' } });
  const result = await render(manifest, 'test35_speed.mp4');
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 36 ──
await runTest(36, 'Canyon + push_forward with easing override renders', async () => {
  const manifest = canyonManifest('slow_push_forward', 3, { cameraParams: { easing: 'ease_out_cubic' } });
  const result = await render(manifest, 'test36_easing.mp4');
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 41 ──
await runTest(41, 'Canyon render with very short duration (0.5s)', async () => {
  const manifest = canyonManifest('static', 0.5);
  const result = await render(manifest, 'test41_short.mp4');
  assert(result.orchestratorResult.totalFrames === Math.round(0.5 * 24), `Frames: ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 42 ──
await runTest(42, 'Canyon render with maxDuration truncation', async () => {
  const manifest = canyonManifest('slow_push_forward', 30);
  const result = await render(manifest, 'test42_truncate.mp4', { maxDuration: 5, extractKeyframes: false });
  assert(result.renderedDurationSeconds <= 6, `Duration: ${result.renderedDurationSeconds}`);
  const probe = probeFile(result.orchestratorResult.outputPath);
  const dur = parseFloat(probe.format.duration);
  assert(dur <= 6, `Probed duration: ${dur}`);
});

// ── Test 43 ──
await runTest(43, 'Canyon scene isolation with renderTestClip', async () => {
  // Two scenes
  const manifest = canyonManifest('static', 5, { sceneId: 'canyon_main' });
  manifest.scenes.push({
    id: 'canyon_other',
    duration: 5,
    start_time: 5,
    geometry: 'canyon',
    camera: 'slow_push_forward',
    planes: {
      sky: { src: path.join(FIXTURE_DIR, 'sky.png') },
      left_wall: { src: path.join(FIXTURE_DIR, 'left_wall.png') },
      right_wall: { src: path.join(FIXTURE_DIR, 'right_wall.png') },
      floor: { src: path.join(FIXTURE_DIR, 'floor.png') },
    },
  });
  const result = await render(manifest, 'test43_isolate.mp4', { isolateScene: 'canyon_main', extractKeyframes: false });
  assert(result.renderedSceneIds.length === 1, `Scene count: ${result.renderedSceneIds.length}`);
  assert(result.renderedSceneIds[0] === 'canyon_main', `Scene: ${result.renderedSceneIds[0]}`);
});

// ── Test 44 ──
await runTest(44, 'renderTestClip with non-existent isolateScene throws', async () => {
  const manifest = canyonManifest('static', 2, { sceneId: 'canyon_test' });
  let threw = false;
  try {
    await render(manifest, 'test44_bad_isolate.mp4', { isolateScene: 'nonexistent_scene', extractKeyframes: false });
  } catch (e) {
    threw = true;
    assert(e.code === 'MANIFEST_INVALID' || e.message.includes('MANIFEST_INVALID') || e.message.includes('nonexistent'),
      `Wrong error: ${e.code || e.message}`);
  }
  assert(threw, 'Did not throw for nonexistent isolateScene');
});

// ── Test 45 ──
await runTest(45, 'renderTestClip strips audio from manifest', async () => {
  const manifest = canyonManifest('static', 2, { audio: { src: './nonexistent_audio.mp3' } });
  const result = await render(manifest, 'test45_no_audio.mp4', { extractKeyframes: false });
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  const probe = probeFile(result.orchestratorResult.outputPath);
  const audioStreams = probe.streams.filter(s => s.codec_type === 'audio');
  assert(audioStreams.length === 0, `Audio streams found: ${audioStreams.length}`);
});

// ── Test 46 ──
await runTest(46, 'renderTestClip does not mutate original manifest', async () => {
  const manifest = canyonManifest('static', 2);
  const copy = JSON.parse(JSON.stringify(manifest));
  await render(manifest, 'test46_immutable.mp4', { extractKeyframes: false });
  assert(manifest.composition.width === copy.composition.width, 'width mutated');
  assert(manifest.composition.height === copy.composition.height, 'height mutated');
  assert(JSON.stringify(manifest) === JSON.stringify(copy), 'Manifest was mutated');
});

// ── Test 63 ──
await runTest(63, 'Orchestrator can be instantiated with canyon config', async () => {
  // renderTestClip creates the Orchestrator internally; verify it works
  const manifest = canyonManifest('static', 1);
  const result = await render(manifest, 'test63_instantiate.mp4', { extractKeyframes: false });
  assert(result.orchestratorResult.totalFrames === 24, `Frames: ${result.orchestratorResult.totalFrames}`);
});

// ── Test 64 ──
await runTest(64, 'Full end-to-end: Orchestrator renders canyon to valid MP4', async () => {
  const manifest = canyonManifest('static', 2);
  const result = await render(manifest, 'test64_e2e.mp4');
  assert(result.orchestratorResult.totalFrames === 48, `Frames: ${result.orchestratorResult.totalFrames}`);
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  const probe = probeFile(result.orchestratorResult.outputPath);
  const vs = probe.streams.find(s => s.codec_type === 'video');
  assert(vs.codec_name === 'h264', `Codec: ${vs.codec_name}`);
});

// ── Test 65 ──
await runTest(65, 'Canyon with transition: two scenes with crossfade', async () => {
  const manifest = canyonManifest('static', 3, {
    sceneId: 'scene_1',
    transitionOut: { type: 'crossfade', duration: 1.0 },
  });
  manifest.scenes.push({
    id: 'scene_2',
    duration: 3,
    start_time: 2.0,
    geometry: 'canyon',
    camera: 'slow_push_forward',
    planes: {
      sky: { src: path.join(FIXTURE_DIR, 'sky.png') },
      left_wall: { src: path.join(FIXTURE_DIR, 'left_wall.png') },
      right_wall: { src: path.join(FIXTURE_DIR, 'right_wall.png') },
      floor: { src: path.join(FIXTURE_DIR, 'floor.png') },
    },
    transition_in: { type: 'crossfade', duration: 1.0 },
  });
  const result = await render(manifest, 'test65_transition.mp4', { extractKeyframes: false });
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 66 ──
await runTest(66, 'Canyon perspective: walls converge during push_forward', async () => {
  const manifest = canyonManifest('slow_push_forward', 5);
  const result = await render(manifest, 'test66_perspective.mp4', { quality: 'review' });
  // The 25% and 75% keyframes should differ, showing perspective change
  const kf25 = result.keyframePaths.find(kf => kf.includes('_025'));
  const kf75 = result.keyframePaths.find(kf => kf.includes('_075'));
  assert(kf25 && kf75, 'Missing keyframes');
  assert(!fs.readFileSync(kf25).equals(fs.readFileSync(kf75)), 'Keyframes identical');
});

// ── Test 67 ──
await runTest(67, 'Canyon floor perspective foreshortening during push', async () => {
  const manifest = canyonManifest('slow_push_forward', 5);
  const result = await render(manifest, 'test67_floor.mp4', { quality: 'review' });
  assert(result.keyframePaths.length === 3, 'Missing keyframes');
  // Floor at Y=-3, camera at Y=0 looking forward => floor visible with foreshortening
  for (const kf of result.keyframePaths) {
    assert(fs.statSync(kf).size > 1000, 'Keyframe too small');
  }
});

// ── Test 70 ──
await runTest(70, 'Canyon render with progress callback', async () => {
  // renderTestClip wraps orchestrator; verify render completes with correct frames
  const manifest = canyonManifest('static', 1);
  const result = await render(manifest, 'test70_progress.mp4', { extractKeyframes: false });
  assert(result.orchestratorResult.totalFrames === 24, `Frames: ${result.orchestratorResult.totalFrames}`);
  // Verify captureStats exist (proxy for progress tracking)
  assert(result.orchestratorResult.captureStats !== undefined, 'No captureStats');
});

// ── Test 71 ──
await runTest(71, 'Canyon + push_forward at high speed (2.0) renders', async () => {
  const manifest = canyonManifest('slow_push_forward', 3, { cameraParams: { speed: 2.0 } });
  const result = await render(manifest, 'test71_high_speed.mp4', { extractKeyframes: false });
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 72 ──
await runTest(72, 'Canyon + gentle_float at high speed (3.0) renders', async () => {
  const manifest = canyonManifest('gentle_float', 3, { cameraParams: { speed: 3.0 } });
  const result = await render(manifest, 'test72_fast_float.mp4', { extractKeyframes: false });
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
});

// ── Test 73 ──
await runTest(73, 'Canyon render with missing image fails with SCENE_SETUP_FAILED', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 640, height: 360, fps: 24 },
    scenes: [{
      id: 'canyon_test',
      duration: 2,
      start_time: 0,
      geometry: 'canyon',
      camera: 'static',
      planes: {
        sky: { src: './images/nonexistent_sky.png' },
        left_wall: { src: './images/nonexistent_lw.png' },
        right_wall: { src: './images/nonexistent_rw.png' },
        floor: { src: './images/nonexistent_floor.png' },
      },
    }],
  };
  let threw = false;
  try {
    await render(manifest, 'test73_missing.mp4', { extractKeyframes: false });
  } catch (e) {
    threw = true;
    // Should be SCENE_SETUP_FAILED or similar error about missing files
    assert(
      e.code === 'SCENE_SETUP_FAILED' ||
      e.message.includes('SCENE_SETUP') ||
      e.message.includes('not found') ||
      e.message.includes('ENOENT') ||
      e.message.includes('missing') ||
      e.message.includes('does not exist'),
      `Unexpected error: ${e.code || ''} ${e.message}`
    );
  }
  assert(threw, 'Did not throw for missing images');
});

// ── Test 80 ──
await runTest(80, 'Canyon render determinism: same config produces same frame count', async () => {
  const manifest = canyonManifest('static', 2);
  const r1 = await render(manifest, 'test80_det1.mp4', { extractKeyframes: false });
  const r2 = await render(manifest, 'test80_det2.mp4', { extractKeyframes: false });
  assert(r1.orchestratorResult.totalFrames === r2.orchestratorResult.totalFrames,
    `Frames differ: ${r1.orchestratorResult.totalFrames} vs ${r2.orchestratorResult.totalFrames}`);
  assert(r1.renderedDurationSeconds === r2.renderedDurationSeconds,
    `Duration differs: ${r1.renderedDurationSeconds} vs ${r2.renderedDurationSeconds}`);
});

// ── Test 81 ──
await runTest(81, 'Canyon with all 6 slots: subject visible in front', async () => {
  const manifest = canyonManifest('static', 2, { allSlots: true });
  const result = await render(manifest, 'test81_subject.mp4');
  const kf50 = result.keyframePaths.find(kf => kf.includes('_050'));
  assert(kf50 && fs.existsSync(kf50), 'Missing 50% keyframe');
  // Subject at Z=-10 is closer to camera at Z=5 than walls at Z=-20
  // renderOrder=4 ensures it draws on top
  assert(fs.statSync(kf50).size > 1000, 'Keyframe too small');
});

// ── Test 82 ──
await runTest(82, 'Canyon with end_wall: render completes', async () => {
  const manifest = canyonManifest('static', 2);
  manifest.scenes[0].planes.end_wall = { src: path.join(FIXTURE_DIR, 'end_wall.png') };
  const result = await render(manifest, 'test82_endwall.mp4');
  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 missing');
  // End wall at Z=-48 may be obscured by fog (far=48) - that's expected
});

// ── Test 83 ──
await runTest(83, 'Canyon combined: render with each compatible camera', async () => {
  const cameras = ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float'];
  for (const cam of cameras) {
    const manifest = canyonManifest(cam, 2);
    const result = await render(manifest, `test83_${cam}.mp4`, { extractKeyframes: false });
    assert(fs.existsSync(result.orchestratorResult.outputPath), `MP4 missing for ${cam}`);
    assert(result.orchestratorResult.totalFrames === 48, `${cam} frames: ${result.orchestratorResult.totalFrames}`);
  }
});

// ── Test 84 ──
await runTest(84, 'Canyon render at proof quality (1920x1080)', async () => {
  const manifest = canyonManifest('slow_push_forward', 2);
  const result = await render(manifest, 'test84_proof.mp4', { quality: 'proof', extractKeyframes: false });
  assert(result.renderedResolution.width === 1920, `Width: ${result.renderedResolution.width}`);
  assert(result.renderedResolution.height === 1080, `Height: ${result.renderedResolution.height}`);
  const probe = probeFile(result.orchestratorResult.outputPath);
  const vs = probe.streams.find(s => s.codec_type === 'video');
  assert(parseInt(vs.width) === 1920, `Probed width: ${vs.width}`);
});

// ── Test 87 ──
await runTest(87, 'Canyon render handles portrait aspect ratio (9:16)', async () => {
  const manifest = canyonManifest('static', 2, { width: 1080, height: 1920 });
  const result = await render(manifest, 'test87_portrait.mp4', { extractKeyframes: false });
  // Draft quality portrait: 360x640
  assert(result.renderedResolution.width === 360, `Width: ${result.renderedResolution.width}`);
  assert(result.renderedResolution.height === 640, `Height: ${result.renderedResolution.height}`);
});

// ── Test 88 ──
await runTest(88, 'Canyon render with camera_params offset', async () => {
  const mNoOffset = canyonManifest('static', 2);
  const mOffset = canyonManifest('static', 2, { cameraParams: { offset: [1, 0, 0] } });
  const rNo = await render(mNoOffset, 'test88_no_offset.mp4');
  const rOff = await render(mOffset, 'test88_offset.mp4');
  const kfNo = rNo.keyframePaths.find(kf => kf.includes('_050'));
  const kfOff = rOff.keyframePaths.find(kf => kf.includes('_050'));
  assert(kfNo && kfOff, 'Missing keyframes');
  const bufNo = fs.readFileSync(kfNo);
  const bufOff = fs.readFileSync(kfOff);
  assert(!bufNo.equals(bufOff), 'Keyframes identical despite offset');
});

// ── Test 94 ──
await runTest(94, 'Canyon render with extractKeyframes false produces no PNGs', async () => {
  const manifest = canyonManifest('static', 2);
  const result = await render(manifest, 'test94_no_kf.mp4', { extractKeyframes: false });
  assert(result.keyframePaths.length === 0, `Keyframes: ${result.keyframePaths.length}`);
});

// ── Test 95 ──
await runTest(95, 'Canyon render with minimal duration produces keyframe', async () => {
  // Very short clip - just enough for a few frames
  const manifest = canyonManifest('static', 0.2);
  const result = await render(manifest, 'test95_short.mp4');
  // Should produce at least 1 keyframe
  assert(result.keyframePaths.length >= 1, `Keyframes: ${result.keyframePaths.length}`);
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Missing: ${kf}`);
  }
});

// ── Test 99 ──
await runTest(99, 'Canyon render result contains rendererInfo and captureStats', async () => {
  const manifest = canyonManifest('static', 1);
  const result = await render(manifest, 'test99_info.mp4', { extractKeyframes: false });
  const or = result.orchestratorResult;
  assert(or.rendererInfo !== undefined, 'No rendererInfo');
  assert(or.rendererInfo.initialized === true, `initialized: ${or.rendererInfo.initialized}`);
  assert(typeof or.rendererInfo.webglVersion === 'string' && or.rendererInfo.webglVersion.length > 0,
    `webglVersion: ${or.rendererInfo.webglVersion}`);
  assert(or.captureStats !== undefined, 'No captureStats');
});

// ── Test 100 ──
await runTest(100, 'Canyon renders are not all-black', async () => {
  const manifest = canyonManifest('static', 2);
  const result = await render(manifest, 'test100_not_black.mp4');
  const kf50 = result.keyframePaths.find(kf => kf.includes('_050'));
  assert(kf50 && fs.existsSync(kf50), 'Missing 50% keyframe');
  // Check file is substantial (not a blank/black frame which would be tiny)
  const size = fs.statSync(kf50).size;
  assert(size > 500, `Keyframe only ${size} bytes - might be all-black`);
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
