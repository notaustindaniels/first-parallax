/**
 * OBJ-219: Verification for tests 25-34 (CompositePath, PhysicsCamera, FPV, geometry, spawn).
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

// Load modules
const { CompositePath, registerPresetFactory } = await import('./dist/scenes/cameras/composite-path.js');
const { initRegistries } = await import('./dist/registry.js');
const { PhysicsCamera } = await import('./dist/scenes/cameras/physics-camera.js');
const { getPhysicsProfile } = await import('./dist/scenes/cameras/physics-profiles.js');
const { cylindricalBackdropGeometry } = await import('./dist/scenes/geometries/cylindrical_backdrop.js');
const { ObjectPool } = await import('./dist/scenes/object-pool.js');
const { SpawnManager } = await import('./dist/scenes/spawn-manager.js');

// Init registries (this also registers orbit factory)
const registries = initRegistries();

// Build a Map from the camera registry for CompositePath
const cameraMap = new Map();
for (const [name, preset] of Object.entries(registries.cameraRegistry)) {
  cameraMap.set(name, preset);
}

// ============================================================
// TEST 25: CompositePath constructs from 3-segment config
// ============================================================
console.log('\n=== TEST 25: CompositePath construction ===');
const compositeConfig = {
  segments: manifest.oner.compositeCamera.segments.map(s => ({
    ...s,
    blendIn: s.blendIn ?? 0.5,
    blendOut: s.blendOut ?? 0.5,
    weight: s.weight ?? 1.0,
  })),
  blendEasing: manifest.oner.compositeCamera.blendEasing || 'ease_in_out',
};

let compositePath;
try {
  compositePath = new CompositePath(compositeConfig, cameraMap);
  assert(true, 'CompositePath constructed without throwing');
} catch (e) {
  assert(false, `CompositePath construction threw: ${e.message}`);
}

if (compositePath) {
  assert(compositePath.getSegmentCount() === 3, 'segment count is 3');

  const pos0 = compositePath.getPosition(0.0);
  assert(Array.isArray(pos0) && pos0.length === 3, 'getPosition(0) returns [x,y,z]');
  assert(pos0.every(v => !isNaN(v)), 'getPosition(0) has no NaN');

  const pos1 = compositePath.getPosition(1.0);
  assert(Array.isArray(pos1) && pos1.length === 3, 'getPosition(1) returns [x,y,z]');
  assert(pos1.every(v => !isNaN(v)), 'getPosition(1) has no NaN');

  const look05 = compositePath.getLookAt(0.5);
  assert(Array.isArray(look05) && look05.length === 3, 'getLookAt(0.5) returns [x,y,z]');
  assert(look05.every(v => !isNaN(v)), 'getLookAt(0.5) has no NaN');

  // ============================================================
  // TEST 26: Smooth blending between segments
  // ============================================================
  console.log('\n=== TEST 26: Smooth blending ===');
  const blendSamples1 = [0.19, 0.20, 0.22, 0.25].map(t => compositePath.getPosition(t));
  let maxJump1 = 0;
  for (let i = 1; i < blendSamples1.length; i++) {
    const d = Math.sqrt(
      blendSamples1[i].reduce((sum, v, j) => sum + (v - blendSamples1[i-1][j]) ** 2, 0)
    );
    maxJump1 = Math.max(maxJump1, d);
  }
  assert(maxJump1 < 5, `blend zone 1 max jump = ${maxJump1.toFixed(3)} < 5`);

  const blendSamples2 = [0.49, 0.50, 0.52, 0.55].map(t => compositePath.getPosition(t));
  let maxJump2 = 0;
  for (let i = 1; i < blendSamples2.length; i++) {
    const d = Math.sqrt(
      blendSamples2[i].reduce((sum, v, j) => sum + (v - blendSamples2[i-1][j]) ** 2, 0)
    );
    maxJump2 = Math.max(maxJump2, d);
  }
  assert(maxJump2 < 5, `blend zone 2 max jump = ${maxJump2.toFixed(3)} < 5`);

  // ============================================================
  // TEST 27: Orbit segment produces circular motion
  // ============================================================
  console.log('\n=== TEST 27: Orbit circular motion ===');
  const orbitSamples = [];
  for (let i = 0; i < 20; i++) {
    const t = 0.30 + (i / 19) * 0.15; // t=0.30 to t=0.45
    orbitSamples.push(compositePath.getPosition(t));
  }
  const distances = orbitSamples.map(p => {
    const dx = p[0] - 0;
    const dz = p[2] - (-15);
    return Math.sqrt(dx * dx + dz * dz);
  });
  const minDist = Math.min(...distances);
  const maxDist = Math.max(...distances);
  assert(maxDist - minDist < 3, `orbit distance range: ${minDist.toFixed(2)} to ${maxDist.toFixed(2)}, diff=${(maxDist-minDist).toFixed(2)} < 3`);

  const xValues = orbitSamples.map(p => p[0]);
  const xRange = Math.max(...xValues) - Math.min(...xValues);
  assert(xRange > 2, `orbit X range = ${xRange.toFixed(2)} > 2 (significant movement)`);

  // ============================================================
  // TEST 28: No NaN positions for all 1350 frames
  // ============================================================
  console.log('\n=== TEST 28: No NaN in 1350 frames ===');
  let nanCount = 0;
  let infCount = 0;
  for (let frame = 0; frame < 1350; frame++) {
    const t = frame / 1350;
    const pos = compositePath.getPosition(t);
    const look = compositePath.getLookAt(t);
    if (pos.some(v => isNaN(v)) || look.some(v => isNaN(v))) nanCount++;
    if (pos.some(v => !isFinite(v)) || look.some(v => !isFinite(v))) infCount++;
  }
  assert(nanCount === 0, `No NaN positions in 1350 frames (found ${nanCount})`);
  assert(infCount === 0, `No Infinity positions in 1350 frames (found ${infCount})`);
}

// ============================================================
// TEST 29: Physics camera fpv_cinematic profile
// ============================================================
console.log('\n=== TEST 29: PhysicsCamera fpv_cinematic ===');
const profile = getPhysicsProfile('fpv_cinematic');
assert(profile !== undefined, 'fpv_cinematic profile exists');
assert(profile.mass === 1.0, `mass is 1.0: ${profile.mass}`);

const physCam = new PhysicsCamera(profile);
physCam.reset([0, 0, 5], [0, 0, -10]);

const positions = [];
for (let i = 0; i < 100; i++) {
  const t = i / 100;
  const targetPos = [0, 0, 5 + ((-20 - 5) * t)];
  const targetLook = [0, 0, -30];
  physCam.step(targetPos, targetLook, 1/30);
  const state = physCam.getState();
  positions.push([...state.position]);
}

const hasNaN = positions.some(p => p.some(v => isNaN(v)));
assert(!hasNaN, 'No NaN in physics camera positions');

const zValues = positions.map(p => p[2]);
assert(zValues[zValues.length - 1] < zValues[0], 'camera z decreases over time (moves forward)');

const lastZDelta = zValues[99] - zValues[98];
assert(Math.abs(lastZDelta) > 0.001, `camera still moving at end: delta=${lastZDelta.toFixed(4)}`);

// ============================================================
// TEST 30: Physics camera smooths composite path
// ============================================================
console.log('\n=== TEST 30: Physics smooths composite path ===');
if (compositePath) {
  const physCam2 = new PhysicsCamera(profile);
  const initPos = compositePath.getPosition(0);
  const initLook = compositePath.getLookAt(0);
  physCam2.reset(initPos, initLook);

  const rawPositions = [];
  const smoothedPositions = [];

  for (let frame = 0; frame < 200; frame++) {
    const t = frame / 200;
    const rawPos = compositePath.getPosition(t);
    const rawLook = compositePath.getLookAt(t);
    rawPositions.push(rawPos);

    physCam2.step(rawPos, rawLook, 1/30);
    const state = physCam2.getState();
    smoothedPositions.push([...state.position]);
  }

  let maxRawDelta = 0;
  let maxSmoothedDelta = 0;
  for (let i = 1; i < 200; i++) {
    const rawD = Math.sqrt(rawPositions[i].reduce((s, v, j) => s + (v - rawPositions[i-1][j])**2, 0));
    const smoothD = Math.sqrt(smoothedPositions[i].reduce((s, v, j) => s + (v - smoothedPositions[i-1][j])**2, 0));
    maxRawDelta = Math.max(maxRawDelta, rawD);
    maxSmoothedDelta = Math.max(maxSmoothedDelta, smoothD);
  }

  assert(maxSmoothedDelta <= maxRawDelta + 0.5, `smoothed max delta (${maxSmoothedDelta.toFixed(3)}) <= raw max delta + 0.5 (${(maxRawDelta+0.5).toFixed(3)})`);
  assert(!smoothedPositions.some(p => p.some(v => isNaN(v))), 'No NaN in smoothed positions');
}

// ============================================================
// TEST 31: fpv_cinematic physics profile accessible
// ============================================================
console.log('\n=== TEST 31: fpv_cinematic profile properties ===');
assert(profile.mass !== undefined, 'profile has mass');
assert(profile.stiffness !== undefined, 'profile has stiffness');
assert(profile.springMode !== undefined, 'profile has springMode');

// ============================================================
// TEST 32: Cylindrical backdrop geometry
// ============================================================
console.log('\n=== TEST 32: cylindrical_backdrop geometry ===');
const geo = cylindricalBackdropGeometry;
assert(geo.name === 'cylindrical_backdrop', 'geometry name is cylindrical_backdrop');
assert(geo.slots.panorama !== undefined, 'has panorama slot');
assert(geo.slots.floor !== undefined, 'has floor slot');
assert(geo.slots.subject !== undefined, 'has subject slot');
let nfCount = 0;
for (const key of Object.keys(geo.slots)) {
  if (key.startsWith('near_fg_')) nfCount++;
}
assert(nfCount >= 4, `has at least 4 near_fg slots (found ${nfCount})`);
let mgCount = 0;
for (const key of Object.keys(geo.slots)) {
  if (key.startsWith('midground_')) mgCount++;
}
assert(mgCount >= 3, `has at least 3 midground slots (found ${mgCount})`);
assert(geo.compatible_cameras.includes('slow_push_forward'), 'compatible with slow_push_forward');
assert(geo.compatible_cameras.includes('orbit'), 'compatible with orbit');
assert(geo.compatible_cameras.includes('gentle_float'), 'compatible with gentle_float');
assert(geo.compatible_cameras.includes('static'), 'compatible with static');

// ============================================================
// TEST 33: SpawnManager construction
// ============================================================
console.log('\n=== TEST 33: SpawnManager construction ===');
import * as THREE from 'three';

const scene = new THREE.Scene();
const poolConfig = {
  objects: [
    { id: 'pine_tree', src: './test/fixtures/oner-219/pine_tree.png', slotType: 'midground', count: 12 },
    { id: 'fern', src: './test/fixtures/oner-219/fern.png', slotType: 'near_fg', count: 8 },
    { id: 'fallen_log', src: './test/fixtures/oner-219/fallen_log.png', slotType: 'near_fg', count: 3 },
  ],
  placementStrategy: 'sequential',
};
const pool = new ObjectPool(scene, poolConfig);
pool.initialize();

// Release all objects so SpawnManager can acquire them (SpawnManager manages placement)
for (const obj of pool.getPooledObjects()) {
  pool.releaseObject(obj);
}

const spawnables = [
  {
    poolObjectId: 'pine_tree',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 4 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  },
];
let spawnMgr;
try {
  spawnMgr = new SpawnManager(pool, spawnables);
  assert(true, 'SpawnManager constructed without throwing');
} catch (e) {
  assert(false, `SpawnManager threw: ${e.message}`);
}
if (spawnMgr) {
  const active = spawnMgr.getActiveSpawns();
  assert(Array.isArray(active), 'getActiveSpawns returns array');
}

// ============================================================
// TEST 34: SpawnManager update cycle
// ============================================================
console.log('\n=== TEST 34: SpawnManager update ===');
if (spawnMgr) {
  const camPos1 = new THREE.Vector3(0, 0, 5);
  const camDir1 = new THREE.Vector3(0, 0, -1);
  spawnMgr.update(camPos1, camDir1, 0, 0);
  const active1 = spawnMgr.getActiveSpawns();
  assert(active1.length > 0, `spawned objects ahead of camera: ${active1.length}`);

  const camPos2 = new THREE.Vector3(0, 0, -10);
  spawnMgr.update(camPos2, camDir1, 1.0, 30);
  const active2 = spawnMgr.getActiveSpawns();
  assert(active2.length > 0, `still has active spawns after moving: ${active2.length}`);
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
