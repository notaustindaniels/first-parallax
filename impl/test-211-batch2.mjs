// Test batch 2: Integration tests, registry, physics, and remaining functional tests
import { whipPanRight, whipPanLeft, whipPanReveal, createWhipPanPreset } from './dist/camera/presets/whip_pan.js';
import { initRegistries } from './dist/registry.js';
import { getCameraPath, getCameraPathsForGeometry } from './dist/camera/registry.js';
import { toCameraState } from './dist/camera/types.js';
import { PhysicsCamera } from './dist/scenes/cameras/physics-camera.js';
import { getPhysicsProfile } from './dist/scenes/cameras/physics-profiles.js';

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL: ${name}: ${e.message}`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }

console.log('=== Registry Integration (tests 8, 68, 69) ===');
const bundle = initRegistries();
const cameraReg = bundle.cameraRegistry;

test('Test 8: whip_pan_right in registry', () => {
  assert(cameraReg['whip_pan_right'], 'whip_pan_right not found');
  assert(cameraReg['whip_pan_left'], 'whip_pan_left not found');
  assert(cameraReg['whip_pan_reveal'], 'whip_pan_reveal not found');
});

test('Test 69: getCameraPath lookup', () => {
  const r = getCameraPath(cameraReg, 'whip_pan_right');
  assert(r.name === 'whip_pan_right', 'wrong name');
  const l = getCameraPath(cameraReg, 'whip_pan_left');
  assert(l.name === 'whip_pan_left', 'wrong name');
  const rv = getCameraPath(cameraReg, 'whip_pan_reveal');
  assert(rv.name === 'whip_pan_reveal', 'wrong name');
});

test('Test 68: getCameraPathsForGeometry includes whip presets for stage', () => {
  const stagePresets = getCameraPathsForGeometry(cameraReg, 'stage');
  const names = stagePresets.map(p => p.name);
  assert(names.includes('whip_pan_right'), 'whip_pan_right not in stage');
  assert(names.includes('whip_pan_left'), 'whip_pan_left not in stage');
  assert(names.includes('whip_pan_reveal'), 'whip_pan_reveal not in stage');
});

test('Test 68: getCameraPathsForGeometry includes whip presets for tunnel', () => {
  const tunnelPresets = getCameraPathsForGeometry(cameraReg, 'tunnel');
  const names = tunnelPresets.map(p => p.name);
  assert(names.includes('whip_pan_right'), 'whip_pan_right not in tunnel');
  assert(names.includes('whip_pan_left'), 'whip_pan_left not in tunnel');
  assert(names.includes('whip_pan_reveal'), 'whip_pan_reveal not in tunnel');
});

console.log('\n=== toCameraState (test 70) ===');
test('Test 70: toCameraState works with whip pan output', () => {
  const frameState = whipPanRight.evaluate(0.5);
  const fullState = toCameraState(frameState, 1920/1080);
  assert(fullState.position === frameState.position, 'position mismatch');
  assert(fullState.lookAt === frameState.lookAt, 'lookAt mismatch');
  assert(fullState.fov === frameState.fov, 'fov mismatch');
  assert(fullState.aspectRatio === 1920/1080, 'aspectRatio wrong');
  assert(typeof fullState.near === 'number', 'near missing');
  assert(typeof fullState.far === 'number', 'far missing');
});

console.log('\n=== Geometry compatibility (test 60) ===');
test('Test 60: stage lists whip presets', () => {
  const geoReg = bundle.geometryRegistry;
  const stage = geoReg['stage'];
  assert(stage, 'stage not found');
  assert(stage.compatible_cameras.includes('whip_pan_right'), 'stage missing whip_pan_right');
  assert(stage.compatible_cameras.includes('whip_pan_left'), 'stage missing whip_pan_left');
  assert(stage.compatible_cameras.includes('whip_pan_reveal'), 'stage missing whip_pan_reveal');
});

test('Test 60: tunnel lists whip presets', () => {
  const geoReg = bundle.geometryRegistry;
  const tunnel = geoReg['tunnel'];
  assert(tunnel, 'tunnel not found');
  assert(tunnel.compatible_cameras.includes('whip_pan_right'), 'tunnel missing whip_pan_right');
  assert(tunnel.compatible_cameras.includes('whip_pan_left'), 'tunnel missing whip_pan_left');
  assert(tunnel.compatible_cameras.includes('whip_pan_reveal'), 'tunnel missing whip_pan_reveal');
});

test('Test 60: cylindrical_backdrop lists whip presets', () => {
  const geoReg = bundle.geometryRegistry;
  const cyl = geoReg['cylindrical_backdrop'];
  assert(cyl, 'cylindrical_backdrop not found');
  assert(cyl.compatible_cameras.includes('whip_pan_right'), 'cyl missing whip_pan_right');
  assert(cyl.compatible_cameras.includes('whip_pan_left'), 'cyl missing whip_pan_left');
  assert(cyl.compatible_cameras.includes('whip_pan_reveal'), 'cyl missing whip_pan_reveal');
});

console.log('\n=== Physics Camera Integration (test 38 - drone_whip overshoot) ===');
test('Test 38: drone_whip produces overshoot past whipAngle', () => {
  const profile = getPhysicsProfile('drone_whip');
  const physCam = new PhysicsCamera(profile);
  const startState = whipPanRight.evaluate(0);
  physCam.reset(startState.position, startState.lookAt);

  const totalFrames = 150;
  let maxAngle = -Infinity;
  const targetAngle = Math.atan2(
    whipPanRight.evaluate(1).lookAt[0] - whipPanRight.evaluate(1).position[0],
    whipPanRight.evaluate(1).lookAt[2] - whipPanRight.evaluate(1).position[2]
  );

  for (let i = 0; i < totalFrames; i++) {
    const t = i / totalFrames;
    const state = whipPanRight.evaluate(t);
    const physState = physCam.step(state.position, state.lookAt, 1/30);
    const angle = Math.atan2(
      physState.lookAt[0] - physState.position[0],
      physState.lookAt[2] - physState.position[2]
    );
    if (angle < maxAngle || maxAngle === -Infinity) maxAngle = angle;
    // Actually for rightward whip, angles decrease from PI to PI/2
    // So "overshoot" means going BELOW PI/2 (toward 0 or negative)
  }

  // For rightward rotation (angle decreasing from PI to PI/2),
  // overshoot = angle goes below targetAngle (PI/2)
  // maxAngle tracks the minimum angle reached
  console.log(`  targetAngle: ${targetAngle.toFixed(4)}, minAngle reached: ${maxAngle.toFixed(4)}`);
  // The physics camera with underdamped spring should overshoot past PI/2
  assert(maxAngle < targetAngle, `Expected overshoot: minAngle ${maxAngle} should be < target ${targetAngle}`);
});

console.log('\n=== Physics Camera Integration (test 40 - fpv_cinematic no overshoot) ===');
test('Test 40: fpv_cinematic (critically-damped) minimal overshoot', () => {
  const profile = getPhysicsProfile('fpv_cinematic');
  const physCam = new PhysicsCamera(profile);
  const startState = whipPanRight.evaluate(0);
  physCam.reset(startState.position, startState.lookAt);

  const totalFrames = 150;
  let minAngle = Infinity;
  const targetAngle = Math.atan2(
    whipPanRight.evaluate(1).lookAt[0] - whipPanRight.evaluate(1).position[0],
    whipPanRight.evaluate(1).lookAt[2] - whipPanRight.evaluate(1).position[2]
  );

  for (let i = 0; i < totalFrames; i++) {
    const t = i / totalFrames;
    const state = whipPanRight.evaluate(t);
    const physState = physCam.step(state.position, state.lookAt, 1/30);
    const angle = Math.atan2(
      physState.lookAt[0] - physState.position[0],
      physState.lookAt[2] - physState.position[2]
    );
    minAngle = Math.min(minAngle, angle);
  }

  console.log(`  targetAngle: ${targetAngle.toFixed(4)}, minAngle: ${minAngle.toFixed(4)}`);
  // Critically-damped should NOT significantly overshoot
  const overshoot = targetAngle - minAngle;
  console.log(`  overshoot: ${overshoot.toFixed(4)} (should be small)`);
  assert(overshoot < 0.5, `Overshoot ${overshoot} too large for critically-damped`);
});

console.log('\n=== Physics Camera Integration (test 54 - convergence after 300 frames) ===');
test('Test 54: Physics camera converges to target after 300 frames', () => {
  const profile = getPhysicsProfile('drone_whip');
  const physCam = new PhysicsCamera(profile);
  const startState = whipPanRight.evaluate(0);
  physCam.reset(startState.position, startState.lookAt);

  const totalFrames = 300;
  let lastState;
  for (let i = 0; i < totalFrames; i++) {
    const t = Math.min(i / 150, 1); // clamp to 1 after 150 frames
    const state = whipPanRight.evaluate(t);
    lastState = physCam.step(state.position, state.lookAt, 1/30);
  }

  const targetState = whipPanRight.evaluate(1);
  const physAngle = Math.atan2(
    lastState.lookAt[0] - lastState.position[0],
    lastState.lookAt[2] - lastState.position[2]
  );
  const targetAngle = Math.atan2(
    targetState.lookAt[0] - targetState.position[0],
    targetState.lookAt[2] - targetState.position[2]
  );
  const diff = Math.abs(physAngle - targetAngle);
  console.log(`  physAngle: ${physAngle.toFixed(4)}, targetAngle: ${targetAngle.toFixed(4)}, diff: ${diff.toFixed(4)}`);
  assert(diff < 0.1, `Angular diff ${diff} too large, expected < 0.1`);
});

console.log('\n=== Physics Camera (test 73 - three-phase motion) ===');
test('Test 73: three phases with drone_whip', () => {
  const profile = getPhysicsProfile('drone_whip');
  const physCam = new PhysicsCamera(profile);
  const startState = whipPanRight.evaluate(0);
  physCam.reset(startState.position, startState.lookAt);

  const states = [];
  const totalFrames = 300;
  for (let i = 0; i < totalFrames; i++) {
    const t = Math.min(i / 150, 1);
    const presetState = whipPanRight.evaluate(t);
    const physState = physCam.step(presetState.position, presetState.lookAt, 1/30);
    states.push({
      frame: i,
      z: physState.position[2],
      angle: Math.atan2(
        physState.lookAt[0] - physState.position[0],
        physState.lookAt[2] - physState.position[2]
      )
    });
  }

  // Phase 1 (frames 0-59): Z decreasing
  assert(states[59].z < states[0].z, 'Phase 1: Z not decreasing');

  // Phase 2 (frames 60-120): angle changes dramatically
  const preWhipAngle = states[59].angle;
  const duringWhipAngles = states.slice(60, 121).map(s => s.angle);
  const maxDeviation = Math.max(...duringWhipAngles.map(a => Math.abs(a - preWhipAngle)));
  console.log(`  Phase 2 max deviation: ${maxDeviation.toFixed(4)}`);
  assert(maxDeviation > 0.5, 'Phase 2: not enough angle change');

  // Phase 3 (frames 200-299): converged
  const targetAngle = Math.atan2(
    whipPanRight.evaluate(1).lookAt[0] - whipPanRight.evaluate(1).position[0],
    whipPanRight.evaluate(1).lookAt[2] - whipPanRight.evaluate(1).position[2]
  );
  const lateAngles = states.slice(200, 300).map(s => s.angle);
  const lateMaxDiff = Math.max(...lateAngles.map(a => Math.abs(a - targetAngle)));
  console.log(`  Phase 3 max diff from target: ${lateMaxDiff.toFixed(4)}`);
  assert(lateMaxDiff < 0.15, `Phase 3: not converged (diff ${lateMaxDiff})`);

  // Find overshoot
  const allAngles = states.map(s => s.angle);
  // For rightward rotation, angle goes from PI toward PI/2
  // Overshoot means going below PI/2
  const minAngle = Math.min(...allAngles);
  const overshoot = targetAngle - minAngle;
  console.log(`  Overshoot magnitude: ${overshoot.toFixed(4)}`);
  assert(overshoot >= 0.1, `Overshoot ${overshoot} too small for drone_whip`);
});

console.log('\n=== Manifest Schema (test 41) ===');
test('Test 41: manifest validates with whip_pan_right', () => {
  const mReg = bundle.manifestRegistry;
  // Check that the registry knows about whip_pan_right
  assert(mReg.getCamera('whip_pan_right'), 'whip_pan_right not in manifest registry');
});

console.log('\n=== Comprehensive end-to-end (test 71) ===');
test('Test 71: 150-frame three-phase motion', () => {
  const frames = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    const state = whipPanRight.evaluate(t);
    const angle = Math.atan2(state.lookAt[0] - state.position[0], state.lookAt[2] - state.position[2]);
    frames.push({ i, t, state, angle });
  }

  // Phase 1 (frames 0-59): lookAt angles approximately equal to initial
  const initAngle = frames[0].angle;
  const phase1Angles = frames.slice(0, 60).map(f => f.angle);
  const phase1MaxDiff = Math.max(...phase1Angles.map(a => Math.abs(a - initAngle)));
  console.log(`  Phase 1 max angle diff: ${phase1MaxDiff.toFixed(6)}`);
  assert(phase1MaxDiff < 0.05, `Phase 1 angle drift: ${phase1MaxDiff}`);

  // Phase 1: Z decreasing
  assert(frames[59].state.position[2] < frames[0].state.position[2], 'Phase 1: Z not decreasing');

  // Phase 2 (frames 60-82): rapid rotation
  const phase2Angles = frames.slice(60, 83).map(f => f.angle);
  const phase2TotalChange = Math.abs(phase2Angles[phase2Angles.length-1] - phase2Angles[0]);
  console.log(`  Phase 2 total angle change: ${phase2TotalChange.toFixed(4)} (expected ~PI/2 = ${(Math.PI/2).toFixed(4)})`);
  assert(Math.abs(phase2TotalChange - Math.PI/2) < 0.3, `Phase 2 rotation wrong: ${phase2TotalChange}`);

  // Phase 3 (frames 83-149): settled
  const phase3Angles = frames.slice(83).map(f => f.angle);
  const phase3Mean = phase3Angles.reduce((s, a) => s + a, 0) / phase3Angles.length;
  const phase3Variance = phase3Angles.reduce((s, a) => s + (a - phase3Mean) ** 2, 0) / phase3Angles.length;
  console.log(`  Phase 3 angle variance: ${phase3Variance.toFixed(6)} (should be < 0.02)`);
  assert(phase3Variance < 0.02, `Phase 3 not settled: variance ${phase3Variance}`);

  // No NaN/Infinity
  const allFinite = frames.every(f =>
    f.state.position.every(Number.isFinite) &&
    f.state.lookAt.every(Number.isFinite) &&
    Number.isFinite(f.state.fov)
  );
  assert(allFinite, 'Some frame has non-finite values');

  // Z at frame 149 more negative than frame 0
  assert(frames[149].state.position[2] < frames[0].state.position[2], 'No forward progress');
});

console.log('\n=== Comprehensive end-to-end (test 72 - reveal) ===');
test('Test 72: 150-frame reveal', () => {
  const frames = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 149;
    const state = whipPanReveal.evaluate(t);
    const angle = Math.atan2(state.lookAt[0] - state.position[0], state.lookAt[2] - state.position[2]);
    frames.push({ i, t, state, angle });
  }

  // 180-degree rotation
  let angleDiff = Math.abs(frames[149].angle - frames[0].angle);
  if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;
  console.log(`  Total angle change: ${angleDiff.toFixed(4)} (expected ~PI = ${Math.PI.toFixed(4)})`);
  assert(Math.abs(angleDiff - Math.PI) < 0.3, `Wrong total rotation: ${angleDiff}`);

  // Position approximately constant
  const posRange = [
    Math.max(...frames.map(f => f.state.position[0])) - Math.min(...frames.map(f => f.state.position[0])),
    Math.max(...frames.map(f => f.state.position[1])) - Math.min(...frames.map(f => f.state.position[1])),
    Math.max(...frames.map(f => f.state.position[2])) - Math.min(...frames.map(f => f.state.position[2])),
  ];
  console.log(`  Position range: ${posRange.map(v => v.toFixed(4))}`);
  assert(posRange.every(r => r < 0.01), `Position not static: ${posRange}`);

  // Max angular velocity in whip window
  let maxVel = 0, maxVelT = 0;
  for (let i = 1; i < frames.length; i++) {
    const vel = Math.abs(frames[i].angle - frames[i-1].angle);
    if (vel > maxVel) { maxVel = vel; maxVelT = frames[i].t; }
  }
  console.log(`  Max angular velocity at t=${maxVelT.toFixed(3)} (should be in [0.4, 0.55])`);
  assert(maxVelT >= 0.39 && maxVelT <= 0.56, `Peak velocity at wrong time: ${maxVelT}`);

  // Smoothness: no jumps > PI/10
  for (let i = 1; i < frames.length; i++) {
    const jump = Math.abs(frames[i].angle - frames[i-1].angle);
    assert(jump < Math.PI / 10, `Jump too large at frame ${i}: ${jump}`);
  }
});

console.log('\n=== createWhipPanPreset factory (test 58) ===');
test('Test 58: factory creates custom preset', () => {
  const custom = createWhipPanPreset(
    {
      whipAngle: Math.PI / 3,
      whipDirection: 'right',
      whipStartT: 0.5,
      whipDuration: 0.1,
      settleTime: 0.15,
      baseMovement: 'static',
    },
    'custom_whip',
    'Custom whip for test'
  );
  assert(custom.name === 'custom_whip', 'wrong name');
  assert(typeof custom.evaluate === 'function', 'no evaluate');
  assert(custom.defaultStartState, 'no startState');
  assert(custom.defaultEndState, 'no endState');
  assert(custom.compatibleGeometries.length > 0, 'no geometries');
  assert(custom.tags.includes('whip'), 'missing whip tag');

  // Verify it works
  const s = custom.evaluate(0.5);
  assert(s.position.every(Number.isFinite), 'non-finite position');
  assert(s.lookAt.every(Number.isFinite), 'non-finite lookAt');
});

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
