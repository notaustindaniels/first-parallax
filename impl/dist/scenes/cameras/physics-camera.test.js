/**
 * OBJ-200: Physics Camera Unit Tests
 * Tests the PhysicsCamera class for correctness, edge cases, and determinism.
 */
import { PhysicsCamera } from './physics-camera.js';
function vecLength(v) {
    return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}
function vecDist(a, b) {
    return vecLength([a[0] - b[0], a[1] - b[1], a[2] - b[2]]);
}
function assert(cond, msg) {
    if (!cond)
        throw new Error(`FAIL: ${msg}`);
}
function assertNoNaN(state, label) {
    for (const v of [state.position, state.velocity, state.lookAt, state.attractorPosition]) {
        for (const c of v) {
            if (!Number.isFinite(c))
                throw new Error(`FAIL: NaN/Infinity in ${label}: ${JSON.stringify(state)}`);
        }
    }
}
// Test 2: Export and instantiation
function test2() {
    const cam = new PhysicsCamera({});
    assert(cam instanceof PhysicsCamera, 'PhysicsCamera should be a class');
    console.log('Test 2 PASS');
}
// Test 5: Constructor defaults
function test5() {
    const cam = new PhysicsCamera({});
    const cfg = cam.getConfig();
    assert(cfg.mass === 1.0, `mass default: ${cfg.mass}`);
    assert(cfg.attractorStrength === 300, `attractorStrength default: ${cfg.attractorStrength}`);
    assert(cfg.drag === 0.15, `drag default: ${cfg.drag}`);
    assert(cfg.lookAtSmoothing === 0.08, `lookAtSmoothing default: ${cfg.lookAtSmoothing}`);
    assert(cfg.maxSpeed === 50, `maxSpeed default: ${cfg.maxSpeed}`);
    assert(cfg.attractorLeadTime === 0.05, `attractorLeadTime default: ${cfg.attractorLeadTime}`);
    console.log('Test 5 PASS');
}
// Test 6: Partial config merge
function test6() {
    const cam = new PhysicsCamera({ mass: 2.5, drag: 0.3 });
    const cfg = cam.getConfig();
    assert(cfg.mass === 2.5, 'mass override');
    assert(cfg.drag === 0.3, 'drag override');
    assert(cfg.attractorStrength === 300, 'attractorStrength default preserved');
    assert(cfg.lookAtSmoothing === 0.08, 'lookAtSmoothing default preserved');
    assert(cfg.maxSpeed === 50, 'maxSpeed default preserved');
    assert(cfg.attractorLeadTime === 0.05, 'attractorLeadTime default preserved');
    console.log('Test 6 PASS');
}
// Test 7: Full config
function test7() {
    const cam = new PhysicsCamera({ mass: 1.2, attractorStrength: 350, drag: 0.12, lookAtSmoothing: 0.06, maxSpeed: 40, attractorLeadTime: 0.1 });
    const cfg = cam.getConfig();
    assert(cfg.mass === 1.2, 'mass');
    assert(cfg.attractorStrength === 350, 'attractorStrength');
    assert(cfg.drag === 0.12, 'drag');
    assert(cfg.lookAtSmoothing === 0.06, 'lookAtSmoothing');
    assert(cfg.maxSpeed === 40, 'maxSpeed');
    assert(cfg.attractorLeadTime === 0.1, 'attractorLeadTime');
    console.log('Test 7 PASS');
}
// Test 8: reset() sets position and zeroes velocity
function test8() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 5], [0, 0, -30]);
    const s = cam.getState();
    assert(s.position[0] === 0 && s.position[1] === 0 && s.position[2] === 5, `position: ${s.position}`);
    assert(s.velocity[0] === 0 && s.velocity[1] === 0 && s.velocity[2] === 0, `velocity: ${s.velocity}`);
    assert(s.lookAt[0] === 0 && s.lookAt[1] === 0 && s.lookAt[2] === -30, `lookAt: ${s.lookAt}`);
    console.log('Test 8 PASS');
}
// Test 9: reset() clears previous state
function test9() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 5], [0, 0, -30]);
    for (let i = 0; i < 30; i++)
        cam.step([0, 0, -20], [0, 0, -30], 1 / 30);
    const mid = cam.getState();
    assert(vecLength(mid.velocity) > 0, 'velocity should be non-zero after stepping');
    cam.reset([10, 5, 0], [0, 0, 0]);
    const s = cam.getState();
    assert(s.position[0] === 10 && s.position[1] === 5 && s.position[2] === 0, `position after reset: ${s.position}`);
    assert(s.velocity[0] === 0 && s.velocity[1] === 0 && s.velocity[2] === 0, `velocity after reset: ${s.velocity}`);
    assert(s.lookAt[0] === 0 && s.lookAt[1] === 0 && s.lookAt[2] === 0, `lookAt after reset: ${s.lookAt}`);
    console.log('Test 9 PASS');
}
// Test 10: step() returns state with all fields
function test10() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 5], [0, 0, 0]);
    const s = cam.step([0, 0, -10], [0, 0, -30], 1 / 30);
    assert(Array.isArray(s.position) && s.position.length === 3, 'position');
    assert(Array.isArray(s.velocity) && s.velocity.length === 3, 'velocity');
    assert(Array.isArray(s.lookAt) && s.lookAt.length === 3, 'lookAt');
    assert(Array.isArray(s.attractorPosition) && s.attractorPosition.length === 3, 'attractorPosition');
    assert(typeof s.frame === 'number', 'frame');
    s.position.forEach(v => assert(typeof v === 'number', 'position elem type'));
    s.velocity.forEach(v => assert(typeof v === 'number', 'velocity elem type'));
    s.lookAt.forEach(v => assert(typeof v === 'number', 'lookAt elem type'));
    s.attractorPosition.forEach(v => assert(typeof v === 'number', 'attractorPosition elem type'));
    console.log('Test 10 PASS');
}
// Test 11: step() moves camera toward attractor
function test11() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    const s = cam.step([0, 0, -10], [0, 0, -30], 1 / 30);
    assert(s.position[2] < 5, `Z should decrease: ${s.position[2]}`);
    assert(s.velocity[2] < 0, `vZ should be negative: ${s.velocity[2]}`);
    console.log('Test 11 PASS');
}
// Test 12: frame counter increments
function test12() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 5; i++)
        cam.step([0, 0, -10], [0, 0, -30], 1 / 30);
    assert(cam.getState().frame === 5, `frame: ${cam.getState().frame}`);
    console.log('Test 12 PASS');
}
// Test 13: getState() doesn't advance
function test13() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 10; i++)
        cam.step([0, 0, -10], [0, 0, -30], 1 / 30);
    const s1 = cam.getState();
    const s2 = cam.getState();
    assert(JSON.stringify(s1) === JSON.stringify(s2), 'getState should be idempotent');
    console.log('Test 13 PASS');
}
// Test 14: Convergence with zero drag (oscillation, min distance < 1)
function test14() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 500, drag: 0.0, maxSpeed: 100 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    let minDist = Infinity;
    for (let i = 0; i < 60; i++) {
        const s = cam.step([0, 0, -10], [0, 0, -10], 1 / 30);
        const d = vecDist(s.position, [0, 0, -10]);
        if (d < minDist)
            minDist = d;
    }
    assert(minDist < 1.0, `min distance should be < 1.0, got ${minDist}`);
    console.log('Test 14 PASS');
}
// Test 15: Constant speed tracking with moderate settings
function test15() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    const velocities = [];
    for (let i = 0; i < 120; i++) {
        const attractorZ = 5 - (40 * i / 120);
        const s = cam.step([0, 0, attractorZ], [0, 0, -30], 1 / 30);
        if (i >= 60 && i <= 90)
            velocities.push(s.velocity[2]);
    }
    const mean = velocities.reduce((a, b) => a + b, 0) / velocities.length;
    const variance = velocities.reduce((a, b) => a + (b - mean) ** 2, 0) / velocities.length;
    const stdDev = Math.sqrt(variance);
    const ratio = Math.abs(stdDev / mean);
    assert(ratio < 0.3, `velocity stdDev/mean ratio: ${ratio} (should be < 0.3)`);
    console.log('Test 15 PASS');
}
// Test 16: Overshoot on corner
function test16() {
    const cam = new PhysicsCamera({ mass: 2.0, attractorStrength: 300, drag: 0.1 });
    cam.reset([0, 0, 0], [0, 0, -1]);
    // Phase 1: move attractor along Z
    for (let i = 0; i < 60; i++) {
        const z = -20 * i / 59;
        cam.step([0, 0, z], [0, 0, -1], 1 / 30);
    }
    // Phase 2: change direction to X
    let overshot = false;
    for (let i = 0; i < 60; i++) {
        const x = 20 * i / 59;
        const s = cam.step([x, 0, -20], [0, 0, -1], 1 / 30);
        if (i < 30 && s.position[2] < -20)
            overshot = true;
    }
    assert(overshot, 'Camera should overshoot past z=-20 due to momentum');
    console.log('Test 16 PASS');
}
// Test 17: lookAtSmoothing gradual
function test17() {
    const cam = new PhysicsCamera({ lookAtSmoothing: 0.05 });
    cam.reset([0, 0, 0], [0, 0, -10]);
    let s = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
    assert(s.lookAt[0] < 5, `After 1 step, lookAt X should be much less than 10: ${s.lookAt[0]}`);
    for (let i = 0; i < 30; i++)
        s = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
    assert(s.lookAt[0] > 0 && s.lookAt[0] < 10, `After 31 steps, lookAt X: ${s.lookAt[0]}`);
    for (let i = 0; i < 60; i++)
        s = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
    assert(Math.abs(s.lookAt[0] - 10) < 1.0, `After 91 steps, lookAt X should be near 10: ${s.lookAt[0]}`);
    console.log('Test 17 PASS');
}
// Test 18: lookAtSmoothing=1.0 snaps
function test18() {
    const cam = new PhysicsCamera({ lookAtSmoothing: 1.0 });
    cam.reset([0, 0, 0], [0, 0, -10]);
    const s = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
    assert(Math.abs(s.lookAt[0] - 10) < 0.5, `lookAt X should snap to ~10: ${s.lookAt[0]}`);
    console.log('Test 18 PASS');
}
// Test 19: maxSpeed caps velocity
function test19() {
    const cam = new PhysicsCamera({ mass: 0.1, attractorStrength: 10000, drag: 0.0, maxSpeed: 5.0 });
    cam.reset([0, 0, 0], [0, 0, -1]);
    for (let i = 0; i < 30; i++) {
        const s = cam.step([0, 0, -100], [0, 0, -100], 1 / 30);
        const speed = vecLength(s.velocity);
        assert(speed <= 5.0 + 1e-10, `Speed ${speed} exceeds maxSpeed 5.0 at frame ${i}`);
    }
    console.log('Test 19 PASS');
}
// Test 20: Determinism
function test20() {
    function runSim() {
        const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
        cam.reset([0, 0, 5], [0, 0, -30]);
        const states = [];
        for (let i = 0; i < 90; i++) {
            const az = 5 + (-25 - 5) * i / 89;
            states.push(cam.step([0, 0, az], [0, 0, -30], 1 / 30));
        }
        return states;
    }
    const r1 = runSim();
    const r2 = runSim();
    for (let i = 0; i < 90; i++) {
        assert(JSON.stringify(r1[i]) === JSON.stringify(r2[i]), `Frame ${i} differs`);
    }
    console.log('Test 20 PASS');
}
// Test 21: attractorPosition matches target
function test21() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 5], [0, 0, 0]);
    const s = cam.step([3, 7, -15], [0, 0, -30], 1 / 30);
    assert(s.attractorPosition[0] === 3 && s.attractorPosition[1] === 7 && s.attractorPosition[2] === -15, `attractorPosition: ${s.attractorPosition}`);
    console.log('Test 21 PASS');
}
// Test 22: Inverse-square force
function test22() {
    const cfg = { mass: 1.0, attractorStrength: 300, drag: 0.0 };
    const cam1 = new PhysicsCamera(cfg);
    const cam2 = new PhysicsCamera(cfg);
    cam1.reset([0, 0, 0], [0, 0, -1]); // distance=20
    cam2.reset([0, 0, -18], [0, 0, -1]); // distance=2
    const s1 = cam1.step([0, 0, -20], [0, 0, -20], 1 / 30);
    const s2 = cam2.step([0, 0, -20], [0, 0, -20], 1 / 30);
    const acc1 = vecLength(s1.velocity) / (1 / 30);
    const acc2 = vecLength(s2.velocity) / (1 / 30);
    assert(acc2 >= acc1 * 10, `Close camera acc (${acc2}) should be >=10x far camera acc (${acc1})`);
    console.log('Test 22 PASS');
}
// Test 23: Drag opposes velocity
function test23() {
    const camHigh = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.5 });
    const camNone = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.0 });
    camHigh.reset([0, 0, 5], [0, 0, 0]);
    camNone.reset([0, 0, 5], [0, 0, 0]);
    let maxHigh = 0, maxNone = 0;
    for (let i = 0; i < 60; i++) {
        const sh = camHigh.step([0, 0, -10], [0, 0, -10], 1 / 30);
        const sn = camNone.step([0, 0, -10], [0, 0, -10], 1 / 30);
        maxHigh = Math.max(maxHigh, vecLength(sh.velocity));
        maxNone = Math.max(maxNone, vecLength(sn.velocity));
    }
    assert(maxHigh < maxNone, `High drag max vel (${maxHigh}) should be < zero drag (${maxNone})`);
    console.log('Test 23 PASS');
}
// Test 24: 3D force
function test24() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 0], [0, 0, -1]);
    let s;
    for (let i = 0; i < 60; i++)
        s = cam.step([10, 5, -20], [0, 0, -30], 1 / 30);
    s = cam.getState();
    assert(s.position[0] > 0, `X should be > 0: ${s.position[0]}`);
    assert(s.position[1] > 0, `Y should be > 0: ${s.position[1]}`);
    assert(s.position[2] < 0, `Z should be < 0: ${s.position[2]}`);
    console.log('Test 24 PASS');
}
// Test 25: Same position = no force, no NaN
function test25() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 0], [0, 0, -1]);
    const s = cam.step([0, 0, 0], [0, 0, -1], 1 / 30);
    assertNoNaN(s, 'same position');
    assert(s.position[0] === 0 && s.position[1] === 0 && s.position[2] === 0, `pos: ${s.position}`);
    assert(s.velocity[0] === 0 && s.velocity[1] === 0 && s.velocity[2] === 0, `vel: ${s.velocity}`);
    console.log('Test 25 PASS');
}
// Test 26: Very high mass
function test26() {
    const cam = new PhysicsCamera({ mass: 100, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 60; i++) {
        const s = cam.step([0, 0, -10], [0, 0, -10], 1 / 30);
        assertNoNaN(s, `high mass frame ${i}`);
    }
    const final = cam.getState();
    assert(final.position[2] > 4.0, `Z should barely move: ${final.position[2]}`);
    console.log('Test 26 PASS');
}
// Test 27: Very low mass
function test27() {
    const cam = new PhysicsCamera({ mass: 0.01, attractorStrength: 300, drag: 0.15, maxSpeed: 100 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 60; i++) {
        const s = cam.step([0, 0, -10], [0, 0, -10], 1 / 30);
        assertNoNaN(s, `low mass frame ${i}`);
    }
    const final = cam.getState();
    assert(final.position[2] < 4.0, `Camera should have moved significantly: Z=${final.position[2]}`);
    console.log('Test 27 PASS');
}
// Test 28: Zero drag oscillation
function test28() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.0, maxSpeed: 100 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    let crossings = 0;
    let prevSide = true; // position > -5
    for (let i = 0; i < 120; i++) {
        const s = cam.step([0, 0, -5], [0, 0, -5], 1 / 30);
        assertNoNaN(s, `oscillation frame ${i}`);
        const currentSide = s.position[2] > -5;
        if (currentSide !== prevSide) {
            crossings++;
            prevSide = currentSide;
        }
    }
    assert(crossings >= 2, `Should cross z=-5 at least twice, got ${crossings}`);
    console.log('Test 28 PASS');
}
// Test 29: Negative strength (repulsion)
function test29() {
    const cam = new PhysicsCamera({ attractorStrength: -300, drag: 0.15 });
    cam.reset([0, 0, 0], [0, 0, -1]);
    for (let i = 0; i < 30; i++) {
        const s = cam.step([0, 0, -10], [0, 0, -10], 1 / 30);
        assertNoNaN(s, `repulsion frame ${i}`);
    }
    assert(cam.getState().position[2] > 0, `Should move away: Z=${cam.getState().position[2]}`);
    console.log('Test 29 PASS');
}
// Test 30: Small dt stability
function test30() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 240; i++) {
        const az = 5 + (-10 - 5) * i / 239;
        const s = cam.step([0, 0, az], [0, 0, -10], 1 / 120);
        assertNoNaN(s, `small dt frame ${i}`);
    }
    const f = cam.getState();
    assert(f.position[2] > -20 && f.position[2] < 10, `Position reasonable: Z=${f.position[2]}`);
    console.log('Test 30 PASS');
}
// Test 31: Large dt stability
function test31() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15, maxSpeed: 50 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 30; i++) {
        const s = cam.step([0, 0, -10], [0, 0, -10], 0.1);
        assertNoNaN(s, `large dt frame ${i}`);
    }
    console.log('Test 31 PASS');
}
// Test 32: Far attractor
function test32() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 0], [0, 0, -1]);
    for (let i = 0; i < 10; i++) {
        const s = cam.step([0, 0, -10000], [0, 0, -10000], 1 / 30);
        assertNoNaN(s, `far attractor frame ${i}`);
    }
    assert(cam.getState().position[2] < 0, 'Should move toward attractor');
    console.log('Test 32 PASS');
}
// Test 33: Circular path
function test33() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.2 });
    cam.reset([0, 0, 0], [0, 0, -1]);
    for (let i = 0; i < 90; i++) {
        const angle = 2 * Math.PI * i / 90;
        const s = cam.step([5 * Math.cos(angle), 0, 5 * Math.sin(angle)], [0, 0, -1], 1 / 30);
        assertNoNaN(s, `circular frame ${i}`);
    }
    console.log('Test 33 PASS');
}
// Test 34: Higher drag = less overshoot
function test34() {
    function measureOvershoot(drag) {
        const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag });
        cam.reset([0, 0, 5], [0, 0, 0]);
        let maxOvershoot = 0;
        for (let i = 0; i < 90; i++) {
            const s = cam.step([0, 0, -5], [0, 0, -5], 1 / 30);
            const overshoot = -5 - s.position[2]; // how far past -5
            if (overshoot > maxOvershoot)
                maxOvershoot = overshoot;
        }
        return maxOvershoot;
    }
    const lowDragOvershoot = measureOvershoot(0.05);
    const highDragOvershoot = measureOvershoot(0.5);
    assert(highDragOvershoot < lowDragOvershoot, `High drag overshoot (${highDragOvershoot}) should be < low drag (${lowDragOvershoot})`);
    console.log('Test 34 PASS');
}
// Test 35: Heavy mass = more overshoot
function test35() {
    function measureOvershoot(mass) {
        const cam = new PhysicsCamera({ mass, attractorStrength: 300, drag: 0.1 });
        cam.reset([0, 0, 5], [0, 0, 0]);
        // Phase 1: attractor moves from 5 to -5
        for (let i = 0; i < 30; i++) {
            const az = 5 + (-5 - 5) * i / 29;
            cam.step([0, 0, az], [0, 0, -5], 1 / 30);
        }
        // Phase 2: attractor stops at -5
        let maxOvershoot = 0;
        for (let i = 0; i < 60; i++) {
            const s = cam.step([0, 0, -5], [0, 0, -5], 1 / 30);
            const overshoot = -5 - s.position[2];
            if (overshoot > maxOvershoot)
                maxOvershoot = overshoot;
        }
        return maxOvershoot;
    }
    const lightOvershoot = measureOvershoot(0.5);
    const heavyOvershoot = measureOvershoot(3.0);
    assert(heavyOvershoot > lightOvershoot, `Heavy overshoot (${heavyOvershoot}) should be > light (${lightOvershoot})`);
    console.log('Test 35 PASS');
}
// Test 43: frame=0 after reset
function test43() {
    const cam = new PhysicsCamera({});
    cam.reset([0, 0, 0], [0, 0, -1]);
    assert(cam.getState().frame === 0, `frame should be 0: ${cam.getState().frame}`);
    console.log('Test 43 PASS');
}
// Test 44: Convergence with drag
function test44() {
    const cam = new PhysicsCamera({ mass: 1.0, attractorStrength: 300, drag: 0.15 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 180; i++)
        cam.step([0, 0, -5], [0, 0, -5], 1 / 30);
    const s = cam.getState();
    const dist = vecDist(s.position, [0, 0, -5]);
    assert(dist < 0.5, `Distance to attractor should be < 0.5: ${dist}`);
    const speed = vecLength(s.velocity);
    assert(speed < 0.5, `Velocity should be < 0.5: ${speed}`);
    console.log('Test 44 PASS');
}
// Test 45: 1000 steps NaN-free
function test45() {
    const cam = new PhysicsCamera({ mass: 0.5, attractorStrength: 500, drag: 0.1, maxSpeed: 80 });
    cam.reset([0, 0, 5], [0, 0, 0]);
    for (let i = 0; i < 1000; i++) {
        const s = cam.step([10 * Math.sin(i * 0.1), 5 * Math.cos(i * 0.07), -10 - 20 * (i / 1000)], [0, 0, -20], 1 / 30);
        assertNoNaN(s, `frame ${i}`);
    }
    console.log('Test 45 PASS');
}
// Test 46: attractorLeadTime
function test46() {
    const cam1 = new PhysicsCamera({ attractorLeadTime: 0.1 });
    assert(cam1.getConfig().attractorLeadTime === 0.1, 'custom lead time');
    const cam2 = new PhysicsCamera({});
    assert(cam2.getConfig().attractorLeadTime === 0.05, 'default lead time');
    console.log('Test 46 PASS');
}
// Run all tests
const tests = [test2, test5, test6, test7, test8, test9, test10, test11, test12, test13, test14, test15, test16, test17, test18, test19, test20, test21, test22, test23, test24, test25, test26, test27, test28, test29, test30, test31, test32, test33, test34, test35, test43, test44, test45, test46];
let passed = 0;
for (const t of tests) {
    try {
        t();
        passed++;
    }
    catch (e) {
        console.error(e.message);
    }
}
console.log(`\n${passed}/${tests.length} tests passed`);
//# sourceMappingURL=physics-camera.test.js.map