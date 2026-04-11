import { runEdgeRevealHarness } from './dist/validation/edge-reveal-harness.js';
import { stageGeometry } from './dist/scenes/geometries/stage.js';
import { slowPushForward, slowPullBack } from './dist/camera/presets/push_pull.js';

const report = runEdgeRevealHarness({
  geometryRegistry: { stage: stageGeometry },
  cameraRegistry: { slow_push_forward: slowPushForward },
  aspectRatios: [16/9],
  speeds: [1.0],
  sampleCount: 100,
});

const pair = report.pairs['stage::slow_push_forward'];
const result = pair.results[0];

// Check samplingReport planes
console.log('=== samplingReport.planes ===');
for (const plane of result.samplingReport.planes) {
  console.log('Plane:', plane.slotName, 'safe:', plane.safe, 'skipped:', plane.skipped);
  if (plane.worstCheck) {
    console.log('  worstMargin:', plane.worstCheck.worstMargin, 'distanceToPlane:', plane.worstCheck.distanceToPlane);
  }
}

console.log('\n=== failures ===');
for (const f of result.failures) {
  console.log('  slot:', f.slotName, 'cameraPassesThrough:', f.cameraPassesThrough, 'failedCheck:', f.failedCheck, 'worstMargin:', f.worstMargin);
}

console.log('\n=== skippedSlots ===');
for (const s of result.skippedSlots) {
  console.log('  slot:', s.slotName, 'reason:', s.reason);
}

console.log('\n=== Test 51 checks ===');
// Step 7: sky, backdrop, midground safe=true in samplingReport
const skyPlane = result.samplingReport.planes.find(p => p.slotName === 'sky');
const backdropPlane = result.samplingReport.planes.find(p => p.slotName === 'backdrop');
const midgroundPlane = result.samplingReport.planes.find(p => p.slotName === 'midground');
const subjectPlane = result.samplingReport.planes.find(p => p.slotName === 'subject');
const nearFgPlane = result.samplingReport.planes.find(p => p.slotName === 'near_fg');

console.log('sky safe:', skyPlane?.safe);
console.log('backdrop safe:', backdropPlane?.safe);
console.log('midground safe:', midgroundPlane?.safe);

// Step 8: subject safe=false with negative worstMargin
console.log('subject safe:', subjectPlane?.safe, 'worstMargin:', subjectPlane?.worstCheck?.worstMargin);

// Step 9: near_fg safe=false with cameraPassesThrough=true
console.log('near_fg safe:', nearFgPlane?.safe, 'worstMargin:', nearFgPlane?.worstCheck?.worstMargin);
console.log('near_fg distanceToPlane:', nearFgPlane?.worstCheck?.distanceToPlane);

// Check if near_fg has cameraPassesThrough in failures
const nearFgFailure = result.failures.find(f => f.slotName === 'near_fg');
console.log('near_fg failure cameraPassesThrough:', nearFgFailure?.cameraPassesThrough);
