/**
 * OBJ-219: Verification for tests 6, 12-24 (loadManifest with registry, OnerManager).
 */
import fs from 'fs';
import path from 'path';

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

const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, 'manifest.json'), 'utf-8'));

// ============================================================
// TEST 6: loadManifest with registry
// ============================================================
console.log('\n=== TEST 6: loadManifest with registry ===');
const { loadManifest } = await import('./dist/manifest/loader.js');
const { initRegistries } = await import('./dist/registry.js');
const registries = initRegistries();
const loadResult = loadManifest(manifest, registries.manifestRegistry);
if (!loadResult.success) {
  console.error('  loadManifest errors:', JSON.stringify(loadResult.errors.filter(e => e.severity === 'error'), null, 2));
}
assert(loadResult.success === true, 'loadManifest with registry succeeds');
if (loadResult.success) {
  const warnings = loadResult.warnings || [];
  const errors = warnings.filter(w => w.severity === 'error');
  assert(errors.length === 0, `no error-level warnings (found ${errors.length})`);
}

// ============================================================
// TEST 12: OnerManager constructs from test config
// ============================================================
console.log('\n=== TEST 12: OnerManager construction ===');
const { OnerManager } = await import('./dist/scenes/oner-mode.js');

const onerConfig = {
  backdropRadius: manifest.oner.backdropRadius,
  transitionDuration: manifest.oner.transitionDuration,
  physicsProfile: manifest.oner.physicsProfile,
  compositeCamera: manifest.oner.compositeCamera,
  regions: manifest.oner.regions.map(r => ({
    id: r.id,
    startT: r.startT,
    endT: r.endT,
    panoramaTexture: r.panoramaTexture,
    fogConfig: r.fogConfig,
    poolObjects: r.poolObjects.map(po => ({
      id: po.src.split('/').pop().replace('.png', ''),
      src: po.src,
      slotType: po.slot_type,
      count: po.count,
    })),
    floorTexture: r.floorTexture,
    ambientColor: r.ambientColor,
  })),
};

let manager;
try {
  manager = new OnerManager(onerConfig);
  assert(true, 'OnerManager constructed without throwing');
} catch (e) {
  assert(false, `OnerManager construction threw: ${e.message}`);
}

if (manager) {
  assert(manager.regionCount === 3, 'regionCount is 3');
  assert(manager.backdropRadius === 30, 'backdropRadius is 30');
  assert(manager.transitionDuration === 3.0, 'transitionDuration is 3.0');
  assert(manager.physicsProfile === 'fpv_cinematic', 'physicsProfile is fpv_cinematic');

  // ============================================================
  // TEST 13: Active regions at t=0.1 (forest only)
  // ============================================================
  console.log('\n=== TEST 13: Active regions at t=0.1 ===');
  const activeAt01 = manager.getActiveRegions(0.1);
  assert(activeAt01.length === 1, 'exactly 1 active region at t=0.1');
  assert(activeAt01[0].id === 'dense_forest', 'active region is dense_forest');

  // ============================================================
  // TEST 14: Active regions at t=0.32 (transition zone)
  // ============================================================
  console.log('\n=== TEST 14: Active regions at t=0.32 ===');
  const activeAt032 = manager.getActiveRegions(0.32);
  assert(activeAt032.length === 2, 'exactly 2 active regions at t=0.32');
  const ids032 = activeAt032.map(r => r.id).sort();
  assert(ids032.includes('dense_forest'), 'dense_forest active at t=0.32');
  assert(ids032.includes('open_clearing'), 'open_clearing active at t=0.32');

  // ============================================================
  // TEST 15: Active regions at t=0.5 (clearing only)
  // ============================================================
  console.log('\n=== TEST 15: Active regions at t=0.5 ===');
  const activeAt05 = manager.getActiveRegions(0.5);
  assert(activeAt05.length === 1, 'exactly 1 active region at t=0.5');
  assert(activeAt05[0].id === 'open_clearing', 'active region is open_clearing');

  // ============================================================
  // TEST 16: Active regions at t=0.62 (clearing-cave transition)
  // ============================================================
  console.log('\n=== TEST 16: Active regions at t=0.62 ===');
  const activeAt062 = manager.getActiveRegions(0.62);
  assert(activeAt062.length === 2, 'exactly 2 active regions at t=0.62');
  const ids062 = activeAt062.map(r => r.id).sort();
  assert(ids062.includes('open_clearing'), 'open_clearing active at t=0.62');
  assert(ids062.includes('cave_approach'), 'cave_approach active at t=0.62');

  // ============================================================
  // TEST 17: Active regions at t=0.9 (cave only)
  // ============================================================
  console.log('\n=== TEST 17: Active regions at t=0.9 ===');
  const activeAt09 = manager.getActiveRegions(0.9);
  assert(activeAt09.length === 1, 'exactly 1 active region at t=0.9');
  assert(activeAt09[0].id === 'cave_approach', 'active region is cave_approach');

  // ============================================================
  // TEST 18: Fog interpolation during forest-clearing transition
  // ============================================================
  console.log('\n=== TEST 18: Fog interpolation (forest-clearing) ===');
  const fog032 = manager.getInterpolatedFog(0.32);
  // forest fog: color=#1a3a0a, near=10, far=35
  // clearing fog: color=#8a8a3a, near=5, far=25
  assert(fog032.near >= 5 && fog032.near <= 10, `fog032.near=${fog032.near} between 5 and 10`);
  assert(fog032.far >= 25 && fog032.far <= 35, `fog032.far=${fog032.far} between 25 and 35`);

  const fog01 = manager.getInterpolatedFog(0.1);
  assert(fog01.color === '#1a3a0a', `fog at t=0.1 matches forest: ${fog01.color}`);
  assert(fog01.near === 10, `fog01.near=10: ${fog01.near}`);
  assert(fog01.far === 35, `fog01.far=35: ${fog01.far}`);

  // ============================================================
  // TEST 19: Fog interpolation during clearing-cave transition
  // ============================================================
  console.log('\n=== TEST 19: Fog interpolation (clearing-cave) ===');
  const fog062 = manager.getInterpolatedFog(0.62);
  // clearing fog: near=5, far=25
  // cave fog: near=8, far=25
  assert(fog062.near >= 5 && fog062.near <= 8, `fog062.near=${fog062.near} between 5 and 8`);
  assert(fog062.far === 25, `fog062.far=${fog062.far} is 25`);

  const fog09 = manager.getInterpolatedFog(0.9);
  assert(fog09.color === '#0a0a0f', `fog at t=0.9 matches cave: ${fog09.color}`);
  assert(fog09.near === 8, `fog09.near=8: ${fog09.near}`);
  assert(fog09.far === 25, `fog09.far=25: ${fog09.far}`);

  // ============================================================
  // TEST 20: Backdrop state during region transitions
  // ============================================================
  console.log('\n=== TEST 20: Backdrop state ===');
  const bd01 = manager.getBackdropState(0.1);
  assert(bd01.primaryTexture.includes('forest_pano'), `t=0.1 primary is forest: ${bd01.primaryTexture}`);
  assert(bd01.blendFactor === 0, 'blendFactor=0 when not transitioning');

  const bd032 = manager.getBackdropState(0.32);
  assert(bd032.primaryTexture.includes('forest_pano'), `t=0.32 primary is forest`);
  assert(bd032.secondaryTexture && bd032.secondaryTexture.includes('meadow'), `t=0.32 secondary is meadow`);
  assert(bd032.blendFactor > 0 && bd032.blendFactor < 1, `t=0.32 blendFactor between 0 and 1: ${bd032.blendFactor}`);

  const bd05 = manager.getBackdropState(0.5);
  assert(bd05.primaryTexture.includes('meadow'), `t=0.5 primary is meadow`);
  assert(bd05.blendFactor === 0, 'blendFactor=0 in clearing');

  // ============================================================
  // TEST 21: Floor state during region transitions
  // ============================================================
  console.log('\n=== TEST 21: Floor state ===');
  const fl01 = manager.getFloorState(0.1);
  assert(fl01.primaryTexture && fl01.primaryTexture.includes('forest_floor'), 't=0.1 floor is forest');

  const fl05 = manager.getFloorState(0.5);
  assert(fl05.primaryTexture && fl05.primaryTexture.includes('grass'), 't=0.5 floor is grass');

  const fl09 = manager.getFloorState(0.9);
  assert(fl09.primaryTexture && fl09.primaryTexture.includes('rocky'), 't=0.9 floor is rocky');

  const fl032 = manager.getFloorState(0.32);
  assert(fl032.primaryTexture !== undefined, 't=0.32 floor primary defined');
  assert(fl032.secondaryTexture !== undefined, 't=0.32 floor secondary defined');
  assert(fl032.blendFactor > 0 && fl032.blendFactor < 1, 't=0.32 floor blendFactor between 0 and 1');

  // ============================================================
  // TEST 22: Pool config state for each region
  // ============================================================
  console.log('\n=== TEST 22: Pool config state ===');
  const pool01 = manager.getPoolConfig(0.1);
  assert(pool01.primaryObjects.length === 3, 'forest has 3 pool object defs');

  const pool05 = manager.getPoolConfig(0.5);
  assert(pool05.primaryObjects.length === 2, 'clearing has 2 pool object defs');

  const pool09 = manager.getPoolConfig(0.9);
  assert(pool09.primaryObjects.length === 2, 'cave has 2 pool object defs');

  // ============================================================
  // TEST 23: getFrameState aggregates correctly
  // ============================================================
  console.log('\n=== TEST 23: getFrameState ===');
  const fs05 = manager.getFrameState(0.5);
  assert(fs05.t === 0.5, 'frameState.t = 0.5');
  assert(fs05.activeRegions.length === 1 && fs05.activeRegions[0].id === 'open_clearing', 'clearing active');
  assert(fs05.backdropState.primaryTexture.includes('meadow'), 'backdrop is meadow');
  assert(fs05.fogState.color === '#8a8a3a', 'fog is clearing fog');
  assert(fs05.floorState.primaryTexture.includes('grass'), 'floor is grass');
  assert(fs05.poolState.primaryObjects.length === 2, 'pool has 2 objects');
  assert(fs05.ambientState.color === '#ffe0b0', 'ambient is clearing color');

  // ============================================================
  // TEST 24: toDebugState produces JSON-serializable output
  // ============================================================
  console.log('\n=== TEST 24: toDebugState ===');
  const debug = manager.toDebugState(0.32);
  const serialized = JSON.stringify(debug);
  assert(serialized !== undefined, 'debug state is JSON serializable');
  const parsed = JSON.parse(serialized);
  assert(parsed.activeRegionIds.includes('dense_forest'), 'debug has dense_forest');
  assert(parsed.activeRegionIds.includes('open_clearing'), 'debug has open_clearing');
  assert(parsed.backdropBlendFactor > 0 && parsed.backdropBlendFactor < 1, 'debug blendFactor between 0 and 1');
  assert(parsed.regionCount === 3, 'debug regionCount is 3');
  assert(parsed.physicsProfile === 'fpv_cinematic', 'debug physicsProfile is fpv_cinematic');
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
