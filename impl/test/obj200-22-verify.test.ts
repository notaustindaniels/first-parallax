/**
 * OBJ-200 Test #22 Verification: Inverse-distance force
 * "Stronger pull when far, weaker when close"
 */

import { describe, it, expect } from 'vitest';
import { PhysicsCamera } from '../src/scenes/cameras/physics-camera';

describe('OBJ-200 Test #22: Inverse-Distance Force Ratio', () => {
  it('should have stronger acceleration when closer to attractor', () => {
    // Configuration
    const config = { mass: 1.0, attractorStrength: 300, drag: 0.0 };
    const dt = 1 / 30; // 1 frame at 30fps

    // Create two cameras
    const cam1 = new PhysicsCamera(config);
    const cam2 = new PhysicsCamera(config);

    // Reset positions
    const cam1Start: [number, number, number] = [0, 0, 0];
    const cam2Start: [number, number, number] = [0, 0, -18];
    const attractorPos: [number, number, number] = [0, 0, -20];
    const lookAtTarget: [number, number, number] = [0, 0, -25];

    cam1.reset(cam1Start, lookAtTarget);
    cam2.reset(cam2Start, lookAtTarget);

    // Verify initial distances
    const dist1 = Math.sqrt((cam1Start[0] - attractorPos[0])**2 +
                            (cam1Start[1] - attractorPos[1])**2 +
                            (cam1Start[2] - attractorPos[2])**2);
    const dist2 = Math.sqrt((cam2Start[0] - attractorPos[0])**2 +
                            (cam2Start[1] - attractorPos[1])**2 +
                            (cam2Start[2] - attractorPos[2])**2);

    expect(dist1).toBeCloseTo(20, 4);
    expect(dist2).toBeCloseTo(2, 4);

    // Run one step on each
    const state1 = cam1.step(attractorPos, lookAtTarget, dt);
    const state2 = cam2.step(attractorPos, lookAtTarget, dt);

    // Compute acceleration magnitude (velocity / dt, since starting velocity was [0,0,0])
    const vel1Mag = Math.sqrt(state1.velocity[0]**2 + state1.velocity[1]**2 + state1.velocity[2]**2);
    const accel1Mag = vel1Mag / dt;

    const vel2Mag = Math.sqrt(state2.velocity[0]**2 + state2.velocity[1]**2 + state2.velocity[2]**2);
    const accel2Mag = vel2Mag / dt;

    console.log(`\n=== OBJ-200 Test #22 Results ===`);
    console.log(`Configuration: mass=${config.mass}, attractorStrength=${config.attractorStrength}, drag=${config.drag}`);
    console.log(`Time step: dt=${dt.toFixed(6)} sec (1/30 fps)\n`);
    console.log(`Camera 1 (FAR):   distance=${dist1.toFixed(6)}, acceleration=${accel1Mag.toFixed(6)} units/sec²`);
    console.log(`Camera 2 (CLOSE): distance=${dist2.toFixed(6)}, acceleration=${accel2Mag.toFixed(6)} units/sec²`);
    console.log(`Acceleration ratio (cam2/cam1): ${(accel2Mag/accel1Mag).toFixed(4)}`);
    console.log(`Expected ratio (F=strength/d): ${(300/2) / (300/20)} = 10.0`);
    console.log(`Test requirement: cam2 acceleration >= cam1 × 10 (${(accel1Mag * 10).toFixed(6)})\n`);

    // Test condition: cam2's acceleration should be at least 10x cam1's
    expect(accel2Mag).toBeGreaterThanOrEqual(accel1Mag * 10);
  });
});
