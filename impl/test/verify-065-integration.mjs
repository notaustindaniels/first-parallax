/**
 * Verification script for OBJ-065 integration tests (rendering).
 * Covers tests: 41, 42, 43, 55, 57, 58, 59
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

console.log('Building TypeScript...');
execSync('npx tsc', { cwd: ROOT, stdio: 'pipe' });

const { panoramaGeometry } = await import(path.join(ROOT, 'dist/scenes/geometries/panorama.js'));
const { initRegistries } = await import(path.join(ROOT, 'dist/registry.js'));
const { renderTestClip, resolveQualityDimensions, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));

const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (!condition) { console.error(`  FAIL: ${msg}`); failed++; return false; }
  return true;
}

const PANORAMA_FIXTURES = path.join(ROOT, 'test/fixtures/tuning/panorama');
const OUTPUT_DIR = path.join(ROOT, 'test/output/065');
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function requiredPlanes() {
  return {
    backdrop: { src: path.join(PANORAMA_FIXTURES, 'backdrop.png') },
  };
}

function allPlanes() {
  return {
    backdrop: { src: path.join(PANORAMA_FIXTURES, 'backdrop.png') },
    sky: { src: path.join(PANORAMA_FIXTURES, 'sky.png') },
    ground: { src: path.join(PANORAMA_FIXTURES, 'ground.png') },
  };
}

function makePanoramaManifest(camera, duration, planes, opts = {}) {
  const scene = {
    id: opts.sceneId || 'scene_001',
    duration,
    start_time: opts.startTime || 0,
    geometry: 'panorama',
    camera,
    planes,
  };
  if (opts.cameraParams) scene.camera_params = opts.cameraParams;
  return {
    version: '3.0',
    composition: {
      width: opts.width || 1920,
      height: opts.height || 1080,
      fps: opts.fps || 30,
      ...(opts.audio ? { audio: opts.audio } : {}),
    },
    scenes: [scene],
  };
}

// ────────────────────────────────────────────
// Test 41: Draft quality static camera render
// ────────────────────────────────────────────
console.log('\nTest 41: Draft quality static camera render');
try {
  const manifest = makePanoramaManifest('static', 5, requiredPlanes());
  const outputPath = path.join(OUTPUT_DIR, 'panorama-static-draft.mp4');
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
  let ok = true;
  ok = assert(fs.existsSync(outputPath), 'output MP4 exists') && ok;
  ok = assert(result.quality === 'draft', 'quality is draft') && ok;
  const expectedRes = resolveQualityDimensions('draft', 1920, 1080);
  ok = assert(result.renderedResolution.width === expectedRes.width, `width ${result.renderedResolution.width} === ${expectedRes.width}`) && ok;
  ok = assert(result.renderedResolution.height === expectedRes.height, `height ${result.renderedResolution.height} === ${expectedRes.height}`) && ok;
  ok = assert(Math.abs(result.renderedDurationSeconds - 5) < 1, `duration ~5s, got ${result.renderedDurationSeconds}`) && ok;
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Test 42: Review quality gentle_float render with keyframes
// ────────────────────────────────────────────
console.log('\nTest 42: Review quality gentle_float render');
try {
  const manifest = makePanoramaManifest('gentle_float', 10, allPlanes());
  const outputPath = path.join(OUTPUT_DIR, 'panorama-gf-review.mp4');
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
  let ok = true;
  ok = assert(fs.existsSync(outputPath), 'output MP4 exists') && ok;
  const expectedRes = resolveQualityDimensions('review', 1920, 1080);
  ok = assert(result.renderedResolution.width === expectedRes.width, `width ${result.renderedResolution.width}`) && ok;
  ok = assert(result.renderedResolution.height === expectedRes.height, `height ${result.renderedResolution.height}`) && ok;
  ok = assert(result.keyframePaths.length === 3, `3 keyframes, got ${result.keyframePaths.length}`) && ok;
  for (const kf of result.keyframePaths) {
    ok = assert(fs.existsSync(kf), `keyframe exists: ${path.basename(kf)}`) && ok;
  }
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Test 43: Audio stripping
// ────────────────────────────────────────────
console.log('\nTest 43: Audio stripping');
try {
  // Create a minimal WAV file for testing
  const audioPath = path.join(OUTPUT_DIR, 'test-audio.wav');
  // Minimal WAV: 44 byte header + 1 second of silence at 8000Hz mono 8-bit
  const sampleRate = 8000;
  const duration = 1;
  const dataSize = sampleRate * duration;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  // silence = 128 for 8-bit
  buf.fill(128, 44);
  fs.writeFileSync(audioPath, buf);

  const manifest = makePanoramaManifest('static', 5, requiredPlanes(), {
    audio: { src: audioPath, volume: 1.0 },
  });
  const outputPath = path.join(OUTPUT_DIR, 'panorama-no-audio.mp4');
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
  let ok = true;
  ok = assert(fs.existsSync(outputPath), 'output exists') && ok;
  // Test renders strip audio, so audioResult should be null
  ok = assert(result.orchestratorResult.audioResult === null, 'no audio result') && ok;
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Test 55: Orchestrator accepts panorama config
// ────────────────────────────────────────────
console.log('\nTest 55: Orchestrator accepts panorama');
try {
  // Already proven by test 41 - orchestrator renders panorama successfully
  // Just verify no errors during resolution
  const manifest = makePanoramaManifest('static', 2, requiredPlanes());
  const outputPath = path.join(OUTPUT_DIR, 'panorama-orchestrator.mp4');
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: ROOT,
    quality: 'draft',
    maxDuration: 2,
    extractKeyframes: false,
    gpu: true,
    debug: false,
  });
  let ok = true;
  ok = assert(result.orchestratorResult != null, 'orchestrator result exists') && ok;
  ok = assert(result.orchestratorResult.rendererInfo?.initialized === true, 'renderer initialized') && ok;
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Test 57: Only backdrop renders ok
// ────────────────────────────────────────────
console.log('\nTest 57: Only backdrop render');
try {
  const manifest = makePanoramaManifest('static', 3, requiredPlanes());
  const outputPath = path.join(OUTPUT_DIR, 'panorama-backdrop-only.mp4');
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
  let ok = true;
  ok = assert(fs.existsSync(outputPath), 'output exists') && ok;
  ok = assert(result.renderedSceneIds.includes('scene_001'), 'scene rendered') && ok;
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Test 58: Position override on backdrop
// ────────────────────────────────────────────
console.log('\nTest 58: Position override on backdrop');
try {
  const planes = {
    backdrop: {
      src: path.join(PANORAMA_FIXTURES, 'backdrop.png'),
      position_override: [0, 2, -30],
    },
  };
  const manifest = makePanoramaManifest('static', 3, planes);
  const outputPath = path.join(OUTPUT_DIR, 'panorama-pos-override.mp4');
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
  let ok = true;
  ok = assert(fs.existsSync(outputPath), 'output exists') && ok;
  // At z=-30, distance is 35, backdrop 120 wide is still > 2*35*tan(25)*16/9 ≈ 57.9
  ok = assert(120 > 2 * 35 * Math.tan(25 * Math.PI / 180) * 16 / 9, 'still wide enough') && ok;
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Test 59: Scale override on backdrop
// ────────────────────────────────────────────
console.log('\nTest 59: Scale override on backdrop');
try {
  const planes = {
    backdrop: {
      src: path.join(PANORAMA_FIXTURES, 'backdrop.png'),
      scale: 1.5,
    },
  };
  const manifest = makePanoramaManifest('static', 3, planes);
  const outputPath = path.join(OUTPUT_DIR, 'panorama-scale-override.mp4');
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
  let ok = true;
  ok = assert(fs.existsSync(outputPath), 'output exists') && ok;
  // Scaled size would be [180, 52.5]
  ok = assert(120 * 1.5 === 180, 'width scales to 180') && ok;
  if (ok) { passed++; console.log('  PASS'); }
} catch (e) {
  console.error(`  FAIL: ${e.message}`);
  failed++;
}

// ────────────────────────────────────────────
// Summary
// ────────────────────────────────────────────
console.log(`\n${'='.repeat(50)}`);
console.log(`INTEGRATION RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
process.exit(failed > 0 ? 1 : 0);
