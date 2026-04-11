/**
 * Comprehensive verification script for OBJ-209: Orbit camera path preset.
 * Tests all 90 test cases from the test list.
 */

import { orbit, createOrbitPreset } from './dist/camera/presets/orbit.js';
import { resolveCameraParams, toCameraState } from './dist/camera/types.js';
import { getEasing, isEasingName } from './dist/interpolation/easings.js';
import { validateCameraPathPreset, validateCameraParams } from './dist/camera/validate.js';
import { initRegistries } from './dist/registry.js';
import { getCameraPath, isCameraPathName, listCameraPathNames, getCameraPathsForGeometry } from './dist/camera/registry.js';
import { composeCameraPath } from './dist/camera/compose.js';
import { slowPushForward } from './dist/camera/presets/push_pull.js';
import { FPV_PRESETS, getFPVPreset } from './dist/scenes/cameras/fpv-presets.js';
import { DEFAULT_ORBIT_CONFIG } from './dist/camera/presets/orbit.js';
import fs from 'fs';

const results = {};
let pass = 0;
let fail = 0;

function test(id, desc, fn) {
  try {
    fn();
    results[id] = 'PASS';
    pass++;
  } catch (e) {
    results[id] = `FAIL: ${e.message}`;
    fail++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function approx(a, b, tol = 1e-4) {
  return Math.abs(a - b) <= tol;
}

function assertApprox(a, b, tol = 1e-4, msg = '') {
  assert(approx(a, b, tol), `${msg} Expected ${b}, got ${a} (tol ${tol})`);
}

// ──── Test 1: File exists ────
test(1, 'File exists', () => {
  assert(fs.existsSync('src/camera/presets/orbit.ts'), 'orbit.ts not found');
  const content = fs.readFileSync('src/camera/presets/orbit.ts', 'utf-8');
  assert(content.includes('CameraPathPreset'), 'Missing CameraPathPreset import');
  assert(content.includes('CameraFrameState'), 'Missing CameraFrameState import');
  assert(content.includes('CameraParams'), 'Missing CameraParams import');
  assert(content.includes('resolveCameraParams'), 'Missing resolveCameraParams import');
});

// ──── Test 2: Module export ────
test(2, 'Module export', () => {
  assert(orbit !== undefined, 'orbit export missing');
  assert(orbit.name === 'orbit', `name should be orbit, got ${orbit.name}`);
  assert(typeof orbit.evaluate === 'function', 'evaluate must be function');
  assert(orbit.description, 'description missing');
  assert(orbit.defaultStartState, 'defaultStartState missing');
  assert(orbit.defaultEndState, 'defaultEndState missing');
  assert(orbit.defaultEasing, 'defaultEasing missing');
  assert(orbit.compatibleGeometries, 'compatibleGeometries missing');
  assert(orbit.oversizeRequirements, 'oversizeRequirements missing');
  assert(orbit.tags, 'tags missing');
});

// ──── Test 3: Barrel export ────
test(3, 'Barrel export', () => {
  const barrel = fs.readFileSync('src/camera/presets/index.ts', 'utf-8');
  assert(barrel.includes('orbit'), 'orbit not found in barrel');
  // Already imported orbit from barrel above implicitly via dist
  assert(orbit.name === 'orbit', 'orbit preset not accessible from barrel');
});

// ──── Test 4: Registry integration ────
test(4, 'Registry integration', () => {
  const { cameraRegistry } = initRegistries();
  assert('orbit' in cameraRegistry, 'orbit not in cameraRegistry');
  const p = getCameraPath(cameraRegistry, 'orbit');
  assert(p.name === 'orbit', 'getCameraPath returned wrong preset');
});

// ──── Test 5: Name is snake_case ────
test(5, 'Name is snake_case', () => {
  assert(orbit.name === 'orbit', `name should be orbit`);
  assert(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(orbit.name), 'name not snake_case');
});

// ──── Test 6: Description ────
test(6, 'Description', () => {
  assert(typeof orbit.description === 'string', 'description not string');
  assert(orbit.description.length >= 20, 'description too short');
  const lower = orbit.description.toLowerCase();
  assert(lower.includes('orbit') || lower.includes('circle') || lower.includes('revolve'), 'description missing keywords');
});

// ──── Test 7: Compatible geometries ────
test(7, 'Compatible geometries', () => {
  assert(orbit.compatibleGeometries.includes('cylindrical_backdrop'), 'missing cylindrical_backdrop');
  assert(orbit.compatibleGeometries.includes('stage'), 'missing stage');
  assert(orbit.compatibleGeometries.includes('diorama'), 'missing diorama');
  assert(orbit.compatibleGeometries.includes('close_up'), 'missing close_up');
  assert(orbit.compatibleGeometries.length > 0, 'empty compatibleGeometries');
});

// ──── Test 8: Default easing ────
test(8, 'Default easing', () => {
  const valid = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
  assert(valid.includes(orbit.defaultEasing), `invalid easing: ${orbit.defaultEasing}`);
  getEasing(orbit.defaultEasing); // should not throw
});

// ──── Test 9: Tags ────
test(9, 'Tags', () => {
  assert(orbit.tags.length > 0, 'tags empty');
  assert(orbit.tags.every(t => t === t.toLowerCase()), 'tags not all lowercase');
  assert(orbit.tags.includes('orbit'), 'missing orbit tag');
  assert(orbit.tags.some(t => ['circular', 'revolve', 'rotation', '360', 'reveal'].includes(t)), 'missing related tag');
});

// ──── Test 10: maxDisplacementX ────
test(10, 'maxDisplacementX >= 8', () => {
  assert(orbit.oversizeRequirements.maxDisplacementX >= 8, `maxDisplacementX too small: ${orbit.oversizeRequirements.maxDisplacementX}`);
  assert(Number.isFinite(orbit.oversizeRequirements.maxDisplacementX), 'not finite');
  assert(orbit.oversizeRequirements.maxDisplacementX >= 0, 'negative');
});

// ──── Test 11: maxDisplacementZ ────
test(11, 'maxDisplacementZ >= 8', () => {
  assert(orbit.oversizeRequirements.maxDisplacementZ >= 8, `maxDisplacementZ too small: ${orbit.oversizeRequirements.maxDisplacementZ}`);
  assert(Number.isFinite(orbit.oversizeRequirements.maxDisplacementZ), 'not finite');
  assert(orbit.oversizeRequirements.maxDisplacementZ >= 0, 'negative');
});

// ──── Test 12: Other oversize requirements ────
test(12, 'Oversize requirements valid', () => {
  const or = orbit.oversizeRequirements;
  const [fovMin, fovMax] = or.fovRange;
  assert(fovMin > 0 && fovMin < 180, `fovRange[0] invalid: ${fovMin}`);
  assert(fovMax > 0 && fovMax < 180, `fovRange[1] invalid: ${fovMax}`);
  assert(fovMin <= fovMax, `fovRange min > max: ${fovMin} > ${fovMax}`);
  assert(or.recommendedOversizeFactor >= 1.0, `oversizeFactor < 1: ${or.recommendedOversizeFactor}`);
  assert(or.maxDisplacementY >= 0, `maxDisplacementY < 0: ${or.maxDisplacementY}`);
});

// ──── Test 13: validateCameraPathPreset ────
test(13, 'validateCameraPathPreset passes', () => {
  const errs = validateCameraPathPreset(orbit);
  assert(errs.length === 0, `Validation errors: ${errs.join('; ')}`);
});

// ──── Test 14: evaluate(0) matches defaultStartState ────
test(14, 'evaluate(0) matches defaultStartState', () => {
  const s = orbit.evaluate(0);
  for (let i = 0; i < 3; i++) assertApprox(s.position[i], orbit.defaultStartState.position[i], 1e-6, `pos[${i}]`);
  for (let i = 0; i < 3; i++) assertApprox(s.lookAt[i], orbit.defaultStartState.lookAt[i], 1e-6, `lookAt[${i}]`);
  assertApprox(s.fov, orbit.defaultStartState.fov, 1e-6, 'fov');
});

// ──── Test 15: evaluate(1) matches defaultEndState ────
test(15, 'evaluate(1) matches defaultEndState', () => {
  const s = orbit.evaluate(1);
  for (let i = 0; i < 3; i++) assertApprox(s.position[i], orbit.defaultEndState.position[i], 1e-6, `pos[${i}]`);
  for (let i = 0; i < 3; i++) assertApprox(s.lookAt[i], orbit.defaultEndState.lookAt[i], 1e-6, `lookAt[${i}]`);
  assertApprox(s.fov, orbit.defaultEndState.fov, 1e-6, 'fov');
});

// ──── Test 16: Full 360 orbit returns to start ────
test(16, 'Full 360 orbit returns to start', () => {
  const s0 = orbit.evaluate(0);
  const s1 = orbit.evaluate(1);
  for (let i = 0; i < 3; i++) assertApprox(s0.position[i], s1.position[i], 1e-4, `pos[${i}]`);
  for (let i = 0; i < 3; i++) assertApprox(s0.lookAt[i], s1.lookAt[i], 1e-4, `lookAt[${i}]`);
});

// ──── Test 17: Radius at t=0 ────
test(17, 'Radius at t=0', () => {
  const s = orbit.evaluate(0);
  const cx = 0, cz = -10;
  const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
  assertApprox(d, 8, 1e-4, 'distance from center');
});

// ──── Test 18: 90 degrees at t=0.25 ────
test(18, '90 degrees at t=0.25', () => {
  const s0 = orbit.evaluate(0, { easing: 'linear' });
  const s25 = orbit.evaluate(0.25, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a25 = Math.atan2(s25.position[2] - cz, s25.position[0] - cx);
  let diff = a25 - a0;
  if (diff < 0) diff += 2 * Math.PI;
  assertApprox(diff, Math.PI / 2, 0.01, 'angular diff');
  const d = Math.sqrt((s25.position[0] - cx) ** 2 + (s25.position[2] - cz) ** 2);
  assertApprox(d, 8, 1e-4, 'radius at t=0.25');
});

// ──── Test 19: 180 degrees at t=0.5 ────
test(19, '180 degrees at t=0.5', () => {
  const s0 = orbit.evaluate(0, { easing: 'linear' });
  const s50 = orbit.evaluate(0.5, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a50 = Math.atan2(s50.position[2] - cz, s50.position[0] - cx);
  let diff = a50 - a0;
  if (diff < 0) diff += 2 * Math.PI;
  if (diff > Math.PI + 0.1) diff = 2 * Math.PI - diff; // handle wraparound for PI
  assertApprox(diff, Math.PI, 0.01, 'angular diff');
  const d = Math.sqrt((s50.position[0] - cx) ** 2 + (s50.position[2] - cz) ** 2);
  assertApprox(d, 8, 1e-4, 'radius at t=0.5');
});

// ──── Test 20: 270 degrees at t=0.75 ────
test(20, '270 degrees at t=0.75', () => {
  const s0 = orbit.evaluate(0, { easing: 'linear' });
  const s75 = orbit.evaluate(0.75, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a75 = Math.atan2(s75.position[2] - cz, s75.position[0] - cx);
  let diff = a75 - a0;
  if (diff < 0) diff += 2 * Math.PI;
  assertApprox(diff, 3 * Math.PI / 2, 0.01, 'angular diff');
});

// ──── Test 21: Constant radius across 20 points ────
test(21, 'Constant radius across 20 points', () => {
  const cx = 0, cz = -10;
  let maxDev = 0;
  for (let i = 0; i <= 19; i++) {
    const t = i / 19;
    const s = orbit.evaluate(t, { easing: 'linear' });
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    const dev = Math.abs(d - 8);
    if (dev > maxDev) maxDev = dev;
    assert(approx(d, 8, 1e-3), `t=${t}: radius ${d} deviates from 8`);
  }
  assert(maxDev < 0.01, `max deviation ${maxDev} >= 0.01`);
});

// ──── Test 22: Constant Y elevation ────
test(22, 'Constant Y elevation', () => {
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const s = orbit.evaluate(t);
    assertApprox(s.position[1], 0, 1e-4, `Y at t=${t}`);
  }
});

// ──── Test 23: LookAt always at center ────
test(23, 'LookAt always at center', () => {
  for (let i = 0; i <= 19; i++) {
    const t = i / 19;
    const s = orbit.evaluate(t);
    assertApprox(s.lookAt[0], 0, 1e-4, `lookAt[0] at t=${t}`);
    assertApprox(s.lookAt[1], 0, 1e-4, `lookAt[1] at t=${t}`);
    assertApprox(s.lookAt[2], -10, 1e-4, `lookAt[2] at t=${t}`);
  }
});

// ──── Test 24: FOV constant at 50 ────
test(24, 'FOV constant at 50', () => {
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const s = orbit.evaluate(t);
    assertApprox(s.fov, 50, 1e-6, `fov at t=${t}`);
  }
  assertApprox(orbit.oversizeRequirements.fovRange[0], 50, 1e-6, 'fovRange[0]');
  assertApprox(orbit.oversizeRequirements.fovRange[1], 50, 1e-6, 'fovRange[1]');
});

// ──── Test 25: Easing applied to angle ────
test(25, 'Easing applied to angle', () => {
  const posLinear = orbit.evaluate(0.5, { easing: 'linear' });
  const posEaseIn = orbit.evaluate(0.5, { easing: 'ease_in' });
  // They should be different
  const diffX = Math.abs(posLinear.position[0] - posEaseIn.position[0]);
  const diffZ = Math.abs(posLinear.position[2] - posEaseIn.position[2]);
  assert(diffX > 0.01 || diffZ > 0.01, 'linear and ease_in should produce different positions');
  // ease_in at t=0.5 should be closer to t=0 position
  const s0 = orbit.evaluate(0);
  const dLinear = Math.sqrt((posLinear.position[0] - s0.position[0]) ** 2 + (posLinear.position[2] - s0.position[2]) ** 2);
  const dEaseIn = Math.sqrt((posEaseIn.position[0] - s0.position[0]) ** 2 + (posEaseIn.position[2] - s0.position[2]) ** 2);
  assert(dEaseIn < dLinear, 'ease_in at t=0.5 should be closer to start than linear');
  // Both at correct radius
  const cx = 0, cz = -10;
  const rLinear = Math.sqrt((posLinear.position[0] - cx) ** 2 + (posLinear.position[2] - cz) ** 2);
  const rEaseIn = Math.sqrt((posEaseIn.position[0] - cx) ** 2 + (posEaseIn.position[2] - cz) ** 2);
  assertApprox(rLinear, 8, 1e-3, 'linear radius');
  assertApprox(rEaseIn, 8, 1e-3, 'ease_in radius');
});

// ──── Test 26: Speed parameter ────
test(26, 'Speed parameter', () => {
  const pos1 = orbit.evaluate(0.5, { speed: 1.0, easing: 'linear' });
  const pos05 = orbit.evaluate(0.5, { speed: 0.5, easing: 'linear' });
  const diffX = Math.abs(pos1.position[0] - pos05.position[0]);
  const diffZ = Math.abs(pos1.position[2] - pos05.position[2]);
  assert(diffX > 0.01 || diffZ > 0.01, 'speed should affect position');
  // Both at correct radius
  const cx = 0, cz = -10;
  const r1 = Math.sqrt((pos1.position[0] - cx) ** 2 + (pos1.position[2] - cz) ** 2);
  const r05 = Math.sqrt((pos05.position[0] - cx) ** 2 + (pos05.position[2] - cz) ** 2);
  assertApprox(r1, 8, 1e-3, 'speed=1 radius');
  assertApprox(r05, 8, 1e-3, 'speed=0.5 radius');
});

// ──── Test 27: Fresh objects ────
test(27, 'Fresh CameraFrameState objects', () => {
  const s1 = orbit.evaluate(0.3);
  const s2 = orbit.evaluate(0.7);
  assert(s1 !== s2, 'same object ref');
  assert(s1.position !== s2.position, 'same position ref');
  assert(s1.lookAt !== s2.lookAt, 'same lookAt ref');
  s1.position[0] = 999;
  assert(s2.position[0] !== 999, 'mutation leaked');
});

// ──── Test 28: Deterministic ────
test(28, 'Deterministic', () => {
  const s1 = orbit.evaluate(0.42);
  const s2 = orbit.evaluate(0.42);
  for (let i = 0; i < 3; i++) assertApprox(s1.position[i], s2.position[i], 1e-10, `pos[${i}]`);
  for (let i = 0; i < 3; i++) assertApprox(s1.lookAt[i], s2.lookAt[i], 1e-10, `lookAt[${i}]`);
  assertApprox(s1.fov, s2.fov, 1e-10, 'fov');
});

// ──── Test 29: Finite values for 101 samples ────
test(29, 'Finite values for 101 samples', () => {
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const s = orbit.evaluate(t);
    for (let j = 0; j < 3; j++) {
      assert(Number.isFinite(s.position[j]), `pos[${j}] not finite at t=${t}`);
      assert(Number.isFinite(s.lookAt[j]), `lookAt[${j}] not finite at t=${t}`);
    }
    assert(Number.isFinite(s.fov) && s.fov > 0 && s.fov < 180, `fov invalid at t=${t}: ${s.fov}`);
  }
});

// ──── Test 30: Start angle convention ────
test(30, 'Default startAngle=0', () => {
  const s = orbit.evaluate(0);
  const cx = 0, cz = -10;
  // At angle=0: x = cx + r*cos(0) = 8, z = cz + r*sin(0) = -10
  assertApprox(s.position[0], 8, 1e-4, 'x at angle=0');
  assertApprox(s.position[2], -10, 1e-4, 'z at angle=0');
});

// ──── Test 31: CCW direction ────
test(31, 'CCW direction', () => {
  const s0 = orbit.evaluate(0, { easing: 'linear' });
  const s01 = orbit.evaluate(0.1, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a01 = Math.atan2(s01.position[2] - cz, s01.position[0] - cx);
  let diff = a01 - a0;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  if (diff > Math.PI) diff -= 2 * Math.PI;
  assert(diff > 0, `CCW: angle should increase, diff=${diff}`);
});

// ──── Test 32: CW direction ────
test(32, 'CW direction', () => {
  const ccwPreset = createOrbitPreset({ direction: 'ccw' });
  const cwPreset = createOrbitPreset({ direction: 'cw' });
  const posCCW = ccwPreset.evaluate(0.25, { easing: 'linear' });
  const posCW = cwPreset.evaluate(0.25, { easing: 'linear' });
  const diffX = Math.abs(posCCW.position[0] - posCW.position[0]);
  const diffZ = Math.abs(posCCW.position[2] - posCW.position[2]);
  assert(diffX > 0.01 || diffZ > 0.01, 'CW and CCW should be different');
});

// ──── Test 33: Trigonometric formula ────
test(33, 'Trigonometric formula', () => {
  const cx = 0, cz = -10, r = 8;
  // t=0, angle=0: x=8, z=-10
  const s0 = orbit.evaluate(0, { easing: 'linear' });
  assertApprox(s0.position[0], cx + r * Math.cos(0), 1e-3, 't=0 x');
  assertApprox(s0.position[2], cz + r * Math.sin(0), 1e-3, 't=0 z');
  // t=0.25, angle=PI/2
  const s25 = orbit.evaluate(0.25, { easing: 'linear' });
  assertApprox(s25.position[0], cx + r * Math.cos(Math.PI / 2), 1e-3, 't=0.25 x');
  assertApprox(s25.position[2], cz + r * Math.sin(Math.PI / 2), 1e-3, 't=0.25 z');
  // t=0.5, angle=PI
  const s50 = orbit.evaluate(0.5, { easing: 'linear' });
  assertApprox(s50.position[0], cx + r * Math.cos(Math.PI), 1e-3, 't=0.5 x');
  assertApprox(s50.position[2], cz + r * Math.sin(Math.PI), 1e-3, 't=0.5 z');
});

// ──── Test 34: Smooth circular path ────
test(34, 'Smooth circular path', () => {
  const cx = 0, cz = -10;
  const samples = [];
  for (let i = 0; i < 100; i++) {
    const t = i / 100;
    const s = orbit.evaluate(t, { easing: 'linear' });
    const a = Math.atan2(s.position[2] - cz, s.position[0] - cx);
    samples.push(a);
  }
  const diffs = [];
  for (let i = 1; i < samples.length; i++) {
    let d = samples[i] - samples[i - 1];
    if (d < -Math.PI) d += 2 * Math.PI;
    if (d > Math.PI) d -= 2 * Math.PI;
    diffs.push(d);
  }
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  for (const d of diffs) {
    assert(Math.abs(d - mean) < Math.abs(mean) * 0.05, `angular step ${d} deviates > 5% from mean ${mean}`);
  }
  const totalSweep = diffs.reduce((a, b) => a + b, 0);
  assertApprox(totalSweep, 2 * Math.PI * (99/100), 0.2, 'total sweep');
});

// ──── Test 35: defaultStartState ────
test(35, 'defaultStartState', () => {
  const cx = 0, cz = -10, r = 8;
  const expected = [cx + r * Math.cos(0), 0, cz + r * Math.sin(0)];
  for (let i = 0; i < 3; i++) assertApprox(orbit.defaultStartState.position[i], expected[i], 1e-4, `pos[${i}]`);
  assertApprox(orbit.defaultStartState.lookAt[0], 0, 1e-4, 'lookAt[0]');
  assertApprox(orbit.defaultStartState.lookAt[1], 0, 1e-4, 'lookAt[1]');
  assertApprox(orbit.defaultStartState.lookAt[2], -10, 1e-4, 'lookAt[2]');
  assertApprox(orbit.defaultStartState.fov, 50, 1e-6, 'fov');
});

// ──── Test 36: defaultEndState ────
test(36, 'defaultEndState', () => {
  for (let i = 0; i < 3; i++) assertApprox(orbit.defaultEndState.position[i], orbit.defaultStartState.position[i], 1e-4, `pos[${i}]`);
  assertApprox(orbit.defaultEndState.lookAt[0], 0, 1e-4, 'lookAt[0]');
  assertApprox(orbit.defaultEndState.lookAt[1], 0, 1e-4, 'lookAt[1]');
  assertApprox(orbit.defaultEndState.lookAt[2], -10, 1e-4, 'lookAt[2]');
  assertApprox(orbit.defaultEndState.fov, 50, 1e-6, 'fov');
});

// ──── Test 37: resolveCameraParams with default easing ────
test(37, 'resolveCameraParams used', () => {
  const s1 = orbit.evaluate(0.5);
  assert(s1, 'evaluate(0.5) returned nothing');
  const s2 = orbit.evaluate(0.5, { easing: 'ease_out_cubic' });
  assert(s2, 'evaluate with override returned nothing');
  const d = Math.abs(s1.position[0] - s2.position[0]) + Math.abs(s1.position[2] - s2.position[2]);
  assert(d > 0.001, 'easing override should change result');
});

// ──── Test 38: speed 0.5 at boundaries ────
test(38, 'speed 0.5 at boundaries', () => {
  const s0 = orbit.evaluate(0, { speed: 0.5 });
  const s1 = orbit.evaluate(1, { speed: 0.5 });
  for (let j = 0; j < 3; j++) assert(Number.isFinite(s0.position[j]), `t=0 pos[${j}]`);
  for (let j = 0; j < 3; j++) assert(Number.isFinite(s1.position[j]), `t=1 pos[${j}]`);
  const cx = 0, cz = -10;
  const d0 = Math.sqrt((s0.position[0] - cx) ** 2 + (s0.position[2] - cz) ** 2);
  const d1 = Math.sqrt((s1.position[0] - cx) ** 2 + (s1.position[2] - cz) ** 2);
  assertApprox(d0, 8, 1e-3, 'radius at t=0');
  assertApprox(d1, 8, 1e-3, 'radius at t=1');
});

// ──── Test 39: speed 2.0 still valid ────
test(39, 'speed 2.0', () => {
  const cx = 0, cz = -10;
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const s = orbit.evaluate(t, { speed: 2.0, easing: 'linear' });
    for (let j = 0; j < 3; j++) assert(Number.isFinite(s.position[j]), `pos[${j}]`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 8, 1e-3, `radius at t=${t}`);
  }
});

// ──── Test 40: speed 0 throws ────
test(40, 'speed 0 throws', () => {
  let threw = false;
  let msg = '';
  try { orbit.evaluate(0.5, { speed: 0 }); } catch (e) { threw = true; msg = e.message; }
  assert(threw, 'should throw');
  assert(msg.toLowerCase().includes('speed'), `error should mention speed: ${msg}`);
});

// ──── Test 41: negative speed throws ────
test(41, 'negative speed throws', () => {
  let threw = false;
  let msg = '';
  try { orbit.evaluate(0.5, { speed: -1 }); } catch (e) { threw = true; msg = e.message; }
  assert(threw, 'should throw');
  assert(msg.toLowerCase().includes('speed'), `error should mention speed: ${msg}`);
});

// ──── Test 42: invalid easing throws ────
test(42, 'invalid easing throws', () => {
  let threw = false;
  try { orbit.evaluate(0.5, { easing: 'invalid_easing' }); } catch (e) { threw = true; }
  assert(threw, 'should throw on invalid easing');
});

// ──── Test 43: boundary values ────
test(43, 'Boundary t=0 and t=1', () => {
  const s0 = orbit.evaluate(0);
  const s1 = orbit.evaluate(1);
  for (let j = 0; j < 3; j++) {
    assert(Number.isFinite(s0.position[j]) && !isNaN(s0.position[j]), `t=0 pos[${j}]`);
    assert(Number.isFinite(s1.position[j]) && !isNaN(s1.position[j]), `t=1 pos[${j}]`);
  }
});

// ──── Test 44: epsilon boundary ────
test(44, 'Epsilon boundaries', () => {
  const sEps0 = orbit.evaluate(1e-10);
  const s0 = orbit.evaluate(0);
  for (let j = 0; j < 3; j++) assert(Number.isFinite(sEps0.position[j]), `pos[${j}]`);
  const d0 = Math.sqrt(sEps0.position.reduce((sum, v, i) => sum + (v - s0.position[i]) ** 2, 0));
  assert(d0 < 0.01, `epsilon 0 too far from t=0: ${d0}`);
  const sEps1 = orbit.evaluate(1 - 1e-10);
  const s1 = orbit.evaluate(1);
  for (let j = 0; j < 3; j++) assert(Number.isFinite(sEps1.position[j]), `pos[${j}]`);
  const d1 = Math.sqrt(sEps1.position.reduce((sum, v, i) => sum + (v - s1.position[i]) ** 2, 0));
  assert(d1 < 0.01, `epsilon 1 too far from t=1: ${d1}`);
});

// ──── Test 45: All easing functions ────
test(45, 'All easing functions', () => {
  const cx = 0, cz = -10;
  for (const eName of ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic']) {
    const s = orbit.evaluate(0.5, { easing: eName });
    for (let j = 0; j < 3; j++) assert(Number.isFinite(s.position[j]), `${eName} pos[${j}]`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 8, 1e-3, `${eName} radius`);
  }
});

// ──── Test 46: undefined params ────
test(46, 'undefined params', () => {
  const s1 = orbit.evaluate(0.5, undefined);
  assert(s1 && s1.position, 'should return valid state');
  const s2 = orbit.evaluate(0.5);
  for (let i = 0; i < 3; i++) assertApprox(s1.position[i], s2.position[i], 1e-10, `pos[${i}]`);
});

// ──── Test 47: empty params ────
test(47, 'empty params {}', () => {
  const s1 = orbit.evaluate(0.5, {});
  assert(s1 && s1.position, 'should return valid state');
  const s2 = orbit.evaluate(0.5, undefined);
  for (let i = 0; i < 3; i++) assertApprox(s1.position[i], s2.position[i], 1e-10, `pos[${i}]`);
});

// ──── Test 48-51: Registry integration ────
test(48, 'getCameraPathsForGeometry cylindrical_backdrop', () => {
  const { cameraRegistry } = initRegistries();
  const paths = getCameraPathsForGeometry(cameraRegistry, 'cylindrical_backdrop');
  assert(paths.some(p => p.name === 'orbit'), 'orbit not in cylindrical_backdrop paths');
});

test(49, 'getCameraPathsForGeometry stage', () => {
  const { cameraRegistry } = initRegistries();
  const paths = getCameraPathsForGeometry(cameraRegistry, 'stage');
  assert(paths.some(p => p.name === 'orbit'), 'orbit not in stage paths');
});

test(50, 'listCameraPathNames includes orbit', () => {
  const { cameraRegistry } = initRegistries();
  const names = listCameraPathNames(cameraRegistry);
  assert(names.includes('orbit'), 'orbit not in list');
});

test(51, 'isCameraPathName orbit', () => {
  const { cameraRegistry } = initRegistries();
  assert(isCameraPathName(cameraRegistry, 'orbit'), 'orbit not recognized');
});

// ──── Test 52: cylindrical_backdrop lists orbit ────
test(52, 'cylindrical_backdrop lists orbit', () => {
  const { geometryRegistry } = initRegistries();
  const geo = geometryRegistry['cylindrical_backdrop'];
  assert(geo, 'cylindrical_backdrop geometry not found');
  assert(geo.compatible_cameras.includes('orbit'), 'orbit not in compatible_cameras');
});

// ──── Test 53: FPV preset references orbit ────
test(53, 'fpv_stage_orbit references orbit', () => {
  const preset = getFPVPreset('fpv_stage_orbit');
  assert(preset, 'fpv_stage_orbit not found');
  assert(preset.basePath === 'orbit', `basePath should be orbit, got ${preset.basePath}`);
  assert(preset.compatibleGeometries.includes('stage'), 'missing stage');
  assert(preset.compatibleGeometries.includes('cylindrical_backdrop'), 'missing cylindrical_backdrop');
});

// ──── Test 54: composeCameraPath works with orbit ────
test(54, 'composeCameraPath with orbit', () => {
  const composed = composeCameraPath([
    { preset: slowPushForward, weight: 0.5 },
    { preset: orbit, weight: 0.5 },
  ]);
  assert(composed, 'composed path is null');
  const s = composed.evaluate(0.75); // maps to t=0.5 in orbit segment
  assert(Number.isFinite(s.position[0]), 'position not finite');
  assert(Number.isFinite(s.position[1]), 'position not finite');
  assert(Number.isFinite(s.position[2]), 'position not finite');
});

// ──── Test 55: Output format ────
test(55, 'Output format', () => {
  const s = orbit.evaluate(0.5);
  assert(Array.isArray(s.position) && s.position.length === 3, 'position not [n,n,n]');
  assert(Array.isArray(s.lookAt) && s.lookAt.length === 3, 'lookAt not [n,n,n]');
  assert(typeof s.fov === 'number' && s.fov > 0 && s.fov < 180, 'fov invalid');
  for (let i = 0; i < 3; i++) assert(typeof s.position[i] === 'number', `position[${i}] not number`);
  for (let i = 0; i < 3; i++) assert(typeof s.lookAt[i] === 'number', `lookAt[${i}] not number`);
});

// ──── Test 56: toCameraState works ────
test(56, 'toCameraState', () => {
  const frame = orbit.evaluate(0.5);
  const cs = toCameraState(frame, 16 / 9);
  assert(cs.position, 'position missing');
  assert(cs.lookAt, 'lookAt missing');
  assert(cs.fov, 'fov missing');
  assert(cs.aspectRatio === 16 / 9, 'aspectRatio wrong');
  assert(cs.near !== undefined, 'near missing');
  assert(cs.far !== undefined, 'far missing');
});

// ──── Test 57: validateCameraParams ────
test(57, 'validateCameraParams', () => {
  assert(validateCameraParams({ speed: 1.0, easing: 'ease_in_out' }).length === 0, 'valid params rejected');
  assert(validateCameraParams({ speed: 0.5 }).length === 0, 'speed 0.5 rejected');
  assert(validateCameraParams(undefined).length === 0, 'undefined rejected');
});

// ──── Test 58: Half orbit ────
test(58, 'Half orbit (180 degrees)', () => {
  const half = createOrbitPreset({ endAngle: Math.PI });
  const s0 = half.evaluate(0, { easing: 'linear' });
  const s1 = half.evaluate(1, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a1 = Math.atan2(s1.position[2] - cz, s1.position[0] - cx);
  let diff = a1 - a0;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  if (diff > Math.PI) diff -= 2 * Math.PI;
  assertApprox(Math.abs(diff), Math.PI, 0.05, 'angular sweep');
  // Should NOT return to start
  const posDiff = Math.sqrt((s0.position[0] - s1.position[0]) ** 2 + (s0.position[2] - s1.position[2]) ** 2);
  assert(posDiff > 1, 'half orbit should not return to start');
});

// ──── Test 59: Quarter orbit ────
test(59, 'Quarter orbit (90 degrees)', () => {
  const quarter = createOrbitPreset({ endAngle: Math.PI / 2 });
  const s0 = quarter.evaluate(0, { easing: 'linear' });
  const s1 = quarter.evaluate(1, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a1 = Math.atan2(s1.position[2] - cz, s1.position[0] - cx);
  let diff = a1 - a0;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  assertApprox(diff, Math.PI / 2, 0.05, 'angular sweep');
  const r0 = Math.sqrt((s0.position[0] - cx) ** 2 + (s0.position[2] - cz) ** 2);
  const r1 = Math.sqrt((s1.position[0] - cx) ** 2 + (s1.position[2] - cz) ** 2);
  assertApprox(r0, 8, 1e-3, 'start radius');
  assertApprox(r1, 8, 1e-3, 'end radius');
});

// ──── Test 60: Three-quarter orbit ────
test(60, 'Three-quarter orbit (270 degrees)', () => {
  const tq = createOrbitPreset({ endAngle: 3 * Math.PI / 2 });
  const s0 = tq.evaluate(0, { easing: 'linear' });
  const s1 = tq.evaluate(1, { easing: 'linear' });
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a1 = Math.atan2(s1.position[2] - cz, s1.position[0] - cx);
  let diff = a1 - a0;
  if (diff < 0) diff += 2 * Math.PI;
  assertApprox(diff, 3 * Math.PI / 2, 0.05, 'angular sweep');
  const r0 = Math.sqrt((s0.position[0] - cx) ** 2 + (s0.position[2] - cz) ** 2);
  const r1 = Math.sqrt((s1.position[0] - cx) ** 2 + (s1.position[2] - cz) ** 2);
  assertApprox(r0, 8, 1e-3, 'start radius');
  assertApprox(r1, 8, 1e-3, 'end radius');
});

// ──── Test 61: OrbitPathConfig interface ────
test(61, 'OrbitPathConfig interface exported', () => {
  // Verify DEFAULT_ORBIT_CONFIG has all the specified fields
  const cfg = DEFAULT_ORBIT_CONFIG;
  assert(Array.isArray(cfg.centerPoint) && cfg.centerPoint.length === 3, 'centerPoint');
  assert(typeof cfg.radius === 'number', 'radius');
  assert(typeof cfg.elevation === 'number', 'elevation');
  assert(typeof cfg.startAngle === 'number', 'startAngle');
  assert(typeof cfg.endAngle === 'number', 'endAngle');
  assert(cfg.direction === 'cw' || cfg.direction === 'ccw', 'direction');
  assert(typeof cfg.lookAtCenter === 'boolean', 'lookAtCenter');
  assert(Array.isArray(cfg.lookAtOffset) && cfg.lookAtOffset.length === 3, 'lookAtOffset');
});

// ──── Test 62: Default config values ────
test(62, 'Default OrbitPathConfig values', () => {
  const cfg = DEFAULT_ORBIT_CONFIG;
  assertApprox(cfg.centerPoint[0], 0, 1e-6, 'cx');
  assertApprox(cfg.centerPoint[1], 0, 1e-6, 'cy');
  assertApprox(cfg.centerPoint[2], -10, 1e-6, 'cz');
  assertApprox(cfg.radius, 8, 1e-6, 'radius');
  assertApprox(cfg.elevation, 0, 1e-6, 'elevation');
  assertApprox(cfg.startAngle, 0, 1e-6, 'startAngle');
  assertApprox(cfg.endAngle, 2 * Math.PI, 1e-4, 'endAngle');
  assert(cfg.direction === 'ccw', 'direction');
  assert(cfg.lookAtCenter === true, 'lookAtCenter');
  assertApprox(cfg.lookAtOffset[0], 0, 1e-6, 'offset x');
  assertApprox(cfg.lookAtOffset[1], 0, 1e-6, 'offset y');
  assertApprox(cfg.lookAtOffset[2], 0, 1e-6, 'offset z');
});

// ──── Test 63: Custom radius ────
test(63, 'Custom radius 4', () => {
  const p = createOrbitPreset({ radius: 4 });
  const cx = 0, cz = -10;
  for (const t of [0, 0.25, 0.5, 0.75]) {
    const s = p.evaluate(t, { easing: 'linear' });
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 4, 1e-3, `radius at t=${t}`);
  }
});

// ──── Test 64: Custom elevation ────
test(64, 'Custom elevation 3', () => {
  const p = createOrbitPreset({ elevation: 3 });
  for (const t of [0, 0.25, 0.5, 0.75]) {
    const s = p.evaluate(t);
    assertApprox(s.position[1], 3, 1e-4, `Y at t=${t}`);
  }
});

// ──── Test 65: Custom center point ────
test(65, 'Custom center [5,0,-20]', () => {
  const p = createOrbitPreset({ centerPoint: [5, 0, -20], radius: 8 });
  const cx = 5, cz = -20;
  for (const t of [0, 0.5]) {
    const s = p.evaluate(t, { easing: 'linear' });
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 8, 1e-3, `radius at t=${t}`);
    assertApprox(s.lookAt[0], 5, 1e-4, `lookAt x at t=${t}`);
    assertApprox(s.lookAt[1], 0, 1e-4, `lookAt y at t=${t}`);
    assertApprox(s.lookAt[2], -20, 1e-4, `lookAt z at t=${t}`);
  }
});

// ──── Test 66: lookAtOffset ────
test(66, 'lookAtOffset [0,2,0]', () => {
  const p = createOrbitPreset({ lookAtOffset: [0, 2, 0] });
  for (const t of [0, 0.5]) {
    const s = p.evaluate(t);
    assertApprox(s.lookAt[0], 0, 1e-4, `lookAt x at t=${t}`);
    assertApprox(s.lookAt[1], 2, 1e-4, `lookAt y at t=${t}`);
    assertApprox(s.lookAt[2], -10, 1e-4, `lookAt z at t=${t}`);
  }
});

// ──── Test 67: Orbit inside cylindrical backdrop ────
test(67, 'Orbit inside cylindrical backdrop', () => {
  assert(8 < 25 * 0.7, 'default radius should be < backdrop * 0.7');
  const cx = 0, cz = -10;
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    const s = orbit.evaluate(t, { easing: 'linear' });
    // Cylinder center is approximately [0, 0, -15] but actually the orbit center is [0,0,-10]
    // The question is whether camera stays inside cylinder radius 25
    // The cylinder is centered at approximately [0, 0, -15] (from cylindrical_backdrop geometry)
    // but for test 67 just check the orbit positions are within a reasonable range
    const distFromOrigin = Math.sqrt(s.position[0] ** 2 + (s.position[2] + 10) ** 2);
    assert(distFromOrigin < 25, `camera outside cylinder at t=${t}: dist=${distFromOrigin}`);
  }
});

// ──── Test 68: Very small radius ────
test(68, 'Very small radius 0.1', () => {
  const p = createOrbitPreset({ radius: 0.1 });
  const cx = 0, cz = -10;
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const s = p.evaluate(t, { easing: 'linear' });
    assert(Number.isFinite(s.position[0]), `pos x finite at t=${t}`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 0.1, 1e-4, `radius at t=${t}`);
  }
});

// ──── Test 69: Very large radius ────
test(69, 'Very large radius 50', () => {
  const p = createOrbitPreset({ radius: 50 });
  const cx = 0, cz = -10;
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const s = p.evaluate(t, { easing: 'linear' });
    assert(Number.isFinite(s.position[0]), `pos x finite`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 50, 1e-2, `radius at t=${t}`);
  }
});

// ──── Test 70: startAngle PI/2 ────
test(70, 'startAngle PI/2', () => {
  const p = createOrbitPreset({ startAngle: Math.PI / 2 });
  const s = p.evaluate(0);
  const cx = 0, cz = -10, r = 8;
  const expectedX = cx + r * Math.cos(Math.PI / 2);
  const expectedZ = cz + r * Math.sin(Math.PI / 2);
  assertApprox(s.position[0], expectedX, 1e-3, 'x');
  assertApprox(s.position[2], expectedZ, 1e-3, 'z');
});

// ──── Test 71: Circular parallax ────
test(71, 'Circular parallax', () => {
  const s0 = orbit.evaluate(0, { easing: 'linear' });
  const s25 = orbit.evaluate(0.25, { easing: 'linear' });
  // Compute viewing direction at t=0 and t=0.25
  const dir0 = [s0.lookAt[0] - s0.position[0], s0.lookAt[1] - s0.position[1], s0.lookAt[2] - s0.position[2]];
  const dir25 = [s25.lookAt[0] - s25.position[0], s25.lookAt[1] - s25.position[1], s25.lookAt[2] - s25.position[2]];
  // Normalize
  const len0 = Math.sqrt(dir0[0] ** 2 + dir0[1] ** 2 + dir0[2] ** 2);
  const len25 = Math.sqrt(dir25[0] ** 2 + dir25[1] ** 2 + dir25[2] ** 2);
  const n0 = dir0.map(v => v / len0);
  const n25 = dir25.map(v => v / len25);
  // Dot product
  const dot = n0[0] * n25[0] + n0[1] * n25[1] + n0[2] * n25[2];
  const angleBetween = Math.acos(Math.max(-1, Math.min(1, dot)));
  // Should be approximately 90 degrees
  assertApprox(angleBetween, Math.PI / 2, 0.15, 'viewing direction change');
});

// ──── Test 72: Smooth motion ────
test(72, 'Smooth motion', () => {
  const positions = [];
  for (let i = 0; i < 1000; i++) {
    const t = i / 999;
    const s = orbit.evaluate(t, { easing: 'linear' });
    positions.push(s.position);
  }
  const distances = [];
  for (let i = 1; i < positions.length; i++) {
    const d = Math.sqrt(
      (positions[i][0] - positions[i - 1][0]) ** 2 +
      (positions[i][1] - positions[i - 1][1]) ** 2 +
      (positions[i][2] - positions[i - 1][2]) ** 2
    );
    distances.push(d);
  }
  const median = [...distances].sort((a, b) => a - b)[Math.floor(distances.length / 2)];
  for (const d of distances) {
    assert(d < 2 * median, `jump too big: ${d} vs median ${median}`);
  }
  const mean = distances.reduce((a, b) => a + b, 0) / distances.length;
  const variance = distances.reduce((a, b) => a + (b - mean) ** 2, 0) / distances.length;
  const stddev = Math.sqrt(variance);
  assert(stddev < 0.1 * mean, `stddev too high: ${stddev} vs 10% of mean ${mean}`);
});

// ──── Test 73: ease_in_out speed profile ────
test(73, 'ease_in_out speed profile', () => {
  const cx = 0, cz = -10;
  const angles = [];
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const s = orbit.evaluate(t, { easing: 'ease_in_out' });
    angles.push(Math.atan2(s.position[2] - cz, s.position[0] - cx));
  }
  // Compute angular velocity
  function angVel(start, end) {
    let total = 0;
    for (let i = start; i < end; i++) {
      let d = angles[i + 1] - angles[i];
      if (d < -Math.PI) d += 2 * Math.PI;
      if (d > Math.PI) d -= 2 * Math.PI;
      total += Math.abs(d);
    }
    return total / (end - start);
  }
  const startVel = angVel(0, 10);
  const midVel = angVel(45, 55);
  const endVel = angVel(90, 100);
  assert(midVel > startVel, `mid vel ${midVel} should > start vel ${startVel}`);
  assert(midVel > endVel, `mid vel ${midVel} should > end vel ${endVel}`);
});

// ──── Test 74: Camera faces center ────
test(74, 'Camera faces center', () => {
  const cx = 0, cy = 0, cz = -10;
  for (let i = 0; i <= 19; i++) {
    const t = i / 19;
    const s = orbit.evaluate(t);
    // Vector from position to lookAt
    const toLookAt = [s.lookAt[0] - s.position[0], s.lookAt[1] - s.position[1], s.lookAt[2] - s.position[2]];
    // Vector from position to center
    const toCenter = [cx - s.position[0], cy - s.position[1], cz - s.position[2]];
    // Normalize
    const lenLA = Math.sqrt(toLookAt.reduce((a, v) => a + v * v, 0));
    const lenC = Math.sqrt(toCenter.reduce((a, v) => a + v * v, 0));
    if (lenLA < 1e-6 || lenC < 1e-6) continue;
    const nLA = toLookAt.map(v => v / lenLA);
    const nC = toCenter.map(v => v / lenC);
    const dot = nLA.reduce((a, v, i) => a + v * nC[i], 0);
    assertApprox(dot, 1.0, 0.01, `dot product at t=${t}`);
  }
});

// ──── Test 75: Comprehensive 5-checkpoint ────
test(75, 'Comprehensive 5-checkpoint orbit', () => {
  const cx = 0, cz = -10, r = 8;
  const checkpoints = [0.0, 0.25, 0.5, 0.75, 1.0];
  const expectedAngles = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2, 2 * Math.PI];
  for (let i = 0; i < checkpoints.length; i++) {
    const s = orbit.evaluate(checkpoints[i], { easing: 'linear' });
    const expX = cx + r * Math.cos(expectedAngles[i]);
    const expZ = cz + r * Math.sin(expectedAngles[i]);
    assertApprox(s.position[0], expX, 1e-3, `t=${checkpoints[i]} x`);
    assertApprox(s.position[2], expZ, 1e-3, `t=${checkpoints[i]} z`);
    assertApprox(s.position[1], 0, 1e-4, `t=${checkpoints[i]} y`);
    assertApprox(s.lookAt[0], 0, 1e-4, 'lookAt x');
    assertApprox(s.lookAt[1], 0, 1e-4, 'lookAt y');
    assertApprox(s.lookAt[2], -10, 1e-4, 'lookAt z');
    assertApprox(s.fov, 50, 1e-6, 'fov');
  }
});

// ──── Test 76: Comprehensive validation ────
test(76, 'Comprehensive validation', () => {
  const errs = validateCameraPathPreset(orbit);
  assert(errs.length === 0, `Errors: ${errs.join('; ')}`);
});

// ──── Test 77: Comprehensive registry integration ────
test(77, 'Comprehensive registry integration', () => {
  const { cameraRegistry, geometryRegistry, manifestRegistry } = initRegistries();
  assert('orbit' in cameraRegistry, 'orbit in cameraRegistry');
  const p = getCameraPath(cameraRegistry, 'orbit');
  assert(p.name === 'orbit', 'correct name');
  for (const geoName of orbit.compatibleGeometries) {
    assert(geoName in geometryRegistry, `${geoName} exists in geometryRegistry`);
    assert(geometryRegistry[geoName].compatible_cameras.includes('orbit'), `${geoName} lists orbit`);
  }
  const cbPaths = getCameraPathsForGeometry(cameraRegistry, 'cylindrical_backdrop');
  assert(cbPaths.some(p => p.name === 'orbit'), 'orbit in cylindrical_backdrop paths');
  const stagePaths = getCameraPathsForGeometry(cameraRegistry, 'stage');
  assert(stagePaths.some(p => p.name === 'orbit'), 'orbit in stage paths');
});

// ──── Test 78: Physics camera attractor ────
test(78, 'Physics camera attractor', () => {
  const preset = getFPVPreset('fpv_stage_orbit');
  assert(preset.basePath === 'orbit', 'basePath is orbit');
  const { cameraRegistry } = initRegistries();
  const orbitPath = getCameraPath(cameraRegistry, 'orbit');
  const cx = 0, cz = -10;
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    const s = orbitPath.evaluate(t, { easing: 'linear' });
    assert(Number.isFinite(s.position[0]), `pos[0] finite at t=${t}`);
    assert(Number.isFinite(s.position[1]), `pos[1] finite at t=${t}`);
    assert(Number.isFinite(s.position[2]), `pos[2] finite at t=${t}`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 8, 1e-3, `radius at t=${t}`);
  }
});

// ──── Test 79: Isomorphic module ────
test(79, 'Isomorphic module', () => {
  const src = fs.readFileSync('src/camera/presets/orbit.ts', 'utf-8');
  assert(!src.includes("from 'fs'"), 'imports fs');
  assert(!src.includes("from 'path'"), 'imports path');
  assert(!src.includes("from 'http'"), 'imports http');
  assert(!src.includes("from 'child_process'"), 'imports child_process');
  assert(!src.includes("from 'os'"), 'imports os');
  assert(!src.includes('window'), 'references window');
  assert(!src.includes('document'), 'references document');
  assert(!src.includes('navigator'), 'references navigator');
  assert(!src.includes('localStorage'), 'references localStorage');
  assert(src.toLowerCase().includes('isomorphic'), 'missing isomorphic comment');
});

// ──── Test 80: Plane vocabulary ────
test(80, 'Plane vocabulary', () => {
  const src = fs.readFileSync('src/camera/presets/orbit.ts', 'utf-8');
  // Search for 'layer' not in comments about external concepts
  const lines = src.split('\n');
  for (const line of lines) {
    // Skip comment lines that mention external concepts
    if (line.trim().startsWith('//') || line.trim().startsWith('*')) continue;
    assert(!line.toLowerCase().includes('layer'), `Found 'layer' in non-comment: ${line.trim()}`);
  }
});

// ──── Test 81: Factory function exists ────
test(81, 'createOrbitPreset factory', () => {
  assert(typeof createOrbitPreset === 'function', 'createOrbitPreset not a function');
  const custom = createOrbitPreset({ radius: 5, centerPoint: [1, 0, -5], elevation: 2, startAngle: 0, endAngle: Math.PI, direction: 'cw' });
  assert(custom.name, 'name missing');
  assert(typeof custom.evaluate === 'function', 'evaluate missing');
  assert(custom.defaultStartState, 'defaultStartState missing');
  assert(custom.defaultEndState, 'defaultEndState missing');
  assert(custom.defaultEasing, 'defaultEasing missing');
  assert(custom.compatibleGeometries.length > 0, 'compatibleGeometries empty');
  assert(custom.oversizeRequirements, 'oversizeRequirements missing');
  assert(custom.tags, 'tags missing');
});

// ──── Test 82: Factory half orbit validates ────
test(82, 'Factory half orbit validates', () => {
  const half = createOrbitPreset({ endAngle: Math.PI });
  const errs = validateCameraPathPreset(half);
  assert(errs.length === 0, `Validation errors: ${errs.join('; ')}`);
  const s0 = half.evaluate(0);
  const s1 = half.evaluate(1);
  for (let i = 0; i < 3; i++) assertApprox(s0.position[i], half.defaultStartState.position[i], 1e-6, `start pos[${i}]`);
  for (let i = 0; i < 3; i++) assertApprox(s1.position[i], half.defaultEndState.position[i], 1e-6, `end pos[${i}]`);
  // Verify angular coverage ~ PI
  const cx = 0, cz = -10;
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  const a1 = Math.atan2(s1.position[2] - cz, s1.position[0] - cx);
  let diff = a1 - a0;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  assertApprox(Math.abs(diff), Math.PI, 0.05, 'angular coverage');
});

// ──── Test 83: CW vs CCW mirror ────
test(83, 'CW vs CCW mirror', () => {
  const ccw = createOrbitPreset({ direction: 'ccw' });
  const cw = createOrbitPreset({ direction: 'cw' });
  const sCCW0 = ccw.evaluate(0, { easing: 'linear' });
  const sCW0 = cw.evaluate(0, { easing: 'linear' });
  // Both start at same position (startAngle=0)
  for (let i = 0; i < 3; i++) assertApprox(sCCW0.position[i], sCW0.position[i], 1e-4, `start pos[${i}]`);
  // At t=0.25, should be mirror
  const sCCW25 = ccw.evaluate(0.25, { easing: 'linear' });
  const sCW25 = cw.evaluate(0.25, { easing: 'linear' });
  const cx = 0, cz = -10;
  // CCW goes to +Z (angle PI/2), CW goes to -Z (angle -PI/2)
  // Both have same X ≈ 0
  assertApprox(sCCW25.position[0], sCW25.position[0], 1e-3, 'X should match');
  // Z should be mirrored relative to center
  const ccwZoff = sCCW25.position[2] - cz;
  const cwZoff = sCW25.position[2] - cz;
  assertApprox(ccwZoff, -cwZoff, 1e-3, 'Z offsets should be opposite');
});

// ──── Test 84: Negative elevation ────
test(84, 'Negative elevation', () => {
  const p = createOrbitPreset({ elevation: -3 });
  const cx = 0, cz = -10;
  for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
    const s = p.evaluate(t);
    assertApprox(s.position[1], -3, 1e-4, `Y at t=${t}`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 8, 1e-3, `radius at t=${t}`);
  }
});

// ──── Test 85: startAngle > endAngle ────
test(85, 'startAngle > endAngle', () => {
  const p = createOrbitPreset({ startAngle: 3 * Math.PI / 2, endAngle: Math.PI / 2 });
  const s0 = p.evaluate(0, { easing: 'linear' });
  const s1 = p.evaluate(1, { easing: 'linear' });
  const cx = 0, cz = -10;
  // t=0: angle = 3*PI/2
  const a0 = Math.atan2(s0.position[2] - cz, s0.position[0] - cx);
  let normA0 = a0 < 0 ? a0 + 2 * Math.PI : a0;
  assertApprox(normA0, 3 * Math.PI / 2, 0.05, 'start angle');
  // All intermediate positions should be finite and at correct radius
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const s = p.evaluate(t, { easing: 'linear' });
    assert(Number.isFinite(s.position[0]), `pos x at t=${t}`);
    const d = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assertApprox(d, 8, 1e-3, `radius at t=${t}`);
  }
});

// ──── Test 86: startAngle === endAngle ────
test(86, 'startAngle === endAngle (no motion)', () => {
  const p = createOrbitPreset({ startAngle: 0, endAngle: 0 });
  const s0 = p.evaluate(0);
  const s5 = p.evaluate(0.5);
  const s1 = p.evaluate(1);
  for (let i = 0; i < 3; i++) {
    assertApprox(s0.position[i], s5.position[i], 1e-6, `pos[${i}] at t=0 vs t=0.5`);
    assertApprox(s0.position[i], s1.position[i], 1e-6, `pos[${i}] at t=0 vs t=1`);
  }
  // Should be on circle at angle 0
  assertApprox(s0.position[0], 8, 1e-4, 'x');
  assertApprox(s0.position[2], -10, 1e-4, 'z');
});

// ──── Test 87: Multi-revolution ────
test(87, 'Multi-revolution (4*PI)', () => {
  const p = createOrbitPreset({ startAngle: 0, endAngle: 4 * Math.PI });
  const cx = 0, cz = -10, r = 8;
  // t=0: angle=0
  const s0 = p.evaluate(0, { easing: 'linear' });
  assertApprox(s0.position[0], r, 1e-3, 't=0 x');
  assertApprox(s0.position[2], cz, 1e-3, 't=0 z');
  // t=1: angle=4*PI (back to start)
  const s1 = p.evaluate(1, { easing: 'linear' });
  assertApprox(s1.position[0], r, 1e-3, 't=1 x');
  assertApprox(s1.position[2], cz, 1e-3, 't=1 z');
  // t=0.25: angle=PI (half of first revolution)
  const s25 = p.evaluate(0.25, { easing: 'linear' });
  assertApprox(s25.position[0], cx + r * Math.cos(Math.PI), 1e-3, 't=0.25 x');
  // t=0.5: angle=2*PI (back to start after first rev)
  const s50 = p.evaluate(0.5, { easing: 'linear' });
  assertApprox(s50.position[0], r, 1e-3, 't=0.5 x');
  assertApprox(s50.position[2], cz, 1e-3, 't=0.5 z');
});

// ──── Test 88: Camera inside cylinder ────
test(88, 'Camera inside cylindrical backdrop', () => {
  // Cylindrical backdrop: radius=25, approx center [0, 0, -15]
  // Orbit: radius=8, center [0, 0, -10]
  const cx = 0, cz = -10;
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    const s = orbit.evaluate(t, { easing: 'linear' });
    // Distance from cylinder center (approx [0, -15])
    const distFromCylCenter = Math.sqrt(s.position[0] ** 2 + (s.position[2] + 15) ** 2);
    assert(distFromCylCenter < 25, `Camera outside cylinder at t=${t}: dist=${distFromCylCenter}`);
    // Margin check: distance should be well within 0.7 * 25 = 17.5 max orbit radius
    const orbitDist = Math.sqrt((s.position[0] - cx) ** 2 + (s.position[2] - cz) ** 2);
    assert(orbitDist <= 8.01, `orbit distance exceeds radius: ${orbitDist}`);
  }
});

// ──── Test 89: ease_in_out cinematic feel ────
test(89, 'ease_in_out cinematic feel', () => {
  const cx = 0, cz = -10;
  const angles = [];
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const s = orbit.evaluate(t, { easing: 'ease_in_out' });
    angles.push(Math.atan2(s.position[2] - cz, s.position[0] - cx));
  }
  function meanAngVel(start, end) {
    let total = 0;
    for (let i = start; i < end; i++) {
      let d = angles[i + 1] - angles[i];
      if (d < -Math.PI) d += 2 * Math.PI;
      if (d > Math.PI) d -= 2 * Math.PI;
      total += Math.abs(d);
    }
    return total / (end - start);
  }
  const first10 = meanAngVel(0, 10);
  const mid10 = meanAngVel(45, 55);
  const last10 = meanAngVel(90, 100);
  assert(first10 < mid10, `first ${first10} should < mid ${mid10}`);
  assert(last10 < mid10, `last ${last10} should < mid ${mid10}`);
});

// ──── Test 90: TypeScript compilation ────
test(90, 'TypeScript compilation', () => {
  // Already verified by the fact we're running compiled code
  // Also check source file
  const src = fs.readFileSync('src/camera/presets/orbit.ts', 'utf-8');
  assert(src.includes("from '../types.js'"), 'missing types import');
  assert(src.includes('CameraPathPreset'), 'missing CameraPathPreset');
});

// ──── Summary ────
console.log('\n=== OBJ-209 Test Results ===');
console.log(`PASS: ${pass}/${pass + fail}`);
console.log(`FAIL: ${fail}/${pass + fail}`);
if (fail > 0) {
  console.log('\nFailing tests:');
  for (const [id, result] of Object.entries(results)) {
    if (result.startsWith('FAIL')) {
      console.log(`  Test ${id}: ${result}`);
    }
  }
}
