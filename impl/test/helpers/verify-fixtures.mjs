import fs from 'fs';
import path from 'path';

const base = 'test/fixtures/e2e';
let allOk = true;

function check(label, condition) {
  if (!condition) {
    console.log('FAIL: ' + label);
    allOk = false;
  } else {
    console.log('OK: ' + label);
  }
}

function fileExists(p) {
  try { return fs.statSync(p).size > 0; } catch { return false; }
}

function readJSON(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf-8')); } catch { return null; }
}

// Test 4: Smoke test
const smoke = readJSON(path.join(base, 'smoke/manifest.json'));
check('T4: smoke manifest exists', smoke !== null);
check('T4: smoke version 3.0', smoke?.version === '3.0');
check('T4: smoke 1 scene', smoke?.scenes?.length === 1);
check('T4: smoke geometry=stage', smoke?.scenes?.[0]?.geometry === 'stage');
check('T4: smoke camera=static', smoke?.scenes?.[0]?.camera === 'static');
check('T4: smoke duration=2', smoke?.scenes?.[0]?.duration === 2.0);
check('T4: smoke_bg.png exists', fileExists(path.join(base, 'smoke/images/smoke_bg.png')));
check('T4: smoke_floor.png exists', fileExists(path.join(base, 'smoke/images/smoke_floor.png')));
check('T4: smoke_subject.png exists', fileExists(path.join(base, 'smoke/images/smoke_subject.png')));

// Test 5: Benchmark
const bench = readJSON(path.join(base, 'benchmark/manifest.json'));
check('T5: benchmark manifest exists', bench !== null);
check('T5: version 3.0', bench?.version === '3.0');
check('T5: 1920x1080', bench?.composition?.width === 1920 && bench?.composition?.height === 1080);
check('T5: 30fps', bench?.composition?.fps === 30);
check('T5: audio path', bench?.composition?.audio?.src === './audio/test-60s.wav');
check('T5: 5 scenes', bench?.scenes?.length === 5);
const geos = bench?.scenes?.map(s => s.geometry);
check('T5: geometries', JSON.stringify(geos) === JSON.stringify(['tunnel', 'stage', 'canyon', 'flyover', 'stage']));
const cams = bench?.scenes?.map(s => s.camera);
check('T5: cameras', JSON.stringify(cams) === JSON.stringify(['slow_push_forward', 'gentle_float', 'slow_push_forward', 'gentle_float', 'static']));
check('T5: audio file exists', fileExists(path.join(base, 'benchmark/audio/test-60s.wav')));

const benchImages = ['s1_floor', 's1_ceiling', 's1_left_wall', 's1_right_wall', 's1_end_wall',
  's2_backdrop', 's2_floor', 's2_subject',
  's3_sky', 's3_left_wall', 's3_right_wall', 's3_floor', 's3_end_wall',
  's4_sky', 's4_ground', 's4_landmark_far',
  's5_backdrop', 's5_floor', 's5_subject'];
benchImages.forEach(img => {
  check('T5: ' + img, fileExists(path.join(base, 'benchmark/images/' + img + '.png')));
});

// Test 6: Valid corpus
let validAllOk = true;
for (let i = 1; i <= 20; i++) {
  const name = 'V-' + String(i).padStart(2, '0');
  const m = readJSON(path.join(base, 'valid/' + name + '.json'));
  if (!m) { console.log('FAIL: T6: ' + name + ' missing/invalid'); validAllOk = false; continue; }
  if (m.version !== '3.0') { console.log('FAIL: T6: ' + name + ' wrong version'); validAllOk = false; }
  if (!m.scenes || m.scenes.length < 1) { console.log('FAIL: T6: ' + name + ' no scenes'); validAllOk = false; }
  // Check image refs
  for (const scene of (m.scenes || [])) {
    for (const [slot, ref] of Object.entries(scene.planes || {})) {
      const imgPath = path.join(base, 'valid', ref.src);
      if (!fileExists(imgPath)) {
        console.log('FAIL: T6: ' + name + ' missing image ' + ref.src);
        validAllOk = false;
      }
    }
  }
}
check('T6: all 20 valid manifests OK', validAllOk);

// Test 7: Invalid corpus
let invalidOk = true;
for (let i = 1; i <= 22; i++) {
  const name = 'E-' + String(i).padStart(2, '0');
  const p = path.join(base, 'invalid/' + name + '.json');
  if (!fs.existsSync(p)) { console.log('FAIL: T7: ' + name + ' missing'); invalidOk = false; continue; }
}
// E-17 should NOT be valid JSON
try {
  JSON.parse(fs.readFileSync(path.join(base, 'invalid/E-17.json'), 'utf-8'));
  console.log('FAIL: T7: E-17 should not be valid JSON');
  invalidOk = false;
} catch {
  console.log('OK: T7: E-17 is invalid JSON as expected');
}
// E-18 should be an array
const e18 = readJSON(path.join(base, 'invalid/E-18.json'));
check('T7: E-18 is array', Array.isArray(e18));
// E-19 should be a string
const e19raw = fs.readFileSync(path.join(base, 'invalid/E-19.json'), 'utf-8');
const e19 = JSON.parse(e19raw);
check('T7: E-19 is string', typeof e19 === 'string');
check('T7: all 22 invalid manifests present', invalidOk);

// Test 8: Preflight
check('T8: P-01 exists', fileExists(path.join(base, 'preflight/P-01.json')));
check('T8: P-02 exists', fileExists(path.join(base, 'preflight/P-02.json')));
check('T8: P-03 exists', fileExists(path.join(base, 'preflight/P-03.json')));

const p01 = readJSON(path.join(base, 'preflight/P-01.json'));
const p02 = readJSON(path.join(base, 'preflight/P-02.json'));
const p03 = readJSON(path.join(base, 'preflight/P-03.json'));

// P-01: at least one image src doesn't exist
let p01missing = false;
for (const scene of (p01?.scenes || [])) {
  for (const ref of Object.values(scene.planes || {})) {
    const imgPath = path.join(base, 'preflight', ref.src);
    if (!fs.existsSync(imgPath)) p01missing = true;
  }
}
check('T8: P-01 has missing image', p01missing);

// P-02: multiple missing images
let p02missingCount = 0;
for (const scene of (p02?.scenes || [])) {
  for (const ref of Object.values(scene.planes || {})) {
    const imgPath = path.join(base, 'preflight', ref.src);
    if (!fs.existsSync(imgPath)) p02missingCount++;
  }
}
check('T8: P-02 has multiple missing images', p02missingCount >= 2);

// P-03: missing audio
const audioSrc = p03?.composition?.audio?.src;
if (audioSrc) {
  const audioPath = path.join(base, 'preflight', audioSrc);
  check('T8: P-03 has missing audio', !fs.existsSync(audioPath));
} else {
  console.log('FAIL: T8: P-03 has no audio config');
}

console.log('\n' + (allOk ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'));
