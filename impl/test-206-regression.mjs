import { PlaneAnimator } from './dist/scenes/plane-animator.js';

// Test 11: linear interpolation at midpoint
const a1 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0] }, { time: 2.0, value: [10,4,-6] }] });
const r1 = a1.evaluate(1.0);
const t11 = r1.positionOffset[0] === 5 && r1.positionOffset[1] === 2 && r1.positionOffset[2] === -3;
console.log('Test 11 (linear midpoint):', JSON.stringify(r1.positionOffset), t11 ? 'PASS' : 'FAIL');

// Test 26: ease_in at midpoint ~0.25
const a2 = new PlaneAnimator({ opacity: [{ time: 0, value: 0, easing: 'ease_in' }, { time: 2.0, value: 1 }] });
const r2 = a2.evaluate(1.0);
console.log('Test 26 (ease_in midpoint):', r2.opacity, Math.abs(r2.opacity - 0.25) < 0.01 ? 'PASS' : 'FAIL');

// Test 27: ease_out at midpoint ~0.75
const a3 = new PlaneAnimator({ opacity: [{ time: 0, value: 0, easing: 'ease_out' }, { time: 2.0, value: 1 }] });
const r3 = a3.evaluate(1.0);
console.log('Test 27 (ease_out midpoint):', r3.opacity, Math.abs(r3.opacity - 0.75) < 0.01 ? 'PASS' : 'FAIL');

// Test 55: bird example
const a4 = new PlaneAnimator({
  position: [{ time: 0, value: [-10, 2, -5] }, { time: 3.0, value: [10, 3, -5], easing: 'ease_in_out' }],
  opacity: [{ time: 0, value: 0 }, { time: 0.5, value: 1, easing: 'ease_in' }, { time: 4.5, value: 1 }, { time: 5.0, value: 0, easing: 'ease_out' }]
});
console.log('Test 55 hasAnimation:', a4.hasAnimation() === true ? 'PASS' : 'FAIL');
console.log('Test 55 getDuration:', a4.getDuration() === 5.0 ? 'PASS' : 'FAIL');
const r4_0 = a4.evaluate(0);
console.log('Test 55 t=0 pos:', JSON.stringify(r4_0.positionOffset), r4_0.opacity === 0 ? 'PASS' : 'FAIL');
const r4_3 = a4.evaluate(3.0);
console.log('Test 55 t=3 pos:', JSON.stringify(r4_3.positionOffset), r4_3.opacity === 1 ? 'PASS' : 'FAIL');
const r4_5 = a4.evaluate(5.0);
console.log('Test 55 t=5 opacity:', r4_5.opacity === 0 ? 'PASS' : 'FAIL');

// Test 25: the contradiction
const a5 = new PlaneAnimator({ position: [{ time: 0, value: [0,0,0], easing: 'ease_in_out' }, { time: 2.0, value: [10,0,0] }] });
const r5 = a5.evaluate(1.0);
console.log('Test 25 (ease_in_out midpoint):', r5.positionOffset[0], r5.positionOffset[0] !== 5.0 ? 'PASS' : 'FAIL (contradicts OBJ-002 test 11)');
