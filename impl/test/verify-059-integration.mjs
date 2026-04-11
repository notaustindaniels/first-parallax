#!/usr/bin/env node
// Integration tests for OBJ-059: Tests 8-11 (render baseline clips)
// These require Puppeteer + FFmpeg pipeline
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Build first
console.log('Building TypeScript...');
execSync('npx tsc', { cwd: ROOT, stdio: 'pipe' });

// Dynamic imports from dist
const { initRegistries } = await import(path.join(ROOT, 'dist/registry.js'));
const { renderTestClip, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));

// Initialize all registries
const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();

// Test fixture images
const stageDir = path.join(ROOT, 'test/fixtures/tuning/stage');
const tmpBase = '/private/tmp/claude/depthkit-059-integration';
fs.mkdirSync(tmpBase, { recursive: true });

function makeStageManifest(camera, duration, allSlots = false) {
  const planes = {
    backdrop: { src: path.join(stageDir, 'backdrop.png') },
    floor: { src: path.join(stageDir, 'floor.png') },
    subject: { src: path.join(stageDir, 'subject.png') },
  };
  if (allSlots) {
    planes.sky = { src: path.join(stageDir, 'sky.png') };
    planes.midground = { src: path.join(stageDir, 'midground.png') };
    planes.near_fg = { src: path.join(stageDir, 'near_fg.png') };
  }
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene1',
      duration,
      start_time: 0,
      geometry: 'stage',
      camera,
      planes,
    }],
  };
}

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
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg);
}

// ── Test 8: Render stage + static camera ──
await runTest(8, 'Render baseline test clip for stage + static camera', async () => {
  const outputPath = path.join(tmpBase, 'test8_static.mp4');
  const manifest = makeStageManifest('static', 5, false);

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

  // Step 7: Verify result
  assert(result.orchestratorResult.totalFrames === 5 * 24,
    `Expected 120 frames, got ${result.orchestratorResult.totalFrames}`);
  assert(result.renderedResolution.width === 640,
    `Expected width 640, got ${result.renderedResolution.width}`);
  assert(result.renderedResolution.height === 360,
    `Expected height 360, got ${result.renderedResolution.height}`);
  assert(result.quality === 'draft', `Expected quality draft, got ${result.quality}`);

  // Step 8: Output MP4 exists
  assert(fs.existsSync(result.orchestratorResult.outputPath),
    'Output MP4 does not exist');
  const stat = fs.statSync(result.orchestratorResult.outputPath);
  assert(stat.size > 0, 'Output MP4 is empty');

  // Step 9: 3 keyframe PNGs
  assert(result.keyframePaths.length === 3,
    `Expected 3 keyframes, got ${result.keyframePaths.length}`);
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Keyframe not found: ${kf}`);
  }
});

// ── Test 9: Render stage + slow_push_forward camera ──
await runTest(9, 'Render baseline test clip for stage + slow_push_forward camera', async () => {
  const outputPath = path.join(tmpBase, 'test9_push.mp4');
  const manifest = makeStageManifest('slow_push_forward', 10, true);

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
  const stat = fs.statSync(result.orchestratorResult.outputPath);
  assert(stat.size > 0, 'MP4 is empty');

  assert(result.keyframePaths.length === 3,
    `Expected 3 keyframes, got ${result.keyframePaths.length}`);
  for (const kf of result.keyframePaths) {
    assert(fs.existsSync(kf), `Keyframe not found: ${kf}`);
  }
});

// ── Test 10: Render stage + slow_pull_back camera ──
await runTest(10, 'Render baseline test clip for stage + slow_pull_back camera', async () => {
  const outputPath = path.join(tmpBase, 'test10_pull.mp4');
  const manifest = makeStageManifest('slow_pull_back', 10, false);

  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'review',
    maxDuration: 10,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });

  assert(result.orchestratorResult.totalFrames === 10 * 30,
    `Expected 300 frames, got ${result.orchestratorResult.totalFrames}`);

  assert(fs.existsSync(result.orchestratorResult.outputPath), 'MP4 not found');
  const stat = fs.statSync(result.orchestratorResult.outputPath);
  assert(stat.size > 0, 'MP4 is empty');
});

// ── Test 11: Render stage + gentle_float camera ──
await runTest(11, 'Render baseline test clip for stage + gentle_float camera', async () => {
  const outputPath = path.join(tmpBase, 'test11_float.mp4');
  const manifest = makeStageManifest('gentle_float', 15, true);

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

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
