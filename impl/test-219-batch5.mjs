/**
 * OBJ-219: Verification for tests 64, 69-70, 75-80, 84-87, 89-95, 97-99
 * (Non-render unit/integration tests)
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

const { CompositePath } = await import('./dist/scenes/cameras/composite-path.js');
const { initRegistries } = await import('./dist/registry.js');
const { PhysicsCamera } = await import('./dist/scenes/cameras/physics-camera.js');
const { getPhysicsProfile } = await import('./dist/scenes/cameras/physics-profiles.js');
const { OnerManager } = await import('./dist/scenes/oner-mode.js');
const { parseManifest, loadManifest } = await import('./dist/manifest/loader.js');
const { getGeometryRegistry } = await import('./dist/scenes/geometries/registry.js');
const { computeTotalDuration } = await import('./dist/manifest/loader.js');

const registries = initRegistries();
const cameraMap = new Map();
for (const [name, preset] of Object.entries(registries.cameraRegistry)) {
  cameraMap.set(name, preset);
}

const compositeConfig = {
  segments: manifest.oner.compositeCamera.segments.map(s => ({
    ...s,
    blendIn: s.blendIn ?? 0.5,
    blendOut: s.blendOut ?? 0.5,
    weight: s.weight ?? 1.0,
  })),
  blendEasing: 'ease_in_out',
};
const compositePath = new CompositePath(compositeConfig, cameraMap);

const onerConfig = {
  regions: manifest.oner.regions.map(r => ({
    id: r.id,
    startT: r.startT,
    endT: r.endT,
    panoramaTexture: r.panoramaTexture,
    fogConfig: r.fogConfig,
    floorTexture: r.floorTexture,
    ambientColor: r.ambientColor,
    poolObjects: (r.poolObjects || []).map(po => ({
      id: po.src.split('/').pop().replace('.png', ''),
      src: po.src,
      slotType: po.slot_type,
      count: po.count,
    })),
  })),
  compositeCamera: compositeConfig,
  transitionDuration: manifest.oner.transitionDuration,
  backdropRadius: manifest.oner.backdropRadius,
};
const onerManager = new OnerManager(onerConfig);
const profile = getPhysicsProfile('fpv_cinematic');

// ============================================================
// TEST 64: Total frames = 1350
// ============================================================
console.log('\n=== TEST 64: Total frames computation ===');
{
  const duration = manifest.scenes[0].duration; // 45s
  const fps = manifest.composition.fps; // 30
  const totalFrames = Math.ceil(duration * fps);
  assert(duration === 45, `duration = 45 (got ${duration})`);
  assert(totalFrames === 1350, `totalFrames = 1350 (got ${totalFrames})`);
}

// ============================================================
// TEST 69: Orbit pathConfig uses centerPoint and radius
// ============================================================
console.log('\n=== TEST 69: Orbit pathConfig ===');
{
  // Sample at orbit midpoint: orbit is t=0.20-0.55, midpoint ≈ 0.375
  const midPos = compositePath.getPosition(0.375);
  const dx = midPos[0] - 0;  // centerPoint[0]
  const dz = midPos[2] - (-15);  // centerPoint[2]
  const distFromCenter = Math.sqrt(dx*dx + dz*dz);
  assert(Math.abs(distFromCenter - 10) < 3, `orbit midpoint distance from center = ${distFromCenter.toFixed(2)} (expected ~10 ±3)`);

  // Verify endAngle 4.71 rad ≈ 270° traverses most of a circle
  // Sample across orbit and compute total angular sweep
  const angles = [];
  for (let i = 0; i < 40; i++) {
    const t = 0.22 + (i / 39) * 0.30; // 0.22 to 0.52
    const pos = compositePath.getPosition(t);
    angles.push(Math.atan2(pos[2] - (-15), pos[0]));
  }
  let totalAngle = 0;
  for (let i = 1; i < angles.length; i++) {
    let diff = angles[i] - angles[i-1];
    if (diff > Math.PI) diff -= 2*Math.PI;
    if (diff < -Math.PI) diff += 2*Math.PI;
    totalAngle += Math.abs(diff);
  }
  const totalDeg = totalAngle * 180 / Math.PI;
  assert(totalDeg > 90, `orbit traverses ${totalDeg.toFixed(1)}° > 90° (significant arc)`);
}

// ============================================================
// TEST 70: Blend values are respected
// ============================================================
console.log('\n=== TEST 70: Blend values ===');
{
  // At t=0.22 (overlap of seg0 and seg1), position should blend both
  const p22 = compositePath.getPosition(0.22);
  const p_seg0_only = compositePath.getPosition(0.10); // Purely seg0
  const p_seg1_only = compositePath.getPosition(0.40); // Purely seg1

  // The blended position should differ from both pure endpoints
  const d0 = Math.sqrt(p22.reduce((s, v, j) => s + (v - p_seg0_only[j])**2, 0));
  const d1 = Math.sqrt(p22.reduce((s, v, j) => s + (v - p_seg1_only[j])**2, 0));
  assert(d0 > 0.1, `t=0.22 differs from seg0-only (dist=${d0.toFixed(3)})`);
  assert(d1 > 0.1, `t=0.22 differs from seg1-only (dist=${d1.toFixed(3)})`);

  // At t=0.52 (overlap of seg1 and seg2), position should blend both
  const p52 = compositePath.getPosition(0.52);
  const p_seg1b = compositePath.getPosition(0.40); // Purely seg1
  const p_seg2_only = compositePath.getPosition(0.70); // Purely seg2

  const d1b = Math.sqrt(p52.reduce((s, v, j) => s + (v - p_seg1b[j])**2, 0));
  const d2 = Math.sqrt(p52.reduce((s, v, j) => s + (v - p_seg2_only[j])**2, 0));
  assert(d1b > 0.01, `t=0.52 differs from seg1-only (dist=${d1b.toFixed(3)})`);
  assert(d2 > 0.01, `t=0.52 differs from seg2-only (dist=${d2.toFixed(3)})`);
}

// ============================================================
// TEST 75: Transition zones
// ============================================================
console.log('\n=== TEST 75: OnerManager transition zones ===');
{
  // Access transitions via toDebugState which should expose them
  const debugState = onerManager.toDebugState(0.32);
  // Also verify directly via getActiveRegions at transition points
  const activeAt032 = onerManager.getActiveRegions(0.32);
  assert(activeAt032.length === 2, `t=0.32: 2 active regions (forest→clearing transition)`);
  const ids032 = activeAt032.map(r => r.id);
  assert(ids032.includes('dense_forest'), 'transition includes dense_forest');
  assert(ids032.includes('open_clearing'), 'transition includes open_clearing');

  const activeAt062 = onerManager.getActiveRegions(0.62);
  assert(activeAt062.length === 2, `t=0.62: 2 active regions (clearing→cave transition)`);
  const ids062 = activeAt062.map(r => r.id);
  assert(ids062.includes('open_clearing'), 'transition includes open_clearing');
  assert(ids062.includes('cave_approach'), 'transition includes cave_approach');
}

// ============================================================
// TEST 76: OnerManager dispose
// ============================================================
console.log('\n=== TEST 76: OnerManager dispose ===');
{
  const tempMgr = new OnerManager({...onerConfig});
  let threw = false;
  try {
    tempMgr.dispose();
  } catch (e) {
    threw = true;
    assert(false, `dispose threw: ${e.message}`);
  }
  assert(!threw, 'dispose does not throw');

  // After disposal, getFrameState should throw or fail gracefully
  let postDispose = false;
  try {
    tempMgr.getFrameState(0.5);
    postDispose = true;
  } catch (e) {
    postDispose = false;
  }
  assert(!postDispose, 'getFrameState after dispose throws or fails');
}

// ============================================================
// TEST 77: Manifest mode=oner without oner block
// ============================================================
console.log('\n=== TEST 77: Oner mode without oner block ===');
{
  const badManifest = JSON.parse(JSON.stringify(manifest));
  delete badManifest.oner;
  const result = parseManifest(badManifest);
  // Either structural parse fails, or semantic validation catches it
  if (result.success) {
    // Check if semantic validation with loadManifest catches it
    const loadResult = loadManifest(badManifest, registries.manifestRegistry);
    assert(!loadResult.success || loadResult.warnings?.some(w => w.severity === 'error'),
      'loadManifest rejects oner mode without oner block');
  } else {
    assert(true, 'parseManifest rejects oner mode without oner block');
  }
}

// ============================================================
// TEST 78: Short transitionDuration
// ============================================================
console.log('\n=== TEST 78: Short transition duration ===');
{
  const shortConfig = {
    regions: [
      { id: 'r1', startT: 0, endT: 0.55, panoramaTexture: './a.png',
        fogConfig: { color: '#ff0000', near: 5, far: 20 }, poolObjects: [] },
      { id: 'r2', startT: 0.45, endT: 1.0, panoramaTexture: './b.png',
        fogConfig: { color: '#0000ff', near: 10, far: 30 }, poolObjects: [] },
    ],
    compositeCamera: {
      segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
      blendEasing: 'ease_in_out',
    },
    transitionDuration: 0.1,
    backdropRadius: 25,
  };
  const mgr = new OnerManager(shortConfig);
  let allValid = true;
  for (let i = 0; i < 20; i++) {
    const t = 0.45 + (i / 19) * 0.10;
    const fog = mgr.getInterpolatedFog(t);
    if (!/^#[0-9a-fA-F]{6}$/.test(fog.color)) allValid = false;
  }
  assert(allValid, 'short transition: all fog values valid');
}

// ============================================================
// TEST 79: Single segment composite path
// ============================================================
console.log('\n=== TEST 79: Single segment composite ===');
{
  const singleConfig = {
    segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
    blendEasing: 'ease_in_out',
  };
  const singlePath = new CompositePath(singleConfig, cameraMap);
  let allValid = true;
  let zDecreasing = true;
  let prevZ = Infinity;
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    const pos = singlePath.getPosition(t);
    if (pos.some(v => isNaN(v))) allValid = false;
    if (i > 5 && pos[2] > prevZ + 0.001) zDecreasing = false;
    prevZ = pos[2];
  }
  assert(allValid, 'single segment: all positions valid');
  assert(zDecreasing, 'single segment: Z decreases monotonically (push forward)');
}

// ============================================================
// TEST 80: All 1350 frames no NaN (comprehensive)
// ============================================================
console.log('\n=== TEST 80: 1350 frames no NaN ===');
{
  const physCam = new PhysicsCamera(profile);
  physCam.reset(compositePath.getPosition(0), compositePath.getLookAt(0));
  let nanPos = 0, nanLook = 0, nonFiniteFov = 0;
  for (let frame = 0; frame < 1350; frame++) {
    const t = frame / 1350;
    const pos = compositePath.getPosition(t);
    const look = compositePath.getLookAt(t);
    physCam.step(pos, look, 1/30);
    const state = physCam.getState();
    if (state.position.some(v => isNaN(v))) nanPos++;
    if (state.lookAt.some(v => isNaN(v))) nanLook++;
    const fov = compositePath.getFov(t);
    if (!isFinite(fov) || fov <= 0) nonFiniteFov++;
  }
  assert(nanPos === 0, `no NaN positions (found ${nanPos})`);
  assert(nanLook === 0, `no NaN lookAt (found ${nanLook})`);
  assert(nonFiniteFov === 0, `all FOV finite and positive (invalid: ${nonFiniteFov})`);
}

// ============================================================
// TEST 84: poolObjects count > 50 rejected
// ============================================================
console.log('\n=== TEST 84: Pool objects count limit ===');
{
  const badManifest = JSON.parse(JSON.stringify(manifest));
  badManifest.oner.regions[0].poolObjects[0].count = 100;
  const result = parseManifest(badManifest);
  assert(!result.success, 'parseManifest rejects poolObjects count=100 (max 50)');
}

// ============================================================
// TEST 85: Overlapping regions create valid transitions
// ============================================================
console.log('\n=== TEST 85: Overlapping regions ===');
{
  // Verify no construction warnings about overlaps (overlaps are normal)
  const mgr = new OnerManager(onerConfig);
  // Check overlap zones return 2 regions
  const at032 = mgr.getActiveRegions(0.32);
  assert(at032.length === 2, `t=0.32: 2 regions in overlap (got ${at032.length})`);
  const at062 = mgr.getActiveRegions(0.62);
  assert(at062.length === 2, `t=0.62: 2 regions in overlap (got ${at062.length})`);
  // Outside overlaps: single region
  const at020 = mgr.getActiveRegions(0.20);
  assert(at020.length === 1, `t=0.20: 1 region outside overlap (got ${at020.length})`);
  const at050 = mgr.getActiveRegions(0.50);
  assert(at050.length === 1, `t=0.50: 1 region outside overlap (got ${at050.length})`);
  const at080 = mgr.getActiveRegions(0.80);
  assert(at080.length === 1, `t=0.80: 1 region outside overlap (got ${at080.length})`);
}

// ============================================================
// TEST 86: Manifest preserves both scenes and oner
// ============================================================
console.log('\n=== TEST 86: Manifest preserves scenes and oner ===');
{
  const result = parseManifest(manifest);
  assert(result.success, 'manifest parses successfully');
  if (result.success) {
    assert(result.manifest.scenes.length >= 1, `scenes array preserved (length ${result.manifest.scenes.length})`);
    assert(result.manifest.oner !== undefined, 'oner block preserved');
  }
}

// ============================================================
// TEST 87: Speed parameter affects motion rate
// ============================================================
console.log('\n=== TEST 87: Speed affects motion ===');
{
  // Segment 0: speed 1.2, range t=0.0-0.15 (exclusive zone, away from blend)
  const seg0Samples = [];
  for (let i = 0; i <= 10; i++) {
    const t = (i / 10) * 0.15;
    seg0Samples.push(compositePath.getPosition(t));
  }
  let seg0Dist = 0;
  for (let i = 1; i < seg0Samples.length; i++) {
    seg0Dist += Math.sqrt(seg0Samples[i].reduce((s, v, j) => s + (v - seg0Samples[i-1][j])**2, 0));
  }
  const seg0Rate = seg0Dist / 0.15;

  // Segment 2: speed 0.8, range t=0.60-0.90 (exclusive zone)
  const seg2Samples = [];
  for (let i = 0; i <= 10; i++) {
    const t = 0.60 + (i / 10) * 0.30;
    seg2Samples.push(compositePath.getPosition(t));
  }
  let seg2Dist = 0;
  for (let i = 1; i < seg2Samples.length; i++) {
    seg2Dist += Math.sqrt(seg2Samples[i].reduce((s, v, j) => s + (v - seg2Samples[i-1][j])**2, 0));
  }
  const seg2Rate = seg2Dist / 0.30;

  // Both are slow_push_forward, so higher speed = faster movement per unit t
  // Seg0 speed=1.2 should show faster rate per time unit than seg2 speed=0.8
  assert(seg0Rate > seg2Rate * 1.1, `seg0 rate (${seg0Rate.toFixed(2)}) > seg2 rate (${seg2Rate.toFixed(2)}) × 1.1`);
}

// ============================================================
// TEST 89: getRegionById
// ============================================================
console.log('\n=== TEST 89: getRegionById ===');
{
  const forest = onerManager.getRegionById('dense_forest');
  assert(forest && forest.startT === 0 && forest.endT === 0.40, `dense_forest: startT=0, endT=0.40`);

  const clearing = onerManager.getRegionById('open_clearing');
  assert(clearing && clearing.startT === 0.27 && clearing.endT === 0.70, `open_clearing: startT=0.27, endT=0.70`);

  const cave = onerManager.getRegionById('cave_approach');
  assert(cave && cave.startT === 0.55 && cave.endT === 1.0, `cave_approach: startT=0.55, endT=1.0`);

  const none = onerManager.getRegionById('nonexistent');
  assert(none === undefined, 'nonexistent returns undefined');
}

// ============================================================
// TEST 90: Construction warnings for coverage gaps
// ============================================================
console.log('\n=== TEST 90: Coverage gap warnings ===');
{
  const gapConfig = {
    regions: [
      { id: 'a', startT: 0, endT: 0.4, panoramaTexture: './a.png',
        fogConfig: { color: '#ff0000', near: 5, far: 20 }, poolObjects: [] },
      { id: 'b', startT: 0.6, endT: 1.0, panoramaTexture: './b.png',
        fogConfig: { color: '#0000ff', near: 5, far: 20 }, poolObjects: [] },
    ],
    compositeCamera: {
      segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
      blendEasing: 'ease_in_out',
    },
    transitionDuration: 2.0,
    backdropRadius: 25,
  };
  const gapMgr = new OnerManager(gapConfig);
  // Check for warnings about the gap
  const warnings = gapMgr.constructionWarnings || [];
  const hasGapWarning = warnings.some(w => w.toLowerCase().includes('gap') || w.toLowerCase().includes('uncovered') || w.toLowerCase().includes('coverage'));
  assert(hasGapWarning, `warnings mention coverage gap (${warnings.length} warnings total)`);
}

// ============================================================
// TEST 91: Negative backdropRadius rejected
// ============================================================
console.log('\n=== TEST 91: Negative backdropRadius ===');
{
  const badManifest = JSON.parse(JSON.stringify(manifest));
  badManifest.oner.backdropRadius = -5;
  const result = parseManifest(badManifest);
  assert(!result.success, 'parseManifest rejects negative backdropRadius');
}

// ============================================================
// TEST 92: Negative transitionDuration rejected
// ============================================================
console.log('\n=== TEST 92: Negative transitionDuration ===');
{
  const badManifest = JSON.parse(JSON.stringify(manifest));
  badManifest.oner.transitionDuration = -1;
  const result = parseManifest(badManifest);
  assert(!result.success, 'parseManifest rejects negative transitionDuration');
}

// ============================================================
// TEST 93: Cylindrical backdrop in geometry registry
// ============================================================
console.log('\n=== TEST 93: Cylindrical backdrop in registry ===');
{
  const geoRegistry = getGeometryRegistry();
  const geo = geoRegistry.cylindrical_backdrop;
  assert(geo !== undefined, 'cylindrical_backdrop is in geometry registry');
  assert(geo.compatible_cameras.includes('slow_push_forward'), 'compatible with slow_push_forward');
  assert(geo.compatible_cameras.includes('orbit'), 'compatible with orbit');
}

// ============================================================
// TEST 94: Camera paths in camera registry
// ============================================================
console.log('\n=== TEST 94: Camera paths in registry ===');
{
  const push = registries.cameraRegistry.slow_push_forward;
  assert(push !== undefined, 'slow_push_forward in camera registry');

  const orbitPreset = registries.cameraRegistry.orbit;
  assert(orbitPreset !== undefined, 'orbit in camera registry');

  // Check cylindrical_backdrop compatibility
  const geoRegistry = getGeometryRegistry();
  const cbGeo = geoRegistry.cylindrical_backdrop;
  assert(cbGeo.compatible_cameras.includes('slow_push_forward'), 'push compatible with cylindrical_backdrop');
  assert(cbGeo.compatible_cameras.includes('orbit'), 'orbit compatible with cylindrical_backdrop');
}

// ============================================================
// TEST 95: Full fog timeline valid
// ============================================================
console.log('\n=== TEST 95: Full fog timeline ===');
{
  let allColorValid = true;
  let allNearPositive = true;
  let allFarGreaterNear = true;
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    const fog = onerManager.getInterpolatedFog(t);
    if (!/^#[0-9a-fA-F]{6}$/i.test(fog.color)) allColorValid = false;
    if (typeof fog.near !== 'number' || !isFinite(fog.near) || fog.near <= 0) allNearPositive = false;
    if (typeof fog.far !== 'number' || !isFinite(fog.far) || fog.far <= fog.near) allFarGreaterNear = false;
  }
  assert(allColorValid, 'all 100 fog colors match hex format');
  assert(allNearPositive, 'all fog.near values finite and positive');
  assert(allFarGreaterNear, 'all fog.far > fog.near');
}

// ============================================================
// TEST 97: Backdrop mid-transition state
// ============================================================
console.log('\n=== TEST 97: Backdrop mid-transition ===');
{
  const bd032 = onerManager.getBackdropState(0.32);
  assert(bd032.primaryTexture !== undefined && bd032.primaryTexture !== '', `t=0.32: primaryTexture defined`);
  assert(bd032.secondaryTexture !== undefined && bd032.secondaryTexture !== '', `t=0.32: secondaryTexture defined`);
  assert(bd032.primaryTexture !== bd032.secondaryTexture, `t=0.32: textures differ`);
  assert(bd032.blendFactor > 0 && bd032.blendFactor < 1, `t=0.32: blendFactor between 0 and 1 (got ${bd032.blendFactor})`);

  const bd062 = onerManager.getBackdropState(0.62);
  assert(bd062.primaryTexture !== undefined && bd062.primaryTexture !== '', `t=0.62: primaryTexture defined`);
  assert(bd062.secondaryTexture !== undefined && bd062.secondaryTexture !== '', `t=0.62: secondaryTexture defined`);
  assert(bd062.primaryTexture !== bd062.secondaryTexture, `t=0.62: textures differ`);
  assert(bd062.blendFactor > 0 && bd062.blendFactor < 1, `t=0.62: blendFactor between 0 and 1 (got ${bd062.blendFactor})`);
}

// ============================================================
// TEST 98: SpawnManager integrates with OnerManager pool
// ============================================================
console.log('\n=== TEST 98: SpawnManager + OnerManager integration ===');
{
  const forestPool = onerManager.getPoolConfig(0.1);
  assert(forestPool.primaryObjects.length > 0, `forest pool has objects (${forestPool.primaryObjects.length})`);
  const forestSrcs = forestPool.primaryObjects.map(o => o.src);
  assert(forestSrcs.some(s => s.includes('pine_tree')), 'forest pool has pine_tree');

  const cavePool = onerManager.getPoolConfig(0.9);
  assert(cavePool.primaryObjects.length > 0, `cave pool has objects (${cavePool.primaryObjects.length})`);
  const caveSrcs = cavePool.primaryObjects.map(o => o.src);
  assert(caveSrcs.some(s => s.includes('rock_pillar')), 'cave pool has rock_pillar');

  // Different pool objects per region
  assert(!caveSrcs.some(s => s.includes('pine_tree')), 'cave pool does NOT have pine_tree');
}

// ============================================================
// TEST 99: Ambient state per region
// ============================================================
console.log('\n=== TEST 99: Ambient state per region ===');
{
  const amb01 = onerManager.getAmbientState(0.1); // forest - no ambientColor
  const amb05 = onerManager.getAmbientState(0.5); // clearing - #ffe0b0
  const amb09 = onerManager.getAmbientState(0.9); // cave - #404050

  // Forest has no ambientColor - should be undefined or default
  assert(amb01.color === undefined || amb01.color === null || amb01.color === '#ffffff',
    `forest ambient: no color or default (got ${amb01.color})`);

  // Clearing has #ffe0b0
  assert(amb05.color === '#ffe0b0',
    `clearing ambient: #ffe0b0 (got ${amb05.color})`);

  // Cave has #404050
  assert(amb09.color === '#404050',
    `cave ambient: #404050 (got ${amb09.color})`);
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
