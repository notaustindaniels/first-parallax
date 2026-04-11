import { PhysicsCamera } from "../src/scenes/cameras/physics-camera";

interface TestResult {
  testId: string;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

/**
 * Test #17: lookAtSmoothing causes gradual orientation change (8 steps)
 */
function test17() {
  const cam = new PhysicsCamera({ lookAtSmoothing: 0.05 });
  cam.reset([0, 0, 0], [0, 0, -10]);

  // Step 1 with lookAt target [10,0,-10]
  const state1 = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
  const lookAtX1 = state1.lookAt[0];
  const condition1 = lookAtX1 < 5;

  // Run 30 more steps same target
  let state31 = state1;
  for (let i = 0; i < 30; i++) {
    state31 = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
  }
  const lookAtX31 = state31.lookAt[0];
  const condition2 = lookAtX31 > 0 && lookAtX31 < 10;

  // Run 60 more steps (91 total)
  let state91 = state31;
  for (let i = 0; i < 60; i++) {
    state91 = cam.step([0, 0, 0], [10, 0, -10], 1 / 30);
  }
  const lookAtX91 = state91.lookAt[0];
  const condition3 = Math.abs(lookAtX91 - 10) <= 1.0;

  const passed = condition1 && condition2 && condition3;
  results.push({
    testId: "17",
    name: "lookAtSmoothing causes gradual orientation change (8 steps)",
    passed,
    details: `
  Step 1: lookAt[0] = ${lookAtX1.toFixed(6)} (should be < 5: ${condition1})
  Step 31: lookAt[0] = ${lookAtX31.toFixed(6)} (should be > 0 and < 10: ${condition2})
  Step 91: lookAt[0] = ${lookAtX91.toFixed(6)} (should be within 1.0 of 10: ${condition3}, distance from 10 = ${Math.abs(lookAtX91 - 10).toFixed(6)})`,
  });
}

/**
 * Test #25: Attractor at same position — no division by zero
 */
function test25() {
  const cam = new PhysicsCamera({});
  cam.reset([0, 0, 0], [0, 0, -1]);

  // Step with attractor at [0,0,0] (same as camera)
  const state = cam.step([0, 0, 0], [0, 0, -1], 1 / 30);

  const hasNaN = isNaN(state.position[0]) || isNaN(state.position[1]) || isNaN(state.position[2]) ||
                 isNaN(state.velocity[0]) || isNaN(state.velocity[1]) || isNaN(state.velocity[2]);
  const hasInfinity = !isFinite(state.position[0]) || !isFinite(state.position[1]) || !isFinite(state.position[2]) ||
                      !isFinite(state.velocity[0]) || !isFinite(state.velocity[1]) || !isFinite(state.velocity[2]);

  const positionOk = state.position[0] === 0 && state.position[1] === 0 && state.position[2] === 0;
  const velocityOk = state.velocity[0] === 0 && state.velocity[1] === 0 && state.velocity[2] === 0;

  const passed = !hasNaN && !hasInfinity && positionOk && velocityOk;

  results.push({
    testId: "25",
    name: "Attractor at same position — no division by zero",
    passed,
    details: `
  No NaN: ${!hasNaN}
  No Infinity: ${!hasInfinity}
  Position: [${state.position[0].toFixed(6)}, ${state.position[1].toFixed(6)}, ${state.position[2].toFixed(6)}] (expected [0, 0, 0]: ${positionOk})
  Velocity: [${state.velocity[0].toFixed(6)}, ${state.velocity[1].toFixed(6)}, ${state.velocity[2].toFixed(6)}] (expected [0, 0, 0]: ${velocityOk})`,
  });
}

/**
 * Test #16: Overshoot on 90° corner
 */
function test16() {
  const cam = new PhysicsCamera({ mass: 2.0, attractorStrength: 300, drag: 0.1 });
  cam.reset([0, 0, 0], [0, 0, 0]);

  const dt = 1 / 30;
  let state = cam.getState();

  let minZ = state.position[2];
  let minZFrame = 0;

  // Frames 0-59: attractor from [0,0,0] to [0,0,-20] linearly
  for (let frame = 0; frame < 60; frame++) {
    const t = frame / 60;
    const attractorPos: [number, number, number] = [0, 0, -20 * t];
    state = cam.step(attractorPos, attractorPos, dt);
    if (state.position[2] < minZ) {
      minZ = state.position[2];
      minZFrame = frame;
    }
  }

  // Frames 60-119: attractor from [0,0,-20] to [20,0,-20] linearly (turn along X)
  let overshotPastCorner = false;
  for (let frame = 60; frame < 120; frame++) {
    const frameInPhase = frame - 60;
    const t = frameInPhase / 60;
    const attractorPos: [number, number, number] = [20 * t, 0, -20];
    state = cam.step(attractorPos, attractorPos, dt);

    // Check frames 60-90 for Z < -20 (overshoot)
    if (frameInPhase <= 30 && state.position[2] < -20) {
      overshotPastCorner = true;
    }

    if (state.position[2] < minZ) {
      minZ = state.position[2];
      minZFrame = frame;
    }
  }

  const passed = overshotPastCorner;

  results.push({
    testId: "16",
    name: "Overshoot on 90° corner",
    passed,
    details: `
  Minimum Z reached: ${minZ.toFixed(6)} at frame ${minZFrame}
  Overshoot past corner (Z < -20 in frames 60-90): ${overshotPastCorner}
  Final position after 120 frames: [${state.position[0].toFixed(6)}, ${state.position[1].toFixed(6)}, ${state.position[2].toFixed(6)}]`,
  });
}

// Run all tests
console.log("Running PhysicsCamera verification tests...\n");
test17();
test25();
test16();

// Print results
console.log("=".repeat(80));
console.log("TEST RESULTS");
console.log("=".repeat(80));

results.forEach((result) => {
  const status = result.passed ? "✓ PASS" : "✗ FAIL";
  console.log(`\n[Test #${result.testId}] ${status}: ${result.name}`);
  console.log(result.details);
});

console.log("\n" + "=".repeat(80));
const passCount = results.filter((r) => r.passed).length;
const totalCount = results.length;
console.log(`Summary: ${passCount}/${totalCount} tests passed`);
console.log("=".repeat(80));

process.exit(results.every((r) => r.passed) ? 0 : 1);
