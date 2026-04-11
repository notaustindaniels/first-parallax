import { PhysicsCamera } from './dist/scenes/cameras/physics-camera.js';

// OBJ-200 regression: verify basic attractor behavior unchanged
const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
cam.reset([0, 0, 5], [0, 0, 0]);

// Step 30 frames toward attractor
for (let i = 0; i < 30; i++) {
  cam.step([0, 0, -10], [0, 0, -20], 1/30);
}
const state = cam.getState();

let ok = true;
if (isNaN(state.position[2])) { console.log('FAIL: NaN position'); ok = false; }
if (state.position[2] >= 5) { console.log('FAIL: no movement'); ok = false; }
if (state.frame !== 30) { console.log('FAIL: frame count'); ok = false; }

// Verify zero drag = no damping (OBJ-200 test scenario)
const cam2 = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0 });
cam2.reset([0, 0, 5], [0, 0, 0]);
cam2.step([0, 0, -10], [0, 0, -20], 1/30);
const s2 = cam2.getState();
if (isNaN(s2.position[2])) { console.log('FAIL: NaN with zero drag'); ok = false; }

// Verify backward compat: no springMode = original behavior
const cam3 = new PhysicsCamera({ mass: 1.0 });
const cfg = cam3.getConfig();
if (cfg.springMode !== undefined) { console.log('FAIL: springMode should be undefined by default'); ok = false; }

if (ok) console.log('OBJ-200 regression: PASS');
else console.log('OBJ-200 regression: FAIL');
