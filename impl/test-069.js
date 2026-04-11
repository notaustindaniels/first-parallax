const { stageGeometry } = require('./dist/scenes/geometries/stage.js');
const { slowPushForward, slowPullBack } = require('./dist/camera/presets/push_pull.js');
const { runEdgeRevealHarness } = require('./dist/validation/edge-reveal-harness.js');

const config = {
  geometryRegistry: { stage: stageGeometry },
  cameraRegistry: { slow_push_forward: slowPushForward },
  aspectRatios: [16/9],
  speeds: [1.0],
  sampleCount: 100,
};

const report = runEdgeRevealHarness(config);
const pair = report.pairs['stage::slow_push_forward'];
if (!pair) {
  console.log('No pair found!');
  console.log('Keys:', Object.keys(report.pairs));
  process.exit(1);
}
for (const r of pair.results) {
  console.log('pass:', r.pass, 'failures:', r.failures.length);
  for (const f of r.failures) {
    console.log('  FAIL:', f.slotName, f.failedCheck, f.message);
    console.log('  currentSize:', f.currentSize, 'recommended:', f.recommendedSize);
  }
  if (r.samplingReport) {
    for (const p of r.samplingReport.planes) {
      if (!p.skipped) {
        console.log('  plane:', p.slotName, 'safe:', p.safe, 'worstMargin:', p.worstCheck ? p.worstCheck.worstMargin.toFixed(2) : 'N/A');
      }
    }
  }
}
