import { runEdgeRevealHarness } from './dist/validation/edge-reveal-harness.js';
import { stageGeometry } from './dist/scenes/geometries/stage.js';
import { slowPushForward, slowPullBack } from './dist/camera/presets/push_pull.js';

// Test 52: stage + slowPullBack at 16:9
console.log('=== Test 52: stage + slow_pull_back, 16:9 ===');
const report52 = runEdgeRevealHarness({
  geometryRegistry: { stage: stageGeometry },
  cameraRegistry: { slow_pull_back: slowPullBack },
  aspectRatios: [16/9],
  speeds: [1.0],
  sampleCount: 100,
});

const pair52 = report52.pairs['stage::slow_pull_back'];
const result52 = pair52.results[0];

for (const plane of result52.samplingReport.planes) {
  if (!plane.skipped) {
    console.log(plane.slotName, 'safe:', plane.safe, 'worstMargin:', plane.worstCheck?.worstMargin);
  }
}
const nearFg52 = result52.failures.find(f => f.slotName === 'near_fg');
console.log('near_fg failure cameraPassesThrough:', nearFg52?.cameraPassesThrough);
const subject52 = result52.failures.find(f => f.slotName === 'subject');
console.log('subject failure worstMargin:', subject52?.worstMargin);

// Test 53: stage + slowPushForward at 9:16
console.log('\n=== Test 53: stage + slow_push_forward, 9:16 ===');
const report53 = runEdgeRevealHarness({
  geometryRegistry: { stage: stageGeometry },
  cameraRegistry: { slow_push_forward: slowPushForward },
  aspectRatios: [9/16],
  speeds: [1.0],
  sampleCount: 100,
});

const pair53 = report53.pairs['stage::slow_push_forward'];
const result53 = pair53.results[0];

for (const plane of result53.samplingReport.planes) {
  if (!plane.skipped) {
    console.log(plane.slotName, 'safe:', plane.safe, 'worstMargin:', plane.worstCheck?.worstMargin);
  }
}
const nearFg53 = result53.failures.find(f => f.slotName === 'near_fg');
console.log('near_fg failure cameraPassesThrough:', nearFg53?.cameraPassesThrough);
const subject53 = result53.samplingReport.planes.find(p => p.slotName === 'subject');
console.log('subject safe:', subject53?.safe, '(should be true in portrait)');
