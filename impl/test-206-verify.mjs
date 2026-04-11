import { PlaneAnimator } from './dist/scenes/plane-animator.js';
import { PlaneAnimationSchema, PlaneRefSchema } from './dist/manifest/schema.js';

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

// Test 1: Module exists and exports PlaneAnimator
console.log('\n--- Test 1: Module exists ---');
assert(typeof PlaneAnimator === 'function', 'PlaneAnimator is a class/function');

// Test 3: Constructor accepts PlaneAnimation
console.log('\n--- Test 3: Constructor ---');
const a1 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 1.0, value: [1,2,3] }] });
assert(a1 !== undefined, 'Constructed with position track');
const a2 = new PlaneAnimator({});
assert(a2 !== undefined, 'Constructed with empty animation');

// Test 4: evaluate returns correct shape
console.log('\n--- Test 4: evaluate shape ---');
const r = a2.evaluate(0);
assert(Array.isArray(r.positionOffset) && r.positionOffset.length === 3, 'positionOffset is [n,n,n]');
assert(Array.isArray(r.rotationOffset) && r.rotationOffset.length === 3, 'rotationOffset is [n,n,n]');
assert(typeof r.opacity === 'number', 'opacity is number');
assert(Array.isArray(r.scale) && r.scale.length === 3, 'scale is [n,n,n]');

// Test 5: defaults
console.log('\n--- Test 5: defaults ---');
const d = a2.evaluate(0.5);
assert(vec3Approx(d.positionOffset, [0,0,0]), 'positionOffset default [0,0,0]');
assert(vec3Approx(d.rotationOffset, [0,0,0]), 'rotationOffset default [0,0,0]');
assert(d.opacity === 1, 'opacity default 1');
assert(vec3Approx(d.scale, [1,1,1]), 'scale default [1,1,1]');

// Test 6: hasAnimation false
console.log('\n--- Test 6: hasAnimation false ---');
assert(a2.hasAnimation() === false, 'empty animation has no animation');
const a3 = new PlaneAnimator({ position: undefined, rotation: undefined });
assert(a3.hasAnimation() === false, 'undefined tracks = no animation');

// Test 7: hasAnimation true
console.log('\n--- Test 7: hasAnimation true ---');
assert(new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }] }).hasAnimation() === true, 'position only');
assert(new PlaneAnimator({ opacity: [{ time: 0, value: 1 }] }).hasAnimation() === true, 'opacity only');
assert(new PlaneAnimator({ scale: [{ time: 0, value: 1 }] }).hasAnimation() === true, 'scale only');
assert(new PlaneAnimator({ rotation: [{ time: 0, value: [0,0,0] }] }).hasAnimation() === true, 'rotation only');

// Test 8: getDuration 0
console.log('\n--- Test 8: getDuration 0 ---');
assert(a2.getDuration() === 0, 'empty animation duration 0');

// Test 9: getDuration max across tracks
console.log('\n--- Test 9: getDuration max ---');
const a9 = new PlaneAnimator({
  position: [{ time: 0, value: [0,0,0] }, { time: 3.0, value: [1,1,1] }],
  opacity: [{ time: 0, value: 0 }, { time: 5.0, value: 1 }]
});
assert(a9.getDuration() === 5.0, 'max across tracks = 5.0');

// Test 10: Position at t=0
console.log('\n--- Test 10: Position at t=0 ---');
const a10 = new PlaneAnimator({ position: [{ time: 0, value: [-10, 2, -5] }, { time: 3.0, value: [10, 3, -5] }] });
assert(vec3Approx(a10.evaluate(0).positionOffset, [-10, 2, -5]), 'first keyframe value');

// Test 11: Position linear midpoint
console.log('\n--- Test 11: Position linear midpoint ---');
const a11 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10, 4, -6] }] });
assert(vec3Approx(a11.evaluate(1.0).positionOffset, [5, 2, -3]), 'linear midpoint');

// Test 12: Position at last keyframe
console.log('\n--- Test 12: Position at last ---');
const a12 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 3.0, value: [10, 5, -2] }] });
assert(vec3Approx(a12.evaluate(3.0).positionOffset, [10, 5, -2]), 'last keyframe value');

// Test 13: Position hold after last
console.log('\n--- Test 13: Position hold after last ---');
const a13 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10, 0, 0] }] });
assert(vec3Approx(a13.evaluate(5.0).positionOffset, [10, 0, 0]), 'holds last value');

// Test 14: Position hold before first
console.log('\n--- Test 14: Position hold before first ---');
const a14 = new PlaneAnimator({ position: [{ time: 1.0, value: [5, 0, 0] }, { time: 3.0, value: [10, 0, 0] }] });
assert(vec3Approx(a14.evaluate(0).positionOffset, [5, 0, 0]), 'holds first value');

// Test 15: Three keyframes
console.log('\n--- Test 15: Three keyframes ---');
const a15 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10,0,0] }, { time: 4.0, value: [10,10,0] }] });
assert(vec3Approx(a15.evaluate(1.0).positionOffset, [5, 0, 0]), 'mid of seg 1');
assert(vec3Approx(a15.evaluate(3.0).positionOffset, [10, 5, 0]), 'mid of seg 2');

// Test 18-21: Opacity
console.log('\n--- Test 18-21: Opacity ---');
const a18 = new PlaneAnimator({ opacity: [{ time: 0, value: 0 }, { time: 1.0, value: 1 }] });
assert(a18.evaluate(0).opacity === 0, 'opacity at t=0');
const a19 = new PlaneAnimator({ opacity: [{ time: 0, value: 0 }, { time: 2.0, value: 1.0 }] });
assert(approx(a19.evaluate(1.0).opacity, 0.5), 'opacity midpoint');
const a20 = new PlaneAnimator({ opacity: [{ time: 0, value: 0.5 }, { time: 1.0, value: 0.8 }] });
assert(approx(a20.evaluate(5.0).opacity, 0.8), 'opacity hold after last');
const a21 = new PlaneAnimator({ opacity: [{ time: 0, value: 0 }, { time: 0.5, value: 1 }, { time: 4.5, value: 1 }, { time: 5.0, value: 0 }] });
assert(approx(a21.evaluate(0.25).opacity, 0.5), 'fade-in midpoint');
assert(a21.evaluate(2.5).opacity === 1.0, 'hold at 1');
assert(approx(a21.evaluate(4.75).opacity, 0.5), 'fade-out midpoint');

// Test 22-24: Scale
console.log('\n--- Test 22-24: Scale ---');
const a22 = new PlaneAnimator({ scale: [{ time: 0, value: 1 }, { time: 2.0, value: 2 }] });
assert(vec3Approx(a22.evaluate(0).scale, [1,1,1]), 'scalar 1 -> [1,1,1]');
assert(vec3Approx(a22.evaluate(1.0).scale, [1.5,1.5,1.5]), 'scalar mid');
assert(vec3Approx(a22.evaluate(2.0).scale, [2,2,2]), 'scalar end');

const a23 = new PlaneAnimator({ scale: [{ time: 0, value: [1,1,1] }, { time: 2.0, value: [2,0.5,3] }] });
assert(vec3Approx(a23.evaluate(1.0).scale, [1.5, 0.75, 2.0]), 'per-axis mid');

const a24 = new PlaneAnimator({ scale: [{ time: 0, value: 1 }, { time: 2.0, value: [2,3,1] }] });
assert(vec3Approx(a24.evaluate(0).scale, [1,1,1]), 'mixed scalar start');
assert(vec3Approx(a24.evaluate(1.0).scale, [1.5, 2.0, 1.0]), 'mixed mid');

// Test 25: Easing ease_in_out differs from linear
console.log('\n--- Test 25: Easing ---');
const a25a = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'ease_in_out' }, { time: 2.0, value: [10,0,0] }] });
const a25b = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'linear' }, { time: 2.0, value: [10,0,0] }] });
const eio = a25a.evaluate(1.0).positionOffset[0];
const lin = a25b.evaluate(1.0).positionOffset[0];
assert(lin === 5.0, 'linear midpoint is 5');
assert(eio !== 5.0, 'ease_in_out midpoint differs from 5');
assert(eio > 0 && eio < 10, 'ease_in_out in range');

// Test 26: ease_in
console.log('\n--- Test 26: ease_in ---');
const a26 = new PlaneAnimator({ opacity: [{ time: 0, value: 0, easing: 'ease_in' }, { time: 2.0, value: 1 }] });
const ei = a26.evaluate(1.0).opacity;
assert(approx(ei, 0.25, 0.05), 'ease_in at midpoint ~0.25');
assert(ei < 0.5, 'ease_in < 0.5 at midpoint');

// Test 27: ease_out
console.log('\n--- Test 27: ease_out ---');
const a27 = new PlaneAnimator({ opacity: [{ time: 0, value: 0, easing: 'ease_out' }, { time: 2.0, value: 1 }] });
const eo = a27.evaluate(1.0).opacity;
assert(approx(eo, 0.75, 0.05), 'ease_out at midpoint ~0.75');
assert(eo > 0.5, 'ease_out > 0.5 at midpoint');

// Test 29: per-segment easing
console.log('\n--- Test 29: per-segment easing ---');
const a29 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'ease_in' }, { time: 2.0, value: [10,0,0], easing: 'ease_out' }, { time: 4.0, value: [20,0,0] }] });
const s1 = a29.evaluate(1.0).positionOffset[0];
assert(approx(s1, 2.5, 0.1), 'ease_in seg1 mid ~2.5');
const s2 = a29.evaluate(3.0).positionOffset[0];
assert(approx(s2, 17.5, 0.1), 'ease_out seg2 mid ~17.5');

// Test 30: all easing names work
console.log('\n--- Test 30: all easings ---');
const easingNames = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
for (const name of easingNames) {
  const a = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: name }, { time: 1.0, value: [1,0,0] }] });
  const v = a.evaluate(0.5).positionOffset[0];
  assert(v >= 0 && v <= 1, `${name}: value in range`);
}

// Test 37: Opacity clamping
console.log('\n--- Test 37: Opacity clamping ---');
const a37 = new PlaneAnimator({ opacity: [{ time: 0, value: -0.5 }, { time: 1.0, value: 1.5 }] });
assert(a37.evaluate(0).opacity === 0, 'clamped from -0.5');
assert(a37.evaluate(1.0).opacity === 1, 'clamped from 1.5');
const mid37 = a37.evaluate(0.5).opacity;
assert(mid37 >= 0 && mid37 <= 1, 'mid clamped in range');

// Test 38: Empty arrays
console.log('\n--- Test 38: Empty arrays ---');
const a38 = new PlaneAnimator({ position: [], opacity: [] });
assert(vec3Approx(a38.evaluate(1.0).positionOffset, [0,0,0]), 'empty position default');
assert(a38.evaluate(1.0).opacity === 1, 'empty opacity default');

// Test 39: Unsorted keyframes
console.log('\n--- Test 39: Unsorted ---');
const a39 = new PlaneAnimator({ position: [{ time: 2.0, value: [10,0,0] }, { time: 0, value: [0,0,0] }] });
assert(vec3Approx(a39.evaluate(1.0).positionOffset, [5,0,0]), 'sorted correctly');

// Test 40: Duplicate timestamps
console.log('\n--- Test 40: Duplicates ---');
const a40 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 1.0, value: [5,0,0] }, { time: 1.0, value: [10,0,0] }, { time: 2.0, value: [20,0,0] }] });
assert(vec3Approx(a40.evaluate(1.0).positionOffset, [10,0,0]), 'last duplicate wins');
assert(vec3Approx(a40.evaluate(1.5).positionOffset, [15,0,0]), 'interpolates from winner');

// Test 42: Negative time
console.log('\n--- Test 42: Negative time ---');
const a42 = new PlaneAnimator({ position: [{ time: -1.0, value: [0,0,0] }, { time: 1.0, value: [10,0,0] }] });
assert(vec3Approx(a42.evaluate(0).positionOffset, [5,0,0]), 'midpoint at 0');
assert(vec3Approx(a42.evaluate(-1.0).positionOffset, [0,0,0]), 'at -1');

// Test 50: Invalid easing throws
console.log('\n--- Test 50: Invalid easing ---');
try {
  const a50 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'invalid_easing' }, { time: 1.0, value: [1,0,0] }] });
  a50.evaluate(0.5);
  assert(false, 'should have thrown');
} catch (e) {
  assert(e.message.includes('invalid_easing'), 'error mentions invalid easing name');
}

// Test 51: Boundary values with easing
console.log('\n--- Test 51: Boundary values ---');
const a51 = new PlaneAnimator({ opacity: [{ time: 0, value: 0, easing: 'ease_in' }, { time: 2.0, value: 1 }] });
assert(a51.evaluate(0).opacity === 0, 'boundary at start');
assert(a51.evaluate(2.0).opacity === 1, 'boundary at end');

// Test 55: Bird animation from spec
console.log('\n--- Test 55: Bird animation ---');
const birdAnim = {
  position: [{ time: 0, value: [-10, 2, -5] }, { time: 3.0, value: [10, 3, -5], easing: 'ease_in_out' }],
  opacity: [{ time: 0, value: 0 }, { time: 0.5, value: 1, easing: 'ease_in' }, { time: 4.5, value: 1 }, { time: 5.0, value: 0, easing: 'ease_out' }]
};
const bird = new PlaneAnimator(birdAnim);
assert(bird.hasAnimation() === true, 'bird has animation');
assert(bird.getDuration() === 5.0, 'bird duration 5.0');
assert(vec3Approx(bird.evaluate(0).positionOffset, [-10, 2, -5]), 'bird start pos');
assert(bird.evaluate(0).opacity === 0, 'bird start opacity');
assert(vec3Approx(bird.evaluate(3.0).positionOffset, [10, 3, -5]), 'bird end pos');
assert(bird.evaluate(3.0).opacity === 1, 'bird mid opacity');
assert(vec3Approx(bird.evaluate(4.0).positionOffset, [10, 3, -5]), 'bird held pos');
assert(approx(bird.evaluate(4.75).opacity, 0.5, 0.15), 'bird fade out mid');
assert(bird.evaluate(5.0).opacity === 0, 'bird fade out end');

// Test 58: hasAnimation with empty arrays
console.log('\n--- Test 58: hasAnimation empty arrays ---');
const a58 = new PlaneAnimator({ position: [], rotation: [], opacity: [], scale: [] });
assert(a58.hasAnimation() === false, 'empty arrays = no animation');

// Test 59: Stateless
console.log('\n--- Test 59: Stateless ---');
const a59 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10,0,0] }] });
const r1 = a59.evaluate(1.0).positionOffset[0];
const r2 = a59.evaluate(1.0).positionOffset[0];
const r3 = a59.evaluate(1.0).positionOffset[0];
assert(r1 === 5 && r2 === 5 && r3 === 5, 'stateless: same result each time');
a59.evaluate(0.5);
a59.evaluate(1.5);
assert(a59.evaluate(1.0).positionOffset[0] === 5, 'still 5 after other evals');

// Test 60: Schema validation
console.log('\n--- Test 60: Schema ---');
const valid60 = PlaneAnimationSchema.safeParse({
  position: [{time:0, value:[0,0,0]}, {time:1, value:[1,1,1]}],
  rotation: [{time:0, value:[0,0,0]}],
  opacity: [{time:0, value:0.5}],
  scale: [{time:0, value:2}]
});
assert(valid60.success, 'valid animation parses');
const vec60 = PlaneAnimationSchema.safeParse({ scale: [{time:0, value:[1,2,3]}] });
assert(vec60.success, 'scale 3-vector parses');
const easing60 = PlaneAnimationSchema.safeParse({ position: [{time:0, value:[0,0,0], easing:'ease_in_out'}] });
assert(easing60.success, 'easing on keyframe parses');

// Test 61: PlaneRefSchema with animation
console.log('\n--- Test 61: PlaneRef with animation ---');
const pr61a = PlaneRefSchema.safeParse({ src: './test.png', animation: { position: [{time:0, value:[0,0,0]}, {time:1, value:[1,0,0]}] } });
assert(pr61a.success && pr61a.data.animation && pr61a.data.animation.position.length === 2, 'PlaneRef with animation');
const pr61b = PlaneRefSchema.safeParse({ src: './test.png' });
assert(pr61b.success && pr61b.data.animation === undefined, 'PlaneRef without animation');

// Test 62: Schema rejects invalid easing
console.log('\n--- Test 62: Schema rejects invalid easing ---');
const bad62 = PlaneAnimationSchema.safeParse({ position: [{time:0, value:[0,0,0], easing:'bounce'}] });
assert(!bad62.success, 'rejects invalid easing name');

// Test 63: Schema rejects wrong value arity
console.log('\n--- Test 63: Wrong arity ---');
const bad63a = PlaneAnimationSchema.safeParse({ position: [{time:0, value:[0,0]}] });
assert(!bad63a.success, 'rejects 2-element position');
const bad63b = PlaneAnimationSchema.safeParse({ position: [{time:0, value:[0,0,0,0]}] });
assert(!bad63b.success, 'rejects 4-element position');

// Test 64: Schema rejects opacity outside [0,1]
console.log('\n--- Test 64: Opacity range ---');
const bad64a = PlaneAnimationSchema.safeParse({ opacity: [{time:0, value:1.5}] });
assert(!bad64a.success, 'rejects opacity > 1');
const bad64b = PlaneAnimationSchema.safeParse({ opacity: [{time:0, value:-0.1}] });
assert(!bad64b.success, 'rejects opacity < 0');

// Test 65: Schema requires min 1 keyframe per track
console.log('\n--- Test 65: Min 1 keyframe ---');
const bad65 = PlaneAnimationSchema.safeParse({ position: [] });
assert(!bad65.success, 'rejects empty position array');
const ok65 = PlaneAnimationSchema.safeParse({ position: [{time:0, value:[0,0,0]}] });
assert(ok65.success, '1 keyframe is valid');

// Test 47: Schema -> PlaneAnimator integration
console.log('\n--- Test 47: Schema -> PlaneAnimator ---');
const parsed47 = PlaneAnimationSchema.parse({
  position: [{ time: 0, value: [0,0,0], easing: 'linear' }, { time: 3.0, value: [10,3,-5], easing: 'ease_in_out' }],
  opacity: [{ time: 0, value: 0, easing: 'ease_in' }, { time: 0.5, value: 1 }]
});
const anim47 = new PlaneAnimator(parsed47);
anim47.evaluate(0);
anim47.evaluate(1.5);
assert(true, 'schema -> PlaneAnimator works');

// Test 68: No Three.js imports
console.log('\n--- Test 68: No Three.js imports ---');
import('fs').then(fs => {
  const src = fs.readFileSync('./src/scenes/plane-animator.ts', 'utf8');
  assert(!src.includes("from 'three'"), 'no three import');
  assert(!src.includes('require("three")'), 'no three require');

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  process.exit(failed > 0 ? 1 : 0);
});
