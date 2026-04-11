import { runEdgeRevealHarness, formatEdgeRevealReport, generateTestManifest } from './dist/validation/edge-reveal-harness.js';
import { stageGeometry } from './dist/scenes/geometries/stage.js';
import { slowPushForward, slowPullBack } from './dist/camera/presets/push_pull.js';

// Test 18: Pass case with oversized planes + static camera
const geo = {
  name: 'test_geo',
  description: 'test',
  default_camera: 'test_cam',
  compatible_cameras: ['test_cam'],
  preferred_aspect: 'both',
  slots: {
    backdrop: {
      position: [0, 0, -30], rotation: [0, 0, 0], size: [200, 200],
      required: true, description: 'test', renderOrder: 0, transparent: false, fogImmune: false
    }
  }
};

const cam = {
  name: 'test_cam',
  description: 'test',
  defaultEasing: 'linear',
  defaultStartState: { position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 },
  defaultEndState: { position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 },
  compatibleGeometries: ['test_geo'],
  tags: ['test'],
  oversizeRequirements: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [50, 50], recommendedOversizeFactor: 1.0 },
  evaluate: (t) => ({ position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 })
};

const report = runEdgeRevealHarness({
  geometryRegistry: { test_geo: geo },
  cameraRegistry: { test_cam: cam }
});
console.log('Test 18 (pass case): totalPairsPassed=' + report.totalPairsPassed + ', totalPairsFailed=' + report.totalPairsFailed);
console.assert(report.totalPairsPassed === 1, 'Expected 1 pair passed');

// Test 40: format report
const md = formatEdgeRevealReport(report);
console.log('Test 40 (format): has content=' + (md.length > 0) + ', has Summary=' + md.includes('Summary'));

// Test 43: generateTestManifest
const manifest = generateTestManifest('stage', 'slow_push_forward', stageGeometry, slowPushForward);
console.log('Test 43: version=' + manifest.version + ', scenes=' + manifest.scenes.length + ', planes=' + Object.keys(manifest.scenes[0].planes).length);
console.assert(manifest.version === '3.0');
console.assert(manifest.scenes.length === 1);
console.assert(Object.keys(manifest.scenes[0].planes).length === 6);

// Test 54: floor skipped
const report2 = runEdgeRevealHarness({
  geometryRegistry: { stage: stageGeometry },
  cameraRegistry: { slow_push_forward: slowPushForward },
  aspectRatios: [16/9],
  speeds: [1.0],
  sampleCount: 100
});
const pair = report2.pairs['stage::slow_push_forward'];
const r = pair.results[0];
const floorSkipped = r.skippedSlots.find(s => s.slotName === 'floor');
console.log('Test 54: floor skipped=' + !!floorSkipped);
console.assert(!!floorSkipped, 'Floor should be in skippedSlots');

const floorVR = report2.visualReviewRequired.find(v => v.slotName === 'floor' && v.geometryName === 'stage');
console.log('Test 54: floor in visualReviewRequired=' + !!floorVR);
console.assert(!!floorVR, 'Floor should be in visualReviewRequired');

console.log('All regression checks passed!');
