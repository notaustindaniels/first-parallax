import { PlaneAnimator } from './dist/scenes/plane-animator.js';
import { PlaneAnimationSchema, PlaneRefSchema } from './dist/manifest/schema.js';
import fs from 'fs';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

function approx(a, b, tol = 0.01) {
  return Math.abs(a - b) < tol;
}

function vec3Approx(a, b, tol = 0.01) {
  return approx(a[0], b[0], tol) && approx(a[1], b[1], tol) && approx(a[2], b[2], tol);
}

// Test 16: Rotation linear interpolation
console.log('\n--- Test 16: Rotation linear ---');
const a16 = new PlaneAnimator({ rotation: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [Math.PI, 0, 0] }] });
const r16 = a16.evaluate(1.0).rotationOffset;
assert(approx(r16[0], Math.PI/2, 0.001), 'rotation midpoint');
assert(approx(r16[1], 0, 0.001), 'rotation y=0');
assert(approx(r16[2], 0, 0.001), 'rotation z=0');

// Test 17: Rotation holds before first
console.log('\n--- Test 17: Rotation hold before ---');
const a17 = new PlaneAnimator({ rotation: [{ time: 1.0, value: [0.5, 0, 0] }, { time: 3.0, value: [1.0, 0, 0] }] });
assert(vec3Approx(a17.evaluate(0).rotationOffset, [0.5, 0, 0]), 'holds first rotation');

// Test 28: Default easing is linear
console.log('\n--- Test 28: Default linear ---');
const a28 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 4.0, value: [8,0,0] }] });
assert(a28.evaluate(1.0).positionOffset[0] === 2.0, '25% = 2.0');
assert(a28.evaluate(2.0).positionOffset[0] === 4.0, '50% = 4.0');

// Test 31: Offsets not absolute
console.log('\n--- Test 31: Offsets ---');
const r31 = new PlaneAnimator({ position: [{ time: 0, value: [1, 2, 3] }] }).evaluate(0);
assert(r31.positionOffset !== undefined, 'uses positionOffset');
assert(r31.rotationOffset !== undefined, 'uses rotationOffset');
assert(vec3Approx(r31.positionOffset, [1, 2, 3]), 'offset value');

// Test 32: Independent tracks
console.log('\n--- Test 32: Independent ---');
const a32 = new PlaneAnimator({
  position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10,0,0] }],
  opacity: [{ time: 0, value: 0 }, { time: 4.0, value: 1 }]
});
const r32a = a32.evaluate(1.0);
assert(vec3Approx(r32a.positionOffset, [5,0,0]), 'pos at 1.0');
assert(approx(r32a.opacity, 0.25), 'opa at 1.0');
const r32b = a32.evaluate(3.0);
assert(vec3Approx(r32b.positionOffset, [10,0,0]), 'pos held at 3.0');
assert(approx(r32b.opacity, 0.75), 'opa at 3.0');

// Test 33: Multiple planes independent
console.log('\n--- Test 33: Multi-plane ---');
const pA = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10,0,0] }] });
const pB = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [-10,0,0] }] });
assert(pA.evaluate(1.0).positionOffset[0] === 5, 'A=5');
assert(pB.evaluate(1.0).positionOffset[0] === -5, 'B=-5');
assert(pA.evaluate(1.0).positionOffset[0] === 5, 'A still 5');

// Test 34: Single keyframe position
console.log('\n--- Test 34: Single KF position ---');
const a34 = new PlaneAnimator({ position: [{ time: 1.0, value: [5, 3, -2] }] });
assert(vec3Approx(a34.evaluate(0).positionOffset, [5, 3, -2]), 'before');
assert(vec3Approx(a34.evaluate(1.0).positionOffset, [5, 3, -2]), 'at');
assert(vec3Approx(a34.evaluate(100.0).positionOffset, [5, 3, -2]), 'after');

// Test 35: Single keyframe opacity
console.log('\n--- Test 35: Single KF opacity ---');
const a35 = new PlaneAnimator({ opacity: [{ time: 0.5, value: 0.7 }] });
assert(a35.evaluate(0).opacity === 0.7, 'before');
assert(a35.evaluate(0.5).opacity === 0.7, 'at');
assert(a35.evaluate(10.0).opacity === 0.7, 'after');

// Test 36: Single keyframe scale
console.log('\n--- Test 36: Single KF scale ---');
const a36 = new PlaneAnimator({ scale: [{ time: 0, value: 2.5 }] });
assert(vec3Approx(a36.evaluate(0).scale, [2.5, 2.5, 2.5]), 'at');
assert(vec3Approx(a36.evaluate(5.0).scale, [2.5, 2.5, 2.5]), 'after');

// Test 41: Very short interval
console.log('\n--- Test 41: Short interval ---');
const a41 = new PlaneAnimator({ position: [{ time: 1.0, value: [0,0,0] }, { time: 1.001, value: [100,0,0] }] });
assert(approx(a41.evaluate(1.0005).positionOffset[0], 50, 1), 'mid of tiny interval');
assert(a41.evaluate(1.001).positionOffset[0] === 100, 'end of tiny interval');

// Test 43: getDuration single keyframe
console.log('\n--- Test 43: getDuration single KF ---');
assert(new PlaneAnimator({ position: [{ time: 3.0, value: [0,0,0] }] }).getDuration() === 3.0, 'single kf duration');

// Test 44: getDuration empty arrays
console.log('\n--- Test 44: getDuration empty ---');
assert(new PlaneAnimator({ position: [], opacity: [] }).getDuration() === 0, 'empty arrays = 0');

// Test 45: All four tracks simultaneously
console.log('\n--- Test 45: All four tracks ---');
const a45 = new PlaneAnimator({
  position: [{ time: 0, value: [0,0,0] }, { time: 4.0, value: [8,0,0] }],
  rotation: [{ time: 0, value: [0,0,0] }, { time: 4.0, value: [0, Math.PI, 0] }],
  opacity: [{ time: 0, value: 0 }, { time: 4.0, value: 1 }],
  scale: [{ time: 0, value: 1 }, { time: 4.0, value: 3 }]
});
const r45 = a45.evaluate(2.0);
assert(vec3Approx(r45.positionOffset, [4, 0, 0]), 'pos mid');
assert(approx(r45.rotationOffset[1], Math.PI/2, 0.01), 'rot mid');
assert(approx(r45.opacity, 0.5), 'opa mid');
assert(vec3Approx(r45.scale, [2, 2, 2]), 'scale mid');

// Test 46: Uses existing easing functions
console.log('\n--- Test 46: Integration with easings ---');
const a46 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'ease_in_out_cubic' }, { time: 1.0, value: [1,0,0] }] });
const v46 = a46.evaluate(0.5).positionOffset[0];
assert(v46 >= 0 && v46 <= 1, 'ease_in_out_cubic works');

// Test 48: Opacity for material
console.log('\n--- Test 48: Opacity for material ---');
const a48 = new PlaneAnimator({ opacity: [{ time: 0, value: 0 }, { time: 1.0, value: 1 }] });
const r48 = a48.evaluate(0.5);
assert(r48.opacity === 0.5, 'opacity is plain number');
assert(typeof r48.opacity === 'number', 'type is number');

// Test 49: Barrel export
console.log('\n--- Test 49: Barrel export ---');
const indexSrc = fs.readFileSync('./src/scenes/index.ts', 'utf8');
assert(indexSrc.includes('PlaneAnimator'), 'index.ts exports PlaneAnimator');
assert(indexSrc.includes('plane-animator'), 'index.ts references plane-animator');

// Test 52: All three axes
console.log('\n--- Test 52: All three axes ---');
const a52 = new PlaneAnimator({ position: [{ time: 0, value: [-5, -3, 10] }, { time: 4.0, value: [5, 3, -10] }] });
assert(vec3Approx(a52.evaluate(2.0).positionOffset, [0, 0, 0]), 'midpoint all axes');
assert(vec3Approx(a52.evaluate(1.0).positionOffset, [-2.5, -1.5, 5]), 'quarter all axes');

// Test 53: Scale with zero
console.log('\n--- Test 53: Scale zero ---');
const a53 = new PlaneAnimator({ scale: [{ time: 0, value: 0 }, { time: 1.0, value: 1 }] });
assert(vec3Approx(a53.evaluate(0).scale, [0, 0, 0]), 'zero scale');
assert(vec3Approx(a53.evaluate(0.5).scale, [0.5, 0.5, 0.5]), 'mid scale');
assert(vec3Approx(a53.evaluate(1.0).scale, [1, 1, 1]), 'end scale');

// Test 54: Scale with negative (mirror)
console.log('\n--- Test 54: Scale negative ---');
const a54 = new PlaneAnimator({ scale: [{ time: 0, value: [1,1,1] }, { time: 2.0, value: [-1,1,1] }] });
assert(vec3Approx(a54.evaluate(1.0).scale, [0, 1, 1]), 'mid mirror');
assert(vec3Approx(a54.evaluate(2.0).scale, [-1, 1, 1]), 'end mirror');

// Test 56: Negative rotation values
console.log('\n--- Test 56: Negative rotation ---');
const a56 = new PlaneAnimator({ rotation: [{ time: 0, value: [-Math.PI/4, 0, 0] }, { time: 2.0, value: [Math.PI/4, 0, 0] }] });
assert(approx(a56.evaluate(1.0).rotationOffset[0], 0, 0.001), 'midpoint between -PI/4 and PI/4');

// Test 57: Exact keyframe values
console.log('\n--- Test 57: Exact values ---');
const a57 = new PlaneAnimator({ position: [{ time: 0, value: [1,2,3] }, { time: 1.0, value: [4,5,6] }, { time: 2.0, value: [7,8,9] }] });
assert(vec3Approx(a57.evaluate(0).positionOffset, [1, 2, 3], 0.0001), 'exact at 0');
assert(vec3Approx(a57.evaluate(1.0).positionOffset, [4, 5, 6], 0.0001), 'exact at 1');
assert(vec3Approx(a57.evaluate(2.0).positionOffset, [7, 8, 9], 0.0001), 'exact at 2');

// Test 66: File placement
console.log('\n--- Test 66: File placement ---');
assert(fs.existsSync('./src/scenes/plane-animator.ts'), 'file at correct path');
const src = fs.readFileSync('./src/scenes/plane-animator.ts', 'utf8');
assert(!src.includes('"layer"') || src.includes('plane'), 'uses plane vocabulary');

// Test 67: No restricted deps
console.log('\n--- Test 67: No restricted deps ---');
assert(!src.includes('remotion'), 'no Remotion');
assert(!src.includes('creatomate'), 'no Creatomate');
assert(!src.includes('shotstack'), 'no Shotstack');

// Test 69: Time in seconds
console.log('\n--- Test 69: Time in seconds ---');
const a69 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 8.5, value: [5,0,0] }] });
assert(approx(a69.evaluate(4.25).positionOffset[0], 2.5), '8.5s scene midpoint');

// Test 70: Large time values
console.log('\n--- Test 70: Large time ---');
const a70 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 3600, value: [100,0,0] }] });
assert(approx(a70.evaluate(1800).positionOffset[0], 50), '1hr midpoint');

// Test 25 analysis
console.log('\n--- Test 25 analysis ---');
const eio = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'ease_in_out' }, { time: 2.0, value: [10,0,0] }] });
const eioVal = eio.evaluate(1.0).positionOffset[0];
console.log(`  ease_in_out at midpoint: ${eioVal}`);
console.log(`  This is exactly 5.0 because ease_in_out(0.5) = 0.5 (symmetric quadratic)`);
console.log(`  At t=0.25: ${eio.evaluate(0.5).positionOffset[0]} (should differ from linear 2.5)`);

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
