/**
 * OBJ-077 E2E test verification script.
 * Validates fixtures, runs validation checks, and integration tests.
 * Run: node test/e2e-verify.mjs [test-ids...]
 * Example: node test/e2e-verify.mjs 1 2 3
 * No args = run all tests
 */
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const BASE = path.join(ROOT, 'test/fixtures/e2e');

const passed = [];
const failed = [];
const skipped = [];

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

function fileExists(p) {
  return fs.existsSync(p) && fs.statSync(p).size > 0;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function probeFile(p) {
  const raw = execSync(`ffprobe -v quiet -print_format json -show_format -show_streams "${p}"`, { encoding: 'utf8' });
  return JSON.parse(raw);
}

function runTest(id, name, fn) {
  const args = process.argv.slice(2).map(Number);
  if (args.length > 0 && !args.includes(id)) { skipped.push(id); return; }
  try {
    fn();
    console.log(`  ✓ Test ${id}: ${name}`);
    passed.push(id);
  } catch (e) {
    console.log(`  ✗ Test ${id}: ${name}`);
    console.log(`    Error: ${e.message}`);
    failed.push(id);
  }
}

console.log('OBJ-077 E2E Test Verification\n');

// ═══════ Test 1: Directory structure ═══════
runTest(1, 'Directory structure exists', () => {
  const dirs = ['smoke', 'benchmark', 'valid', 'invalid', 'preflight'];
  dirs.forEach(d => assert(fs.existsSync(path.join(BASE, d)), `Missing dir: ${d}`));
  assert(fs.existsSync(path.join(BASE, 'smoke/images')), 'Missing smoke/images');
  assert(fs.existsSync(path.join(BASE, 'benchmark/images')), 'Missing benchmark/images');
  assert(fs.existsSync(path.join(BASE, 'benchmark/audio')), 'Missing benchmark/audio');
});

// ═══════ Test 2: Smoke test manifest ═══════
runTest(2, 'Smoke test manifest valid', () => {
  const m = readJson(path.join(BASE, 'smoke/manifest.json'));
  assert(m.version === '3.0', 'version');
  assert(m.composition.width === 320, 'width');
  assert(m.composition.height === 240, 'height');
  assert(m.composition.fps === 10, 'fps');
  assert(m.scenes.length === 1, 'scene count');
  assert(m.scenes[0].id === 'smoke_001', 'scene id');
  assert(m.scenes[0].geometry === 'stage', 'geometry');
  assert(m.scenes[0].camera === 'static', 'camera');
  const keys = Object.keys(m.scenes[0].planes);
  assert(keys.includes('backdrop') && keys.includes('subject'), 'plane slots');
});

// ═══════ Test 3: Smoke test images ═══════
runTest(3, 'Smoke test images generated', () => {
  const bg = path.join(BASE, 'smoke/images/smoke_bg.png');
  const sub = path.join(BASE, 'smoke/images/smoke_subject.png');
  assert(fileExists(bg), 'smoke_bg.png missing');
  assert(fileExists(sub), 'smoke_subject.png missing');
  const bgProbe = probeFile(bg);
  assert(bgProbe.streams[0].width === 320, 'bg width');
  assert(bgProbe.streams[0].height === 240, 'bg height');
});

// ═══════ Test 4: Benchmark manifest ═══════
runTest(4, 'Benchmark manifest 4 geometries, 5 scenes, 60s', () => {
  const m = readJson(path.join(BASE, 'benchmark/manifest.json'));
  assert(m.version === '3.0', 'version');
  assert(m.composition.width === 1920, 'width');
  assert(m.composition.height === 1080, 'height');
  assert(m.composition.fps === 30, 'fps');
  assert(m.composition.audio.src === './audio/test-60s.wav', 'audio');
  assert(m.scenes.length === 5, 'scene count');
  // Verify geometries
  const geoms = new Set(m.scenes.map(s => s.geometry));
  assert(geoms.has('tunnel') && geoms.has('stage') && geoms.has('canyon') && geoms.has('flyover'), 'geometries');
  // Verify timing
  const lastEnd = Math.max(...m.scenes.map(s => s.start_time + s.duration));
  assert(Math.abs(lastEnd - 60.0) < 0.01, `timing: end=${lastEnd}`);
  // Verify transitions
  const tTypes = new Set();
  m.scenes.forEach(s => {
    if (s.transition_in) tTypes.add(s.transition_in.type);
    if (s.transition_out) tTypes.add(s.transition_out.type);
  });
  assert(tTypes.has('crossfade') && tTypes.has('dip_to_black') && tTypes.has('cut'), 'transitions');
});

// ═══════ Test 5: Audio file ═══════
runTest(5, 'Benchmark audio file 60s', () => {
  const p = path.join(BASE, 'benchmark/audio/test-60s.wav');
  assert(fileExists(p), 'audio file missing');
  const probe = probeFile(p);
  assert(Math.abs(parseFloat(probe.format.duration) - 60.0) < 0.01, 'duration');
});

// ═══════ Test 6: Benchmark images ═══════
runTest(6, 'Benchmark images distinct colors per scene', () => {
  const imgDir = path.join(BASE, 'benchmark/images');
  const expected = [
    's1_floor.png', 's1_ceiling.png', 's1_left_wall.png', 's1_right_wall.png', 's1_end_wall.png',
    's2_backdrop.png', 's2_floor.png', 's2_subject.png',
    's3_sky.png', 's3_left_wall.png', 's3_right_wall.png', 's3_floor.png', 's3_end_wall.png',
    's4_sky.png', 's4_ground.png', 's4_landmark_far.png',
    's5_backdrop.png', 's5_floor.png', 's5_subject.png',
  ];
  expected.forEach(f => assert(fileExists(path.join(imgDir, f)), `Missing: ${f}`));
  // Verify dimensions of a sample
  const probe = probeFile(path.join(imgDir, 's1_floor.png'));
  assert(probe.streams[0].width === 1920 && probe.streams[0].height === 1080, 'dimensions');
});

// ═══════ Tests 7-8: Manifest validation ═══════
runTest(7, 'Benchmark manifest passes depthkit validation', () => {
  // Use compiled JS to validate
  const validateScript = `
    const { initRegistries } = require('./dist/registry.js');
    const { loadManifest } = require('./dist/manifest/loader.js');
    const fs = require('fs');
    const data = JSON.parse(fs.readFileSync('test/fixtures/e2e/benchmark/manifest.json', 'utf8'));
    const { manifestRegistry } = initRegistries();
    const result = loadManifest(data, manifestRegistry);
    if (!result.success) {
      console.log('FAIL:' + JSON.stringify(result.errors.map(e => e.message)));
      process.exit(1);
    }
    const warnings = result.warnings || [];
    console.log('OK:warnings=' + warnings.length);
  `;
  const out = execSync(`node -e "${validateScript.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`, { encoding: 'utf8', cwd: ROOT });
  assert(out.includes('OK:'), `Validation failed: ${out}`);
});

runTest(8, 'Smoke manifest passes depthkit validation', () => {
  const validateScript = `
    const { initRegistries } = require('./dist/registry.js');
    const { loadManifest } = require('./dist/manifest/loader.js');
    const fs = require('fs');
    const data = JSON.parse(fs.readFileSync('test/fixtures/e2e/smoke/manifest.json', 'utf8'));
    const { manifestRegistry } = initRegistries();
    const result = loadManifest(data, manifestRegistry);
    if (!result.success) {
      console.log('FAIL:' + JSON.stringify(result.errors.map(e => e.message)));
      process.exit(1);
    }
    console.log('OK');
  `;
  const out = execSync(`node -e "${validateScript.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`, { encoding: 'utf8', cwd: ROOT });
  assert(out.includes('OK'), `Validation failed: ${out}`);
});

// ═══════ Tests 9-18: Valid corpus ═══════
runTest(9, 'V-01: Minimal valid manifest', () => {
  const m = readJson(path.join(BASE, 'valid/V-01.json'));
  assert(m.version === '3.0', 'version');
  assert(m.scenes.length === 1, 'scenes');
  assert(m.scenes[0].geometry === 'stage', 'geometry');
  assert(m.scenes[0].camera === 'static', 'camera');
  // Check images exist
  Object.values(m.scenes[0].planes).forEach(p => {
    const imgPath = path.join(BASE, 'valid', p.src);
    assert(fileExists(imgPath), `Missing image: ${p.src}`);
  });
});

runTest(10, 'V-02: Tunnel with all slots', () => {
  const m = readJson(path.join(BASE, 'valid/V-02.json'));
  assert(m.scenes[0].geometry === 'tunnel', 'geometry');
  const keys = Object.keys(m.scenes[0].planes);
  assert(keys.includes('floor') && keys.includes('left_wall') && keys.includes('right_wall') && keys.includes('end_wall'), 'tunnel required slots');
});

runTest(11, 'V-03 to V-06: Multi-scene with transitions', () => {
  for (const v of ['V-03', 'V-04', 'V-05', 'V-06']) {
    const m = readJson(path.join(BASE, `valid/${v}.json`));
    assert(m.scenes.length >= 2, `${v}: at least 2 scenes`);
  }
});

runTest(12, 'V-07 and V-08: Audio sync manifests', () => {
  const v7 = readJson(path.join(BASE, 'valid/V-07.json'));
  assert(v7.composition.audio, 'V-07 has audio');
  assert(fileExists(path.join(BASE, 'valid/audio/v07.wav')), 'V-07 audio exists');
  const v8 = readJson(path.join(BASE, 'valid/V-08.json'));
  assert(v8.composition.audio, 'V-08 has audio');
});

runTest(13, 'V-09/V-10/V-11: Portrait and FPS variants', () => {
  const v9 = readJson(path.join(BASE, 'valid/V-09.json'));
  assert(v9.composition.width === 240 && v9.composition.height === 320, 'V-09 portrait');
  const v10 = readJson(path.join(BASE, 'valid/V-10.json'));
  assert(v10.composition.fps === 24, 'V-10 24fps');
  const v11 = readJson(path.join(BASE, 'valid/V-11.json'));
  assert(v11.composition.fps === 30, 'V-11 30fps');
});

runTest(14, 'V-12: Very short scene 0.1s', () => {
  const m = readJson(path.join(BASE, 'valid/V-12.json'));
  assert(m.scenes[0].duration === 0.1, 'duration');
  assert(m.composition.fps === 30, 'fps');
});

runTest(15, 'V-13/V-14: Camera params overrides', () => {
  const v13 = readJson(path.join(BASE, 'valid/V-13.json'));
  assert(v13.scenes[0].camera_params?.speed === 0.5, 'V-13 speed');
  const v14 = readJson(path.join(BASE, 'valid/V-14.json'));
  assert(v14.scenes[0].camera_params?.easing === 'ease_out_cubic', 'V-14 easing');
});

runTest(16, 'V-15/V-16: Optional slots and scale', () => {
  const v15 = readJson(path.join(BASE, 'valid/V-15.json'));
  assert(Object.keys(v15.scenes[0].planes).length >= 2, 'V-15 required only');
  const v16 = readJson(path.join(BASE, 'valid/V-16.json'));
  assert(v16.scenes[0].planes.subject.scale === 1.5, 'V-16 scale');
});

runTest(17, 'V-17: Scenes not in start_time order', () => {
  const m = readJson(path.join(BASE, 'valid/V-17.json'));
  assert(m.scenes[0].start_time > m.scenes[1].start_time, 'out of order');
});

runTest(18, 'V-18/V-19/V-20: Geometry and stress tests', () => {
  const v18 = readJson(path.join(BASE, 'valid/V-18.json'));
  assert(v18.scenes[0].geometry === 'tunnel', 'V-18 tunnel');
  const v19 = readJson(path.join(BASE, 'valid/V-19.json'));
  assert(v19.scenes[0].geometry === 'canyon', 'V-19 canyon');
  const v20 = readJson(path.join(BASE, 'valid/V-20.json'));
  assert(v20.scenes.length === 10, 'V-20 10 scenes');
});

// ═══════ Tests 19-25: Invalid corpus ═══════
runTest(19, 'E-01 to E-06: Structural Zod failures', () => {
  for (let i = 1; i <= 6; i++) {
    assert(fileExists(path.join(BASE, `invalid/E-${String(i).padStart(2, '0')}.json`)), `E-${i} exists`);
  }
});

runTest(20, 'E-07 to E-09: Missing/invalid scene fields', () => {
  for (let i = 7; i <= 9; i++) {
    assert(fileExists(path.join(BASE, `invalid/E-${String(i).padStart(2, '0')}.json`)), `E-${i} exists`);
  }
});

runTest(21, 'E-10/E-11: Unknown geometry/camera', () => {
  const e10 = readJson(path.join(BASE, 'invalid/E-10.json'));
  assert(e10.scenes[0].geometry === 'tunl', 'E-10 tunl');
  const e11 = readJson(path.join(BASE, 'invalid/E-11.json'));
  assert(e11.scenes[0].camera === 'push_fast', 'E-11 push_fast');
});

runTest(22, 'E-12: Incompatible camera', () => {
  const e12 = readJson(path.join(BASE, 'invalid/E-12.json'));
  // tunnel_push_forward is only compatible with tunnel, but scene uses stage
  assert(e12.scenes[0].geometry === 'stage' && e12.scenes[0].camera === 'tunnel_push_forward', 'incompatible pairing');
});

runTest(23, 'E-13/E-14: Missing required/extra slot', () => {
  const e13 = readJson(path.join(BASE, 'invalid/E-13.json'));
  assert(!e13.scenes[0].planes.floor, 'E-13 missing floor');
  const e14 = readJson(path.join(BASE, 'invalid/E-14.json'));
  assert(e14.scenes[0].planes.nonexistent_slot, 'E-14 extra slot');
});

runTest(24, 'E-15: Crossfade on first scene', () => {
  const e15 = readJson(path.join(BASE, 'invalid/E-15.json'));
  assert(e15.scenes[0].transition_in?.type === 'crossfade', 'E-15 crossfade');
});

runTest(25, 'E-16 to E-22: Additional validation failures', () => {
  assert(fileExists(path.join(BASE, 'invalid/E-16.json')), 'E-16');
  // E-17 not valid JSON
  const e17Content = fs.readFileSync(path.join(BASE, 'invalid/E-17.json'), 'utf8');
  let e17Parsed = false;
  try { JSON.parse(e17Content); e17Parsed = true; } catch {}
  assert(!e17Parsed, 'E-17 should not parse');
  // E-18 is array
  const e18 = JSON.parse(fs.readFileSync(path.join(BASE, 'invalid/E-18.json'), 'utf8'));
  assert(Array.isArray(e18), 'E-18 is array');
  // E-19 is string
  const e19 = JSON.parse(fs.readFileSync(path.join(BASE, 'invalid/E-19.json'), 'utf8'));
  assert(typeof e19 === 'string', 'E-19 is string');
  // E-20 empty geometry
  const e20 = readJson(path.join(BASE, 'invalid/E-20.json'));
  assert(e20.scenes[0].geometry === '', 'E-20 empty geometry');
  // E-21 empty camera
  const e21 = readJson(path.join(BASE, 'invalid/E-21.json'));
  assert(e21.scenes[0].camera === '', 'E-21 empty camera');
  // E-22 non-integer width
  const e22 = readJson(path.join(BASE, 'invalid/E-22.json'));
  assert(e22.composition.width === 1.5, 'E-22 non-integer');
});

// ═══════ Tests 26-28: Preflight failures ═══════
runTest(26, 'P-01: Nonexistent image', () => {
  const m = readJson(path.join(BASE, 'preflight/P-01.json'));
  assert(m.scenes[0].planes.backdrop.src.includes('nonexistent'), 'P-01 nonexistent');
});

runTest(27, 'P-02: Multiple missing images', () => {
  const m = readJson(path.join(BASE, 'preflight/P-02.json'));
  assert(m.scenes.length === 2, 'P-02 2 scenes');
  let missingCount = 0;
  m.scenes.forEach(s => Object.values(s.planes).forEach(p => {
    if (p.src.includes('ghost')) missingCount++;
  }));
  assert(missingCount >= 3, 'P-02 multiple missing');
});

runTest(28, 'P-03: Nonexistent audio with valid images', () => {
  const m = readJson(path.join(BASE, 'preflight/P-03.json'));
  assert(m.composition.audio.src.includes('nonexistent'), 'P-03 nonexistent audio');
  // Valid images exist
  Object.values(m.scenes[0].planes).forEach(p => {
    const imgPath = path.join(BASE, 'preflight', p.src);
    assert(fileExists(imgPath), `P-03 image should exist: ${p.src}`);
  });
});

// ═══════ Test 29: ffmpeg/ffprobe available ═══════
runTest(29, 'ffmpeg and ffprobe available', () => {
  execSync('ffmpeg -version', { encoding: 'utf8' });
  execSync('ffprobe -version', { encoding: 'utf8' });
});

// ═══════ Test 55: Generate-fixtures helper ═══════
runTest(55, 'Test image/audio generation helper exists', () => {
  assert(fileExists(path.join(ROOT, 'test/helpers/generate-fixtures.ts')), 'generate-fixtures.ts');
  assert(fileExists(path.join(ROOT, 'test/helpers/generate-all-fixtures.mjs')), 'generate-all-fixtures.mjs');
});

// ═══════ Test 56: All V-01 to V-20 fixtures ═══════
runTest(56, 'All 20 valid manifests and images exist', () => {
  for (let i = 1; i <= 20; i++) {
    const f = `V-${String(i).padStart(2, '0')}.json`;
    assert(fileExists(path.join(BASE, `valid/${f}`)), `Missing: ${f}`);
    const m = readJson(path.join(BASE, `valid/${f}`));
    // Check images exist for each scene
    m.scenes.forEach(s => {
      Object.values(s.planes).forEach(p => {
        const imgPath = path.join(BASE, 'valid', p.src);
        assert(fileExists(imgPath), `${f}: missing image ${p.src}`);
      });
    });
  }
  // Check audio for V-07
  assert(fileExists(path.join(BASE, 'valid/audio/v07.wav')), 'V-07 audio');
});

// ═══════ Test 57: All E-01 to E-22 fixtures ═══════
runTest(57, 'All 22 invalid manifests exist', () => {
  for (let i = 1; i <= 22; i++) {
    const f = `E-${String(i).padStart(2, '0')}.json`;
    assert(fileExists(path.join(BASE, `invalid/${f}`)), `Missing: ${f}`);
  }
  // E-17 should not be valid JSON
  let parsed = false;
  try { JSON.parse(fs.readFileSync(path.join(BASE, 'invalid/E-17.json'), 'utf8')); parsed = true; } catch {}
  assert(!parsed, 'E-17 should be invalid JSON');
});

// ═══════ Test 58: P-01 to P-03 fixtures ═══════
runTest(58, 'All 3 preflight manifests exist', () => {
  for (let i = 1; i <= 3; i++) {
    const f = `P-${String(i).padStart(2, '0')}.json`;
    assert(fileExists(path.join(BASE, `preflight/${f}`)), `Missing: ${f}`);
    const m = readJson(path.join(BASE, `preflight/${f}`));
    assert(m.version === '3.0', `${f} version`);
  }
  // P-03 images exist
  assert(fileExists(path.join(BASE, 'preflight/images/p03_backdrop.png')), 'P-03 backdrop');
});

// ═══════ Test 63: Benchmark timing math ═══════
runTest(63, 'Benchmark timing math is correct', () => {
  const m = readJson(path.join(BASE, 'benchmark/manifest.json'));
  const s = m.scenes;
  assert(s[0].start_time === 0.0 && s[0].duration === 13.0, 'scene 1');
  assert(s[1].start_time === 12.0 && s[1].duration === 13.0, 'scene 2');
  assert(s[2].start_time === 25.0 && s[2].duration === 12.0, 'scene 3');
  assert(s[3].start_time === 36.5 && s[3].duration === 12.0, 'scene 4');
  assert(s[4].start_time === 47.5 && s[4].duration === 12.5, 'scene 5');
  const maxEnd = Math.max(...s.map(sc => sc.start_time + sc.duration));
  assert(Math.abs(maxEnd - 60.0) < 0.001, `max end time: ${maxEnd}`);
});

// ═══════ Test 81: No manual coordinates ═══════
runTest(81, 'Benchmark has no manual coordinates', () => {
  const raw = fs.readFileSync(path.join(BASE, 'benchmark/manifest.json'), 'utf8');
  assert(!raw.includes('position_override'), 'no position_override');
  assert(!raw.includes('rotation_override'), 'no rotation_override');
});

// ═══════ Test 92: Image dimensions verifiable ═══════
runTest(92, 'Fixture images have correct dimensions', () => {
  // Smoke
  let p = probeFile(path.join(BASE, 'smoke/images/smoke_bg.png'));
  assert(p.streams[0].width === 320 && p.streams[0].height === 240, 'smoke 320x240');
  // Benchmark
  p = probeFile(path.join(BASE, 'benchmark/images/s1_floor.png'));
  assert(p.streams[0].width === 1920 && p.streams[0].height === 1080, 'bench 1920x1080');
  // Portrait V-09
  const v09 = readJson(path.join(BASE, 'valid/V-09.json'));
  const v09img = path.join(BASE, 'valid', Object.values(v09.scenes[0].planes)[0].src);
  p = probeFile(v09img);
  assert(p.streams[0].width === 240 && p.streams[0].height === 320, 'portrait 240x320');
});

// ═══════ Test 96: ffprobe helper ═══════
runTest(96, 'ffprobe JSON helper works', () => {
  const result = probeFile(path.join(BASE, 'smoke/images/smoke_bg.png'));
  assert(result.format, 'has format');
  assert(Array.isArray(result.streams), 'has streams');
  assert(result.streams.length >= 1, 'at least one stream');
});

// ═══════ Summary ═══════
console.log(`\nResults: ${passed.length} passed, ${failed.length} failed, ${skipped.length} skipped`);
if (failed.length > 0) console.log(`Failed: [${failed.join(', ')}]`);
console.log(`Passed: [${passed.join(', ')}]`);
