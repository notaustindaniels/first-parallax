/**
 * Verification script for OBJ-026: Static Camera Path Preset
 * Tests all 65 acceptance criteria from the test list.
 */

const { staticPreset } = require('../dist/camera/presets/static.js');
const { staticPreset: barrelPreset } = require('../dist/camera/presets/index.js');
const { validateCameraPathPreset } = require('../dist/camera/validate.js');
const { toCameraState } = require('../dist/camera/types.js');
const { getCameraPath, isCameraPathName, listCameraPathNames, getCameraPathsForGeometry } = require('../dist/camera/registry.js');
const fs = require('fs');

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, testId, msg) {
  if (condition) {
    passed++;
  } else {
    failed++;
    failures.push(`Test ${testId}: ${msg}`);
    console.log(`FAIL Test ${testId}: ${msg}`);
  }
}

function deepEqual(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => v === b[i]);
  }
  return a === b;
}

function assertDeepEqual(a, b, testId, msg) {
  assert(deepEqual(a, b), testId, `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

const expectedState = { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 };
const expectedGeometries = ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal', 'panorama', 'close_up'];

// Test 1: File exists
assert(fs.existsSync('src/camera/presets/static.ts'), 1, 'File src/camera/presets/static.ts should exist');
const fileContent = fs.readFileSync('src/camera/presets/static.ts', 'utf8');
assert(fileContent.length > 0, 1, 'File should not be empty');

// Test 2: staticPreset is exported
assert(staticPreset !== undefined && staticPreset !== null, 2, 'staticPreset should be an object');
assert(typeof staticPreset === 'object', 2, 'staticPreset should be an object type');

// Test 3: Barrel file exports staticPreset
assert(fs.existsSync('src/camera/presets/index.ts'), 3, 'Barrel file should exist');
assert(barrelPreset !== undefined && barrelPreset !== null, 3, 'Barrel should export staticPreset');

// Test 4: CameraPathPreset interface shape
assert(typeof staticPreset.name === 'string', 4, 'name should be string');
assert(typeof staticPreset.description === 'string', 4, 'description should be string');
assert(typeof staticPreset.evaluate === 'function', 4, 'evaluate should be function');
assert(staticPreset.defaultStartState && 'position' in staticPreset.defaultStartState && 'lookAt' in staticPreset.defaultStartState && 'fov' in staticPreset.defaultStartState, 4, 'defaultStartState shape');
assert(staticPreset.defaultEndState && 'position' in staticPreset.defaultEndState && 'lookAt' in staticPreset.defaultEndState && 'fov' in staticPreset.defaultEndState, 4, 'defaultEndState shape');
assert(typeof staticPreset.defaultEasing === 'string', 4, 'defaultEasing should be string');
assert(Array.isArray(staticPreset.compatibleGeometries), 4, 'compatibleGeometries should be array');
assert(staticPreset.oversizeRequirements && 'maxDisplacementX' in staticPreset.oversizeRequirements && 'maxDisplacementY' in staticPreset.oversizeRequirements && 'maxDisplacementZ' in staticPreset.oversizeRequirements && 'fovRange' in staticPreset.oversizeRequirements && 'recommendedOversizeFactor' in staticPreset.oversizeRequirements, 4, 'oversizeRequirements shape');
assert(Array.isArray(staticPreset.tags), 4, 'tags should be array');

// Test 5: name is 'static'
assert(staticPreset.name === 'static', 5, "name should be 'static'");

// Test 6: name matches snake_case regex
assert(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(staticPreset.name), 6, 'name should match snake_case regex');

// Test 7: defaultEasing is 'linear'
assert(staticPreset.defaultEasing === 'linear', 7, "defaultEasing should be 'linear'");

// Test 8: compatibleGeometries contains all 8 geometry names
assert(staticPreset.compatibleGeometries.length === 8, 8, 'Should have 8 geometries');
expectedGeometries.forEach(g => {
  assert(staticPreset.compatibleGeometries.includes(g), 8, `Should include '${g}'`);
});

// Test 9: compatibleGeometries is non-empty
assert(staticPreset.compatibleGeometries.length > 0, 9, 'Should be non-empty');

// Test 10: tags includes 'static'
assert(staticPreset.tags.includes('static'), 10, "tags should include 'static'");

// Test 11: description mentions fixed position and no movement
assert(staticPreset.description.length > 0, 11, 'description should be non-empty');
assert(staticPreset.description.toLowerCase().includes('fixed'), 11, "description should mention 'fixed'");
assert(staticPreset.description.toLowerCase().includes('no movement') || staticPreset.description.toLowerCase().includes('no motion'), 11, "description should mention 'no movement'");

// Test 12: defaultStartState and defaultEndState are identical
assertDeepEqual(Array.from(staticPreset.defaultStartState.position), Array.from(staticPreset.defaultEndState.position), 12, 'positions should match');
assertDeepEqual(Array.from(staticPreset.defaultStartState.lookAt), Array.from(staticPreset.defaultEndState.lookAt), 12, 'lookAts should match');
assert(staticPreset.defaultStartState.fov === staticPreset.defaultEndState.fov, 12, 'fovs should match');

// Test 13: defaultStartState values
assertDeepEqual(Array.from(staticPreset.defaultStartState.position), [0, 0, 5], 13, 'start position');
assertDeepEqual(Array.from(staticPreset.defaultStartState.lookAt), [0, 0, 0], 13, 'start lookAt');
assert(staticPreset.defaultStartState.fov === 50, 13, 'start fov');

// Test 14: defaultEndState values
assertDeepEqual(Array.from(staticPreset.defaultEndState.position), [0, 0, 5], 14, 'end position');
assertDeepEqual(Array.from(staticPreset.defaultEndState.lookAt), [0, 0, 0], 14, 'end lookAt');
assert(staticPreset.defaultEndState.fov === 50, 14, 'end fov');

// Test 15: evaluate(0)
const r15 = staticPreset.evaluate(0);
assertDeepEqual(Array.from(r15.position), [0, 0, 5], 15, 'evaluate(0) position');
assertDeepEqual(Array.from(r15.lookAt), [0, 0, 0], 15, 'evaluate(0) lookAt');
assert(r15.fov === 50, 15, 'evaluate(0) fov');

// Test 16: evaluate(1)
const r16 = staticPreset.evaluate(1);
assertDeepEqual(Array.from(r16.position), [0, 0, 5], 16, 'evaluate(1) position');
assertDeepEqual(Array.from(r16.lookAt), [0, 0, 0], 16, 'evaluate(1) lookAt');
assert(r16.fov === 50, 16, 'evaluate(1) fov');

// Test 17: evaluate(0) matches defaultStartState within 1e-6
const r17 = staticPreset.evaluate(0);
for (let i = 0; i < 3; i++) {
  assert(Math.abs(r17.position[i] - staticPreset.defaultStartState.position[i]) <= 1e-6, 17, `position[${i}] within tolerance`);
  assert(Math.abs(r17.lookAt[i] - staticPreset.defaultStartState.lookAt[i]) <= 1e-6, 17, `lookAt[${i}] within tolerance`);
}
assert(Math.abs(r17.fov - staticPreset.defaultStartState.fov) <= 1e-6, 17, 'fov within tolerance');

// Test 18: evaluate(1) matches defaultEndState within 1e-6
const r18 = staticPreset.evaluate(1);
for (let i = 0; i < 3; i++) {
  assert(Math.abs(r18.position[i] - staticPreset.defaultEndState.position[i]) <= 1e-6, 18, `position[${i}] within tolerance`);
  assert(Math.abs(r18.lookAt[i] - staticPreset.defaultEndState.lookAt[i]) <= 1e-6, 18, `lookAt[${i}] within tolerance`);
}
assert(Math.abs(r18.fov - staticPreset.defaultEndState.fov) <= 1e-6, 18, 'fov within tolerance');

// Test 19: 100 evenly-spaced t values
let test19Pass = true;
for (let i = 0; i < 100; i++) {
  const t = i / 99;
  const r = staticPreset.evaluate(t);
  if (!deepEqual(Array.from(r.position), [0, 0, 5])) { test19Pass = false; break; }
  if (!deepEqual(Array.from(r.lookAt), [0, 0, 0])) { test19Pass = false; break; }
  if (r.fov !== 50) { test19Pass = false; break; }
  if ([...r.position, ...r.lookAt].some(v => !Number.isFinite(v))) { test19Pass = false; break; }
  if (r.fov <= 0 || r.fov >= 180) { test19Pass = false; break; }
}
assert(test19Pass, 19, '100 samples should all return constant valid state');

// Test 20: intermediate t values
[0.1, 0.25, 0.5, 0.75, 0.9].forEach(t => {
  const r = staticPreset.evaluate(t);
  assertDeepEqual(Array.from(r.position), [0, 0, 5], 20, `t=${t} position`);
  assertDeepEqual(Array.from(r.lookAt), [0, 0, 0], 20, `t=${t} lookAt`);
  assert(r.fov === 50, 20, `t=${t} fov`);
});

// Test 21: boundary-adjacent values
const r21a = staticPreset.evaluate(0.001);
assertDeepEqual(Array.from(r21a.position), [0, 0, 5], 21, 't=0.001 position');
assert(r21a.fov === 50, 21, 't=0.001 fov');
const r21b = staticPreset.evaluate(0.999);
assertDeepEqual(Array.from(r21b.position), [0, 0, 5], 21, 't=0.999 position');
assert(r21b.fov === 50, 21, 't=0.999 fov');

// Test 22: 1000 calls determinism
let test22Pass = true;
const ref22 = staticPreset.evaluate(0.5);
for (let i = 0; i < 999; i++) {
  const r = staticPreset.evaluate(0.5);
  if (r.position[0] !== ref22.position[0] || r.position[1] !== ref22.position[1] || r.position[2] !== ref22.position[2] ||
      r.lookAt[0] !== ref22.lookAt[0] || r.lookAt[1] !== ref22.lookAt[1] || r.lookAt[2] !== ref22.lookAt[2] ||
      r.fov !== ref22.fov) { test22Pass = false; break; }
}
assert(test22Pass, 22, '1000 calls should be identical');

// Test 23: displacement values
assert(staticPreset.oversizeRequirements.maxDisplacementX === 0, 23, 'maxDisplacementX === 0');
assert(staticPreset.oversizeRequirements.maxDisplacementY === 0, 23, 'maxDisplacementY === 0');
assert(staticPreset.oversizeRequirements.maxDisplacementZ === 0, 23, 'maxDisplacementZ === 0');

// Test 24: fovRange
assert(staticPreset.oversizeRequirements.fovRange[0] === 50, 24, 'fovRange[0] === 50');
assert(staticPreset.oversizeRequirements.fovRange[1] === 50, 24, 'fovRange[1] === 50');

// Test 25: recommendedOversizeFactor
assert(staticPreset.oversizeRequirements.recommendedOversizeFactor === 1.0, 25, 'factor === 1.0');

// Test 26: All FOV values within fovRange
let test26Pass = true;
for (let i = 0; i < 100; i++) {
  const t = i / 99;
  const r = staticPreset.evaluate(t);
  if (r.fov < staticPreset.oversizeRequirements.fovRange[0] - 1e-6 ||
      r.fov > staticPreset.oversizeRequirements.fovRange[1] + 1e-6) { test26Pass = false; break; }
}
assert(test26Pass, 26, 'FOV within fovRange for all samples');

// Test 27: evaluate(0.5, undefined) === evaluate(0.5)
const r27a = staticPreset.evaluate(0.5);
const r27b = staticPreset.evaluate(0.5, undefined);
assertDeepEqual(Array.from(r27a.position), Array.from(r27b.position), 27, 'undefined params position');
assertDeepEqual(Array.from(r27a.lookAt), Array.from(r27b.lookAt), 27, 'undefined params lookAt');
assert(r27a.fov === r27b.fov, 27, 'undefined params fov');

// Test 28: speed: 2.0 has no effect
const r28a = staticPreset.evaluate(0.5);
const r28b = staticPreset.evaluate(0.5, { speed: 2.0 });
assertDeepEqual(Array.from(r28a.position), Array.from(r28b.position), 28, 'speed 2.0 position');
assert(r28a.fov === r28b.fov, 28, 'speed 2.0 fov');

// Test 29: speed invariance
const r29a = staticPreset.evaluate(0.5, { speed: 0.5 });
const r29b = staticPreset.evaluate(0.5, { speed: 100 });
assertDeepEqual(Array.from(r29a.position), Array.from(r29b.position), 29, 'speed invariance position');
assert(r29a.fov === r29b.fov, 29, 'speed invariance fov');

// Test 30: easing has no effect
const r30a = staticPreset.evaluate(0.5);
const r30b = staticPreset.evaluate(0.5, { easing: 'ease_in_out' });
assertDeepEqual(Array.from(r30a.position), Array.from(r30b.position), 30, 'easing position');
assert(r30a.fov === r30b.fov, 30, 'easing fov');

// Test 31: easing override check
const r31a = staticPreset.evaluate(0.5, { easing: 'linear' });
const r31b = staticPreset.evaluate(0.5, { easing: 'ease_in' });
assertDeepEqual(Array.from(r31a.position), Array.from(r31b.position), 31, 'easing override position');
assert(r31a.fov === r31b.fov, 31, 'easing override fov');

// Test 32: all six easing names produce same result
const easingNames = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
const easingResults = easingNames.map(e => staticPreset.evaluate(0.5, { easing: e }));
let test32Pass = true;
for (let i = 1; i < easingResults.length; i++) {
  if (!deepEqual(Array.from(easingResults[i].position), Array.from(easingResults[0].position)) ||
      easingResults[i].fov !== easingResults[0].fov) { test32Pass = false; break; }
}
assert(test32Pass, 32, 'all easings produce same result');

// Test 33: combined params
const r33 = staticPreset.evaluate(0.5, { speed: 2.0, easing: 'ease_in', offset: [0, 1, 0] });
assertDeepEqual(Array.from(r33.position), [0, 0, 5], 33, 'combined params position');
assertDeepEqual(Array.from(r33.lookAt), [0, 0, 0], 33, 'combined params lookAt');
assert(r33.fov === 50, 33, 'combined params fov');

// Test 34: empty params
const r34 = staticPreset.evaluate(0.5, {});
assertDeepEqual(Array.from(r34.position), [0, 0, 5], 34, 'empty params position');
assert(r34.fov === 50, 34, 'empty params fov');

// Test 35: speed -1 throws
let test35 = false;
try { staticPreset.evaluate(0.5, { speed: -1 }); } catch (e) {
  test35 = e instanceof Error && e.message.includes('speed') && e.message.includes('0');
}
assert(test35, 35, 'speed -1 should throw');

// Test 36: speed 0 throws
let test36 = false;
try { staticPreset.evaluate(0.5, { speed: 0 }); } catch (e) {
  test36 = e instanceof Error && e.message.includes('speed') && e.message.includes('0');
}
assert(test36, 36, 'speed 0 should throw');

// Test 37: invalid easing throws with name in message
let test37 = false;
try { staticPreset.evaluate(0.5, { easing: 'invalid_name' }); } catch (e) {
  test37 = e instanceof Error && e.message.includes('invalid_name');
}
assert(test37, 37, 'invalid easing should throw with name');

// Test 38: nonexistent easing throws with valid names listed
let test38 = false;
try { staticPreset.evaluate(0.5, { easing: 'nonexistent' }); } catch (e) {
  test38 = e instanceof Error && e.message.includes('linear') && e.message.includes('ease_in_out');
}
assert(test38, 38, 'nonexistent easing should throw with valid names');

// Test 39: speed -0.001 throws
let test39 = false;
try { staticPreset.evaluate(0.5, { speed: -0.001 }); } catch (e) { test39 = e instanceof Error; }
assert(test39, 39, 'speed -0.001 should throw');

// Test 40: very large speed works
let test40 = false;
try {
  const r = staticPreset.evaluate(0.5, { speed: 1000 });
  test40 = deepEqual(Array.from(r.position), [0, 0, 5]);
} catch (e) { /* fail */ }
assert(test40, 40, 'speed 1000 should work');

// Test 41: offset not applied
const r41 = staticPreset.evaluate(0.5, { offset: [10, -5, 3] });
assertDeepEqual(Array.from(r41.position), [0, 0, 5], 41, 'offset not applied position');
assertDeepEqual(Array.from(r41.lookAt), [0, 0, 0], 41, 'offset not applied lookAt');

// Test 42: mutation safety
const r42a = staticPreset.evaluate(0.5);
const r42b = staticPreset.evaluate(0.5);
assert(r42a !== r42b, 42, 'different object references');
r42a.position[0] = 999;
const r42c = staticPreset.evaluate(0.5);
assert(r42c.position[0] === 0, 42, 'mutation should not corrupt');

// Test 43: validateCameraPathPreset returns empty array
const errors43 = validateCameraPathPreset(staticPreset);
assert(Array.isArray(errors43) && errors43.length === 0, 43, `validation should pass, got: ${JSON.stringify(errors43)}`);

// Test 44: no defaultStartState errors
const errors44 = validateCameraPathPreset(staticPreset);
assert(!errors44.some(e => e.includes('defaultStartState')), 44, 'no start state errors');

// Test 45: no defaultEndState errors
const errors45 = validateCameraPathPreset(staticPreset);
assert(!errors45.some(e => e.includes('defaultEndState')), 45, 'no end state errors');

// Test 46: no NaN/Infinity errors
const errors46 = validateCameraPathPreset(staticPreset);
assert(!errors46.some(e => e.includes('non-finite') || e.includes('NaN') || e.includes('Infinity')), 46, 'no NaN/Infinity errors');

// Test 47: no FOV errors
const errors47 = validateCameraPathPreset(staticPreset);
assert(!errors47.some(e => e.toLowerCase().includes('fov')), 47, 'no FOV errors');

// Test 48: determinism 100 calls
let test48Pass = true;
const ref48 = staticPreset.evaluate(0.5);
for (let i = 0; i < 100; i++) {
  const r = staticPreset.evaluate(0.5);
  if (r.position[0] !== ref48.position[0] || r.fov !== ref48.fov) { test48Pass = false; break; }
}
assert(test48Pass, 48, '100 calls determinism');

// Test 49: full validation
const errors49 = validateCameraPathPreset(staticPreset);
assert(errors49.length === 0, 49, `full validation: ${JSON.stringify(errors49)}`);

// Test 50: speed scaling max distance is 0
let maxDist50 = 0;
for (let i = 0; i < 100; i++) {
  const t = i / 99;
  const r = staticPreset.evaluate(t, { speed: 0.5 });
  const dx = r.position[0] - staticPreset.defaultStartState.position[0];
  const dy = r.position[1] - staticPreset.defaultStartState.position[1];
  const dz = r.position[2] - staticPreset.defaultStartState.position[2];
  maxDist50 = Math.max(maxDist50, Math.sqrt(dx*dx + dy*dy + dz*dz));
}
assert(maxDist50 <= 1e-10, 50, `max distance should be 0, got ${maxDist50}`);

// Test 51: resolveCameraParams called (error on speed -1)
let test51 = false;
try { staticPreset.evaluate(0.5, { speed: -1 }); } catch (e) {
  test51 = e instanceof Error && e.message.includes('speed must be greater than 0');
}
assert(test51, 51, 'resolveCameraParams validation via error message');

// Test 52: compatible with OBJ-006 types (runtime check)
const errors52 = validateCameraPathPreset(staticPreset);
assert(errors52.length === 0, 52, 'type compatibility with OBJ-006');

// Test 53: toCameraState works
const frame53 = staticPreset.evaluate(0.5);
const state53 = toCameraState(frame53, 16/9);
assertDeepEqual(Array.from(state53.position), [0, 0, 5], 53, 'toCameraState position');
assertDeepEqual(Array.from(state53.lookAt), [0, 0, 0], 53, 'toCameraState lookAt');
assert(state53.fov === 50, 53, 'toCameraState fov');
assert(Math.abs(state53.aspectRatio - 16/9) < 1e-10, 53, 'toCameraState aspectRatio');
assert(state53.near === 0.1, 53, 'toCameraState near');
assert(state53.far === 100, 53, 'toCameraState far');

// Test 54: registry integration
const registry54 = { static: staticPreset };
assert(getCameraPath(registry54, 'static') === staticPreset, 54, 'getCameraPath');
assert(isCameraPathName(registry54, 'static') === true, 54, 'isCameraPathName');
assert(listCameraPathNames(registry54).includes('static'), 54, 'listCameraPathNames');
const forTunnel = getCameraPathsForGeometry(registry54, 'tunnel');
assert(forTunnel.some(p => p === staticPreset), 54, 'getCameraPathsForGeometry tunnel');

// Test 55: getCameraPathsForGeometry for all geometries
const registry55 = { static: staticPreset };
expectedGeometries.forEach(g => {
  const results = getCameraPathsForGeometry(registry55, g);
  assert(results.some(p => p === staticPreset), 55, `getCameraPathsForGeometry('${g}')`);
});

// Test 56: tags validation
assert(staticPreset.tags.includes('static'), 56, "tags includes 'static'");
assert(staticPreset.tags.every(t => typeof t === 'string' && t === t.toLowerCase()), 56, 'all tags lowercase');
assert(staticPreset.tags.length >= 1, 56, 'at least one tag');

// Test 57: no Node.js or browser APIs
const content57 = fileContent;
assert(!content57.includes('process.') && !content57.includes("require('fs')") && !content57.includes('Buffer') && !content57.includes('__dirname') && !content57.includes('__filename'), 57, 'no Node.js APIs');
assert(!content57.includes('window') && !content57.includes('document') && !content57.includes('requestAnimationFrame') && !content57.includes('navigator'), 57, 'no browser APIs');

// Test 58: only imports from allowed modules
const importLines = fileContent.split('\n').filter(l => l.includes('import'));
let test58Pass = true;
for (const line of importLines) {
  const match = line.match(/from ['"](.+)['"]/);
  if (match) {
    const path = match[1];
    if (!path.startsWith('../') && !path.startsWith('./') && !path.startsWith('src/camera/') && !path.startsWith('src/spatial/') && !path.startsWith('src/interpolation/')) {
      // Check if it resolves to camera/spatial/interpolation
      if (!path.includes('camera') && !path.includes('spatial') && !path.includes('interpolation')) {
        test58Pass = false;
        console.log(`Bad import: ${path}`);
      }
    }
  }
}
assert(test58Pass, 58, 'only imports from allowed modules');

// Test 59: near-boundary t values
const r59a = staticPreset.evaluate(1e-10);
assertDeepEqual(Array.from(r59a.position), [0, 0, 5], 59, 't=1e-10');
assert(r59a.fov === 50, 59, 't=1e-10 fov');
const r59b = staticPreset.evaluate(1 - 1e-10);
assertDeepEqual(Array.from(r59b.position), [0, 0, 5], 59, 't=1-1e-10');

// Test 60: midpoint
const r60 = staticPreset.evaluate(0.5);
assertDeepEqual(Array.from(r60.position), [0, 0, 5], 60, 'midpoint position');
assert(r60.fov === 50, 60, 'midpoint fov');

// Test 61: offset only params
let test61 = false;
try {
  const r = staticPreset.evaluate(0.5, { offset: [1, 2, 3] });
  test61 = deepEqual(Array.from(r.position), [0, 0, 5]);
} catch (e) { /* fail */ }
assert(test61, 61, 'offset-only params should work');

// Test 62: Number.MIN_VALUE speed
let test62 = false;
try {
  const r = staticPreset.evaluate(0.5, { speed: Number.MIN_VALUE });
  test62 = deepEqual(Array.from(r.position), [0, 0, 5]);
} catch (e) { /* fail */ }
assert(test62, 62, 'Number.MIN_VALUE speed should work');

// Test 63: comprehensive end-to-end
let test63Pass = true;
const e63 = validateCameraPathPreset(staticPreset);
if (e63.length !== 0) test63Pass = false;
const reg63 = { static: staticPreset };
if (getCameraPath(reg63, 'static') !== staticPreset) test63Pass = false;
if (!getCameraPathsForGeometry(reg63, 'stage').some(p => p === staticPreset)) test63Pass = false;
for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
  const r = staticPreset.evaluate(t);
  if (!deepEqual(Array.from(r.position), [0, 0, 5]) || r.fov !== 50) test63Pass = false;
}
const frame63 = staticPreset.evaluate(0.5);
const state63 = toCameraState(frame63, 1920/1080);
if (state63.near !== 0.1 || state63.far !== 100) test63Pass = false;
try { staticPreset.evaluate(0.5, { speed: -1 }); test63Pass = false; } catch (e) { /* expected */ }
try { staticPreset.evaluate(0.5, { easing: 'bogus' }); test63Pass = false; } catch (e) { /* expected */ }
assert(test63Pass, 63, 'comprehensive e2e');

// Test 64: OBJ-006 conformance pattern
let test64Pass = true;
// Boundary start
const bs64 = staticPreset.evaluate(0);
for (let i = 0; i < 3; i++) {
  if (Math.abs(bs64.position[i] - staticPreset.defaultStartState.position[i]) > 1e-6) test64Pass = false;
}
// Boundary end
const be64 = staticPreset.evaluate(1);
for (let i = 0; i < 3; i++) {
  if (Math.abs(be64.position[i] - staticPreset.defaultEndState.position[i]) > 1e-6) test64Pass = false;
}
// Continuity
for (let i = 0; i < 100; i++) {
  const r = staticPreset.evaluate(i / 99);
  if ([...r.position, ...r.lookAt, r.fov].some(v => !Number.isFinite(v))) test64Pass = false;
}
// FOV range
for (let i = 0; i < 100; i++) {
  const r = staticPreset.evaluate(i / 99);
  if (r.fov < staticPreset.oversizeRequirements.fovRange[0] - 1e-6) test64Pass = false;
  if (r.fov > staticPreset.oversizeRequirements.fovRange[1] + 1e-6) test64Pass = false;
}
// Determinism
const ref64 = staticPreset.evaluate(0.5);
for (let i = 0; i < 100; i++) {
  const r = staticPreset.evaluate(0.5);
  if (r.position[0] !== ref64.position[0]) test64Pass = false;
}
// Full validation
if (validateCameraPathPreset(staticPreset).length !== 0) test64Pass = false;
// Speed scaling
let maxDist64 = 0;
for (let i = 0; i < 100; i++) {
  const r = staticPreset.evaluate(i/99, { speed: 0.5 });
  const d = Math.sqrt(r.position.reduce((s, v, j) => s + (v - staticPreset.defaultStartState.position[j])**2, 0));
  maxDist64 = Math.max(maxDist64, d);
}
if (maxDist64 > 1e-10) test64Pass = false;
// Easing override
const el64 = staticPreset.evaluate(0.5, { easing: 'linear' });
const ei64 = staticPreset.evaluate(0.5, { easing: 'ease_in' });
if (!deepEqual(Array.from(el64.position), Array.from(ei64.position))) test64Pass = false;
assert(test64Pass, 64, 'OBJ-006 conformance');

// Test 65: comprehensive metadata
let test65Pass = true;
if (staticPreset.name !== 'static') test65Pass = false;
if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(staticPreset.name)) test65Pass = false;
if (!staticPreset.description || staticPreset.description.length === 0) test65Pass = false;
if (staticPreset.defaultEasing !== 'linear') test65Pass = false;
if (staticPreset.compatibleGeometries.length !== 8) test65Pass = false;
expectedGeometries.forEach(g => { if (!staticPreset.compatibleGeometries.includes(g)) test65Pass = false; });
if (!Array.isArray(staticPreset.tags) || staticPreset.tags.length === 0 || !staticPreset.tags.includes('static')) test65Pass = false;
if (!deepEqual(Array.from(staticPreset.defaultStartState.position), Array.from(staticPreset.defaultEndState.position))) test65Pass = false;
if (staticPreset.defaultStartState.fov !== staticPreset.defaultEndState.fov) test65Pass = false;
if (!deepEqual(Array.from(staticPreset.defaultStartState.position), [0, 0, 5])) test65Pass = false;
if (staticPreset.defaultStartState.fov !== 50) test65Pass = false;
if (staticPreset.oversizeRequirements.maxDisplacementX !== 0) test65Pass = false;
if (staticPreset.oversizeRequirements.maxDisplacementY !== 0) test65Pass = false;
if (staticPreset.oversizeRequirements.maxDisplacementZ !== 0) test65Pass = false;
if (staticPreset.oversizeRequirements.fovRange[0] !== 50 || staticPreset.oversizeRequirements.fovRange[1] !== 50) test65Pass = false;
if (staticPreset.oversizeRequirements.recommendedOversizeFactor !== 1.0) test65Pass = false;
assert(test65Pass, 65, 'comprehensive metadata');

// Summary
console.log('\n========================================');
console.log(`PASSED: ${passed}`);
console.log(`FAILED: ${failed}`);
if (failures.length > 0) {
  console.log('\nFAILURES:');
  failures.forEach(f => console.log('  ' + f));
}
console.log('========================================');
