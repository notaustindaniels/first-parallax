/**
 * OBJ-044 test: Interpolation tests (tests 12-19, 28-31, 34-35, 39, 43-45, 47, 49-50, 58)
 */
import { interpolateOpacityKeyframes } from './dist/interpolation/opacity.js';
import { getEasing } from './dist/interpolation/easings.js';

let pass = 0;
let fail = 0;
function assert(cond, msg) {
  if (cond) { pass++; console.log(`  PASS: ${msg}`); }
  else { fail++; console.log(`  FAIL: ${msg}`); }
}
function approx(a, b, tol = 0.01) { return Math.abs(a - b) <= tol; }

// Test 12: function exists
console.log('\n--- Test 12: function exists ---');
assert(typeof interpolateOpacityKeyframes === 'function', 'interpolateOpacityKeyframes is exported');
const r12 = interpolateOpacityKeyframes([{ time: 0, value: 0 }, { time: 1, value: 1 }], 0.5);
assert(typeof r12 === 'number' && r12 >= 0 && r12 <= 1, 'Returns number in [0,1]');

// Test 13: exact keyframe times
console.log('\n--- Test 13: exact keyframe times ---');
const kf13 = [{ time: 0.0, value: 0.0 }, { time: 0.5, value: 1.0 }, { time: 1.0, value: 0.5 }];
assert(interpolateOpacityKeyframes(kf13, 0.0) === 0.0, 't=0.0 => 0.0');
assert(interpolateOpacityKeyframes(kf13, 0.5) === 1.0, 't=0.5 => 1.0');
assert(interpolateOpacityKeyframes(kf13, 1.0) === 0.5, 't=1.0 => 0.5');

// Test 14: linear interpolation
console.log('\n--- Test 14: linear interpolation ---');
const kf14 = [{ time: 0.0, value: 0.0 }, { time: 1.0, value: 1.0 }];
assert(approx(interpolateOpacityKeyframes(kf14, 0.25), 0.25), 't=0.25 => ~0.25');
assert(approx(interpolateOpacityKeyframes(kf14, 0.5), 0.5), 't=0.5 => ~0.5');
assert(approx(interpolateOpacityKeyframes(kf14, 0.75), 0.75), 't=0.75 => ~0.75');

// Test 15: easing applied
console.log('\n--- Test 15: ease_in applied ---');
const kf15 = [{ time: 0.0, value: 0.0, easing: 'ease_in' }, { time: 1.0, value: 1.0 }];
const r15 = interpolateOpacityKeyframes(kf15, 0.5);
assert(r15 !== 0.5, `ease_in at 0.5 is NOT 0.5 (got ${r15})`);
assert(approx(r15, 0.25), `ease_in at 0.5 ~0.25 (got ${r15})`);

// Test 16: per-segment easing
console.log('\n--- Test 16: per-segment easing ---');
const kf16 = [
  { time: 0.0, value: 0.0, easing: 'linear' },
  { time: 0.5, value: 1.0, easing: 'ease_in' },
  { time: 1.0, value: 0.0 }
];
const r16a = interpolateOpacityKeyframes(kf16, 0.25);
assert(approx(r16a, 0.5), `First segment linear midpoint ~0.5 (got ${r16a})`);
const r16b = interpolateOpacityKeyframes(kf16, 0.75);
assert(approx(r16b, 0.75), `Second segment ease_in at midpoint ~0.75 (got ${r16b})`);

// Test 17: clamp before first keyframe
console.log('\n--- Test 17: clamp before ---');
const kf17 = [{ time: 0.2, value: 0.5 }, { time: 0.8, value: 1.0 }];
assert(interpolateOpacityKeyframes(kf17, 0.0) === 0.5, 't=0.0 => 0.5');
assert(interpolateOpacityKeyframes(kf17, 0.1) === 0.5, 't=0.1 => 0.5');

// Test 18: clamp after last keyframe
console.log('\n--- Test 18: clamp after ---');
assert(interpolateOpacityKeyframes(kf17, 1.0) === 1.0, 't=1.0 => 1.0');
assert(interpolateOpacityKeyframes(kf17, 0.9) === 1.0, 't=0.9 => 1.0');

// Test 19: output always [0, 1]
console.log('\n--- Test 19: output clamped ---');
const kf19 = [{ time: 0.0, value: 0.0 }, { time: 1.0, value: 1.0 }];
for (const t of [0.0, 0.25, 0.5, 0.75, 1.0]) {
  const v = interpolateOpacityKeyframes(kf19, t);
  assert(v >= 0 && v <= 1, `t=${t} => ${v} in [0,1]`);
}

// Test 28: constant opacity
console.log('\n--- Test 28: constant keyframes ---');
const kf28 = [{ time: 0.0, value: 0.7 }, { time: 0.5, value: 0.7 }, { time: 1.0, value: 0.7 }];
for (const t of [0.0, 0.25, 0.5, 0.75, 1.0]) {
  assert(approx(interpolateOpacityKeyframes(kf28, t), 0.7), `t=${t} => 0.7`);
}

// Test 29: strobe pattern
console.log('\n--- Test 29: strobe pattern ---');
const kf29 = [
  { time: 0.0, value: 1 }, { time: 0.1, value: 0 },
  { time: 0.2, value: 1 }, { time: 0.3, value: 0 },
  { time: 1.0, value: 0 }
];
assert(interpolateOpacityKeyframes(kf29, 0.0) === 1.0, 't=0.0 => 1.0');
assert(interpolateOpacityKeyframes(kf29, 0.1) === 0.0, 't=0.1 => 0.0');
assert(interpolateOpacityKeyframes(kf29, 0.2) === 1.0, 't=0.2 => 1.0');
assert(approx(interpolateOpacityKeyframes(kf29, 0.15), 0.5), 't=0.15 => ~0.5');

// Test 30: minimum 2 keyframes
console.log('\n--- Test 30: min 2 keyframes ---');
const kf30 = [{ time: 0.0, value: 0.0 }, { time: 1.0, value: 1.0 }];
assert(interpolateOpacityKeyframes(kf30, 0.0) === 0.0, 't=0 => 0.0');
assert(approx(interpolateOpacityKeyframes(kf30, 0.5), 0.5), 't=0.5 => 0.5');
assert(interpolateOpacityKeyframes(kf30, 1.0) === 1.0, 't=1 => 1.0');

// Test 31: 10+ keyframes
console.log('\n--- Test 31: 10+ keyframes ---');
const kf31 = [];
for (let i = 0; i < 10; i++) {
  kf31.push({ time: i / 10, value: i % 2 === 0 ? 0 : 1 });
}
assert(interpolateOpacityKeyframes(kf31, 0.0) === 0, 't=0.0 => 0');
assert(interpolateOpacityKeyframes(kf31, 0.1) === 1, 't=0.1 => 1');
assert(approx(interpolateOpacityKeyframes(kf31, 0.45), 0.5), 't=0.45 => ~0.5');
// i=9 => 9%2=1, so value=1
assert(interpolateOpacityKeyframes(kf31, 0.9) === 1, 't=0.9 => 1 (i=9, odd)');

// Test 34: full scene duration
console.log('\n--- Test 34: full scene boundary ---');
const kf34 = [{ time: 0.0, value: 0.0 }, { time: 1.0, value: 1.0 }];
const totalFrames = 300;
assert(approx(interpolateOpacityKeyframes(kf34, 0 / totalFrames), 0.0), 'frame 0 => ~0.0');
assert(approx(interpolateOpacityKeyframes(kf34, 0.5), 0.5), 'frame 150 => ~0.5');
assert(approx(interpolateOpacityKeyframes(kf34, 299 / totalFrames), 1.0, 0.01), 'frame 299 => ~1.0');

// Test 35: keyframes not starting at t=0
console.log('\n--- Test 35: not starting at 0 ---');
const kf35 = [{ time: 0.3, value: 0.0 }, { time: 0.7, value: 1.0 }];
assert(interpolateOpacityKeyframes(kf35, 0.0) === 0.0, 't=0.0 => 0.0');
assert(interpolateOpacityKeyframes(kf35, 0.15) === 0.0, 't=0.15 => 0.0');
assert(approx(interpolateOpacityKeyframes(kf35, 0.5), 0.5), 't=0.5 => ~0.5');
assert(interpolateOpacityKeyframes(kf35, 0.85) === 1.0, 't=0.85 => 1.0');

// Test 39: uses same easing functions as camera
console.log('\n--- Test 39: same easing ---');
const easeFn = getEasing('ease_in_out');
const kf39 = [{ time: 0.0, value: 0.0, easing: 'ease_in_out' }, { time: 1.0, value: 1.0 }];
const expected39 = easeFn(0.5);
const actual39 = interpolateOpacityKeyframes(kf39, 0.5);
assert(approx(actual39, expected39), `ease_in_out(0.5) matches: ${actual39} ~= ${expected39}`);

// Test 43: fog fade-in
console.log('\n--- Test 43: fog fade-in ---');
const kf43 = [
  { time: 0.0, value: 0.0 }, { time: 0.3, value: 0.0 },
  { time: 0.7, value: 0.8 }, { time: 1.0, value: 0.8 }
];
assert(interpolateOpacityKeyframes(kf43, 0.0) === 0.0, 't=0.0 => 0.0');
assert(interpolateOpacityKeyframes(kf43, 0.3) === 0.0, 't=0.3 => 0.0');
assert(approx(interpolateOpacityKeyframes(kf43, 0.5), 0.4), 't=0.5 => ~0.4');
assert(approx(interpolateOpacityKeyframes(kf43, 0.7), 0.8), 't=0.7 => 0.8');
assert(interpolateOpacityKeyframes(kf43, 1.0) === 0.8, 't=1.0 => 0.8');

// Test 44: subject materialization with ease_out_cubic
console.log('\n--- Test 44: subject materialization ---');
const kf44 = [
  { time: 0.0, value: 0.0, easing: 'ease_out_cubic' },
  { time: 0.5, value: 1.0 },
  { time: 1.0, value: 1.0 }
];
assert(interpolateOpacityKeyframes(kf44, 0.0) === 0.0, 't=0.0 => 0.0');
const r44 = interpolateOpacityKeyframes(kf44, 0.25);
assert(r44 > 0.5, `t=0.25 => ${r44} > 0.5 (ease_out_cubic starts fast)`);
assert(interpolateOpacityKeyframes(kf44, 0.5) === 1.0, 't=0.5 => 1.0');
assert(interpolateOpacityKeyframes(kf44, 0.75) === 1.0, 't=0.75 => 1.0');

// Test 45: pulsing effect
console.log('\n--- Test 45: pulsing ---');
const kf45 = [
  { time: 0.0, value: 0.3 }, { time: 0.25, value: 0.7 },
  { time: 0.5, value: 0.3 }, { time: 0.75, value: 0.7 },
  { time: 1.0, value: 0.3 }
];
assert(approx(interpolateOpacityKeyframes(kf45, 0.0), 0.3), 't=0.0 => 0.3');
assert(approx(interpolateOpacityKeyframes(kf45, 0.25), 0.7), 't=0.25 => 0.7');
assert(approx(interpolateOpacityKeyframes(kf45, 0.5), 0.3), 't=0.5 => 0.3');
assert(approx(interpolateOpacityKeyframes(kf45, 0.125), 0.5), 't=0.125 => ~0.5');

// Test 47: scene-local normalized time
console.log('\n--- Test 47: scene-local time ---');
const kf47 = [{ time: 0.0, value: 0.0 }, { time: 1.0, value: 1.0 }];
assert(approx(interpolateOpacityKeyframes(kf47, 0.5), 0.5), 'scene-local t=0.5 => 0.5');

// Test 49: very close keyframe times
console.log('\n--- Test 49: near-instant ---');
const kf49 = [{ time: 0.5, value: 0.0 }, { time: 0.501, value: 1.0 }];
assert(interpolateOpacityKeyframes(kf49, 0.4999) === 0.0, 't=0.4999 => 0.0 (before first)');
assert(interpolateOpacityKeyframes(kf49, 0.5) === 0.0, 't=0.5 => 0.0');
assert(approx(interpolateOpacityKeyframes(kf49, 0.5005), 0.5), 't=0.5005 => ~0.5');
assert(interpolateOpacityKeyframes(kf49, 0.501) === 1.0, 't=0.501 => 1.0');
const r49 = interpolateOpacityKeyframes(kf49, 0.5005);
assert(!isNaN(r49) && isFinite(r49), 'No NaN or Infinity');

// Test 50: boundary values 0 and 1
console.log('\n--- Test 50: all-zero and all-one ---');
const kf50a = [{ time: 0.0, value: 0.0 }, { time: 1.0, value: 0.0 }];
for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
  assert(interpolateOpacityKeyframes(kf50a, t) === 0.0, `all-zero t=${t} => 0.0`);
}
const kf50b = [{ time: 0.0, value: 1.0 }, { time: 1.0, value: 1.0 }];
for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
  assert(interpolateOpacityKeyframes(kf50b, t) === 1.0, `all-one t=${t} => 1.0`);
}

// Test 58: fade-in-hold-fade-out
console.log('\n--- Test 58: fade-in-hold-fade-out ---');
const kf58 = [
  { time: 0.0, value: 0.0 }, { time: 0.2, value: 1.0 },
  { time: 0.8, value: 1.0 }, { time: 1.0, value: 0.0 }
];
assert(interpolateOpacityKeyframes(kf58, 0.0) === 0.0, 't=0.0 => 0.0');
assert(approx(interpolateOpacityKeyframes(kf58, 0.1), 0.5), 't=0.1 => ~0.5');
assert(interpolateOpacityKeyframes(kf58, 0.2) === 1.0, 't=0.2 => 1.0');
assert(interpolateOpacityKeyframes(kf58, 0.5) === 1.0, 't=0.5 => 1.0');
assert(interpolateOpacityKeyframes(kf58, 0.8) === 1.0, 't=0.8 => 1.0');
assert(approx(interpolateOpacityKeyframes(kf58, 0.9), 0.5), 't=0.9 => ~0.5');
assert(interpolateOpacityKeyframes(kf58, 1.0) === 0.0, 't=1.0 => 0.0');

console.log(`\n=== RESULTS: ${pass} passed, ${fail} failed ===`);
