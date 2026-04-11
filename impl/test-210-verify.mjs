/**
 * OBJ-210 comprehensive verification script.
 * Tests all 90 test cases for vertical descent/ascent camera paths.
 */

import { verticalDescent, spiralDescent, verticalAscent } from './dist/camera/presets/vertical_motion.js';
import { resolveCameraParams } from './dist/camera/types.js';
import { isEasingName } from './dist/interpolation/easings.js';
import { validateCameraPathPreset } from './dist/camera/validate.js';
import { composeCameraPath } from './dist/camera/compose.js';
import { initRegistries } from './dist/registry.js';
import * as fs from 'fs';

let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, testId, msg) {
  if (condition) {
    passed++;
  } else {
    failed++;
    failures.push(`Test ${testId}: ${msg}`);
  }
}

function approx(a, b, tol = 0.01) {
  return Math.abs(a - b) <= tol;
}

function vec3Approx(a, b, tol = 1e-6) {
  return approx(a[0], b[0], tol) && approx(a[1], b[1], tol) && approx(a[2], b[2], tol);
}

function dist(a, b) {
  return Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2);
}

// ─── Test 1: File exists ───
assert(fs.existsSync('src/camera/presets/vertical_motion.ts'), 1, 'File should exist');
const fileContent = fs.readFileSync('src/camera/presets/vertical_motion.ts', 'utf8');
assert(fileContent.includes('Isomorphic module'), 1, 'Should have isomorphic header');

// ─── Test 2: verticalDescent exports ───
assert(verticalDescent.name === 'vertical_descent', 2, `name should be vertical_descent, got ${verticalDescent.name}`);
assert(typeof verticalDescent.evaluate === 'function', 2, 'should have evaluate');
assert(verticalDescent.defaultStartState, 2, 'should have defaultStartState');
assert(verticalDescent.defaultEndState, 2, 'should have defaultEndState');
assert(verticalDescent.defaultEasing, 2, 'should have defaultEasing');
assert(verticalDescent.compatibleGeometries.length > 0, 2, 'should have compatibleGeometries');
assert(verticalDescent.oversizeRequirements, 2, 'should have oversizeRequirements');
assert(verticalDescent.tags.length > 0, 2, 'should have tags');
assert(typeof verticalDescent.description === 'string', 2, 'should have description');

// ─── Test 3: spiralDescent exports ───
assert(spiralDescent.name === 'spiral_descent', 3, `name should be spiral_descent, got ${spiralDescent.name}`);
assert(typeof spiralDescent.evaluate === 'function', 3, 'should have evaluate');
assert(spiralDescent.defaultStartState, 3, 'should have defaultStartState');
assert(spiralDescent.defaultEndState, 3, 'should have defaultEndState');

// ─── Test 4: verticalAscent exports ───
assert(verticalAscent.name === 'vertical_ascent', 4, `name should be vertical_ascent, got ${verticalAscent.name}`);
assert(typeof verticalAscent.evaluate === 'function', 4, 'should have evaluate');
assert(verticalAscent.defaultStartState, 4, 'should have defaultStartState');
assert(verticalAscent.defaultEndState, 4, 'should have defaultEndState');

// ─── Test 5: barrel re-exports ───
const barrelContent = fs.readFileSync('src/camera/presets/index.ts', 'utf8');
assert(barrelContent.includes('verticalDescent'), 5, 'barrel exports verticalDescent');
assert(barrelContent.includes('spiralDescent'), 5, 'barrel exports spiralDescent');
assert(barrelContent.includes('verticalAscent'), 5, 'barrel exports verticalAscent');

// ─── Test 6: registry ───
const { cameraRegistry } = initRegistries();
assert(cameraRegistry['vertical_descent'], 6, 'vertical_descent in registry');
assert(cameraRegistry['spiral_descent'], 6, 'spiral_descent in registry');
assert(cameraRegistry['vertical_ascent'], 6, 'vertical_ascent in registry');

// ─── Test 7: snake_case names ───
const snakeCase = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
assert(snakeCase.test(verticalDescent.name), 7, 'verticalDescent name is snake_case');
assert(snakeCase.test(spiralDescent.name), 7, 'spiralDescent name is snake_case');
assert(snakeCase.test(verticalAscent.name), 7, 'verticalAscent name is snake_case');

// ─── Test 8: descent Y at t=0 ───
const d0 = verticalDescent.evaluate(0);
assert(d0.position[1] === verticalDescent.defaultStartState.position[1], 8,
  `Y at t=0 (${d0.position[1]}) should equal defaultStartState Y (${verticalDescent.defaultStartState.position[1]})`);

// ─── Test 9: descent Y at t=1 ───
const d1 = verticalDescent.evaluate(1);
assert(d1.position[1] === verticalDescent.defaultEndState.position[1], 9,
  `Y at t=1 (${d1.position[1]}) should equal defaultEndState Y (${verticalDescent.defaultEndState.position[1]})`);

// ─── Test 10: descent Y monotonically decreases ───
{
  let mono = true;
  for (let i = 1; i <= 10; i++) {
    const prev = verticalDescent.evaluate((i-1)/10, { easing: 'linear' });
    const curr = verticalDescent.evaluate(i/10, { easing: 'linear' });
    if (curr.position[1] > prev.position[1] + 1e-6) { mono = false; break; }
  }
  assert(mono, 10, 'Y should monotonically decrease');
}

// ─── Test 11: descent Y at t=0.5 linear = midpoint ───
{
  const mid = verticalDescent.evaluate(0.5, { easing: 'linear' });
  const expected = (verticalDescent.defaultStartState.position[1] + verticalDescent.defaultEndState.position[1]) / 2;
  assert(approx(mid.position[1], expected, 0.01), 11,
    `Y at t=0.5 linear (${mid.position[1]}) should be midpoint (${expected})`);
}

// ─── Test 12: descent X and Z constant ───
{
  let xConst = true, zConst = true;
  const ref = verticalDescent.evaluate(0);
  for (const t of [0.25, 0.5, 0.75, 1.0]) {
    const s = verticalDescent.evaluate(t);
    if (s.position[0] !== ref.position[0]) xConst = false;
    if (s.position[2] !== ref.position[2]) zConst = false;
  }
  assert(xConst, 12, 'X should be constant');
  assert(zConst, 12, 'Z should be constant');
}

// ─── Test 13: descent lookMode down ───
{
  let allDown = true;
  for (const t of [0, 0.5, 1.0]) {
    const s = verticalDescent.evaluate(t);
    if (s.lookAt[1] >= s.position[1]) { allDown = false; break; }
  }
  assert(allDown, 13, 'lookAt should always be below camera');
}

// ─── Test 14: descent FOV constant ───
{
  let fovConst = true;
  const ref = verticalDescent.evaluate(0).fov;
  for (const t of [0.25, 0.5, 0.75, 1.0]) {
    if (verticalDescent.evaluate(t).fov !== ref) { fovConst = false; break; }
  }
  assert(fovConst, 14, 'FOV should be constant');
  assert(ref > 0 && ref < 180, 14, 'FOV should be in (0, 180)');
}

// ─── Test 15: descent defaultStartState matches evaluate(0) ───
{
  const s = verticalDescent.evaluate(0);
  assert(vec3Approx(s.position, verticalDescent.defaultStartState.position), 15, 'position match at t=0');
  assert(vec3Approx(s.lookAt, verticalDescent.defaultStartState.lookAt), 15, 'lookAt match at t=0');
  assert(approx(s.fov, verticalDescent.defaultStartState.fov, 1e-6), 15, 'fov match at t=0');
}

// ─── Test 16: descent defaultEndState matches evaluate(1) ───
{
  const s = verticalDescent.evaluate(1);
  assert(vec3Approx(s.position, verticalDescent.defaultEndState.position), 16, 'position match at t=1');
  assert(vec3Approx(s.lookAt, verticalDescent.defaultEndState.lookAt), 16, 'lookAt match at t=1');
  assert(approx(s.fov, verticalDescent.defaultEndState.fov, 1e-6), 16, 'fov match at t=1');
}

// ─── Test 17: descent compatible with vertical_shaft ───
assert(verticalDescent.compatibleGeometries.includes('vertical_shaft'), 17, 'compatible with vertical_shaft');
assert(!verticalDescent.compatibleGeometries.includes('debug_observer'), 17, 'should not include debug_observer');

// ─── Test 18: descent tags ───
assert(verticalDescent.tags.includes('vertical'), 18, 'has vertical tag');
assert(verticalDescent.tags.includes('descent'), 18, 'has descent tag');
assert(verticalDescent.tags.every(t => typeof t === 'string' && t === t.toLowerCase()), 18, 'all tags lowercase');

// ─── Test 19: descent defaultEasing valid ───
assert(isEasingName(verticalDescent.defaultEasing), 19, 'defaultEasing is valid');
assert(verticalDescent.defaultEasing === 'ease_in' || verticalDescent.defaultEasing === 'ease_in_out', 19,
  `defaultEasing should be ease_in or ease_in_out, got ${verticalDescent.defaultEasing}`);

// ─── Test 20: descent speed param scales Y ───
{
  const half = verticalDescent.evaluate(1, { speed: 0.5, easing: 'linear' });
  const full = verticalDescent.evaluate(1, { speed: 1.0, easing: 'linear' });
  const startY = verticalDescent.defaultStartState.position[1];
  const dispHalf = Math.abs(half.position[1] - startY);
  const dispFull = Math.abs(full.position[1] - startY);
  assert(approx(dispHalf, 0.5 * dispFull, 0.1), 20,
    `speed=0.5 displacement (${dispHalf}) should be half of speed=1.0 (${dispFull})`);
}

// ─── Test 21: descent easing override ───
{
  const lin = verticalDescent.evaluate(0.5, { easing: 'linear' });
  const eIn = verticalDescent.evaluate(0.5, { easing: 'ease_in' });
  assert(Math.abs(lin.position[1] - eIn.position[1]) > 0.01, 21,
    'linear and ease_in should produce different Y at t=0.5');
}

// ─── Test 22: descent oversizeRequirements ───
{
  const o = verticalDescent.oversizeRequirements;
  const dy = Math.abs(verticalDescent.defaultEndState.position[1] - verticalDescent.defaultStartState.position[1]);
  assert(o.maxDisplacementY >= dy, 22, 'maxDisplacementY covers Y range');
  assert(o.maxDisplacementX === 0, 22, 'maxDisplacementX is 0');
  assert(o.maxDisplacementZ === 0, 22, 'maxDisplacementZ is 0');
  assert(o.recommendedOversizeFactor >= 1.0, 22, 'recommendedOversizeFactor >= 1.0');
}

// ─── Test 23: spiral traces helix ───
{
  let yMono = true;
  let xzVaries = false;
  const radii = [];
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const s = spiralDescent.evaluate(t, { easing: 'linear' });
    if (i > 0) {
      const prev = spiralDescent.evaluate((i-1)/4, { easing: 'linear' });
      if (s.position[1] > prev.position[1] + 1e-6) yMono = false;
    }
    // Check XZ varies
    if (i > 0) {
      const s0 = spiralDescent.evaluate(0, { easing: 'linear' });
      if (Math.abs(s.position[0] - s0.position[0]) > 0.01 || Math.abs(s.position[2] - s0.position[2]) > 0.01) {
        xzVaries = true;
      }
    }
    // Compute radius from origin (or center of spiral)
    radii.push(Math.sqrt(s.position[0]**2 + s.position[2]**2)); // spiral centered at origin
  }
  assert(yMono, 23, 'spiral Y monotonically decreases');
  assert(xzVaries, 23, 'spiral XZ varies');
  // Check radii approximately equal
  const meanR = radii.reduce((a,b) => a+b, 0) / radii.length;
  const allClose = radii.every(r => Math.abs(r - meanR) < meanR * 0.4 + 0.5);
  assert(allClose, 23, `spiral radii approximately equal: ${radii.map(r => r.toFixed(2)).join(', ')}`);
}

// ─── Test 24: spiral completes ~1 turn ───
{
  const N = 100;
  let totalAngle = 0;
  for (let i = 1; i <= N; i++) {
    const prev = spiralDescent.evaluate((i-1)/N, { easing: 'linear' });
    const curr = spiralDescent.evaluate(i/N, { easing: 'linear' });
    const a1 = Math.atan2(prev.position[2], prev.position[0]);
    const a2 = Math.atan2(curr.position[2], curr.position[0]);
    let da = a2 - a1;
    // Normalize to [-PI, PI]
    while (da > Math.PI) da -= 2*Math.PI;
    while (da < -Math.PI) da += 2*Math.PI;
    totalAngle += da;
  }
  assert(Math.abs(Math.abs(totalAngle) - 2*Math.PI) < 0.5, 24,
    `total angular traversal should be ~2PI, got ${totalAngle.toFixed(3)}`);
}

// ─── Test 25: spiral Y at endpoints ───
{
  const s0 = spiralDescent.evaluate(0);
  const s1 = spiralDescent.evaluate(1);
  assert(approx(s0.position[1], spiralDescent.defaultStartState.position[1], 1e-6), 25, 'spiral startY matches');
  assert(approx(s1.position[1], spiralDescent.defaultEndState.position[1], 1e-6), 25, 'spiral endY matches');
}

// ─── Test 26: spiral defaultStartState matches evaluate(0) ───
{
  const s = spiralDescent.evaluate(0);
  assert(vec3Approx(s.position, spiralDescent.defaultStartState.position), 26, 'position match');
  assert(vec3Approx(s.lookAt, spiralDescent.defaultStartState.lookAt), 26, 'lookAt match');
  assert(approx(s.fov, spiralDescent.defaultStartState.fov, 1e-6), 26, 'fov match');
}

// ─── Test 27: spiral defaultEndState matches evaluate(1) ───
{
  const s = spiralDescent.evaluate(1);
  assert(vec3Approx(s.position, spiralDescent.defaultEndState.position), 27, 'position match');
  assert(vec3Approx(s.lookAt, spiralDescent.defaultEndState.lookAt), 27, 'lookAt match');
  assert(approx(s.fov, spiralDescent.defaultEndState.fov, 1e-6), 27, 'fov match');
}

// ─── Test 28: spiral tracking lookMode ───
{
  const early = spiralDescent.evaluate(0.1, { easing: 'linear' });
  const late = spiralDescent.evaluate(0.9, { easing: 'linear' });
  // Early: looking down (lookAt.y < position.y)
  assert(early.lookAt[1] < early.position[1], 28, 'early: looking down');
  // Late: looking forward (lookAt.y ≈ position.y)
  assert(Math.abs(late.lookAt[1] - late.position[1]) < Math.abs(early.lookAt[1] - early.position[1]), 28,
    'late: lookAt Y closer to position Y (more horizontal)');
  // Smoothness check
  let maxJump = 0;
  for (let i = 1; i <= 20; i++) {
    const p = spiralDescent.evaluate((i-1)/20, { easing: 'linear' });
    const c = spiralDescent.evaluate(i/20, { easing: 'linear' });
    const pDir = [p.lookAt[0]-p.position[0], p.lookAt[1]-p.position[1], p.lookAt[2]-p.position[2]];
    const cDir = [c.lookAt[0]-c.position[0], c.lookAt[1]-c.position[1], c.lookAt[2]-c.position[2]];
    const pLen = Math.sqrt(pDir[0]**2+pDir[1]**2+pDir[2]**2);
    const cLen = Math.sqrt(cDir[0]**2+cDir[1]**2+cDir[2]**2);
    const dot = (pDir[0]*cDir[0]+pDir[1]*cDir[1]+pDir[2]*cDir[2])/(pLen*cLen);
    const angle = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
    if (angle > maxJump) maxJump = angle;
  }
  assert(maxJump < 30, 28, `max lookAt angle jump should be < 30 degrees, got ${maxJump.toFixed(1)}`);
}

// ─── Test 29: spiral radius within shaft bounds ───
{
  let maxRadius = 0;
  for (let i = 0; i <= 50; i++) {
    const s = spiralDescent.evaluate(i/50);
    const r = Math.sqrt(s.position[0]**2 + s.position[2]**2);
    if (r > maxRadius) maxRadius = r;
  }
  assert(maxRadius <= 4, 29, `max spiral radius (${maxRadius.toFixed(2)}) should be <= 4 (shaft width/2)`);
}

// ─── Test 30: spiral oversizeRequirements ───
{
  const o = spiralDescent.oversizeRequirements;
  assert(o.maxDisplacementX > 0, 30, 'maxDisplacementX > 0');
  assert(o.maxDisplacementZ > 0, 30, 'maxDisplacementZ > 0');
  const dy = Math.abs(spiralDescent.defaultEndState.position[1] - spiralDescent.defaultStartState.position[1]);
  assert(o.maxDisplacementY >= dy, 30, 'maxDisplacementY covers Y range');
}

// ─── Test 31: spiral compatible with vertical_shaft ───
assert(spiralDescent.compatibleGeometries.includes('vertical_shaft'), 31, 'compatible with vertical_shaft');

// ─── Test 32: ascent Y increases ───
{
  const a0 = verticalAscent.evaluate(0);
  const a1 = verticalAscent.evaluate(1);
  assert(a1.position[1] > a0.position[1], 32, 'endY > startY');
  let mono = true;
  for (let i = 1; i <= 10; i++) {
    const prev = verticalAscent.evaluate((i-1)/10, { easing: 'linear' });
    const curr = verticalAscent.evaluate(i/10, { easing: 'linear' });
    if (curr.position[1] < prev.position[1] - 1e-6) { mono = false; break; }
  }
  assert(mono, 32, 'Y monotonically increases');
}

// ─── Test 33: ascent is reverse of descent ───
{
  assert(verticalAscent.defaultStartState.position[1] < verticalAscent.defaultEndState.position[1], 33,
    'ascent startY < endY');
  const dDelta = Math.abs(verticalDescent.defaultEndState.position[1] - verticalDescent.defaultStartState.position[1]);
  const aDelta = Math.abs(verticalAscent.defaultEndState.position[1] - verticalAscent.defaultStartState.position[1]);
  assert(Math.abs(dDelta - aDelta) < 1.0, 33, `descent range (${dDelta}) ≈ ascent range (${aDelta})`);
}

// ─── Test 34: ascent lookAt forward to up ───
{
  const early = verticalAscent.evaluate(0.1, { easing: 'linear' });
  const late = verticalAscent.evaluate(0.9, { easing: 'linear' });
  // At start: looking forward or slightly up
  // At end: looking upward (lookAt.y > position.y)
  assert(late.lookAt[1] > late.position[1] || late.lookAt[1] > early.lookAt[1], 34,
    'late: looking more upward than early');
}

// ─── Test 35: ascent defaultStartState matches evaluate(0) ───
{
  const s = verticalAscent.evaluate(0);
  assert(vec3Approx(s.position, verticalAscent.defaultStartState.position), 35, 'position match');
  assert(vec3Approx(s.lookAt, verticalAscent.defaultStartState.lookAt), 35, 'lookAt match');
  assert(approx(s.fov, verticalAscent.defaultStartState.fov, 1e-6), 35, 'fov match');
}

// ─── Test 36: ascent defaultEndState matches evaluate(1) ───
{
  const s = verticalAscent.evaluate(1);
  assert(vec3Approx(s.position, verticalAscent.defaultEndState.position), 36, 'position match');
  assert(vec3Approx(s.lookAt, verticalAscent.defaultEndState.lookAt), 36, 'lookAt match');
  assert(approx(s.fov, verticalAscent.defaultEndState.fov, 1e-6), 36, 'fov match');
}

// ─── Test 37: ascent compatible with vertical_shaft ───
assert(verticalAscent.compatibleGeometries.includes('vertical_shaft'), 37, 'compatible with vertical_shaft');

// ─── Test 38: ascent X and Z constant ───
{
  let xConst = true, zConst = true;
  const ref = verticalAscent.evaluate(0);
  for (const t of [0.25, 0.5, 0.75, 1.0]) {
    const s = verticalAscent.evaluate(t);
    if (s.position[0] !== ref.position[0]) xConst = false;
    if (s.position[2] !== ref.position[2]) zConst = false;
  }
  assert(xConst, 38, 'X constant');
  assert(zConst, 38, 'Z constant');
}

// ─── Test 39: all presets return finite values ───
{
  let allFinite = true;
  for (const preset of [verticalDescent, spiralDescent, verticalAscent]) {
    for (let i = 0; i <= 100; i++) {
      const s = preset.evaluate(i/100);
      if (!s.position.every(Number.isFinite) || !s.lookAt.every(Number.isFinite) || !Number.isFinite(s.fov)) {
        allFinite = false;
        break;
      }
      if (s.fov <= 0 || s.fov >= 180) { allFinite = false; break; }
    }
  }
  assert(allFinite, 39, 'all values finite');
}

// ─── Test 40: all pass validateCameraPathPreset ───
{
  for (const [name, preset] of [['verticalDescent', verticalDescent], ['spiralDescent', spiralDescent], ['verticalAscent', verticalAscent]]) {
    const errors = validateCameraPathPreset(preset);
    assert(errors.length === 0, 40, `${name} validation: ${errors.join('; ')}`);
  }
}

// ─── Test 41: descent ease_in at t=0.25 ───
{
  const eIn = verticalDescent.evaluate(0.25, { easing: 'ease_in' });
  const lin = verticalDescent.evaluate(0.25, { easing: 'linear' });
  const startY = verticalDescent.defaultStartState.position[1];
  assert(Math.abs(eIn.position[1] - startY) < Math.abs(lin.position[1] - startY), 41,
    'ease_in should move less than linear at t=0.25');
}

// ─── Test 42: descent ease_in_out at t=0.5 ≈ linear ───
{
  const eio = verticalDescent.evaluate(0.5, { easing: 'ease_in_out' });
  const lin = verticalDescent.evaluate(0.5, { easing: 'linear' });
  assert(Math.abs(eio.position[1] - lin.position[1]) < 0.5, 42,
    `ease_in_out and linear should be close at t=0.5: ${eio.position[1]} vs ${lin.position[1]}`);
}

// ─── Test 43: spiral speed scales Y and radius ───
{
  const s1 = spiralDescent.evaluate(0.5, { speed: 1.0, easing: 'linear' });
  const s05 = spiralDescent.evaluate(0.5, { speed: 0.5, easing: 'linear' });
  const startY = spiralDescent.defaultStartState.position[1];
  const dy1 = Math.abs(s1.position[1] - startY);
  const dy05 = Math.abs(s05.position[1] - startY);
  assert(approx(dy05, dy1 * 0.5, dy1 * 0.15), 43,
    `speed=0.5 Y disp (${dy05.toFixed(2)}) ≈ half of speed=1.0 (${dy1.toFixed(2)})`);
  const r1 = Math.sqrt(s1.position[0]**2 + s1.position[2]**2);
  const r05 = Math.sqrt(s05.position[0]**2 + s05.position[2]**2);
  assert(r05 <= r1 + 0.1, 43, `speed=0.5 radius (${r05.toFixed(2)}) <= speed=1.0 (${r1.toFixed(2)})`);
}

// ─── Test 44: tracking lookAt smooth transition ───
{
  let maxJump = 0;
  const down = [0, -1, 0];
  for (let i = 1; i <= 50; i++) {
    const p = spiralDescent.evaluate((i-1)/50, { easing: 'linear' });
    const c = spiralDescent.evaluate(i/50, { easing: 'linear' });
    const pDir = [p.lookAt[0]-p.position[0], p.lookAt[1]-p.position[1], p.lookAt[2]-p.position[2]];
    const cDir = [c.lookAt[0]-c.position[0], c.lookAt[1]-c.position[1], c.lookAt[2]-c.position[2]];
    const pLen = Math.sqrt(pDir[0]**2+pDir[1]**2+pDir[2]**2);
    const cLen = Math.sqrt(cDir[0]**2+cDir[1]**2+cDir[2]**2);
    const dot = (pDir[0]*cDir[0]+pDir[1]*cDir[1]+pDir[2]*cDir[2])/(pLen*cLen);
    const angle = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
    if (angle > maxJump) maxJump = angle;
  }
  assert(maxJump < 10, 44, `max angle jump should be < 10 degrees, got ${maxJump.toFixed(1)}`);

  // Verify progressive tilt
  const earlyAngle = (() => {
    const s = spiralDescent.evaluate(0.3, { easing: 'linear' });
    const dir = [s.lookAt[0]-s.position[0], s.lookAt[1]-s.position[1], s.lookAt[2]-s.position[2]];
    const len = Math.sqrt(dir[0]**2+dir[1]**2+dir[2]**2);
    return Math.acos(Math.max(-1, Math.min(1, (dir[0]*down[0]+dir[1]*down[1]+dir[2]*down[2])/len))) * 180/Math.PI;
  })();
  const lateAngle = (() => {
    const s = spiralDescent.evaluate(0.95, { easing: 'linear' });
    const dir = [s.lookAt[0]-s.position[0], s.lookAt[1]-s.position[1], s.lookAt[2]-s.position[2]];
    const len = Math.sqrt(dir[0]**2+dir[1]**2+dir[2]**2);
    return Math.acos(Math.max(-1, Math.min(1, (dir[0]*down[0]+dir[1]*down[1]+dir[2]*down[2])/len))) * 180/Math.PI;
  })();
  assert(lateAngle > earlyAngle, 44, `late angle from vertical (${lateAngle.toFixed(1)}) > early (${earlyAngle.toFixed(1)})`);
}

// ─── Test 45: t=0 boundary ───
{
  for (const preset of [verticalDescent, spiralDescent, verticalAscent]) {
    const s = preset.evaluate(0);
    assert(s.position.every(Number.isFinite), 45, `${preset.name} position finite at t=0`);
    assert(vec3Approx(s.position, preset.defaultStartState.position), 45, `${preset.name} matches startState`);
  }
}

// ─── Test 46: t=1 boundary ───
{
  for (const preset of [verticalDescent, spiralDescent, verticalAscent]) {
    const s = preset.evaluate(1);
    assert(s.position.every(Number.isFinite), 46, `${preset.name} position finite at t=1`);
    assert(vec3Approx(s.position, preset.defaultEndState.position), 46, `${preset.name} matches endState`);
  }
}

// ─── Test 47: speed=0 throws ───
{
  let threw = false;
  try { verticalDescent.evaluate(0.5, { speed: 0 }); } catch(e) {
    threw = true;
    assert(e.message.includes('speed') && e.message.includes('greater than 0'), 47, 'error mentions speed');
  }
  assert(threw, 47, 'should throw for speed=0');
}

// ─── Test 48: negative speed throws ───
{
  let threw = false;
  try { verticalDescent.evaluate(0.5, { speed: -1 }); } catch(e) { threw = true; }
  assert(threw, 48, 'should throw for negative speed');
}

// ─── Test 49: invalid easing throws ───
{
  let threw = false;
  try { verticalDescent.evaluate(0.5, { easing: 'nonexistent_easing' }); } catch(e) { threw = true; }
  assert(threw, 49, 'should throw for invalid easing');
}

// ─── Test 50: large speed ───
{
  const s = verticalDescent.evaluate(0.5, { speed: 10.0, easing: 'linear' });
  assert(s.position.every(Number.isFinite), 50, 'finite at speed=10');
  const startY = verticalDescent.defaultStartState.position[1];
  const normalDisp = Math.abs(verticalDescent.evaluate(0.5, { speed: 1.0, easing: 'linear' }).position[1] - startY);
  const bigDisp = Math.abs(s.position[1] - startY);
  assert(approx(bigDisp, normalDisp * 10, normalDisp * 1), 50, '10x displacement');
}

// ─── Test 51: small speed ───
{
  const s = verticalDescent.evaluate(0.5, { speed: 0.01, easing: 'linear' });
  assert(s.position.every(Number.isFinite), 51, 'finite at speed=0.01');
  const startY = verticalDescent.defaultStartState.position[1];
  const disp = Math.abs(s.position[1] - startY);
  const normalDisp = Math.abs(verticalDescent.evaluate(0.5, { speed: 1.0, easing: 'linear' }).position[1] - startY);
  assert(approx(disp, normalDisp * 0.01, 0.1), 51, '1% displacement');
}

// ─── Test 52: spiral small t near 0 ───
{
  const s1 = spiralDescent.evaluate(0.001);
  const s2 = spiralDescent.evaluate(0.0001);
  assert(s1.position.every(Number.isFinite), 52, 'finite at t=0.001');
  assert(s1.lookAt.every(Number.isFinite), 52, 'lookAt finite at t=0.001');
  assert(s2.position.every(Number.isFinite), 52, 'finite at t=0.0001');
  assert(s2.lookAt.every(Number.isFinite), 52, 'lookAt finite at t=0.0001');
}

// ─── Test 53: spiral near t=1 ───
{
  const s1 = spiralDescent.evaluate(0.999);
  const s2 = spiralDescent.evaluate(0.9999);
  assert(s1.position.every(Number.isFinite), 53, 'finite at t=0.999');
  assert(s2.position.every(Number.isFinite), 53, 'finite at t=0.9999');
}

// ─── Test 54: descent description ───
{
  assert(typeof verticalDescent.description === 'string' && verticalDescent.description.length > 0, 54, 'non-empty');
  const d = verticalDescent.description.toLowerCase();
  assert(d.includes('descent') || d.includes('descend') || d.includes('down') || d.includes('vertical'), 54, 'contains relevant keyword');
}

// ─── Test 55: spiral description ───
{
  assert(typeof spiralDescent.description === 'string' && spiralDescent.description.length > 0, 55, 'non-empty');
  assert(spiralDescent.description.toLowerCase().includes('spiral'), 55, 'contains spiral');
}

// ─── Test 56: ascent description ───
{
  assert(typeof verticalAscent.description === 'string' && verticalAscent.description.length > 0, 56, 'non-empty');
  const d = verticalAscent.description.toLowerCase();
  assert(d.includes('ascent') || d.includes('ascend') || d.includes('up') || d.includes('rise'), 56, 'contains relevant keyword');
}

// ─── Test 57: resolveCameraParams works ───
{
  for (const preset of [verticalDescent, spiralDescent, verticalAscent]) {
    const r1 = resolveCameraParams(undefined, preset.defaultEasing);
    assert(r1.speed === 1.0, 57, `${preset.name}: default speed=1.0`);
    assert(typeof r1.easing === 'function', 57, `${preset.name}: default easing is function`);
    const r2 = resolveCameraParams({ speed: 2.0, easing: 'ease_in' }, preset.defaultEasing);
    assert(r2.speed === 2.0, 57, `${preset.name}: custom speed=2.0`);
    assert(typeof r2.easing === 'function', 57, `${preset.name}: custom easing is function`);
  }
}

// ─── Test 58: compose utility ───
{
  const composed = composeCameraPath([
    { preset: verticalDescent, weight: 1 },
    { preset: verticalAscent, weight: 1 },
  ]);
  const s0 = composed.evaluate(0);
  const sMid = composed.evaluate(0.5);
  const s1 = composed.evaluate(1);
  assert(s0.position.every(Number.isFinite), 58, 'composed t=0 finite');
  assert(sMid.position.every(Number.isFinite), 58, 'composed t=0.5 finite');
  assert(s1.position.every(Number.isFinite), 58, 'composed t=1 finite');
}

// ─── Test 59: spiral radius compatible with shaft ───
{
  let maxR = 0;
  for (let i = 0; i <= 20; i++) {
    const s = spiralDescent.evaluate(i/20);
    const r = Math.sqrt(s.position[0]**2 + s.position[2]**2);
    if (r > maxR) maxR = r;
  }
  assert(maxR < 4, 59, `max radius (${maxR.toFixed(2)}) < 4 (shaft width/2)`);
}

// ─── Test 60: descent fovRange valid ───
{
  const [f0, f1] = verticalDescent.oversizeRequirements.fovRange;
  assert(f0 > 0 && f0 < 180, 60, 'fovRange[0] in (0, 180)');
  assert(f1 > 0 && f1 < 180, 60, 'fovRange[1] in (0, 180)');
  assert(f0 <= f1, 60, 'fovRange[0] <= fovRange[1]');
}

// ─── Test 61: spiral fovRange valid ───
{
  const [f0, f1] = spiralDescent.oversizeRequirements.fovRange;
  assert(f0 > 0 && f0 < 180, 61, 'fovRange[0] in (0, 180)');
  assert(f1 > 0 && f1 < 180, 61, 'fovRange[1] in (0, 180)');
  assert(f0 <= f1, 61, 'fovRange[0] <= fovRange[1]');
}

// ─── Test 62: ascent oversizeRequirements ───
{
  const o = verticalAscent.oversizeRequirements;
  const dy = Math.abs(verticalAscent.defaultEndState.position[1] - verticalAscent.defaultStartState.position[1]);
  assert(o.maxDisplacementY >= dy, 62, 'maxDisplacementY covers Y range');
  assert(o.recommendedOversizeFactor >= 1.0, 62, 'recommendedOversizeFactor >= 1.0');
}

// ─── Test 63: non-empty compatibleGeometries ───
assert(verticalDescent.compatibleGeometries.length > 0, 63, 'descent');
assert(spiralDescent.compatibleGeometries.length > 0, 63, 'spiral');
assert(verticalAscent.compatibleGeometries.length > 0, 63, 'ascent');

// ─── Test 64: descent no lateral motion ───
{
  const ref = verticalDescent.evaluate(0);
  let allSame = true;
  for (let i = 1; i <= 20; i++) {
    const s = verticalDescent.evaluate(i/20);
    if (Math.abs(s.position[0] - ref.position[0]) > 1e-6) allSame = false;
    if (Math.abs(s.position[2] - ref.position[2]) > 1e-6) allSame = false;
  }
  assert(allSame, 64, 'X and Z constant across 20 samples');
}

// ─── Test 65: spiral smooth helix (constant angular velocity with linear easing) ───
{
  const N = 100;
  const angVelocities = [];
  for (let i = 1; i <= N; i++) {
    const p = spiralDescent.evaluate((i-1)/N, { easing: 'linear' });
    const c = spiralDescent.evaluate(i/N, { easing: 'linear' });
    const a1 = Math.atan2(p.position[2], p.position[0]);
    const a2 = Math.atan2(c.position[2], c.position[0]);
    let da = a2 - a1;
    while (da > Math.PI) da -= 2*Math.PI;
    while (da < -Math.PI) da += 2*Math.PI;
    angVelocities.push(Math.abs(da));
  }
  // Filter out near-zero velocities (at endpoints where spiral starts/stops)
  const nonZero = angVelocities.filter(v => v > 0.01);
  const mean = nonZero.reduce((a,b) => a+b, 0) / nonZero.length;
  const maxDev = Math.max(...nonZero.map(v => Math.abs(v - mean)));
  assert(maxDev < mean * 0.2 + 0.01, 65,
    `angular velocity deviation (${maxDev.toFixed(4)}) < 20% of mean (${mean.toFixed(4)})`);
}

// ─── Test 66: descent total Y significant ───
{
  const dy = Math.abs(verticalDescent.defaultEndState.position[1] - verticalDescent.defaultStartState.position[1]);
  assert(dy >= 10, 66, `displacement (${dy}) >= 10 units`);
}

// ─── Test 67: spiral Y same as descent ───
{
  const dDy = Math.abs(verticalDescent.defaultEndState.position[1] - verticalDescent.defaultStartState.position[1]);
  const sDy = Math.abs(spiralDescent.defaultEndState.position[1] - spiralDescent.defaultStartState.position[1]);
  assert(Math.abs(dDy - sDy) < 2, 67, `descent (${dDy}) ≈ spiral (${sDy})`);
}

// ─── Test 68: tracking lookAt smooth (no snapping) ───
{
  let maxJump = 0;
  const down = [0, -1, 0];
  for (let i = 1; i <= 100; i++) {
    const p = spiralDescent.evaluate((i-1)/100, { easing: 'linear' });
    const c = spiralDescent.evaluate(i/100, { easing: 'linear' });
    const pDir = [p.lookAt[0]-p.position[0], p.lookAt[1]-p.position[1], p.lookAt[2]-p.position[2]];
    const cDir = [c.lookAt[0]-c.position[0], c.lookAt[1]-c.position[1], c.lookAt[2]-c.position[2]];
    const pAngle = Math.acos(Math.max(-1, Math.min(1,
      (pDir[0]*down[0]+pDir[1]*down[1]+pDir[2]*down[2]) /
      Math.sqrt(pDir[0]**2+pDir[1]**2+pDir[2]**2)))) * 180/Math.PI;
    const cAngle = Math.acos(Math.max(-1, Math.min(1,
      (cDir[0]*down[0]+cDir[1]*down[1]+cDir[2]*down[2]) /
      Math.sqrt(cDir[0]**2+cDir[1]**2+cDir[2]**2)))) * 180/Math.PI;
    const jump = Math.abs(cAngle - pAngle);
    if (jump > maxJump) maxJump = jump;
  }
  assert(maxJump < 5, 68, `max angle jump (${maxJump.toFixed(2)}) < 5 degrees`);
}

// ─── Test 69: descent default easing feel ───
{
  const startY = verticalDescent.defaultStartState.position[1];
  const s25 = verticalDescent.evaluate(0.25);
  const s75 = verticalDescent.evaluate(0.75);
  const dy25 = Math.abs(s25.position[1] - startY);
  const dy75 = Math.abs(s75.position[1] - startY);
  // With ease_in: first quarter covers less distance than last quarter
  // dy25 < dy75 - dy25 means more distance in second half than first
  assert(dy25 < (dy75 - dy25) || verticalDescent.defaultEasing === 'ease_in_out', 69,
    `ease_in: first quarter (${dy25.toFixed(2)}) < remaining (${(dy75-dy25).toFixed(2)})`);
}

// ─── Test 70: spiral evaluate returns fresh objects ───
{
  const s1 = spiralDescent.evaluate(0.5);
  const s2 = spiralDescent.evaluate(0.5);
  assert(s1.position !== s2.position, 70, 'position arrays are different references');
  assert(s1.lookAt !== s2.lookAt, 70, 'lookAt arrays are different references');
  s1.position[0] = 999;
  assert(s2.position[0] !== 999, 70, 'mutation does not affect other result');
}

// ─── Test 71: descent evaluate returns fresh objects ───
{
  const s1 = verticalDescent.evaluate(0.5);
  const s2 = verticalDescent.evaluate(0.5);
  assert(s1.position !== s2.position, 71, 'position arrays different refs');
  s1.position[0] = 999;
  assert(s2.position[0] !== 999, 71, 'mutation isolated');
}

// ─── Test 72: all have non-empty description ───
{
  for (const p of [verticalDescent, spiralDescent, verticalAscent]) {
    assert(typeof p.description === 'string', 72, `${p.name}: string`);
    assert(p.description.length > 0, 72, `${p.name}: non-empty`);
  }
}

// ─── Test 73: all have non-empty tags as lowercase ───
{
  const tagRegex = /^[a-z][a-z0-9_]*$/;
  for (const p of [verticalDescent, spiralDescent, verticalAscent]) {
    assert(Array.isArray(p.tags), 73, `${p.name}: tags is array`);
    assert(p.tags.length > 0, 73, `${p.name}: tags non-empty`);
    assert(p.tags.every(t => tagRegex.test(t)), 73, `${p.name}: all tags match regex`);
  }
}

// ─── Test 74: descent and ascent share compatible geometries ───
{
  assert(verticalDescent.compatibleGeometries.includes('vertical_shaft'), 74, 'descent has vertical_shaft');
  assert(verticalAscent.compatibleGeometries.includes('vertical_shaft'), 74, 'ascent has vertical_shaft');
}

// ─── Test 75: spiral compatible with vertical_shaft ───
assert(spiralDescent.compatibleGeometries.includes('vertical_shaft'), 75, 'spiral has vertical_shaft');

// ─── Test 76: descent position and lookAt are Vec3 ───
{
  const s = verticalDescent.evaluate(0.5);
  assert(Array.isArray(s.position) && s.position.length === 3, 76, 'position is [x,y,z]');
  assert(Array.isArray(s.lookAt) && s.lookAt.length === 3, 76, 'lookAt is [x,y,z]');
  assert(s.position.every(v => typeof v === 'number'), 76, 'all numbers');
}

// ─── Test 77: spiral position and lookAt are Vec3 ───
{
  const s = spiralDescent.evaluate(0.5);
  assert(Array.isArray(s.position) && s.position.length === 3, 77, 'position is [x,y,z]');
  assert(Array.isArray(s.lookAt) && s.lookAt.length === 3, 77, 'lookAt is [x,y,z]');
  assert(s.position.every(v => typeof v === 'number'), 77, 'all numbers');
}

// ─── Test 78: undefined params ───
{
  for (const p of [verticalDescent, spiralDescent, verticalAscent]) {
    const s1 = p.evaluate(0.5, undefined);
    const s2 = p.evaluate(0.5);
    assert(s1.position.every(Number.isFinite), 78, `${p.name}: finite with undefined`);
    assert(vec3Approx(s1.position, s2.position, 1e-6), 78, `${p.name}: same result`);
  }
}

// ─── Test 79: empty params object ───
{
  for (const p of [verticalDescent, spiralDescent, verticalAscent]) {
    const s = p.evaluate(0.5, {});
    assert(s.position.every(Number.isFinite), 79, `${p.name}: finite with {}`);
  }
}

// ─── Test 80: isomorphic module ───
{
  const content = fs.readFileSync('src/camera/presets/vertical_motion.ts', 'utf8');
  assert(!content.includes("from 'fs'"), 80, 'no fs import');
  assert(!content.includes("from 'path'"), 80, 'no path import');
  assert(!content.includes("from 'child_process'"), 80, 'no child_process');
  assert(!content.includes("from 'http'"), 80, 'no http');
  assert(!content.includes('window'), 80, 'no window');
  assert(!content.includes('document'), 80, 'no document');
  assert(!content.includes('navigator'), 80, 'no navigator');
  assert(content.includes('Isomorphic module'), 80, 'has isomorphic header');
}

// ─── Test 81: descent 150 frames ───
{
  const positions = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    positions.push(verticalDescent.evaluate(t, { easing: 'linear' }));
  }
  // Y decreases monotonically
  let mono = true;
  for (let i = 1; i < 150; i++) {
    if (positions[i].position[1] > positions[i-1].position[1] + 1e-6) { mono = false; break; }
  }
  assert(mono, 81, 'Y monotonically decreases');
  // X constant
  assert(positions.every(p => p.position[0] === positions[0].position[0]), 81, 'X constant');
  // Z constant
  assert(positions.every(p => p.position[2] === positions[0].position[2]), 81, 'Z constant');
  // Start/end Y
  assert(approx(positions[0].position[1], verticalDescent.defaultStartState.position[1], 0.01), 81, 'first Y matches');
  assert(approx(positions[149].position[1], verticalDescent.defaultEndState.position[1], 0.01), 81, 'last Y matches');
  // Smoothness
  const steps = [];
  for (let i = 1; i < 150; i++) {
    steps.push(Math.abs(positions[i].position[1] - positions[i-1].position[1]));
  }
  const avgStep = steps.reduce((a,b) => a+b, 0) / steps.length;
  const maxStep = Math.max(...steps);
  assert(maxStep < avgStep * 2.5, 81, `max step (${maxStep.toFixed(4)}) < 2x avg (${avgStep.toFixed(4)})`);
  // FOV constant
  assert(positions.every(p => p.fov === positions[0].fov), 81, 'FOV constant');
}

// ─── Test 82: spiral 150 frames ───
{
  const positions = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    positions.push(spiralDescent.evaluate(t, { easing: 'linear' }));
  }
  // Y monotonically decreases
  let mono = true;
  for (let i = 1; i < 150; i++) {
    if (positions[i].position[1] > positions[i-1].position[1] + 1e-6) { mono = false; break; }
  }
  assert(mono, 82, 'Y monotonically decreases');
  // XZ not constant
  const xVaries = !positions.every(p => p.position[0] === positions[0].position[0]);
  assert(xVaries, 82, 'X varies');
  // Radii approximately equal
  const radii = positions.map(p => Math.sqrt(p.position[0]**2 + p.position[2]**2));
  const meanR = radii.reduce((a,b)=>a+b,0)/radii.length;
  const allClose = radii.every(r => Math.abs(r-meanR) < meanR*0.3+0.5);
  assert(allClose, 82, 'radii approximately equal');
  // Total angular displacement
  let totalAngle = 0;
  for (let i = 1; i < 150; i++) {
    const a1 = Math.atan2(positions[i-1].position[2], positions[i-1].position[0]);
    const a2 = Math.atan2(positions[i].position[2], positions[i].position[0]);
    let da = a2 - a1;
    while (da > Math.PI) da -= 2*Math.PI;
    while (da < -Math.PI) da += 2*Math.PI;
    totalAngle += da;
  }
  assert(Math.abs(Math.abs(totalAngle) - 2*Math.PI) < 0.5, 82,
    `total angle (${totalAngle.toFixed(3)}) ≈ 2PI`);
  // Smoothness
  const stepLengths = [];
  for (let i = 1; i < 150; i++) {
    const d = dist(positions[i].position, positions[i-1].position);
    stepLengths.push(d);
  }
  const avgSL = stepLengths.reduce((a,b)=>a+b,0)/stepLengths.length;
  const maxSL = Math.max(...stepLengths);
  assert(maxSL < avgSL * 2.5, 82, `max step (${maxSL.toFixed(4)}) < 2x avg (${avgSL.toFixed(4)})`);
  // LookAt smooth transition
  const down = [0,-1,0];
  let earlyAngle = 0, lateAngle = 0;
  for (let i = 0; i < 150; i++) {
    const p = positions[i];
    const dir = [p.lookAt[0]-p.position[0], p.lookAt[1]-p.position[1], p.lookAt[2]-p.position[2]];
    const len = Math.sqrt(dir[0]**2+dir[1]**2+dir[2]**2);
    const angle = Math.acos(Math.max(-1,Math.min(1,(dir[1]*-1)/len)))*180/Math.PI;
    if (i < 30) earlyAngle = angle;
    if (i > 120) lateAngle = angle;
  }
  assert(lateAngle > earlyAngle * 0.5, 82, 'lookAt transitions from down to forward');
}

// ─── Test 83: ascent 150 frames ───
{
  const positions = [];
  for (let i = 0; i < 150; i++) {
    positions.push(verticalAscent.evaluate(i/149, { easing: 'linear' }));
  }
  // Y increases monotonically
  let mono = true;
  for (let i = 1; i < 150; i++) {
    if (positions[i].position[1] < positions[i-1].position[1] - 1e-6) { mono = false; break; }
  }
  assert(mono, 83, 'Y monotonically increases');
  assert(positions.every(p => p.position[0] === positions[0].position[0]), 83, 'X constant');
  assert(positions.every(p => p.position[2] === positions[0].position[2]), 83, 'Z constant');
  assert(approx(positions[0].position[1], verticalAscent.defaultStartState.position[1], 0.01), 83, 'start Y');
  assert(approx(positions[149].position[1], verticalAscent.defaultEndState.position[1], 0.01), 83, 'end Y');
  assert(positions.every(p => p.fov === positions[0].fov), 83, 'FOV constant');
  // Smoothness
  const steps = [];
  for (let i = 1; i < 150; i++) steps.push(Math.abs(positions[i].position[1] - positions[i-1].position[1]));
  const avg = steps.reduce((a,b)=>a+b,0)/steps.length;
  assert(Math.max(...steps) < avg * 2.5, 83, 'smooth');
}

// ─── Test 84: all presets × all easings ───
{
  const easings = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
  let allOk = true;
  for (const preset of [verticalDescent, spiralDescent, verticalAscent]) {
    for (const e of easings) {
      for (const t of [0, 0.5, 1.0]) {
        const s = preset.evaluate(t, { easing: e });
        if (!s.position.every(Number.isFinite) || !s.lookAt.every(Number.isFinite) || !Number.isFinite(s.fov)) {
          allOk = false;
        }
      }
      // t=0 always matches startState (easing(0)=0)
      const s0 = preset.evaluate(0, { easing: e });
      if (!vec3Approx(s0.position, preset.defaultStartState.position)) allOk = false;
      // t=1 always matches endState (easing(1)=1)
      const s1 = preset.evaluate(1, { easing: e });
      if (!vec3Approx(s1.position, preset.defaultEndState.position)) allOk = false;
    }
  }
  assert(allOk, 84, 'all 18 preset×easing combos valid');
}

// ─── Test 85: offset param ignored in evaluate ───
{
  const withOffset = verticalDescent.evaluate(0.5, { offset: [1, 2, 3] });
  const without = verticalDescent.evaluate(0.5);
  assert(vec3Approx(withOffset.position, without.position, 1e-6), 85, 'offset ignored');
}

// ─── Test 86: spiral FOV constant ───
{
  const fovs = [0, 0.25, 0.5, 0.75, 1.0].map(t => spiralDescent.evaluate(t).fov);
  assert(fovs.every(f => f === fovs[0]), 86, 'all FOV identical');
  assert(fovs[0] === spiralDescent.defaultStartState.fov, 86, 'matches startState fov');
}

// ─── Test 87: ascent FOV constant ───
{
  const fovs = [0, 0.25, 0.5, 0.75, 1.0].map(t => verticalAscent.evaluate(t).fov);
  assert(fovs.every(f => f === fovs[0]), 87, 'all FOV identical');
}

// ─── Test 88: spiral lookAt never at camera position ───
{
  let allSafe = true;
  for (let i = 0; i <= 100; i++) {
    const s = spiralDescent.evaluate(i/100);
    const d = dist(s.position, s.lookAt);
    if (d < 0.01) { allSafe = false; break; }
  }
  assert(allSafe, 88, 'lookAt never coincides with position');
}

// ─── Test 89: descent lookAt never at camera position ───
{
  let allSafe = true;
  for (let i = 0; i <= 100; i++) {
    const s = verticalDescent.evaluate(i/100);
    const d = dist(s.position, s.lookAt);
    if (d < 0.01) { allSafe = false; break; }
  }
  assert(allSafe, 89, 'lookAt never coincides with position');
}

// ─── Test 90: ascent lookAt never at camera position ───
{
  let allSafe = true;
  for (let i = 0; i <= 100; i++) {
    const s = verticalAscent.evaluate(i/100);
    const d = dist(s.position, s.lookAt);
    if (d < 0.01) { allSafe = false; break; }
  }
  assert(allSafe, 90, 'lookAt never coincides with position');
}

console.log(`\n${'='.repeat(60)}`);
console.log(`OBJ-210 RESULTS: ${passed} passed, ${failed} failed out of ${passed + failed} assertions`);
console.log(`${'='.repeat(60)}`);
if (failures.length > 0) {
  console.log('\nFAILURES:');
  failures.forEach(f => console.log(`  ❌ ${f}`));
}
