// Test batch 3: Fix and re-run specific failing tests
import { whipPanRight, whipPanLeft, whipPanReveal, createWhipPanPreset } from './dist/camera/presets/whip_pan.js';
import { initRegistries } from './dist/registry.js';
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

console.log('=== Test 41: manifest schema accepts whip_pan_right ===');
test('Test 41', () => {
  const bundle = initRegistries();
  const mReg = bundle.manifestRegistry;
  // The manifest registry has cameras as a Map
  assert(mReg.cameras.has('whip_pan_right'), 'whip_pan_right not in manifest camera registry');
  assert(mReg.cameras.has('whip_pan_left'), 'whip_pan_left not in manifest camera registry');
  assert(mReg.cameras.has('whip_pan_reveal'), 'whip_pan_reveal not in manifest camera registry');
});

console.log('\n=== Test 42: manifest schema with physics block ===');
test('Test 42', () => {
  const bundle = initRegistries();
  const mReg = bundle.manifestRegistry;
  const cam = mReg.cameras.get('whip_pan_right');
  assert(cam, 'whip_pan_right not found');
  assert(cam.name === 'whip_pan_right', 'wrong name');
  // The compatible geometries should include stage
  assert(cam.compatibleGeometries.includes('stage'), 'not compatible with stage');
});

console.log('\n=== Test 73 deep dive: physics camera + whip_pan_right ===');
// Let me trace the physics simulation in detail
test('Test 73: three-phase with drone_whip (detailed)', () => {
  const profile = getPhysicsProfile('drone_whip');
  const physCam = new PhysicsCamera(profile);
  const startState = whipPanRight.evaluate(0);
  physCam.reset(startState.position, startState.lookAt);

  const totalFrames = 300;
  const states = [];

  for (let i = 0; i < totalFrames; i++) {
    const t = Math.min(i / 150, 1);
    const presetState = whipPanRight.evaluate(t);
    const physState = physCam.step(presetState.position, presetState.lookAt, 1/30);

    const physAngle = Math.atan2(
      physState.lookAt[0] - physState.position[0],
      physState.lookAt[2] - physState.position[2]
    );
    const presetAngle = Math.atan2(
      presetState.lookAt[0] - presetState.position[0],
      presetState.lookAt[2] - presetState.position[2]
    );

    states.push({ frame: i, t, physAngle, presetAngle, physZ: physState.position[2], presetZ: presetState.position[2] });
  }

  // Phase 1 (frames 0-59): Z decreasing
  assert(states[59].physZ < states[0].physZ, 'Phase 1: Z not decreasing');
  console.log(`    Phase 1: Z went from ${states[0].physZ.toFixed(3)} to ${states[59].physZ.toFixed(3)}`);

  // Phase 2 (frames 60-120): angle changes dramatically
  const preWhipAngle = states[59].physAngle;
  const duringWhipAngles = states.slice(60, 121);
  const maxDeviation = Math.max(...duringWhipAngles.map(s => Math.abs(s.physAngle - preWhipAngle)));
  console.log(`    Phase 2: max angle deviation from pre-whip: ${maxDeviation.toFixed(4)}`);

  // Find the frame of maximum overshoot (physics angle vs preset's target)
  const targetAngle = states[149].presetAngle; // PI/2 for right whip
  console.log(`    Target angle (PI/2): ${targetAngle.toFixed(4)}`);

  // For right whip: angle decreases from PI to PI/2
  // Overshoot = angle goes below PI/2
  let minAngle = Infinity;
  let minAngleFrame = 0;
  for (const s of states) {
    if (s.physAngle < minAngle) {
      minAngle = s.physAngle;
      minAngleFrame = s.frame;
    }
  }
  const overshoot = targetAngle - minAngle;
  console.log(`    Min physics angle: ${minAngle.toFixed(4)} at frame ${minAngleFrame}`);
  console.log(`    Overshoot: ${overshoot.toFixed(4)} (need >= 0.1)`);

  // Also check: what's the max angle deviation from preset at each frame?
  let maxPresetDev = 0;
  let maxPresetDevFrame = 0;
  for (const s of states) {
    const dev = Math.abs(s.physAngle - s.presetAngle);
    if (dev > maxPresetDev) {
      maxPresetDev = dev;
      maxPresetDevFrame = s.frame;
    }
  }
  console.log(`    Max deviation from preset: ${maxPresetDev.toFixed(4)} at frame ${maxPresetDevFrame}`);

  // Phase 3 check (frames 200-299): converged
  const lateAngles = states.slice(200, 300);
  const lateMaxDiff = Math.max(...lateAngles.map(s => Math.abs(s.physAngle - targetAngle)));
  console.log(`    Phase 3 max diff from target: ${lateMaxDiff.toFixed(4)}`);
  assert(lateMaxDiff < 0.15, `Phase 3: not converged (diff ${lateMaxDiff})`);

  // Print some key frames for debugging
  console.log('    Key frames:');
  for (const f of [0, 30, 59, 60, 70, 80, 82, 90, 100, 120, 149, 200, 250, 299]) {
    if (f < states.length) {
      const s = states[f];
      console.log(`      frame ${f}: physAngle=${s.physAngle.toFixed(4)} presetAngle=${s.presetAngle.toFixed(4)} physZ=${s.physZ.toFixed(3)} presetZ=${s.presetZ.toFixed(3)}`);
    }
  }
});

console.log('\n=== Test 27: Left vs Right mirror (with wrapping) ===');
test('Test 27: angular deltas opposite', () => {
  const rAt0 = whipPanRight.evaluate(0);
  const lAt0 = whipPanLeft.evaluate(0);
  const rAt55 = whipPanRight.evaluate(0.55);
  const lAt55 = whipPanLeft.evaluate(0.55);

  const rAngle0 = Math.atan2(rAt0.lookAt[0] - rAt0.position[0], rAt0.lookAt[2] - rAt0.position[2]);
  const lAngle0 = Math.atan2(lAt0.lookAt[0] - lAt0.position[0], lAt0.lookAt[2] - lAt0.position[2]);
  const rAngle55 = Math.atan2(rAt55.lookAt[0] - rAt55.position[0], rAt55.lookAt[2] - rAt55.position[2]);
  const lAngle55 = Math.atan2(lAt55.lookAt[0] - lAt55.position[0], lAt55.lookAt[2] - lAt55.position[2]);

  let rDelta = rAngle55 - rAngle0;
  let lDelta = lAngle55 - lAngle0;

  // Normalize to [-PI, PI]
  while (rDelta > Math.PI) rDelta -= 2 * Math.PI;
  while (rDelta < -Math.PI) rDelta += 2 * Math.PI;
  while (lDelta > Math.PI) lDelta -= 2 * Math.PI;
  while (lDelta < -Math.PI) lDelta += 2 * Math.PI;

  console.log(`    Right delta (wrapped): ${rDelta.toFixed(4)}`);
  console.log(`    Left delta (wrapped): ${lDelta.toFixed(4)}`);
  console.log(`    Magnitudes: ${Math.abs(rDelta).toFixed(4)} vs ${Math.abs(lDelta).toFixed(4)}`);
  console.log(`    Signs: ${Math.sign(rDelta)} vs ${Math.sign(lDelta)}`);

  assert(Math.sign(rDelta) !== Math.sign(lDelta), 'Deltas should have opposite signs');
  assert(Math.abs(Math.abs(rDelta) - Math.abs(lDelta)) < 0.1, 'Magnitudes should be similar');
});

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
