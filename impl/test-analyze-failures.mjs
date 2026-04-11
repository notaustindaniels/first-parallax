import { stageGeometry } from './dist/scenes/geometries/stage.js';
import { slowPushForward, slowPullBack } from './dist/camera/presets/push_pull.js';
import { validateGeometryEdgeReveal } from './dist/spatial/edge-reveal.js';

console.log('=== Test 51: stage + slow_push_forward, 16:9, speed=1.0 ===');
const r1 = validateGeometryEdgeReveal(stageGeometry, slowPushForward, { speed: 1.0 }, 16/9, 100);
for (const p of r1.planes) {
  if (!p.skipped) {
    console.log(`  ${p.slotName}: safe=${p.safe}, worstMargin=${p.worstCheck?.worstMargin.toFixed(4)}, worstT=${p.worstCheck?.t.toFixed(4)}`);
  }
}

console.log('\n=== Test 52: stage + slow_pull_back, 16:9, speed=1.0 ===');
const r2 = validateGeometryEdgeReveal(stageGeometry, slowPullBack, { speed: 1.0 }, 16/9, 100);
for (const p of r2.planes) {
  if (!p.skipped) {
    console.log(`  ${p.slotName}: safe=${p.safe}, worstMargin=${p.worstCheck?.worstMargin.toFixed(4)}, worstT=${p.worstCheck?.t.toFixed(4)}`);
  }
}

console.log('\n=== Test 53: stage + slow_push_forward, 9:16, speed=1.0 ===');
const r3 = validateGeometryEdgeReveal(stageGeometry, slowPushForward, { speed: 1.0 }, 9/16, 100);
for (const p of r3.planes) {
  if (!p.skipped) {
    console.log(`  ${p.slotName}: safe=${p.safe}, worstMargin=${p.worstCheck?.worstMargin.toFixed(4)}, worstT=${p.worstCheck?.t.toFixed(4)}`);
  }
}

console.log('\n=== Analysis ===');
console.log('Test 51 failures: subject (too narrow at 16:9, margin=-2.29), near_fg (camera passes through z=-1)');
console.log('Test 52 failures: subject (too narrow at 16:9, camera retreats to z=5), near_fg (camera starts behind z=-1)');
console.log('Test 53 failures: near_fg only (subject passes in portrait because visible width is narrow)');

// Check which OBJ-018 tests constrain these values
console.log('\nOBJ-018 constraints preventing fix:');
console.log('  - Test 26: subject.size deep-equals [12, 12]');
console.log('  - Test 50: subject size is [12, 12]');
console.log('  - Test 71: subject width (12) < frustum visible width (~16.58) - EXPLICIT assertion');
console.log('  - Test 51: near_fg position is [0, 0, -1]');
console.log('\nOBJ-027 constraints preventing fix:');
console.log('  - AC-01: evaluate(0) returns position [0, 0, 5]');
console.log('  - AC-02: evaluate(1) returns position [0, 0, -3]');
console.log('  - D2: near_fg ending behind camera is "expected behavior"');
