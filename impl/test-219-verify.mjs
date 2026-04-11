/**
 * OBJ-219: Comprehensive verification for tests 1-24 (assets, manifest, schema, OnerManager).
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);

const FIXTURE_DIR = 'test/fixtures/oner-219';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    console.error(`  FAIL: ${message}`);
    failed++;
    return false;
  }
  console.log(`  PASS: ${message}`);
  passed++;
  return true;
}

function assertApprox(a, b, tolerance, message) {
  return assert(Math.abs(a - b) <= tolerance, `${message} (${a} ~= ${b})`);
}

// ============================================================
// TEST 1: Verify all test assets exist
// ============================================================
console.log('\n=== TEST 1: Test assets ===');
const expectedFiles = [
  'forest_pano.png', 'meadow_tree_line_pano.png', 'rock_cliff_pano.png',
  'forest_floor_leaves.png', 'grass_floor.png', 'rocky_ground.png',
  'pine_tree.png', 'fern.png', 'fallen_log.png', 'wildflower.png',
  'boulder.png', 'rock_pillar.png', 'moss_patch.png',
  'ambient_45s.mp3'
];
for (const f of expectedFiles) {
  const fp = path.join(FIXTURE_DIR, f);
  const exists = fs.existsSync(fp);
  const size = exists ? fs.statSync(fp).size : 0;
  assert(exists && size > 0, `${f} exists and non-zero (${size} bytes)`);
}

// ============================================================
// TEST 2: Verify manifest structure
// ============================================================
console.log('\n=== TEST 2: Manifest structure ===');
const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, 'manifest.json'), 'utf-8'));
assert(manifest.version === '3.0', 'version is 3.0');
assert(manifest.composition.mode === 'oner', 'composition.mode is oner');
assert(manifest.composition.width === 1920, 'composition.width is 1920');
assert(manifest.composition.height === 1080, 'composition.height is 1080');
assert(manifest.composition.fps === 30, 'composition.fps is 30');
assert(manifest.oner !== undefined, 'oner block exists');
assert(manifest.oner.backdropRadius === 30, 'oner.backdropRadius is 30');
assert(manifest.oner.transitionDuration === 3.0, 'oner.transitionDuration is 3.0');
assert(manifest.oner.physicsProfile === 'fpv_cinematic', 'oner.physicsProfile is fpv_cinematic');
assert(manifest.oner.compositeCamera.segments.length === 3, '3 compositeCamera segments');
const seg0 = manifest.oner.compositeCamera.segments[0];
const seg1 = manifest.oner.compositeCamera.segments[1];
const seg2 = manifest.oner.compositeCamera.segments[2];
assert(seg0.path === 'slow_push_forward' && seg0.startT === 0 && seg0.endT === 0.25, 'segment 0 correct');
assert(seg1.path === 'orbit' && seg1.startT === 0.20 && seg1.endT === 0.55, 'segment 1 correct');
assert(seg2.path === 'slow_push_forward' && seg2.startT === 0.50 && seg2.endT === 1.0, 'segment 2 correct');
assert(manifest.oner.regions.length === 3, '3 regions');
const r0 = manifest.oner.regions[0];
const r1 = manifest.oner.regions[1];
const r2 = manifest.oner.regions[2];
assert(r0.id === 'dense_forest' && r0.startT === 0 && r0.endT === 0.40, 'region 0 correct');
assert(r1.id === 'open_clearing' && r1.startT === 0.27 && r1.endT === 0.70, 'region 1 correct');
assert(r2.id === 'cave_approach' && r2.startT === 0.55 && r2.endT === 1.0, 'region 2 correct');
for (const r of [r0, r1, r2]) {
  assert(r.panoramaTexture, `region ${r.id} has panoramaTexture`);
  assert(r.fogConfig, `region ${r.id} has fogConfig`);
  assert(r.poolObjects, `region ${r.id} has poolObjects`);
  assert(r.floorTexture, `region ${r.id} has floorTexture`);
}
assert(manifest.scenes && manifest.scenes.length >= 1, 'scenes array has at least one scene');
assert(manifest.scenes[0].geometry === 'cylindrical_backdrop', 'scene uses cylindrical_backdrop geometry');
assert(manifest.composition.audio.src.includes('ambient_45s.mp3'), 'audio src points to 45s MP3');

// ============================================================
// TEST 3: Manifest passes structural Zod validation
// ============================================================
console.log('\n=== TEST 3: parseManifest ===');
const { parseManifest } = await import('./dist/manifest/loader.js');
const parseResult = parseManifest(manifest);
assert(parseResult.success === true, 'parseManifest succeeds');
if (parseResult.success) {
  assert(parseResult.manifest.composition.mode === 'oner', 'parsed manifest has mode=oner');
  assert(parseResult.manifest.oner !== undefined, 'parsed manifest has oner block');
  assert(parseResult.manifest.oner.backdropRadius === 30, 'parsed oner has backdropRadius=30');
  assert(parseResult.manifest.oner.transitionDuration === 3.0, 'parsed oner has transitionDuration=3.0');
  assert(parseResult.manifest.oner.physicsProfile === 'fpv_cinematic', 'parsed oner has physicsProfile=fpv_cinematic');
  assert(parseResult.manifest.oner.compositeCamera !== undefined, 'parsed oner has compositeCamera');
  assert(parseResult.manifest.oner.regions !== undefined, 'parsed oner has regions');
} else {
  console.error('  Parse errors:', JSON.stringify(parseResult.errors, null, 2));
}

// ============================================================
// TEST 4: Oner schema validates compositeCamera segments
// ============================================================
console.log('\n=== TEST 4: compositeCamera segments ===');
if (parseResult.success) {
  const oner = parseResult.manifest.oner;
  const segs = oner.compositeCamera.segments;
  assert(segs.length === 3, 'parsed segments length is 3');
  assert(segs[0].path === 'slow_push_forward' && segs[0].startT === 0 && segs[0].endT === 0.25, 'parsed seg 0');
  assert(segs[1].path === 'orbit' && segs[1].startT === 0.20 && segs[1].endT === 0.55, 'parsed seg 1');
  assert(segs[1].pathConfig && segs[1].pathConfig.centerPoint, 'seg 1 has pathConfig.centerPoint');
  assert(segs[1].pathConfig && segs[1].pathConfig.radius === 10, 'seg 1 has pathConfig.radius=10');
  assert(segs[1].pathConfig && segs[1].pathConfig.endAngle === 4.71, 'seg 1 has pathConfig.endAngle=4.71');
  assert(segs[1].pathConfig && segs[1].pathConfig.direction === 'ccw', 'seg 1 has pathConfig.direction=ccw');
  assert(segs[2].path === 'slow_push_forward' && segs[2].startT === 0.50 && segs[2].endT === 1.0, 'parsed seg 2');
}

// ============================================================
// TEST 5: Oner schema validates all three regions
// ============================================================
console.log('\n=== TEST 5: regions validation ===');
if (parseResult.success) {
  const regions = parseResult.manifest.oner.regions;
  assert(regions[0].id === 'dense_forest' && regions[0].startT === 0 && regions[0].endT === 0.40, 'region 0');
  assert(regions[0].panoramaTexture.includes('forest_pano.png'), 'region 0 panorama');
  assert(regions[0].fogConfig.color === '#1a3a0a' && regions[0].fogConfig.near === 10 && regions[0].fogConfig.far === 35, 'region 0 fog');
  assert(regions[0].poolObjects.length === 3, 'region 0 has 3 pool objects');
  assert(regions[0].poolObjects[0].count === 12, 'pine_tree count=12');
  assert(regions[0].poolObjects[1].count === 8, 'fern count=8');
  assert(regions[0].poolObjects[2].count === 3, 'fallen_log count=3');
  assert(regions[1].id === 'open_clearing' && regions[1].startT === 0.27 && regions[1].endT === 0.70, 'region 1');
  assert(regions[1].fogConfig.color === '#8a8a3a' && regions[1].fogConfig.near === 5 && regions[1].fogConfig.far === 25, 'region 1 fog');
  assert(regions[2].id === 'cave_approach' && regions[2].startT === 0.55 && regions[2].endT === 1.0, 'region 2');
  assert(regions[2].fogConfig.color === '#0a0a0f' && regions[2].fogConfig.near === 8 && regions[2].fogConfig.far === 25, 'region 2 fog');
}

// ============================================================
// TEST 7: Rejects oner with missing compositeCamera
// ============================================================
console.log('\n=== TEST 7: missing compositeCamera ===');
const noCC = JSON.parse(JSON.stringify(manifest));
delete noCC.oner.compositeCamera;
const noCCResult = parseManifest(noCC);
assert(noCCResult.success === false, 'rejects manifest without compositeCamera');

// ============================================================
// TEST 8: Rejects oner with empty regions
// ============================================================
console.log('\n=== TEST 8: empty regions ===');
const emptyRegions = JSON.parse(JSON.stringify(manifest));
emptyRegions.oner.regions = [];
const emptyRegResult = parseManifest(emptyRegions);
assert(emptyRegResult.success === false, 'rejects manifest with empty regions');

// ============================================================
// TEST 9: Rejects region where endT <= startT
// ============================================================
console.log('\n=== TEST 9: endT <= startT ===');
const badRegion = JSON.parse(JSON.stringify(manifest));
badRegion.oner.regions[0].startT = 0.5;
badRegion.oner.regions[0].endT = 0.3;
const badRegResult = parseManifest(badRegion);
assert(badRegResult.success === false, 'rejects region with endT <= startT');

// ============================================================
// TEST 10: Rejects region with invalid fog color
// ============================================================
console.log('\n=== TEST 10: invalid fog color ===');
const badFog = JSON.parse(JSON.stringify(manifest));
badFog.oner.regions[0].fogConfig.color = 'green';
const badFogResult = parseManifest(badFog);
assert(badFogResult.success === false, 'rejects region with fog color=green');

// ============================================================
// TEST 11: Rejects segment where endT <= startT
// ============================================================
console.log('\n=== TEST 11: segment endT <= startT ===');
const badSeg = JSON.parse(JSON.stringify(manifest));
badSeg.oner.compositeCamera.segments[0].startT = 0.5;
badSeg.oner.compositeCamera.segments[0].endT = 0.2;
const badSegResult = parseManifest(badSeg);
assert(badSegResult.success === false, 'rejects segment with endT <= startT');

// ============================================================
// TEST 84: poolObjects count > 50 rejected
// ============================================================
console.log('\n=== TEST 84: pool count > 50 rejected ===');
const tooManyPool = JSON.parse(JSON.stringify(manifest));
tooManyPool.oner.regions[0].poolObjects[0].count = 100;
const tooManyResult = parseManifest(tooManyPool);
assert(tooManyResult.success === false, 'rejects pool object count=100 (max 50)');

// ============================================================
// TEST 91: Rejects negative backdropRadius
// ============================================================
console.log('\n=== TEST 91: negative backdropRadius ===');
const negRadius = JSON.parse(JSON.stringify(manifest));
negRadius.oner.backdropRadius = -5;
const negRadiusResult = parseManifest(negRadius);
assert(negRadiusResult.success === false, 'rejects negative backdropRadius');

// ============================================================
// TEST 92: Rejects negative transitionDuration
// ============================================================
console.log('\n=== TEST 92: negative transitionDuration ===');
const negDur = JSON.parse(JSON.stringify(manifest));
negDur.oner.transitionDuration = -1;
const negDurResult = parseManifest(negDur);
assert(negDurResult.success === false, 'rejects negative transitionDuration');

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
