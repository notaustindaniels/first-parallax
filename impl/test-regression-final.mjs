import { runEdgeRevealHarness, formatEdgeRevealReport, generateTestManifest } from './dist/validation/edge-reveal-harness.js';
import { stageGeometry } from './dist/scenes/geometries/stage.js';
import { slowPushForward, slowPullBack } from './dist/camera/presets/push_pull.js';
import { ManifestSchema } from './dist/manifest/schema.js';

let passed = 0;
let failed = 0;

function check(desc, condition) {
  if (condition) { passed++; }
  else { failed++; console.log('FAIL:', desc); }
}

// Test 5: speeds containing 0 throws RangeError
try {
  runEdgeRevealHarness({ geometryRegistry: { stage: stageGeometry }, cameraRegistry: { slow_push_forward: slowPushForward }, speeds: [0] });
  check('Test 5: should throw', false);
} catch (e) {
  check('Test 5: RangeError', e instanceof RangeError);
}

// Test 10: Empty geometry registry
const r10 = runEdgeRevealHarness({ geometryRegistry: {}, cameraRegistry: { slow_push_forward: slowPushForward } });
check('Test 10: 0 pairs', r10.totalPairsTested === 0);

// Test 18: Pass case
const geoPass = {
  name: 'test_pass', description: 'test', default_camera: 'cam_static',
  compatible_cameras: ['cam_static'], preferred_aspect: 'both',
  slots: { backdrop: { position: [0, 0, -30], rotation: [0, 0, 0], size: [200, 200], required: true, description: 'bg', renderOrder: 0, transparent: false, fogImmune: false } }
};
const camStatic = {
  name: 'cam_static', description: 'test', defaultEasing: 'linear', tags: ['test'],
  compatibleGeometries: ['test_pass'],
  defaultStartState: { position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 },
  defaultEndState: { position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 },
  oversizeRequirements: { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [50, 50], recommendedOversizeFactor: 1.0 },
  evaluate: () => ({ position: [0, 0, 5], lookAt: [0, 0, -30], fov: 50 }),
};
const r18 = runEdgeRevealHarness({ geometryRegistry: { test_pass: geoPass }, cameraRegistry: { cam_static: camStatic } });
check('Test 18: all pass', r18.totalPairsPassed === 1 && r18.totalPairsFailed === 0);

// Test 43: generateTestManifest structure
const m43 = generateTestManifest('stage', 'slow_push_forward', stageGeometry, slowPushForward);
check('Test 43: version', m43.version === '3.0');
check('Test 43: scenes', m43.scenes.length === 1);
check('Test 43: geometry', m43.scenes[0].geometry === 'stage');

// Test 50: schema validation
const parsed = ManifestSchema.safeParse(m43);
check('Test 50: schema valid', parsed.success);

// Test 40: formatEdgeRevealReport
const report = runEdgeRevealHarness({
  geometryRegistry: { stage: stageGeometry },
  cameraRegistry: { slow_push_forward: slowPushForward },
});
const md = formatEdgeRevealReport(report);
check('Test 40: non-empty', md.length > 0);
check('Test 40: timestamp', md.includes(report.timestamp));

console.log(`\nRegression check: ${passed}/${passed + failed} passed`);
if (failed > 0) process.exit(1);
