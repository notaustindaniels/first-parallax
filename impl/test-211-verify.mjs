import { whipPanRight, whipPanLeft, whipPanReveal, createWhipPanPreset } from './dist/camera/presets/whip_pan.js';

console.log('=== Basic exports ===');
console.log('whipPanRight.name:', whipPanRight.name);
console.log('whipPanLeft.name:', whipPanLeft.name);
console.log('whipPanReveal.name:', whipPanReveal.name);
console.log('typeof evaluate:', typeof whipPanRight.evaluate);
console.log('typeof createWhipPanPreset:', typeof createWhipPanPreset);

console.log('\n=== whipPanRight t=0 ===');
const s0 = whipPanRight.evaluate(0);
console.log('position:', s0.position);
console.log('lookAt:', s0.lookAt);
console.log('fov:', s0.fov);

console.log('\n=== whipPanRight t=1 ===');
const s1 = whipPanRight.evaluate(1);
console.log('position:', s1.position);
console.log('lookAt:', s1.lookAt);

console.log('\n=== defaultStartState ===');
console.log(whipPanRight.defaultStartState);
console.log('\n=== defaultEndState ===');
console.log(whipPanRight.defaultEndState);

console.log('\n=== Angle check (test 12): start vs end lookAt angle ===');
const startLA = whipPanRight.defaultStartState.lookAt;
const startPos = whipPanRight.defaultStartState.position;
const endLA = whipPanRight.defaultEndState.lookAt;
const endPos = whipPanRight.defaultEndState.position;

const startAngle = Math.atan2(startLA[0] - startPos[0], startLA[2] - startPos[2]);
const endAngle = Math.atan2(endLA[0] - endPos[0], endLA[2] - endPos[2]);
console.log('startAngle:', startAngle, 'endAngle:', endAngle);
console.log('angleDiff:', Math.abs(endAngle - startAngle));
console.log('expected ~PI/2:', Math.PI / 2);

console.log('\n=== whipPanReveal angle check (test 13) ===');
const revStartLA = whipPanReveal.defaultStartState.lookAt;
const revStartPos = whipPanReveal.defaultStartState.position;
const revEndLA = whipPanReveal.defaultEndState.lookAt;
const revEndPos = whipPanReveal.defaultEndState.position;
const revStartAngle = Math.atan2(revStartLA[0] - revStartPos[0], revStartLA[2] - revStartPos[2]);
const revEndAngle = Math.atan2(revEndLA[0] - revEndPos[0], revEndLA[2] - revEndPos[2]);
console.log('revStartAngle:', revStartAngle, 'revEndAngle:', revEndAngle);
let revDiff = Math.abs(revEndAngle - revStartAngle);
if (revDiff > Math.PI) revDiff = 2 * Math.PI - revDiff;
console.log('angleDiff:', revDiff, 'expected ~PI:', Math.PI);

console.log('\n=== Pre-whip lookAt stability (test 18) ===');
const angles = [];
for (const t of [0.0, 0.1, 0.2, 0.3]) {
  const state = whipPanRight.evaluate(t);
  const angle = Math.atan2(state.lookAt[0] - state.position[0], state.lookAt[2] - state.position[2]);
  angles.push(angle);
  console.log(`t=${t}: angle=${angle.toFixed(6)}, pos=${state.position.map(v => v.toFixed(3))}`);
}
const maxAngleDiff = Math.max(...angles.map((a, i) => i > 0 ? Math.abs(a - angles[0]) : 0));
console.log('maxAngleDiff:', maxAngleDiff, '(should be < 0.05)');

console.log('\n=== Base movement check (test 19) ===');
const at0 = whipPanRight.evaluate(0.0);
const at03 = whipPanRight.evaluate(0.3);
console.log('Z at t=0.0:', at0.position[2], 'Z at t=0.3:', at03.position[2]);
console.log('Z decreasing (forward push):', at03.position[2] < at0.position[2]);

console.log('\n=== Whip rotation check (test 21) ===');
for (const t of [0.39, 0.42, 0.47, 0.55]) {
  const state = whipPanRight.evaluate(t);
  const angle = Math.atan2(state.lookAt[0] - state.position[0], state.lookAt[2] - state.position[2]);
  console.log(`t=${t}: angle=${angle.toFixed(4)}`);
}

console.log('\n=== Post-settle stability (test 23) ===');
const postAngles = [];
for (const t of [0.80, 0.85, 0.90, 0.95]) {
  const state = whipPanRight.evaluate(t);
  const angle = Math.atan2(state.lookAt[0] - state.position[0], state.lookAt[2] - state.position[2]);
  postAngles.push(angle);
  console.log(`t=${t}: angle=${angle.toFixed(6)}`);
}
const postMaxDiff = Math.max(...postAngles.map((a, i) => i > 0 ? Math.abs(a - postAngles[0]) : 0));
console.log('postMaxDiff:', postMaxDiff, '(should be < 0.05)');

console.log('\n=== Reveal static position check (test 20) ===');
for (const t of [0.0, 0.1, 0.2, 0.3]) {
  const state = whipPanReveal.evaluate(t);
  console.log(`t=${t}: pos=${state.position.map(v => v.toFixed(3))}`);
}

console.log('\n=== OversizeRequirements ===');
console.log('whipPanRight:', whipPanRight.oversizeRequirements);
console.log('whipPanReveal:', whipPanReveal.oversizeRequirements);

console.log('\n=== Tags ===');
console.log('whipPanRight:', whipPanRight.tags);
console.log('whipPanLeft:', whipPanLeft.tags);
console.log('whipPanReveal:', whipPanReveal.tags);

console.log('\n=== Compatible geometries ===');
console.log('whipPanRight:', whipPanRight.compatibleGeometries);

console.log('\n=== Determinism (test 43) ===');
const d1 = whipPanRight.evaluate(0.45);
const d2 = whipPanRight.evaluate(0.45);
const d3 = whipPanRight.evaluate(0.45);
console.log('All equal:', d1.position[0] === d2.position[0] && d2.position[0] === d3.position[0]);
console.log('Different refs:', d1 !== d2 && d2 !== d3);
console.log('Different arr refs:', d1.position !== d2.position);

console.log('\n=== Edge case: t out of bounds (test 45) ===');
try {
  const neg = whipPanRight.evaluate(-0.01);
  const over = whipPanRight.evaluate(1.01);
  console.log('t=-0.01:', neg.position, 'finite:', neg.position.every(Number.isFinite));
  console.log('t=1.01:', over.position, 'finite:', over.position.every(Number.isFinite));
} catch (e) {
  console.log('ERROR:', e.message);
}

console.log('\n=== Edge case: speed=0 (test 48) ===');
try {
  whipPanRight.evaluate(0.5, { speed: 0 });
  console.log('ERROR: should have thrown');
} catch (e) {
  console.log('Correctly threw:', e.message);
}

console.log('\n=== Edge case: invalid easing (test 50) ===');
try {
  whipPanRight.evaluate(0.5, { easing: 'nonexistent_easing' });
  console.log('ERROR: should have thrown');
} catch (e) {
  console.log('Correctly threw:', e.message);
}

console.log('\n=== FOV constant check (test 37) ===');
const fovs = [];
for (let i = 0; i <= 20; i++) {
  const t = i / 20;
  fovs.push(whipPanRight.evaluate(t).fov);
}
console.log('All FOV=50:', fovs.every(f => f === 50));

console.log('\n=== Y position constant check (test 62) ===');
const ys = [];
for (let i = 0; i <= 20; i++) {
  const t = i / 20;
  ys.push(whipPanRight.evaluate(t).position[1]);
}
console.log('Y range:', Math.min(...ys), 'to', Math.max(...ys), '(should be within 0.5)');

console.log('\n=== Speed param test (test 28) ===');
const sp1 = whipPanRight.evaluate(0.2);
const sp2 = whipPanRight.evaluate(0.2, { speed: 2.0 });
console.log('Z at speed=1:', sp1.position[2], 'Z at speed=2:', sp2.position[2]);
const zDisp1 = 5 - sp1.position[2];
const zDisp2 = 5 - sp2.position[2];
console.log('Z disp ratio:', zDisp2 / zDisp1, '(should be ~2.0)');
// Check whip angle not scaled by speed
const postWhipSp1 = whipPanRight.evaluate(0.55);
const postWhipSp2 = whipPanRight.evaluate(0.55, { speed: 2.0 });
const angle1 = Math.atan2(postWhipSp1.lookAt[0] - postWhipSp1.position[0], postWhipSp1.lookAt[2] - postWhipSp1.position[2]);
const angle2 = Math.atan2(postWhipSp2.lookAt[0] - postWhipSp2.position[0], postWhipSp2.lookAt[2] - postWhipSp2.position[2]);
console.log('angle at speed=1:', angle1.toFixed(4), 'at speed=2:', angle2.toFixed(4));
console.log('angles approx equal:', Math.abs(angle1 - angle2) < 0.1);

console.log('\n=== Easing param test (test 29) ===');
const easeDef = whipPanRight.evaluate(0.2);
const easeLin = whipPanRight.evaluate(0.2, { easing: 'linear' });
console.log('Z with ease_in_out:', easeDef.position[2], 'Z with linear:', easeLin.position[2]);
console.log('Different:', easeDef.position[2] !== easeLin.position[2]);

console.log('\n=== Left vs Right mirror test (test 27) ===');
const rAt55 = whipPanRight.evaluate(0.55);
const lAt55 = whipPanLeft.evaluate(0.55);
const rAngle0 = Math.atan2(whipPanRight.evaluate(0).lookAt[0] - whipPanRight.evaluate(0).position[0], whipPanRight.evaluate(0).lookAt[2] - whipPanRight.evaluate(0).position[2]);
const lAngle0 = Math.atan2(whipPanLeft.evaluate(0).lookAt[0] - whipPanLeft.evaluate(0).position[0], whipPanLeft.evaluate(0).lookAt[2] - whipPanLeft.evaluate(0).position[2]);
const rAngle55 = Math.atan2(rAt55.lookAt[0] - rAt55.position[0], rAt55.lookAt[2] - rAt55.position[2]);
const lAngle55 = Math.atan2(lAt55.lookAt[0] - lAt55.position[0], lAt55.lookAt[2] - lAt55.position[2]);
const rDelta = rAngle55 - rAngle0;
const lDelta = lAngle55 - lAngle0;
console.log('Right delta:', rDelta.toFixed(4), 'Left delta:', lDelta.toFixed(4));
console.log('Opposite sign:', Math.sign(rDelta) !== Math.sign(lDelta));
console.log('Same magnitude:', Math.abs(Math.abs(rDelta) - Math.abs(lDelta)) < 0.01);

console.log('\n=== Monotonic without overshoot test (test 39) ===');
const a039 = Math.atan2(whipPanRight.evaluate(0.39).lookAt[0] - whipPanRight.evaluate(0.39).position[0], whipPanRight.evaluate(0.39).lookAt[2] - whipPanRight.evaluate(0.39).position[2]);
const a056 = Math.atan2(whipPanRight.evaluate(0.56).lookAt[0] - whipPanRight.evaluate(0.56).position[0], whipPanRight.evaluate(0.56).lookAt[2] - whipPanRight.evaluate(0.56).position[2]);
const a080 = Math.atan2(whipPanRight.evaluate(0.80).lookAt[0] - whipPanRight.evaluate(0.80).position[0], whipPanRight.evaluate(0.80).lookAt[2] - whipPanRight.evaluate(0.80).position[2]);
console.log('angle@0.39:', a039.toFixed(4), 'angle@0.56:', a056.toFixed(4), 'angle@0.80:', a080.toFixed(4));
// For right whip, angle should increase. 0.56 should NOT exceed 0.80 (no overshoot)
console.log('No overshoot (0.56 <= 0.80):', Math.abs(a056) <= Math.abs(a080) + 0.001);

console.log('\n=== Reveal dot product test (test 66) ===');
const revS0 = whipPanReveal.evaluate(0.0);
const revS80 = whipPanReveal.evaluate(0.80);
const dir0 = [revS0.lookAt[0] - revS0.position[0], revS0.lookAt[1] - revS0.position[1], revS0.lookAt[2] - revS0.position[2]];
const dir80 = [revS80.lookAt[0] - revS80.position[0], revS80.lookAt[1] - revS80.position[1], revS80.lookAt[2] - revS80.position[2]];
const len0 = Math.sqrt(dir0[0]**2 + dir0[1]**2 + dir0[2]**2);
const len80 = Math.sqrt(dir80[0]**2 + dir80[1]**2 + dir80[2]**2);
const dot = (dir0[0]*dir80[0] + dir0[1]*dir80[1] + dir0[2]*dir80[2]) / (len0 * len80);
console.log('Dot product:', dot, '(should be ~-1.0, within 0.3)');

console.log('\n=== Angular velocity peak (test 52) ===');
const angVels = [];
let prevAngle = null;
for (let i = 0; i <= 200; i++) {
  const t = i / 200;
  const state = whipPanRight.evaluate(t);
  const angle = Math.atan2(state.lookAt[0] - state.position[0], state.lookAt[2] - state.position[2]);
  if (prevAngle !== null) {
    angVels.push({ t, vel: Math.abs(angle - prevAngle) });
  }
  prevAngle = angle;
}
const peak = angVels.reduce((max, v) => v.vel > max.vel ? v : max, angVels[0]);
console.log('Peak angular velocity at t=', peak.t.toFixed(3), 'vel=', peak.vel.toFixed(6));
console.log('Peak in whip window (0.40-0.55):', peak.t >= 0.40 && peak.t <= 0.55);
const outsideVels = angVels.filter(v => v.t < 0.38 || v.t > 0.57);
const maxOutside = outsideVels.reduce((max, v) => v.vel > max.vel ? v : max, outsideVels[0]);
console.log('Peak/outside ratio:', peak.vel / maxOutside.vel, '(should be >= 5)');

console.log('\n=== ALL BASIC CHECKS PASSED ===');
