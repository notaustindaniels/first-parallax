/**
 * Comprehensive verification for OBJ-032: dramatic_push camera preset.
 * Tests all 62 test cases from tests.json.
 */

import { dramaticPush } from '../dist/camera/presets/dramatic_push.js';
import { slowPushForward } from '../dist/camera/presets/push_pull.js';
import { validateCameraPathPreset } from '../dist/camera/validate.js';
import { toCameraState, resolveCameraParams } from '../dist/camera/types.js';
import { getCameraPath, isCameraPathName, getCameraPathsForGeometry } from '../dist/camera/registry.js';
import { isEasingName } from '../dist/interpolation/easings.js';
import { initRegistries } from '../dist/registry.js';
import { readFileSync } from 'fs';

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, testId, msg) {
  if (condition) {
    passed++;
  } else {
    failed++;
    failures.push(`Test #${testId}: ${msg}`);
  }
}

function approxEq(a, b, tol = 1e-6) {
  return Math.abs(a - b) <= tol;
}

function vec3Eq(a, b, tol = 1e-6) {
  return approxEq(a[0], b[0], tol) && approxEq(a[1], b[1], tol) && approxEq(a[2], b[2], tol);
}

// Test 1: File exists (we're running, so it compiled)
assert(typeof dramaticPush === 'object' && dramaticPush !== null, 1, 'dramaticPush should be an object');

// Test 2: Named export
assert(dramaticPush !== undefined && dramaticPush !== null, 2, 'dramaticPush should be exported');

// Test 3: Barrel re-export
import { dramaticPush as fromBarrel } from '../dist/camera/presets/index.js';
assert(fromBarrel === dramaticPush, 3, 'barrel should re-export same object');

// Test 4: Interface shape
assert(typeof dramaticPush.name === 'string', 4, 'name should be string');
assert(typeof dramaticPush.description === 'string', 4, 'description should be string');
assert(typeof dramaticPush.evaluate === 'function', 4, 'evaluate should be function');
assert(Array.isArray(dramaticPush.defaultStartState.position) && dramaticPush.defaultStartState.position.length === 3, 4, 'startState.position should be Vec3');
assert(typeof dramaticPush.defaultStartState.fov === 'number', 4, 'startState.fov should be number');
assert(Array.isArray(dramaticPush.defaultEndState.position), 4, 'endState should have position');
assert(typeof dramaticPush.defaultEasing === 'string', 4, 'defaultEasing should be string');
assert(Array.isArray(dramaticPush.compatibleGeometries), 4, 'compatibleGeometries should be array');
assert(typeof dramaticPush.oversizeRequirements === 'object', 4, 'oversizeRequirements should be object');
assert(Array.isArray(dramaticPush.tags), 4, 'tags should be array');

// Test 5: name is 'dramatic_push' and matches snake_case
assert(dramaticPush.name === 'dramatic_push', 5, 'name should be dramatic_push');
assert(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(dramaticPush.name), 5, 'name should match snake_case regex');

// Test 6: description mentions push/forward/dramatic/emphasis
const desc = dramaticPush.description.toLowerCase();
assert(dramaticPush.description.length > 0, 6, 'description should be non-empty');
assert(desc.includes('push') || desc.includes('forward') || desc.includes('dramatic') || desc.includes('emphasis'), 6, 'description should mention purpose');

// Test 7: defaultEasing is ease_out or ease_out_cubic
assert(isEasingName(dramaticPush.defaultEasing), 7, 'defaultEasing should be valid');
assert(dramaticPush.defaultEasing === 'ease_out' || dramaticPush.defaultEasing === 'ease_out_cubic', 7, 'defaultEasing should be strong ease-out');

// Test 8: tags include push and dramatic
assert(dramaticPush.tags.includes('push'), 8, 'tags should include push');
assert(dramaticPush.tags.includes('dramatic'), 8, 'tags should include dramatic');
assert(dramaticPush.tags.every(t => t === t.toLowerCase()), 8, 'all tags should be lowercase');

// Test 9: compatible geometries
assert(dramaticPush.compatibleGeometries.includes('stage'), 9, 'should include stage');
assert(dramaticPush.compatibleGeometries.includes('tunnel'), 9, 'should include tunnel');
assert(dramaticPush.compatibleGeometries.includes('canyon'), 9, 'should include canyon');
assert(dramaticPush.compatibleGeometries.includes('diorama'), 9, 'should include diorama');
assert(dramaticPush.compatibleGeometries.includes('portal'), 9, 'should include portal');
assert(dramaticPush.compatibleGeometries.includes('close_up'), 9, 'should include close_up');
assert(!dramaticPush.compatibleGeometries.includes('panorama'), 9, 'should NOT include panorama');
assert(dramaticPush.compatibleGeometries.length > 0, 9, 'should be non-empty');

// Test 10: evaluate(0) matches defaultStartState
const e0 = dramaticPush.evaluate(0);
assert(vec3Eq(e0.position, dramaticPush.defaultStartState.position), 10, 'evaluate(0).position should match startState');
assert(vec3Eq(e0.lookAt, dramaticPush.defaultStartState.lookAt), 10, 'evaluate(0).lookAt should match startState');
assert(approxEq(e0.fov, dramaticPush.defaultStartState.fov), 10, 'evaluate(0).fov should match startState');

// Test 11: evaluate(1) matches defaultEndState
const e1 = dramaticPush.evaluate(1);
assert(vec3Eq(e1.position, dramaticPush.defaultEndState.position), 11, 'evaluate(1).position should match endState');
assert(vec3Eq(e1.lookAt, dramaticPush.defaultEndState.lookAt), 11, 'evaluate(1).lookAt should match endState');
assert(approxEq(e1.fov, dramaticPush.defaultEndState.fov), 11, 'evaluate(1).fov should match endState');

// Test 12: camera pushes forward (end Z < start Z)
assert(e1.position[2] < e0.position[2], 12, 'end Z should be more negative than start Z');

// Test 13: Z displacement > 8
const totalDisp = Math.abs(e1.position[2] - e0.position[2]);
assert(totalDisp > 8, 13, `Z displacement ${totalDisp} should be > 8`);

// Test 14: X and Y remain 0
{
  let allZero = true;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const s = dramaticPush.evaluate(t);
    if (s.position[0] !== 0 || s.position[1] !== 0) allZero = false;
  }
  assert(allZero, 14, 'X and Y should be 0 at all sample points');
}

// Test 15: FOV is static at 50
{
  let allFov50 = true;
  for (let i = 0; i <= 10; i++) {
    const s = dramaticPush.evaluate(i / 10);
    if (s.fov !== 50) allFov50 = false;
  }
  assert(allFov50, 15, 'FOV should be 50 at all sample points');
  assert(dramaticPush.oversizeRequirements.fovRange[0] === dramaticPush.oversizeRequirements.fovRange[1], 15, 'fovRange should be static');
}

// Test 16: lookAt is fixed
{
  const ref = dramaticPush.evaluate(0).lookAt;
  let allMatch = true;
  for (let i = 0; i <= 10; i++) {
    const s = dramaticPush.evaluate(i / 10);
    if (!vec3Eq(s.lookAt, ref)) allMatch = false;
  }
  assert(allMatch, 16, 'lookAt should be fixed across all t');
  assert(ref[2] < e1.position[2], 16, 'lookAt Z should be deeper than camera end Z');
}

// Test 17: Z monotonically decreases
{
  let monotonic = true;
  let prevZ = dramaticPush.evaluate(0).position[2];
  for (let i = 1; i <= 100; i++) {
    const z = dramaticPush.evaluate(i / 100).position[2];
    if (z > prevZ + 1e-12) { monotonic = false; break; }
    prevZ = z;
  }
  assert(monotonic, 17, 'Z should monotonically decrease');
}

// Test 18: Ease-out: first half > second half displacement
{
  const mid = dramaticPush.evaluate(0.5);
  const firstHalf = Math.abs(mid.position[2] - e0.position[2]);
  const secondHalf = Math.abs(e1.position[2] - mid.position[2]);
  assert(firstHalf > secondHalf, 18, `first half ${firstHalf} should > second half ${secondHalf}`);
}

// Test 19: More aggressive ease-out than slow_push_forward
{
  const dpMid = dramaticPush.evaluate(0.5);
  const dpFirst = Math.abs(dpMid.position[2] - e0.position[2]) / totalDisp;

  const spStart = slowPushForward.evaluate(0);
  const spEnd = slowPushForward.evaluate(1);
  const spMid = slowPushForward.evaluate(0.5);
  const spTotal = Math.abs(spEnd.position[2] - spStart.position[2]);
  const spFirst = Math.abs(spMid.position[2] - spStart.position[2]) / spTotal;

  assert(dpFirst > spFirst, 19, `dramatic first-half fraction ${dpFirst} should > slow_push ${spFirst}`);
}

// Test 20: speed=0.5 covers half the distance
{
  const s0h = dramaticPush.evaluate(0, { speed: 0.5 });
  const s1h = dramaticPush.evaluate(1, { speed: 0.5 });
  const halfDisp = Math.abs(s1h.position[2] - s0h.position[2]);
  assert(approxEq(halfDisp, totalDisp / 2), 20, `speed=0.5 disp ${halfDisp} should be ${totalDisp/2}`);
}

// Test 21: speed=2.0 covers double distance
{
  const s0d = dramaticPush.evaluate(0, { speed: 2.0 });
  const s1d = dramaticPush.evaluate(1, { speed: 2.0 });
  const dblDisp = Math.abs(s1d.position[2] - s0d.position[2]);
  assert(approxEq(dblDisp, totalDisp * 2), 21, `speed=2.0 disp ${dblDisp} should be ${totalDisp*2}`);
}

// Test 22: easing override produces different midpoint
{
  const defaultMid = dramaticPush.evaluate(0.5);
  const linearMid = dramaticPush.evaluate(0.5, { easing: 'linear' });
  assert(Math.abs(defaultMid.position[2] - linearMid.position[2]) > 0.01, 22, 'linear vs default should differ at t=0.5');
}

// Test 23: linear easing at t=0.5 is exactly halfway
{
  const ls = dramaticPush.evaluate(0, { easing: 'linear' });
  const le = dramaticPush.evaluate(1, { easing: 'linear' });
  const lm = dramaticPush.evaluate(0.5, { easing: 'linear' });
  const expectedMid = (ls.position[2] + le.position[2]) / 2;
  assert(approxEq(lm.position[2], expectedMid), 23, `linear midpoint ${lm.position[2]} should be ${expectedMid}`);
}

// Test 24: combined speed + easing
{
  const ls = dramaticPush.evaluate(0, { speed: 0.5, easing: 'linear' });
  const le = dramaticPush.evaluate(1, { speed: 0.5, easing: 'linear' });
  const lm = dramaticPush.evaluate(0.5, { speed: 0.5, easing: 'linear' });
  const halfD = Math.abs(le.position[2] - ls.position[2]);
  assert(approxEq(halfD, totalDisp / 2), 24, 'combined: displacement should be half');
  const expectedMid = (ls.position[2] + le.position[2]) / 2;
  assert(approxEq(lm.position[2], expectedMid), 24, 'combined: midpoint should be linear halfway');
}

// Test 25: fresh objects
{
  const r1 = dramaticPush.evaluate(0.5);
  r1.position[0] = 999;
  const r2 = dramaticPush.evaluate(0.5);
  assert(r2.position[0] !== 999, 25, 'evaluate should return fresh objects');
}

// Test 26: determinism
{
  const ref = dramaticPush.evaluate(0.37, { speed: 1.5, easing: 'ease_out' });
  let allMatch = true;
  for (let i = 0; i < 999; i++) {
    const r = dramaticPush.evaluate(0.37, { speed: 1.5, easing: 'ease_out' });
    if (r.position[0] !== ref.position[0] || r.position[1] !== ref.position[1] || r.position[2] !== ref.position[2] ||
        r.lookAt[0] !== ref.lookAt[0] || r.lookAt[1] !== ref.lookAt[1] || r.lookAt[2] !== ref.lookAt[2] ||
        r.fov !== ref.fov) {
      allMatch = false; break;
    }
  }
  assert(allMatch, 26, 'determinism: 1000 calls should be identical');
}

// Test 27-28: oversize displacement X=0, Y=0
assert(dramaticPush.oversizeRequirements.maxDisplacementX === 0, 27, 'maxDisplacementX should be 0');
assert(dramaticPush.oversizeRequirements.maxDisplacementY === 0, 28, 'maxDisplacementY should be 0');

// Test 29: maxDisplacementZ matches actual
assert(approxEq(dramaticPush.oversizeRequirements.maxDisplacementZ, totalDisp), 29, `maxDisplacementZ ${dramaticPush.oversizeRequirements.maxDisplacementZ} should match ${totalDisp}`);
assert(dramaticPush.oversizeRequirements.maxDisplacementZ > 8, 29, 'maxDisplacementZ should > 8');

// Test 30: recommendedOversizeFactor >= 1.0
assert(dramaticPush.oversizeRequirements.recommendedOversizeFactor >= 1.0, 30, 'oversize factor should >= 1.0');

// Test 31: fovRange reflects static FOV
assert(dramaticPush.oversizeRequirements.fovRange[0] === dramaticPush.oversizeRequirements.fovRange[1], 31, 'fovRange should be static');
assert(dramaticPush.oversizeRequirements.fovRange[0] === 50, 31, 'fovRange should be 50');
assert(dramaticPush.oversizeRequirements.fovRange[0] > 0, 31, 'fovRange min > 0');
assert(dramaticPush.oversizeRequirements.fovRange[1] < 180, 31, 'fovRange max < 180');

// Test 32: evaluate(0.5, undefined) same as evaluate(0.5)
{
  const a = dramaticPush.evaluate(0.5, undefined);
  const b = dramaticPush.evaluate(0.5);
  assert(vec3Eq(a.position, b.position) && vec3Eq(a.lookAt, b.lookAt) && a.fov === b.fov, 32, 'undefined params should match no params');
}

// Test 33: evaluate with {} same as no params
{
  const a = dramaticPush.evaluate(0.5, {});
  const b = dramaticPush.evaluate(0.5);
  assert(vec3Eq(a.position, b.position) && vec3Eq(a.lookAt, b.lookAt) && a.fov === b.fov, 33, '{} params should match no params');
}

// Test 34: validateCameraPathPreset returns empty array
{
  const errors = validateCameraPathPreset(dramaticPush);
  assert(errors.length === 0, 34, `validation should pass, got: ${JSON.stringify(errors)}`);
}

// Test 35: registry lookup
{
  const reg = { dramatic_push: dramaticPush };
  assert(isCameraPathName(reg, 'dramatic_push'), 35, 'should be in registry');
  assert(getCameraPath(reg, 'dramatic_push') === dramaticPush, 35, 'should retrieve same object');
}

// Test 36: getCameraPathsForGeometry
{
  const reg = { dramatic_push: dramaticPush };
  for (const geo of dramaticPush.compatibleGeometries) {
    const paths = getCameraPathsForGeometry(reg, geo);
    assert(paths.some(p => p.name === 'dramatic_push'), 36, `should appear for ${geo}`);
  }
  const panoPaths = getCameraPathsForGeometry(reg, 'panorama');
  assert(!panoPaths.some(p => p.name === 'dramatic_push'), 36, 'should NOT appear for panorama');
}

// Test 37: toCameraState merge
{
  const frame = dramaticPush.evaluate(0.5);
  const cs = toCameraState(frame, 16/9);
  assert(vec3Eq(cs.position, frame.position), 37, 'toCameraState should preserve position');
  assert(vec3Eq(cs.lookAt, frame.lookAt), 37, 'toCameraState should preserve lookAt');
  assert(cs.fov === frame.fov, 37, 'toCameraState should preserve fov');
  assert(approxEq(cs.aspectRatio, 16/9), 37, 'aspectRatio should be 16/9');
  assert(cs.near === 0.1, 37, 'near should be 0.1');
  assert(cs.far === 100, 37, 'far should be 100');
}

// Test 38: resolveCameraParams with defaultEasing
{
  const resolved = resolveCameraParams(undefined, dramaticPush.defaultEasing);
  assert(resolved.speed === 1.0, 38, 'default speed should be 1.0');
  assert(typeof resolved.easing === 'function', 38, 'easing should be a function');
  assert(resolved.easing(0) === 0, 38, 'easing(0) should be 0');
  assert(resolved.easing(1) === 1, 38, 'easing(1) should be 1');
}

// Test 39: canonical buildCameraRegistry includes dramatic_push
{
  const { cameraRegistry } = initRegistries();
  assert('dramatic_push' in cameraRegistry, 39, 'should be in canonical registry');
  assert(cameraRegistry['dramatic_push'].name === 'dramatic_push', 39, 'name should match');
}

// Test 40: speed=0 throws
{
  let threw = false;
  let msg = '';
  try { dramaticPush.evaluate(0.5, { speed: 0 }); } catch (e) { threw = true; msg = e.message; }
  assert(threw, 40, 'speed=0 should throw');
  assert(msg.toLowerCase().includes('speed') || msg.includes('0'), 40, 'error should mention speed');
}

// Test 41: speed=-1 throws
{
  let threw = false;
  try { dramaticPush.evaluate(0.5, { speed: -1 }); } catch (e) { threw = true; }
  assert(threw, 41, 'speed=-1 should throw');
}

// Test 42: invalid easing throws
{
  let threw = false;
  let msg = '';
  try { dramaticPush.evaluate(0.5, { easing: 'invalid_easing' }); } catch (e) { threw = true; msg = e.message; }
  assert(threw, 42, 'invalid easing should throw');
  assert(msg.includes('invalid_easing'), 42, 'error should include invalid name');
}

// Test 43: no NaN/Infinity across 101 samples
{
  let allFinite = true;
  for (let i = 0; i <= 100; i++) {
    const s = dramaticPush.evaluate(i / 100);
    for (const v of [...s.position, ...s.lookAt, s.fov]) {
      if (!isFinite(v)) { allFinite = false; break; }
    }
    if (s.fov <= 0 || s.fov >= 180) allFinite = false;
  }
  assert(allFinite, 43, 'all values should be finite and FOV in (0,180)');
}

// Test 44: FOV within fovRange
{
  let inRange = true;
  const [fmin, fmax] = dramaticPush.oversizeRequirements.fovRange;
  for (let i = 0; i <= 100; i++) {
    const s = dramaticPush.evaluate(i / 100);
    if (s.fov < fmin - 1e-6 || s.fov > fmax + 1e-6) { inRange = false; break; }
  }
  assert(inRange, 44, 'FOV should be within declared fovRange');
}

// Test 45: evaluate(0, {speed: 0.5}) matches defaultStartState
{
  const s = dramaticPush.evaluate(0, { speed: 0.5 });
  assert(vec3Eq(s.position, dramaticPush.defaultStartState.position), 45, 'speed=0.5 at t=0 should match start');
}

// Test 46: very small speed
{
  const s0s = dramaticPush.evaluate(0, { speed: 0.001 });
  const s1s = dramaticPush.evaluate(1, { speed: 0.001 });
  const d = Math.abs(s1s.position[2] - s0s.position[2]);
  assert(approxEq(d, totalDisp * 0.001), 46, `tiny speed disp ${d} should match ${totalDisp * 0.001}`);
  assert(isFinite(d), 46, 'values should be finite');
}

// Test 47: very large speed
{
  const s0s = dramaticPush.evaluate(0, { speed: 10.0 });
  const s1s = dramaticPush.evaluate(1, { speed: 10.0 });
  const d = Math.abs(s1s.position[2] - s0s.position[2]);
  assert(approxEq(d, totalDisp * 10, 1e-3), 47, `large speed disp ${d} should match ${totalDisp * 10}`);
  assert(isFinite(s0s.position[2]) && isFinite(s1s.position[2]), 47, 'values should be finite');
}

// Test 48: speed scaling within oversize requirements
{
  const startZ = dramaticPush.evaluate(0).position[2];
  let maxDisp1 = 0;
  for (let i = 0; i <= 100; i++) {
    const z = dramaticPush.evaluate(i / 100).position[2];
    maxDisp1 = Math.max(maxDisp1, Math.abs(z - startZ));
  }
  assert(maxDisp1 <= dramaticPush.oversizeRequirements.maxDisplacementZ + 1e-6, 48, 'speed=1 should not exceed maxDisplacementZ');

  let maxDisp2 = 0;
  const startZ2 = dramaticPush.evaluate(0, { speed: 2.0 }).position[2];
  for (let i = 0; i <= 100; i++) {
    const z = dramaticPush.evaluate(i / 100, { speed: 2.0 }).position[2];
    maxDisp2 = Math.max(maxDisp2, Math.abs(z - startZ2));
  }
  assert(maxDisp2 <= 2 * dramaticPush.oversizeRequirements.maxDisplacementZ + 1e-6, 48, 'speed=2 should not exceed 2x maxDisplacementZ');
}

// Test 49: continuity - no large jumps
{
  let continuous = true;
  let prev = dramaticPush.evaluate(0);
  for (let i = 1; i <= 1000; i++) {
    const curr = dramaticPush.evaluate(i / 1000);
    const dist = Math.sqrt(
      (curr.position[0] - prev.position[0]) ** 2 +
      (curr.position[1] - prev.position[1]) ** 2 +
      (curr.position[2] - prev.position[2]) ** 2
    );
    if (dist > 1.0) { continuous = false; break; }
    prev = curr;
  }
  assert(continuous, 49, 'position should change smoothly (no discontinuities)');
}

// Test 50: all easings produce monotonic Z
{
  const easings = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
  let allMono = true;
  for (const e of easings) {
    let prevZ = dramaticPush.evaluate(0, { easing: e }).position[2];
    for (let i = 1; i <= 100; i++) {
      const z = dramaticPush.evaluate(i / 100, { easing: e }).position[2];
      if (z > prevZ + 1e-10) { allMono = false; break; }
      prevZ = z;
    }
  }
  assert(allMono, 50, 'Z should be monotonically non-increasing for all easings');
}

// Test 51: isomorphic module - no Node/browser APIs
{
  const src = readFileSync(new URL('../src/camera/presets/dramatic_push.ts', import.meta.url), 'utf8');
  const noNode = !src.includes("from 'fs'") && !src.includes("from 'path'") && !src.includes("from 'process'") &&
    !src.includes("from 'child_process'") && !src.includes("from 'http'") && !src.includes("from 'https'");
  const noBrowser = !src.includes('window') && !src.includes('document') && !src.includes('navigator') && !src.includes('requestAnimationFrame');
  assert(noNode, 51, 'no Node.js imports');
  assert(noBrowser, 51, 'no browser APIs');
}

// Test 52: only imports from allowed deps
{
  const src = readFileSync(new URL('../src/camera/presets/dramatic_push.ts', import.meta.url), 'utf8');
  const imports = src.match(/from\s+['"]([^'"]+)['"]/g) || [];
  let allAllowed = true;
  for (const imp of imports) {
    const path = imp.match(/from\s+['"]([^'"]+)['"]/)[1];
    if (!path.startsWith('../types') && !path.startsWith('../../spatial/') && !path.startsWith('../../interpolation/') && !path.startsWith('./')) {
      allAllowed = false;
      console.log('  Disallowed import:', path);
    }
  }
  assert(allAllowed, 52, 'all imports from allowed modules');
  const noThree = !src.includes("from 'three'") && !src.includes("from 'puppeteer'") && !src.includes("from 'ffmpeg'");
  assert(noThree, 52, 'no external package imports');
}

// Test 53: speed scaling reduces max displacement
{
  let maxDist05 = 0, maxDist10 = 0;
  const ref = dramaticPush.defaultStartState.position;
  for (let i = 0; i <= 99; i++) {
    const t = i / 99;
    const s05 = dramaticPush.evaluate(t, { speed: 0.5 });
    const s10 = dramaticPush.evaluate(t);
    const d05 = Math.sqrt(s05.position.reduce((acc, v, j) => acc + (v - ref[j]) ** 2, 0));
    const d10 = Math.sqrt(s10.position.reduce((acc, v, j) => acc + (v - ref[j]) ** 2, 0));
    maxDist05 = Math.max(maxDist05, d05);
    maxDist10 = Math.max(maxDist10, d10);
  }
  assert(maxDist05 < maxDist10, 53, `speed=0.5 max dist ${maxDist05} should < speed=1.0 max dist ${maxDist10}`);
}

// Test 54: different easings produce different midpoints
{
  const lin = dramaticPush.evaluate(0.5, { easing: 'linear' });
  const ein = dramaticPush.evaluate(0.5, { easing: 'ease_in' });
  assert(Math.abs(lin.position[2] - ein.position[2]) > 1e-6, 54, 'linear vs ease_in should differ at t=0.5');
}

// Test 55: start position is conventional
assert(dramaticPush.defaultStartState.position[2] > 0, 55, 'start Z should be positive');
assert(dramaticPush.defaultStartState.position[0] === 0, 55, 'start X should be 0');
assert(dramaticPush.defaultStartState.position[1] === 0, 55, 'start Y should be 0');

// Test 56: end deeper than slow_push
assert(dramaticPush.defaultEndState.position[2] < slowPushForward.defaultEndState.position[2], 56, 'dramatic end Z should be deeper than slow push');
assert(dramaticPush.defaultEndState.position[2] < 0, 56, 'end Z should be negative');

// Test 57: oversize factor >= slow_push
assert(dramaticPush.oversizeRequirements.recommendedOversizeFactor >= slowPushForward.oversizeRequirements.recommendedOversizeFactor, 57, 'oversize factor should >= slow_push');

// Test 58: unrecognized params ignored
{
  let threw = false;
  let result;
  try { result = dramaticPush.evaluate(0.5, { speed: 1.0, unknownField: 'test' }); } catch(e) { threw = true; }
  assert(!threw, 58, 'should not throw on unknown params');
  const ref = dramaticPush.evaluate(0.5, { speed: 1.0 });
  assert(vec3Eq(result.position, ref.position) && result.fov === ref.fov, 58, 'should match without unknown field');
}

// Test 59: offset not consumed by evaluate
{
  const withOffset = dramaticPush.evaluate(0.5, { offset: [5, 5, 5] });
  const without = dramaticPush.evaluate(0.5, {});
  assert(vec3Eq(withOffset.position, without.position), 59, 'offset should not affect position');
  assert(vec3Eq(withOffset.lookAt, without.lookAt), 59, 'offset should not affect lookAt');
  assert(withOffset.fov === without.fov, 59, 'offset should not affect fov');
}

// Test 60: comprehensive end-to-end
{
  const errs = validateCameraPathPreset(dramaticPush);
  assert(errs.length === 0, 60, 'should validate');

  let monoZ = true, allX0 = true, allY0 = true, allFov50 = true;
  let lookAtRef = null;
  let allLookAtSame = true;
  let prevZ = Infinity;

  for (let i = 0; i <= 100; i++) {
    const s = dramaticPush.evaluate(i / 100);
    if (s.position[2] > prevZ + 1e-10) monoZ = false;
    prevZ = s.position[2];
    if (s.position[0] !== 0) allX0 = false;
    if (s.position[1] !== 0) allY0 = false;
    if (s.fov !== 50) allFov50 = false;
    if (!lookAtRef) lookAtRef = s.lookAt;
    else if (!vec3Eq(s.lookAt, lookAtRef)) allLookAtSame = false;
  }

  assert(monoZ, 60, 'Z monotonic');
  assert(totalDisp > 8, 60, 'displacement > 8');

  const mid60 = dramaticPush.evaluate(0.5);
  const firstFrac = Math.abs(mid60.position[2] - e0.position[2]) / totalDisp;
  assert(firstFrac > 0.5, 60, 'first-half fraction > 0.5 (ease-out)');

  // Compare with slow_push first-half fraction
  const spMid = slowPushForward.evaluate(0.5);
  const spTotal = Math.abs(slowPushForward.evaluate(1).position[2] - slowPushForward.evaluate(0).position[2]);
  const spFrac = Math.abs(spMid.position[2] - slowPushForward.evaluate(0).position[2]) / spTotal;
  assert(firstFrac > spFrac, 60, 'dramatic first-half fraction > slow_push');

  assert(allX0, 60, 'all X=0');
  assert(allY0, 60, 'all Y=0');
  assert(allFov50, 60, 'all FOV=50');
  assert(allLookAtSame, 60, 'all lookAt same');
}

// Test 61: all valid easings produce valid output
{
  const easings = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
  let allOk = true;
  for (const e of easings) {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const s = dramaticPush.evaluate(t, { easing: e });
      for (const v of [...s.position, ...s.lookAt, s.fov]) {
        if (!isFinite(v)) allOk = false;
      }
    }
    // t=0 should match start
    const s0e = dramaticPush.evaluate(0, { easing: e });
    if (!vec3Eq(s0e.position, dramaticPush.defaultStartState.position)) allOk = false;
    // t=1 should match end
    const s1e = dramaticPush.evaluate(1, { easing: e });
    if (!vec3Eq(s1e.position, dramaticPush.defaultEndState.position)) allOk = false;
  }
  // ease_in vs ease_out should differ at midpoint
  const einMid = dramaticPush.evaluate(0.5, { easing: 'ease_in' });
  const eoutMid = dramaticPush.evaluate(0.5, { easing: 'ease_out' });
  assert(Math.abs(einMid.position[2] - eoutMid.position[2]) > 1e-6, 61, 'ease_in vs ease_out should differ');
  assert(allOk, 61, 'all easings should produce valid, consistent output');
}

// Test 62: speed scales proportionally across trajectory
{
  const speeds = [0.25, 0.5, 1.0, 2.0, 4.0];
  const disps = {};
  let allOk = true;

  for (const spd of speeds) {
    const s0s = dramaticPush.evaluate(0, { speed: spd });
    const s1s = dramaticPush.evaluate(1, { speed: spd });
    disps[spd] = Math.abs(s1s.position[2] - s0s.position[2]);

    // Monotonic check
    let prevZ = s0s.position[2];
    for (let i = 1; i <= 100; i++) {
      const s = dramaticPush.evaluate(i / 100, { speed: spd });
      if (s.position[2] > prevZ + 1e-10) { allOk = false; break; }
      if (!isFinite(s.position[2])) { allOk = false; break; }
      prevZ = s.position[2];
    }

    // Start should match defaultStartState
    if (!vec3Eq(s0s.position, dramaticPush.defaultStartState.position)) allOk = false;
  }

  // Check ratios
  const baseDisp = disps[1.0];
  for (const spd of speeds) {
    const ratio = disps[spd] / baseDisp;
    if (!approxEq(ratio, spd, 1e-4)) {
      allOk = false;
      console.log(`  Speed ${spd}: ratio ${ratio} expected ${spd}`);
    }
  }

  assert(allOk, 62, 'speed should scale proportionally with monotonic Z');
}

// Summary
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed} assertions`);
if (failures.length > 0) {
  console.log('\nFAILURES:');
  for (const f of failures) console.log(`  ${f}`);
}
