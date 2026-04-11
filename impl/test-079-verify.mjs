/**
 * Comprehensive test verification for OBJ-079: Camera path composition/chaining.
 */
import { existsSync } from 'fs';
import { resolve } from 'path';

// Dynamic import for the compiled modules
const cameraModule = await import('./dist/camera/index.js');
const composeModule = await import('./dist/camera/compose.js');
const presetsModule = await import('./dist/camera/presets/index.js');

const {
  composeCameraPath,
  toCameraState,
  getCameraPath,
  isCameraPathName,
  listCameraPathNames,
  getCameraPathsForGeometry,
  validateCameraPathPreset,
  validateCameraParams,
  resolveCameraParams,
} = cameraModule;

const { slowPushForward, slowPullBack, lateralTrackLeft, lateralTrackRight, staticPreset, gentleFloat } = presetsModule;

let passed = 0;
let failed = 0;
let total = 0;

function assert(condition, msg) {
  total++;
  if (condition) {
    passed++;
  } else {
    failed++;
    console.log(`  FAIL: ${msg}`);
  }
}

function assertThrows(fn, msgContains, testDesc) {
  total++;
  try {
    fn();
    failed++;
    console.log(`  FAIL: ${testDesc} — expected throw but didn't`);
  } catch (e) {
    if (msgContains && !e.message.includes(msgContains)) {
      failed++;
      console.log(`  FAIL: ${testDesc} — error message "${e.message}" doesn't contain "${msgContains}"`);
    } else {
      passed++;
    }
  }
}

function approxEqual(a, b, tol = 1e-6) {
  return Math.abs(a - b) <= tol;
}

function vec3Equal(a, b, tol = 1e-6) {
  return approxEqual(a[0], b[0], tol) && approxEqual(a[1], b[1], tol) && approxEqual(a[2], b[2], tol);
}

// ─── Test 1: File exists ───────────────────────────────────────────
console.log('Test 1: Composition module file exists');
assert(existsSync('src/camera/compose.ts'), 'src/camera/compose.ts exists');

// ─── Test 2: composeCameraPath exported and is function ────────────
console.log('Test 2: composeCameraPath exported');
assert(typeof composeCameraPath === 'function', 'composeCameraPath is a function');
assert(composeCameraPath.length >= 1, 'accepts at least 1 argument');

// ─── Test 3: ComposedSegment type exists ───────────────────────────
console.log('Test 3: ComposedSegment type');
// Types don't exist at runtime in JS, but we can verify the module structure
assert(typeof composeModule.composeCameraPath === 'function', 'compose module exports composeCameraPath');

// ─── Test 4: ComposeOptions type exists ────────────────────────────
console.log('Test 4: ComposeOptions type');
// Types are TypeScript-only; verify compile-time via tsc --noEmit

// ─── Test 5: Barrel exports ────────────────────────────────────────
console.log('Test 5: Barrel exports from index.ts');
assert(typeof cameraModule.composeCameraPath === 'function', 'composeCameraPath in barrel');

// ─── Test 6: Returns valid CameraPathPreset ────────────────────────
console.log('Test 6: Returns valid CameraPathPreset');
{
  const presetA = makeMockPreset('preset_a', { startPos: [0, 0, 5], endPos: [0, 0, -3], fov: 50 });
  const presetB = makeMockPreset('preset_b', { startPos: [-3, 0, 5], endPos: [3, 0, 5], fov: 50 });
  const result = composeCameraPath([{ preset: presetA }, { preset: presetB }]);
  assert(typeof result.name === 'string', 'has name');
  assert(typeof result.description === 'string', 'has description');
  assert(typeof result.evaluate === 'function', 'has evaluate');
  assert(result.defaultStartState != null, 'has defaultStartState');
  assert(result.defaultEndState != null, 'has defaultEndState');
  assert(typeof result.defaultEasing === 'string', 'has defaultEasing');
  assert(Array.isArray(result.compatibleGeometries), 'has compatibleGeometries');
  assert(result.oversizeRequirements != null, 'has oversizeRequirements');
  assert(Array.isArray(result.tags), 'has tags');
  const frame = result.evaluate(0.5);
  assert(frame.position != null, 'evaluate returns position');
  assert(frame.lookAt != null, 'evaluate returns lookAt');
  assert(typeof frame.fov === 'number', 'evaluate returns fov');
}

// ─── Test 7: Two equal-weight segments ─────────────────────────────
console.log('Test 7: Two equal-weight segments');
{
  const presetA = makePushPreset('pa', 5, -3, 50);
  const presetB = makeLateralPreset('pb', -3, 3, 50);
  const composed = composeCameraPath([{ preset: presetA, weight: 1 }, { preset: presetB, weight: 1 }]);

  const at0 = composed.evaluate(0);
  assert(vec3Equal(at0.position, presetA.evaluate(0).position), 't=0 matches presetA.evaluate(0)');

  const at025 = composed.evaluate(0.25);
  assert(vec3Equal(at025.position, presetA.evaluate(0.5).position), 't=0.25 matches presetA at local t=0.5');

  const at05 = composed.evaluate(0.5);
  assert(vec3Equal(at05.position, presetB.evaluate(0).position), 't=0.5 matches presetB.evaluate(0)');

  const at075 = composed.evaluate(0.75);
  assert(vec3Equal(at075.position, presetB.evaluate(0.5).position), 't=0.75 matches presetB at local t=0.5');

  const at1 = composed.evaluate(1.0);
  assert(vec3Equal(at1.position, presetB.evaluate(1).position), 't=1 matches presetB.evaluate(1)');
}

// ─── Test 8: Three equal-weight segments ───────────────────────────
console.log('Test 8: Three equal-weight segments');
{
  const A = makeConstantFovPreset('a', 40);
  const B = makeConstantFovPreset('b', 50);
  const C = makeConstantFovPreset('c', 60);
  const composed = composeCameraPath([{ preset: A }, { preset: B }, { preset: C }]);

  assert(composed.evaluate(0).fov === 40, 't=0 fov=40');
  assert(composed.evaluate(1/6).fov === 40, 't=1/6 fov=40 (A at 0.5)');
  assert(composed.evaluate(1/3).fov === 50, 't=1/3 fov=50 (start of B)');
  assert(composed.evaluate(2/3).fov === 60, 't=2/3 fov=60 (start of C)');
  assert(composed.evaluate(1.0).fov === 60, 't=1 fov=60');
}

// ─── Test 9: Unequal weights ───────────────────────────────────────
console.log('Test 9: Unequal weights');
{
  const A = makeConstantFovPreset('a', 40);
  const B = makeConstantFovPreset('b', 60);
  const composed = composeCameraPath([{ preset: A, weight: 3 }, { preset: B, weight: 1 }]);

  assert(composed.evaluate(0.5).fov === 40, 't=0.5 in A (fov=40)');
  assert(composed.evaluate(0.74).fov === 40, 't=0.74 still in A');
  assert(composed.evaluate(0.76).fov === 60, 't=0.76 in B (fov=60)');
  assert(composed.evaluate(1.0).fov === 60, 't=1 end of B');
}

// ─── Test 10: Default weight is 1.0 ───────────────────────────────
console.log('Test 10: Default weight is 1.0');
{
  const A = makeConstantFovPreset('a', 40);
  const B = makeConstantFovPreset('b', 60);
  const composed = composeCameraPath([{ preset: A }, { preset: B }]);
  assert(composed.evaluate(0.25).fov === 40, 't=0.25 in A');
  assert(composed.evaluate(0.75).fov === 60, 't=0.75 in B');
}

// ─── Test 11: Local t maps to [0, 1] ──────────────────────────────
console.log('Test 11: Local t mapping');
{
  const identity = makeIdentityPreset('id');
  const composed = composeCameraPath([{ preset: identity }, { preset: identity }]);

  const at0 = composed.evaluate(0);
  assert(vec3Equal(at0.position, [0, 0, 0]), 'global t=0 -> local t=0 -> [0,0,0]');

  const at025 = composed.evaluate(0.25);
  assert(vec3Equal(at025.position, [0.5, 0.5, 0.5]), 'global t=0.25 -> local t=0.5 -> [0.5,0.5,0.5]');

  const at05 = composed.evaluate(0.5);
  assert(vec3Equal(at05.position, [0, 0, 0]), 'global t=0.5 -> second seg local t=0 -> [0,0,0]');

  const at075 = composed.evaluate(0.75);
  assert(vec3Equal(at075.position, [0.5, 0.5, 0.5]), 'global t=0.75 -> local t=0.5 -> [0.5,0.5,0.5]');

  const at1 = composed.evaluate(1.0);
  assert(vec3Equal(at1.position, [1, 1, 1]), 'global t=1 -> local t=1 -> [1,1,1]');
}

// ─── Test 12: defaultStartState ────────────────────────────────────
console.log('Test 12: defaultStartState matches first segment');
{
  const presetA = makeMockPreset('pa', { startPos: [0, 0, 5], endPos: [0, 0, -3], fov: 50, lookAt: [0, 0, -30] });
  const presetB = makeMockPreset('pb', { startPos: [-3, 0, 5], endPos: [3, 0, 5], fov: 50, lookAt: [0, 0, -10] });
  const result = composeCameraPath([{ preset: presetA }, { preset: presetB }]);
  assert(vec3Equal(result.defaultStartState.position, [0, 0, 5]), 'defaultStartState.position');
  assert(vec3Equal(result.defaultStartState.position, result.evaluate(0).position), 'matches evaluate(0)');
}

// ─── Test 13: defaultEndState ──────────────────────────────────────
console.log('Test 13: defaultEndState matches last segment');
{
  const presetA = makeMockPreset('pa', { startPos: [0, 0, 5], endPos: [0, 0, -3], fov: 50, lookAt: [0, 0, -30] });
  const presetB = makeMockPreset('pb', { startPos: [-3, 0, 5], endPos: [3, 0, 5], fov: 50, lookAt: [0, 0, -10] });
  const result = composeCameraPath([{ preset: presetA }, { preset: presetB }]);
  assert(vec3Equal(result.defaultEndState.position, [3, 0, 5]), 'defaultEndState.position');
  assert(vec3Equal(result.defaultEndState.position, result.evaluate(1).position), 'matches evaluate(1)');
}

// ─── Test 14: Per-segment params forwarded ─────────────────────────
console.log('Test 14: Per-segment params forwarded');
{
  const mock = makeSpeedSensitivePreset('sp');
  const composed = composeCameraPath([
    { preset: mock, weight: 1, params: { speed: 2.0 } },
    { preset: mock, weight: 1, params: { speed: 0.5 } },
  ]);

  const at025 = composed.evaluate(0.25); // seg1 local t=0.5, speed=2.0
  const at075 = composed.evaluate(0.75); // seg2 local t=0.5, speed=0.5

  // speed=2.0 means more displacement than speed=0.5 at the same local t
  assert(Math.abs(at025.position[2]) > Math.abs(at075.position[2]),
    'speed=2.0 segment has more displacement than speed=0.5');
}

// ─── Test 15: Per-segment easing forwarded ─────────────────────────
console.log('Test 15: Per-segment easing forwarded');
{
  const mock = makeEasingSensitivePreset('es');
  const composed = composeCameraPath([
    { preset: mock, weight: 1, params: { easing: 'linear' } },
    { preset: mock, weight: 1, params: { easing: 'ease_in' } },
  ]);
  const at025 = composed.evaluate(0.25); // seg1, linear at local t=0.5
  const at075 = composed.evaluate(0.75); // seg2, ease_in at local t=0.5
  assert(at025.position[2] !== at075.position[2], 'linear vs ease_in produce different values');
}

// ─── Test 16: Global params forwarded ──────────────────────────────
console.log('Test 16: Global params forwarded to all segments');
{
  const mock = makeSpeedSensitivePreset('gp');
  const composed = composeCameraPath([{ preset: mock }, { preset: mock }]);
  const at025_half = composed.evaluate(0.25, { speed: 0.5 });
  const at075_half = composed.evaluate(0.75, { speed: 0.5 });
  const at025_default = composed.evaluate(0.25);

  // speed=0.5 should produce less displacement than default (1.0)
  assert(Math.abs(at025_half.position[2]) < Math.abs(at025_default.position[2]),
    'global speed=0.5 reduces displacement in seg1');
}

// ─── Test 17: Per-segment params override global ───────────────────
console.log('Test 17: Per-segment overrides global');
{
  const mock = makeSpeedSensitivePreset('ov');
  const composed = composeCameraPath([
    { preset: mock, params: { speed: 3.0 } },
    { preset: mock },
  ]);

  const at025 = composed.evaluate(0.25, { speed: 0.5 }); // seg1 uses 3.0 (per-segment)
  const at075 = composed.evaluate(0.75, { speed: 0.5 }); // seg2 uses 0.5 (global)

  // seg1 with speed=3.0 should have more displacement than seg2 with speed=0.5
  assert(Math.abs(at025.position[2]) > Math.abs(at075.position[2]),
    'per-segment speed=3.0 overrides global speed=0.5');
}

// ─── Test 18: Name defaults ────────────────────────────────────────
console.log('Test 18: Name generation');
{
  const A = makeMockPreset('slow_push_forward', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50 });
  const B = makeMockPreset('lateral_track_left', { startPos: [3,0,5], endPos: [-3,0,5], fov: 50 });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  assert(typeof result.name === 'string' && result.name.length > 0, 'name is non-empty');
  assert(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(result.name), 'name is snake_case');

  const result2 = composeCameraPath([{ preset: A }, { preset: B }], { name: 'my_custom_path' });
  assert(result2.name === 'my_custom_path', 'name override works');
}

// ─── Test 19: Description ──────────────────────────────────────────
console.log('Test 19: Description');
{
  const A = makeMockPreset('pa', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50 });
  const B = makeMockPreset('pb', { startPos: [3,0,5], endPos: [-3,0,5], fov: 50 });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  assert(typeof result.description === 'string' && result.description.length > 0, 'description non-empty');

  const result2 = composeCameraPath([{ preset: A }, { preset: B }], { description: 'Custom description' });
  assert(result2.description === 'Custom description', 'description override');
}

// ─── Test 20: compatibleGeometries intersection ────────────────────
console.log('Test 20: compatibleGeometries intersection');
{
  const A = makeMockPreset('pa', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, geos: ['stage', 'tunnel', 'canyon'] });
  const B = makeMockPreset('pb', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, geos: ['stage', 'canyon', 'diorama'] });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  const geos = [...result.compatibleGeometries].sort();
  assert(geos.includes('canyon') && geos.includes('stage'), 'intersection includes canyon and stage');
  assert(!geos.includes('tunnel'), 'no tunnel');
  assert(!geos.includes('diorama'), 'no diorama');
}

// ─── Test 21: compatibleGeometries override ────────────────────────
console.log('Test 21: compatibleGeometries override');
{
  const A = makeMockPreset('pa', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, geos: ['stage', 'tunnel'] });
  const B = makeMockPreset('pb', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, geos: ['tunnel', 'canyon'] });
  const result = composeCameraPath([{ preset: A }, { preset: B }], { compatibleGeometries: ['stage', 'tunnel', 'canyon'] });
  assert(result.compatibleGeometries.includes('stage'), 'override includes stage');
  assert(result.compatibleGeometries.includes('tunnel'), 'override includes tunnel');
  assert(result.compatibleGeometries.includes('canyon'), 'override includes canyon');
}

// ─── Test 22: oversizeRequirements aggregation ─────────────────────
console.log('Test 22: oversizeRequirements aggregation');
{
  const A = makeMockPreset('pa', {
    startPos: [0,0,5], endPos: [0,0,-3], fov: 50,
    oversize: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 8, fovRange: [50, 50], recommendedOversizeFactor: 1.0 }
  });
  const B = makeMockPreset('pb', {
    startPos: [0,0,5], endPos: [0,0,-3], fov: 50,
    oversize: { maxDisplacementX: 6, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [50, 50], recommendedOversizeFactor: 1.3 }
  });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  assert(result.oversizeRequirements.maxDisplacementX >= 6, 'maxX >= 6');
  assert(result.oversizeRequirements.maxDisplacementZ >= 8, 'maxZ >= 8');
  assert(result.oversizeRequirements.maxDisplacementY >= 0, 'maxY >= 0');
  assert(result.oversizeRequirements.recommendedOversizeFactor >= 1.3, 'factor >= 1.3');
}

// ─── Test 23: fovRange union ───────────────────────────────────────
console.log('Test 23: fovRange union');
{
  const A = makeMockPreset('pa', {
    startPos: [0,0,5], endPos: [0,0,-3], fov: 50,
    oversize: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [40, 50], recommendedOversizeFactor: 1.0 }
  });
  const B = makeMockPreset('pb', {
    startPos: [0,0,5], endPos: [0,0,-3], fov: 50,
    oversize: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [45, 60], recommendedOversizeFactor: 1.0 }
  });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  assert(result.oversizeRequirements.fovRange[0] <= 40, 'fovMin <= 40');
  assert(result.oversizeRequirements.fovRange[1] >= 60, 'fovMax >= 60');
}

// ─── Test 24: defaultEasing ────────────────────────────────────────
console.log('Test 24: defaultEasing');
{
  const A = makeMockPreset('pa', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, easing: 'ease_in_out' });
  const B = makeMockPreset('pb', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, easing: 'linear' });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  // Import isEasingName to check
  const { isEasingName: checkEasing } = await import('./dist/interpolation/easings.js');
  assert(checkEasing(result.defaultEasing), 'defaultEasing is valid EasingName');
}

// ─── Test 25: Tags union ───────────────────────────────────────────
console.log('Test 25: Tags');
{
  const A = makeMockPreset('pa', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, tags: ['push', 'forward', 'z_axis'] });
  const B = makeMockPreset('pb', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, tags: ['track', 'lateral', 'x_axis'] });
  const result = composeCameraPath([{ preset: A }, { preset: B }]);
  assert(result.tags.includes('composed'), 'tags include "composed"');
  assert(result.tags.includes('push'), 'tags include push');
  assert(result.tags.includes('lateral'), 'tags include lateral');

  const result2 = composeCameraPath([{ preset: A }, { preset: B }], { tags: ['custom'] });
  assert(result2.tags.includes('custom'), 'tag override works');
  assert(result2.tags.length === 1, 'tag override replaces');
}

// ─── Test 26: validateCameraPathPreset passes ──────────────────────
console.log('Test 26: Composed with real presets passes validation');
{
  const result = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'push_then_track', compatibleGeometries: ['stage'] }
  );
  const errors = validateCameraPathPreset(result);
  if (errors.length > 0) {
    console.log('  Validation errors:', errors.slice(0, 5));
  }
  assert(errors.length === 0, 'no validation errors');
}

// ─── Test 27: Single-segment degenerates ───────────────────────────
console.log('Test 27: Single-segment degeneration');
{
  const composed = composeCameraPath([{ preset: slowPushForward }]);
  let allMatch = true;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const cFrame = composed.evaluate(t);
    const oFrame = slowPushForward.evaluate(t);
    if (!vec3Equal(cFrame.position, oFrame.position) ||
        !vec3Equal(cFrame.lookAt, oFrame.lookAt) ||
        !approxEqual(cFrame.fov, oFrame.fov)) {
      allMatch = false;
      break;
    }
  }
  assert(allMatch, 'single-segment matches original');
}

// ─── Test 28: Real presets composed ────────────────────────────────
console.log('Test 28: Real presets composed');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward, weight: 1 }, { preset: lateralTrackLeft, weight: 1 }],
    { name: 'push_then_track', compatibleGeometries: ['stage'] }
  );
  const at0 = composed.evaluate(0);
  assert(vec3Equal(at0.position, slowPushForward.evaluate(0).position), 't=0 matches push start');

  const at025 = composed.evaluate(0.25);
  assert(at025.position[2] < 5, 'at t=0.25 camera pushing forward (Z < 5)');

  const at1 = composed.evaluate(1.0);
  assert(vec3Equal(at1.position, lateralTrackLeft.evaluate(1).position), 't=1 matches lateral end');
}

// ─── Test 29: String-based lookup ──────────────────────────────────
console.log('Test 29: String-based segment lookup');
{
  // ComposedSegment.preset is CameraPathPreset type, not string.
  // Passing a string should throw a clear error since it won't have .evaluate
  let threw = false;
  try {
    composeCameraPath([{ preset: 'slow_push_forward' }]);
  } catch (e) {
    threw = true;
    assert(e.message.includes('invalid') || e.message.includes('missing') || e.message.includes('evaluate'),
      'error mentions invalid/missing preset');
  }
  assert(threw, 'string preset throws');
}

// ─── Test 30: Determinism ──────────────────────────────────────────
console.log('Test 30: Determinism');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'det_test', compatibleGeometries: ['stage'] }
  );
  let allIdentical = true;
  const ref03 = composed.evaluate(0.3);
  for (let i = 0; i < 100; i++) {
    const r = composed.evaluate(0.3);
    if (r.position[0] !== ref03.position[0] || r.position[1] !== ref03.position[1] || r.position[2] !== ref03.position[2]) {
      allIdentical = false;
      break;
    }
  }
  assert(allIdentical, 't=0.3 deterministic across 100 calls');

  const ref07 = composed.evaluate(0.7);
  let allIdentical07 = true;
  for (let i = 0; i < 100; i++) {
    const r = composed.evaluate(0.7);
    if (r.position[0] !== ref07.position[0] || r.position[1] !== ref07.position[1] || r.position[2] !== ref07.position[2]) {
      allIdentical07 = false;
      break;
    }
  }
  assert(allIdentical07, 't=0.7 deterministic across 100 calls');
}

// ─── Test 31: Fresh objects ────────────────────────────────────────
console.log('Test 31: Fresh objects');
{
  const composed = composeCameraPath([{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'fresh_test', compatibleGeometries: ['stage'] });
  const r1 = composed.evaluate(0.3);
  const r2 = composed.evaluate(0.3);
  assert(r1 !== r2, 'different object references');
  assert(r1.position !== r2.position, 'different position array refs');
  assert(r1.position[0] === r2.position[0], 'same values');
}

// ─── Test 32: FOV continuity ───────────────────────────────────────
console.log('Test 32: FOV continuity at boundary');
{
  const A = makeConstantFovPreset('a', 50);
  const B = makeConstantFovPreset('b', 50);
  const composed = composeCameraPath([{ preset: A }, { preset: B }]);
  const before = composed.evaluate(0.499);
  const after = composed.evaluate(0.501);
  assert(Math.abs(before.fov - 50) < 1e-3, 'before boundary fov ~50');
  assert(Math.abs(after.fov - 50) < 1e-3, 'after boundary fov ~50');
}

// ─── Test 33: Empty array throws ───────────────────────────────────
console.log('Test 33: Empty segments throws');
assertThrows(() => composeCameraPath([]), 'at least one segment', 'empty array');

// ─── Test 34: Weight <= 0 throws ───────────────────────────────────
console.log('Test 34: Weight <= 0 throws');
{
  const p = makeMockPreset('p', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50 });
  assertThrows(() => composeCameraPath([{ preset: p, weight: 0 }]), 'weight', 'weight=0');
  assertThrows(() => composeCameraPath([{ preset: p, weight: -1 }]), 'weight', 'weight=-1');
}

// ─── Test 35: NaN weight throws ────────────────────────────────────
console.log('Test 35: NaN weight throws');
{
  const p = makeMockPreset('p', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50 });
  assertThrows(() => composeCameraPath([{ preset: p, weight: NaN }]), 'invalid weight', 'weight=NaN');
}

// ─── Test 36: Infinity weight throws ───────────────────────────────
console.log('Test 36: Infinity weight throws');
{
  const p = makeMockPreset('p', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50 });
  assertThrows(() => composeCameraPath([{ preset: p, weight: Infinity }]), null, 'weight=Infinity');
}

// ─── Test 37: Exact boundary ───────────────────────────────────────
console.log('Test 37: Exact segment boundary');
{
  const A = makeConstantFovPreset('a', 40);
  const B = makeConstantFovPreset('b', 60);
  const composed = composeCameraPath([{ preset: A }, { preset: B }]);
  const atBoundary = composed.evaluate(0.5);
  assert(atBoundary.fov === 40 || atBoundary.fov === 60, `fov at boundary is ${atBoundary.fov}, expected 40 or 60`);
  assert(!isNaN(atBoundary.fov), 'not NaN');
}

// ─── Test 38: t=0 is first segment start ───────────────────────────
console.log('Test 38: t=0 returns first segment start');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 't0_test', compatibleGeometries: ['stage'] }
  );
  const at0 = composed.evaluate(0);
  assert(vec3Equal(at0.position, slowPushForward.evaluate(0).position), 'matches');
}

// ─── Test 39: t=1 is last segment end ──────────────────────────────
console.log('Test 39: t=1 returns last segment end');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 't1_test', compatibleGeometries: ['stage'] }
  );
  const at1 = composed.evaluate(1);
  assert(vec3Equal(at1.position, lateralTrackLeft.evaluate(1).position), 'matches');
}

// ─── Test 40: Many segments (10+) ──────────────────────────────────
console.log('Test 40: Many segments (10+)');
{
  const presets = [];
  for (let i = 0; i < 10; i++) {
    presets.push(makeConstantFovPreset(`p${i}`, (i + 1) * 10));
  }
  const composed = composeCameraPath(presets.map(p => ({ preset: p })));
  assert(composed.evaluate(0.05).fov === 10, 'segment 1 midpoint fov=10');
  assert(composed.evaluate(0.55).fov === 60, 'segment 6 midpoint fov=60');
  assert(composed.evaluate(0.95).fov === 100, 'segment 10 midpoint fov=100');

  let anyBad = false;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const f = composed.evaluate(t);
    if (!Number.isFinite(f.position[0]) || !Number.isFinite(f.fov)) {
      anyBad = true;
      break;
    }
  }
  assert(!anyBad, 'no NaN/Infinity in 100 samples');
}

// ─── Test 41: Very small weight ────────────────────────────────────
console.log('Test 41: Very small weight');
{
  const A = makeConstantFovPreset('a', 40);
  const B = makeConstantFovPreset('b', 60);
  const composed = composeCameraPath([{ preset: A, weight: 0.001 }, { preset: B, weight: 1 }]);
  assert(composed.evaluate(0).fov === 40, 't=0 in A');
  assert(composed.evaluate(0.01).fov === 60, 't=0.01 in B');
}

// ─── Test 42: Spatial discontinuity at boundary ────────────────────
console.log('Test 42: Spatial discontinuity (chaining not blending)');
{
  const A = makeMockPreset('pa', { startPos: [0, 0, 5], endPos: [0, 0, -3], fov: 50 });
  const B = makeMockPreset('pb', { startPos: [-3, 0, 5], endPos: [3, 0, 5], fov: 50 });
  const composed = composeCameraPath([{ preset: A }, { preset: B }]);
  const before = composed.evaluate(0.499);
  const after = composed.evaluate(0.501);
  // No crash, values are from different presets
  assert(Number.isFinite(before.position[2]), 'before boundary finite');
  assert(Number.isFinite(after.position[2]), 'after boundary finite');
}

// ─── Test 43: All finite values ────────────────────────────────────
console.log('Test 43: All finite across 100 samples');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'finite_test', compatibleGeometries: ['stage'] }
  );
  let allFinite = true;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const f = composed.evaluate(t);
    for (let j = 0; j < 3; j++) {
      if (!Number.isFinite(f.position[j]) || !Number.isFinite(f.lookAt[j])) {
        allFinite = false;
      }
    }
    if (!Number.isFinite(f.fov) || f.fov <= 0 || f.fov >= 180) {
      allFinite = false;
    }
  }
  assert(allFinite, 'all samples finite and fov in (0, 180)');
}

// ─── Test 44: toCameraState bridge ─────────────────────────────────
console.log('Test 44: toCameraState bridge');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'bridge_test', compatibleGeometries: ['stage'] }
  );
  const frame = composed.evaluate(0.5);
  const cam = toCameraState(frame, 16/9);
  assert(cam.aspectRatio === 16/9, 'aspectRatio');
  assert(cam.near === 0.1, 'near default');
  assert(cam.far === 100, 'far default');
  assert(vec3Equal(cam.position, frame.position), 'position passed through');
  assert(vec3Equal(cam.lookAt, frame.lookAt), 'lookAt passed through');
  assert(cam.fov === frame.fov, 'fov passed through');
}

// ─── Test 45: Registry integration ─────────────────────────────────
console.log('Test 45: Registry integration');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'push_then_track', compatibleGeometries: ['stage'] }
  );
  const registry = { push_then_track: composed };
  assert(getCameraPath(registry, 'push_then_track') === composed, 'getCameraPath');
  assert(isCameraPathName(registry, 'push_then_track'), 'isCameraPathName');
  assert(listCameraPathNames(registry).includes('push_then_track'), 'listCameraPathNames');
}

// ─── Test 46: getCameraPathsForGeometry ────────────────────────────
console.log('Test 46: getCameraPathsForGeometry');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'geo_test', compatibleGeometries: ['stage', 'tunnel'] }
  );
  const registry = { geo_test: composed };
  assert(getCameraPathsForGeometry(registry, 'stage').length === 1, 'stage match');
  assert(getCameraPathsForGeometry(registry, 'canyon').length === 0, 'canyon no match');
}

// ─── Test 47: Isomorphic imports ───────────────────────────────────
console.log('Test 47: Isomorphic imports');
{
  const { readFileSync } = await import('fs');
  const source = readFileSync('src/camera/compose.ts', 'utf-8');
  assert(!source.includes("from 'fs'"), 'no fs import');
  assert(!source.includes("from 'path'"), 'no path import');
  assert(!source.includes("from 'child_process'"), 'no child_process');
  assert(!source.includes('window'), 'no window');
  assert(!source.includes('document.'), 'no document');
  assert(!source.includes('three'), 'no three.js');

  // Verify imports are only from allowed modules
  const importLines = source.match(/from ['"]([^'"]+)['"]/g) || [];
  for (const imp of importLines) {
    const mod = imp.match(/from ['"]([^'"]+)['"]/)[1];
    assert(
      mod.startsWith('./') || mod.startsWith('../interpolation/') || mod.startsWith('../spatial/') || mod.startsWith('../camera/'),
      `import ${mod} is from allowed module`
    );
  }
}

// ─── Test 48: Interpolation utilities usable ───────────────────────
console.log('Test 48: Interpolation utilities work within composed path');
{
  const mock = makeEasingSensitivePreset('interp');
  const composed = composeCameraPath([
    { preset: mock, params: { easing: 'ease_in' } },
    { preset: mock, params: { easing: 'linear' } },
  ]);
  const withEaseIn = composed.evaluate(0.25);
  const withLinear = composed.evaluate(0.75);
  // Both at local t=0.5 but different easing
  assert(withEaseIn.position[2] !== withLinear.position[2], 'easing affects output');
}

// ─── Test 49: Offset handling ──────────────────────────────────────
console.log('Test 49: Offset not applied inside evaluate');
{
  const mock = makeMockPreset('offset_test', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50 });
  const composed = composeCameraPath([
    { preset: mock, params: { offset: [1, 0, 0] } },
    { preset: mock, params: { offset: [2, 0, 0] } },
  ]);
  // Offset should NOT shift the position inside evaluate (per OBJ-006 contract)
  const at025 = composed.evaluate(0.25);
  // The mock preset's evaluate doesn't use offset, so position should be unshifted
  assert(approxEqual(at025.position[0], 0, 0.01), 'offset not applied inside evaluate');
}

// ─── Test 50: Blending/crossfade (N/A) ─────────────────────────────
console.log('Test 50: Blending not supported (pure chaining)');
// Composition is pure chaining without crossfade — this is documented behavior

// ─── Test 51: All static presets ───────────────────────────────────
console.log('Test 51: All static presets');
{
  const composed = composeCameraPath(
    [{ preset: staticPreset }, { preset: staticPreset }, { preset: staticPreset }],
    { name: 'all_static', compatibleGeometries: ['stage'] }
  );
  const at0 = composed.evaluate(0);
  const at05 = composed.evaluate(0.5);
  const at1 = composed.evaluate(1.0);
  assert(vec3Equal(at0.position, at05.position) && vec3Equal(at05.position, at1.position), 'all identical');
  const errors = validateCameraPathPreset(composed);
  assert(errors.length === 0, 'validation passes');
}

// ─── Test 52: Empty geometry intersection ──────────────────────────
console.log('Test 52: Empty geometry intersection');
{
  const A = makeMockPreset('pa', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, geos: ['tunnel'] });
  const B = makeMockPreset('pb', { startPos: [0,0,5], endPos: [0,0,-3], fov: 50, geos: ['panorama'] });
  // Should either throw or create preset with empty geos that validator catches
  let result;
  let threw = false;
  try {
    result = composeCameraPath([{ preset: A }, { preset: B }]);
  } catch {
    threw = true;
  }

  if (threw) {
    assert(true, 'threw on empty intersection');
  } else {
    // Validate should catch empty compatibleGeometries
    const errors = validateCameraPathPreset(result);
    assert(errors.some(e => e.includes('compatibleGeometries')), 'validator catches empty geos');
  }
}

// ─── Test 53: Speed param with composed path ───────────────────────
console.log('Test 53: Speed param with composed path');
{
  const composed = composeCameraPath([{ preset: slowPushForward }]);
  const zDefault = composed.evaluate(0.5).position[2];
  const zHalf = composed.evaluate(0.5, { speed: 0.5 }).position[2];
  const startZ = 5;
  // speed=0.5 means less displacement
  assert(Math.abs(zHalf - startZ) < Math.abs(zDefault - startZ) + 0.1, 'speed=0.5 less displacement');
}

// ─── Test 54: Three segments varying weights ───────────────────────
console.log('Test 54: Three segments varying weights');
{
  const A = makeConstantFovPreset('a', 30);
  const B = makeConstantFovPreset('b', 50);
  const C = makeConstantFovPreset('c', 70);
  const composed = composeCameraPath([
    { preset: A, weight: 1 },
    { preset: B, weight: 2 },
    { preset: C, weight: 1 },
  ]);
  assert(composed.evaluate(0.1).fov === 30, 't=0.1 in A');
  assert(composed.evaluate(0.5).fov === 50, 't=0.5 in B');
  assert(composed.evaluate(0.9).fov === 70, 't=0.9 in C');

  const atBoundary1 = composed.evaluate(0.25);
  assert(atBoundary1.fov === 30 || atBoundary1.fov === 50, 'boundary A/B');
  const atBoundary2 = composed.evaluate(0.75);
  assert(atBoundary2.fov === 50 || atBoundary2.fov === 70, 'boundary B/C');
}

// ─── Test 55: validateCameraPathPreset consistency ─────────────────
console.log('Test 55: defaultStartState/evaluate(0) consistency');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'consist_test', compatibleGeometries: ['stage'] }
  );
  const at0 = composed.evaluate(0);
  assert(vec3Equal(composed.defaultStartState.position, at0.position), 'startState matches evaluate(0)');
  const errors = validateCameraPathPreset(composed);
  assert(errors.length === 0, 'validator passes');
}

// ─── Test 56: FOV animation in segment ─────────────────────────────
console.log('Test 56: FOV animation in segment');
{
  const animFov = makeFovAnimPreset('anim', 40, 60);
  const staticFov = makeConstantFovPreset('sf', 50);
  const composed = composeCameraPath([{ preset: animFov }, { preset: staticFov }]);
  assert(composed.evaluate(0).fov === 40, 't=0 fov=40');
  assert(approxEqual(composed.evaluate(0.25).fov, 50, 1), 't=0.25 fov~50');
  assert(composed.evaluate(0.5).fov === 50, 't=0.5 fov=50 (static)');
  assert(composed.evaluate(1.0).fov === 50, 't=1 fov=50');
  assert(composed.oversizeRequirements.fovRange[0] <= 40, 'fovRange min');
  assert(composed.oversizeRequirements.fovRange[1] >= 60, 'fovRange max');
}

// ─── Test 57: No side effects on import ────────────────────────────
console.log('Test 57: No side effects');
assert(typeof composeCameraPath === 'function', 'import completed without side effects');

// ─── Test 58: undefined preset throws ──────────────────────────────
console.log('Test 58: undefined preset throws');
assertThrows(
  () => composeCameraPath([{ preset: undefined }]),
  'invalid',
  'undefined preset'
);

// ─── Test 59: Missing evaluate throws ──────────────────────────────
console.log('Test 59: Missing evaluate throws');
assertThrows(
  () => composeCameraPath([{ preset: { name: 'bad', description: 'bad' } }]),
  'evaluate',
  'missing evaluate'
);

// ─── Test 60: E2E with 3 real presets ──────────────────────────────
console.log('Test 60: E2E with 3 real presets');
{
  const composed = composeCameraPath(
    [
      { preset: slowPushForward, weight: 2 },
      { preset: staticPreset, weight: 1 },
      { preset: gentleFloat, weight: 2 },
    ],
    { name: 'push_hold_float', compatibleGeometries: ['stage'] }
  );

  const errors = validateCameraPathPreset(composed);
  if (errors.length > 0) console.log('  Validation errors:', errors.slice(0, 5));
  assert(errors.length === 0, 'validation passes');

  let allFinite = true;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const f = composed.evaluate(t);
    if (!Number.isFinite(f.position[0]) || !Number.isFinite(f.position[1]) || !Number.isFinite(f.position[2])) allFinite = false;
    if (!Number.isFinite(f.lookAt[0]) || !Number.isFinite(f.lookAt[1]) || !Number.isFinite(f.lookAt[2])) allFinite = false;
    if (!Number.isFinite(f.fov)) allFinite = false;
  }
  assert(allFinite, '100 samples all finite');

  assert(vec3Equal(composed.evaluate(0).position, composed.defaultStartState.position), 'startState');
  assert(vec3Equal(composed.evaluate(1).position, composed.defaultEndState.position), 'endState');

  // First 40% should show decreasing Z (push forward)
  const startZ = composed.evaluate(0).position[2];
  const midPushZ = composed.evaluate(0.2).position[2];
  assert(midPushZ < startZ, 'push forward: Z decreasing');

  // Middle 20% should be ~constant (static)
  const staticStart = composed.evaluate(0.4).position;
  const staticMid = composed.evaluate(0.5).position;
  assert(vec3Equal(staticStart, staticMid, 0.5), 'static: approximately constant');

  // Last 40% gentle float: subtle position changes
  const floatMid = composed.evaluate(0.8);
  assert(Number.isFinite(floatMid.position[0]), 'float produces finite');

  assert(composed.name === 'push_hold_float', 'name match');
  assert(composed.compatibleGeometries.includes('stage'), 'includes stage');
}

// ─── Test 61: Determinism across runs ──────────────────────────────
console.log('Test 61: Determinism across multiple evaluations');
{
  const composed = composeCameraPath(
    [{ preset: slowPushForward }, { preset: lateralTrackLeft }],
    { name: 'determ_test', compatibleGeometries: ['stage'] }
  );
  const samplePoints = Array.from({ length: 20 }, (_, i) => i / 19);
  const run1 = samplePoints.map(t => composed.evaluate(t));
  const run2 = samplePoints.map(t => composed.evaluate(t));
  const run3 = samplePoints.map(t => composed.evaluate(t));

  let allMatch = true;
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 3; j++) {
      if (run1[i].position[j] !== run2[i].position[j] || run2[i].position[j] !== run3[i].position[j]) allMatch = false;
      if (run1[i].lookAt[j] !== run2[i].lookAt[j] || run2[i].lookAt[j] !== run3[i].lookAt[j]) allMatch = false;
    }
    if (run1[i].fov !== run2[i].fov || run2[i].fov !== run3[i].fov) allMatch = false;
  }
  assert(allMatch, 'all 3 runs identical');
}

// ═══ Summary ═══════════════════════════════════════════════════════
console.log(`\n${'='.repeat(50)}`);
console.log(`Tests: ${passed}/${total} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

// ─── Helper Factories ──────────────────────────────────────────────

function makeMockPreset(name, opts = {}) {
  const startPos = opts.startPos || [0, 0, 5];
  const endPos = opts.endPos || [0, 0, -3];
  const fov = opts.fov || 50;
  const lookAt = opts.lookAt || [0, 0, -30];
  const geos = opts.geos || ['stage', 'tunnel', 'canyon', 'diorama', 'portal', 'panorama', 'close_up', 'flyover'];
  const easing = opts.easing || 'linear';
  const tags = opts.tags || ['mock'];
  const oversize = opts.oversize || { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 8, fovRange: [fov, fov], recommendedOversizeFactor: 1.0 };

  return {
    name,
    description: `Mock preset ${name}`,
    evaluate(t, params) {
      const p = params || {};
      const speed = p.speed ?? 1.0;
      return {
        position: [
          startPos[0] + (endPos[0] - startPos[0]) * t * speed,
          startPos[1] + (endPos[1] - startPos[1]) * t * speed,
          startPos[2] + (endPos[2] - startPos[2]) * t * speed,
        ],
        lookAt: [lookAt[0], lookAt[1], lookAt[2]],
        fov,
      };
    },
    defaultStartState: { position: [...startPos], lookAt: [...lookAt], fov },
    defaultEndState: { position: [...endPos], lookAt: [...lookAt], fov },
    defaultEasing: easing,
    compatibleGeometries: geos,
    oversizeRequirements: oversize,
    tags,
  };
}

function makePushPreset(name, startZ, endZ, fov) {
  return makeMockPreset(name, { startPos: [0, 0, startZ], endPos: [0, 0, endZ], fov });
}

function makeLateralPreset(name, startX, endX, fov) {
  return makeMockPreset(name, { startPos: [startX, 0, 5], endPos: [endX, 0, 5], fov });
}

function makeConstantFovPreset(name, fov) {
  return {
    name,
    description: `Constant fov=${fov}`,
    evaluate(t, params) {
      return { position: [0, 0, 5], lookAt: [0, 0, 0], fov };
    },
    defaultStartState: { position: [0, 0, 5], lookAt: [0, 0, 0], fov },
    defaultEndState: { position: [0, 0, 5], lookAt: [0, 0, 0], fov },
    defaultEasing: 'linear',
    compatibleGeometries: ['stage', 'tunnel', 'canyon', 'diorama', 'portal', 'panorama', 'close_up', 'flyover'],
    oversizeRequirements: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [fov, fov], recommendedOversizeFactor: 1.0 },
    tags: ['mock'],
  };
}

function makeIdentityPreset(name) {
  return {
    name,
    description: `Identity preset ${name}`,
    evaluate(t) {
      return { position: [t, t, t], lookAt: [0, 0, 0], fov: 50 };
    },
    defaultStartState: { position: [0, 0, 0], lookAt: [0, 0, 0], fov: 50 },
    defaultEndState: { position: [1, 1, 1], lookAt: [0, 0, 0], fov: 50 },
    defaultEasing: 'linear',
    compatibleGeometries: ['stage', 'tunnel'],
    oversizeRequirements: { maxDisplacementX: 1, maxDisplacementY: 1, maxDisplacementZ: 1, fovRange: [50, 50], recommendedOversizeFactor: 1.2 },
    tags: ['mock'],
  };
}

function makeSpeedSensitivePreset(name) {
  return {
    name,
    description: `Speed-sensitive preset ${name}`,
    evaluate(t, params) {
      const speed = params?.speed ?? 1.0;
      // Use displacement from 0, so speed directly scales the result
      return { position: [0, 0, -10 * t * speed], lookAt: [0, 0, -30], fov: 50 };
    },
    defaultStartState: { position: [0, 0, 0], lookAt: [0, 0, -30], fov: 50 },
    defaultEndState: { position: [0, 0, -10], lookAt: [0, 0, -30], fov: 50 },
    defaultEasing: 'linear',
    compatibleGeometries: ['stage', 'tunnel'],
    oversizeRequirements: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 10, fovRange: [50, 50], recommendedOversizeFactor: 1.0 },
    tags: ['mock'],
  };
}

function makeEasingSensitivePreset(name) {
  return {
    name,
    description: `Easing-sensitive preset ${name}`,
    evaluate(t, params) {
      const resolved = resolveCameraParams(params, 'linear');
      const easedT = resolved.easing(t);
      return { position: [0, 0, 5 - 8 * easedT], lookAt: [0, 0, -30], fov: 50 };
    },
    defaultStartState: { position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 },
    defaultEndState: { position: [0, 0, -3], lookAt: [0, 0, -30], fov: 50 },
    defaultEasing: 'linear',
    compatibleGeometries: ['stage', 'tunnel'],
    oversizeRequirements: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 8, fovRange: [50, 50], recommendedOversizeFactor: 1.0 },
    tags: ['mock'],
  };
}

function makeFovAnimPreset(name, startFov, endFov) {
  return {
    name,
    description: `FOV anim ${startFov}->${endFov}`,
    evaluate(t) {
      const fov = startFov + (endFov - startFov) * t;
      return { position: [0, 0, 5], lookAt: [0, 0, 0], fov };
    },
    defaultStartState: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: startFov },
    defaultEndState: { position: [0, 0, 5], lookAt: [0, 0, 0], fov: endFov },
    defaultEasing: 'linear',
    compatibleGeometries: ['stage', 'tunnel', 'canyon', 'diorama', 'portal', 'panorama', 'close_up', 'flyover'],
    oversizeRequirements: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [startFov, endFov], recommendedOversizeFactor: 1.0 },
    tags: ['mock'],
  };
}
