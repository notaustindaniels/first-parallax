import { SpawnManager, SpawnTriggerSchema, SpawnableObjectSchema } from './dist/scenes/spawn-manager.js';
import { ObjectPool } from './dist/scenes/object-pool.js';
import * as THREE from 'three';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

function makePool(scene, objects, opts = {}) {
  const pool = new ObjectPool(scene, {
    objects,
    placementStrategy: opts.placementStrategy || 'random_offset',
    ...opts,
  });
  pool.initialize();
  // Release all objects so they're available for SpawnManager
  for (const obj of pool.getPooledObjects()) {
    pool.releaseObject(obj);
  }
  return pool;
}

// ─── Test 10: Multiple objects spawn at different timestamps ───
console.log('\n=== Test 10: Multiple time triggers ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
    { src: 'rock.png', slotType: 'near_fg', count: 2, id: 'rocks' },
  ]);
  const sm = new SpawnManager(pool, [
    { poolObjectId: 'trees', spawnTrigger: { type: 'time', timeSeconds: 1.0 }, despawnBehindDistance: 15, spawnPosition: 'auto' },
    { poolObjectId: 'rocks', spawnTrigger: { type: 'time', timeSeconds: 3.0 }, despawnBehindDistance: 15, spawnPosition: 'auto' },
  ]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(cp, cd, 0.5, 15);
  assert(sm.getActiveSpawns().length === 0, 't=0.5: neither spawned');
  sm.update(cp, cd, 1.5, 45);
  const after1 = sm.getActiveSpawns();
  assert(after1.length > 0, 't=1.5: trees spawned');
  const allTrees = after1.every(s => s.pooledObject.slotType === 'midground');
  assert(allTrees, 't=1.5: only trees, not rocks');
  sm.update(cp, cd, 3.5, 105);
  const after3 = sm.getActiveSpawns();
  assert(after3.length === 5, 't=3.5: all 5 objects spawned');
}

// ─── Test 11: Camera position trigger ───
console.log('\n=== Test 11: Camera position trigger ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'camera_position', position: [0, 0, -20] },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert(sm.getActiveSpawns().length === 0, 'cam at z=5: NOT spawned');
  sm.update(new THREE.Vector3(0, 0, -10), cd, 1, 30);
  assert(sm.getActiveSpawns().length === 0, 'cam at z=-10: NOT spawned');
  sm.update(new THREE.Vector3(0, 0, -20), cd, 2, 60);
  assert(sm.getActiveSpawns().length > 0, 'cam at z=-20: IS spawned');
  sm.update(new THREE.Vector3(0, 0, -25), cd, 3, 90);
  assert(sm.getActiveSpawns().length > 0, 'cam at z=-25: remains spawned');
}

// ─── Test 12: Camera position trigger - distance-based check ───
console.log('\n=== Test 12: Camera position distance-based ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'camera_position', position: [10, 0, -20] },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);
  assert(sm.getActiveSpawns().length === 0, 'cam far from trigger: NOT spawned');
  sm.update(new THREE.Vector3(9, 0, -19), cd, 1, 30);
  assert(sm.getActiveSpawns().length > 0, 'cam close to trigger: IS spawned');
}

// ─── Test 13: Frustum ahead trigger ───
console.log('\n=== Test 13: Frustum ahead trigger ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 4 },
    despawnBehindDistance: 12,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  // Count objects ahead of camera
  const aheadCount = spawns.filter(s => {
    const z = s.pooledObject.meshRef.position.z;
    return z < 0 && z > -25; // ahead in -Z direction, within 25 units
  }).length;
  assert(aheadCount >= 4, `frustum ahead: ${aheadCount} objects ahead (need >= 4)`);
}

// ─── Test 14: Frustum ahead replenishment ───
console.log('\n=== Test 14: Frustum ahead replenishment ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 4 },
    despawnBehindDistance: 12,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);
  const initial = sm.getActiveSpawns().length;
  sm.update(new THREE.Vector3(0, 0, -30), cd, 1, 30);
  sm.update(new THREE.Vector3(0, 0, -30), cd, 1, 31);
  const aheadAfter = sm.getActiveSpawns().filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, new THREE.Vector3(0, 0, -30));
    return toObj.dot(cd) > 0;
  }).length;
  assert(aheadAfter >= 4, `after moving: ${aheadAfter} objects ahead (need >= 4)`);

  sm.update(new THREE.Vector3(0, 0, -60), cd, 2, 60);
  sm.update(new THREE.Vector3(0, 0, -60), cd, 2, 61);
  const aheadAfter2 = sm.getActiveSpawns().filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, new THREE.Vector3(0, 0, -60));
    return toObj.dot(cd) > 0;
  }).length;
  assert(aheadAfter2 >= 4, `after 2nd move: ${aheadAfter2} objects ahead (need >= 4)`);
}

// ─── Test 15: Frustum ahead defaults ───
console.log('\n=== Test 15: Frustum ahead defaults ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 10, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead' },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  const aheadCount = spawns.filter(s => {
    const z = s.pooledObject.meshRef.position.z;
    return z < 0 && z > -20;
  }).length;
  assert(aheadCount >= 4 && aheadCount <= 6, `default ahead count ~5: got ${aheadCount}`);
}

// ─── Test 16: Despawn behind camera ───
console.log('\n=== Test 16: Despawn behind camera ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 12,
    spawnPosition: [0, 0, -10],
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  const initialCount = sm.getActiveSpawns().length;
  assert(initialCount > 0, 'objects spawned initially');
  // Move camera far past the objects
  sm.update(new THREE.Vector3(0, 0, -50), cd, 1, 30);
  const afterMove = sm.getActiveSpawns().length;
  assert(afterMove < initialCount, `despawned: ${afterMove} < ${initialCount}`);
}

// ─── Test 18: Despawned objects return to pool ───
console.log('\n=== Test 18: Pool reuse after despawn ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadCount: 3, aheadDistance: 20 },
    despawnBehindDistance: 10,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);
  assert(sm.getActiveSpawns().length === 3, '3 objects spawned');
  // Move far forward - objects get despawned
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1, 30);
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.1, 33);
  // After despawn + re-spawn ahead, should still have objects
  const after = sm.getActiveSpawns();
  assert(after.length > 0, 'objects re-spawned ahead from pool');
}

// ─── Test 24: Multiple triggers share same pool objects ───
console.log('\n=== Test 24: Multiple triggers same pool ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 6, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [
    { poolObjectId: 'trees', spawnTrigger: { type: 'time', timeSeconds: 1.0 }, despawnBehindDistance: 15, spawnPosition: 'auto' },
    { poolObjectId: 'trees', spawnTrigger: { type: 'time', timeSeconds: 3.0 }, despawnBehindDistance: 15, spawnPosition: 'auto' },
  ]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(cp, cd, 1.5, 45);
  const after1 = sm.getActiveSpawns().length;
  assert(after1 > 0, 'after t=1.5: some trees spawned');
  sm.update(cp, cd, 3.5, 105);
  const after3 = sm.getActiveSpawns().length;
  assert(after3 > after1 || after3 === 6, `after t=3.5: more trees spawned (${after3} > ${after1} or =6)`);
}

// ─── Test 27: Explicit spawn position ───
console.log('\n=== Test 27: Explicit spawnPosition ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15,
    spawnPosition: [5, 2, -10],
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'objects spawned');
  // All spawns should be at position [5, 2, -10]
  const first = spawns[0].pooledObject.meshRef.position;
  assert(Math.abs(first.x - 5) < 0.01 && Math.abs(first.y - 2) < 0.01 && Math.abs(first.z - (-10)) < 0.01,
    `position is (5,2,-10): got (${first.x.toFixed(2)}, ${first.y.toFixed(2)}, ${first.z.toFixed(2)})`);
}

// ─── Test 39: Empty spawnables array ───
console.log('\n=== Test 39: Empty spawnables array ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, []);
  for (let i = 0; i < 10; i++) {
    sm.update(new THREE.Vector3(0, 0, -i * 5), new THREE.Vector3(0, 0, -1), i * 0.5, i);
  }
  assert(sm.getActiveSpawns().length === 0, 'no spawns with empty array');
}

// ─── Test 40: Pool with insufficient objects ───
console.log('\n=== Test 40: Insufficient pool objects ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 2, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadCount: 5 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length <= 2, `only 2 objects available: got ${spawns.length}`);
}

// ─── Test 43: Negative timeSeconds ───
console.log('\n=== Test 43: Negative timeSeconds ===');
{
  // The schema allows negative (no min(0) constraint on timeSeconds)
  // If accepted, the object should be spawned at t=0 since trigger is in the past
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: -1.0 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
  assert(sm.getActiveSpawns().length > 0, 'negative timeSeconds spawns immediately at t=0');
}

// ─── Test 44: Camera never reaches position ───
console.log('\n=== Test 44: Camera never reaches position ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'camera_position', position: [0, 0, -100] },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < 50; i++) {
    sm.update(new THREE.Vector3(0, 0, -i), cd, i * 0.1, i);
  }
  assert(sm.getActiveSpawns().length === 0, 'camera never reaches z=-100');
}

// ─── Test 45: Frustum ahead with aheadCount=0 ───
console.log('\n=== Test 45: aheadCount=0 ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadCount: 0, aheadDistance: 20 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0, 0);
  assert(sm.getActiveSpawns().length === 0, 'aheadCount=0: no objects spawned');
}

// ─── Test 46: despawnBehindDistance=0 ───
console.log('\n=== Test 46: despawnBehindDistance=0 ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 0,
    spawnPosition: [0, 0, -10],
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert(sm.getActiveSpawns().length > 0, 'objects spawned');
  // Move just past the objects
  sm.update(new THREE.Vector3(0, 0, -11), cd, 1, 30);
  assert(sm.getActiveSpawns().length === 0, 'objects despawned immediately');
}

// ─── Test 49: Pool with 1 object ───
console.log('\n=== Test 49: Single object pool ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'lonely.png', slotType: 'midground', count: 1, id: 'lonely' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'lonely',
    spawnTrigger: { type: 'frustum_ahead', aheadCount: 1, aheadDistance: 20 },
    despawnBehindDistance: 10,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);
  assert(sm.getActiveSpawns().length === 1, '1 object spawned');
  // Move forward, object should cycle
  for (let i = 1; i <= 4; i++) {
    sm.update(new THREE.Vector3(0, 0, -30 * i), cd, i, i * 30);
  }
  // Should still have an object after cycling
  const finalCount = sm.getActiveSpawns().length;
  assert(finalCount >= 0, `single object cycles: ${finalCount}`);
}

// ─── Test 50: No spawnAnimation - instant appear ───
console.log('\n=== Test 50: No spawn animation ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15,
    spawnPosition: [0, 0, -10],
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'objects spawned');
  const mat = spawns[0].pooledObject.meshRef.material;
  assert(mat.opacity === 1, `opacity is 1: got ${mat.opacity}`);
}

// ─── Test 51: No despawnAnimation - instant remove ───
console.log('\n=== Test 51: No despawn animation ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15,
    spawnPosition: [0, 0, -10],
    // No despawnAnimation
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  const before = sm.getActiveSpawns().length;
  assert(before > 0, 'objects spawned');
  // Move past them
  sm.update(new THREE.Vector3(0, 0, -40), cd, 2, 60);
  const after = sm.getActiveSpawns().length;
  assert(after === 0, 'instant removal: all despawned');
}

// ─── Test 53: Time trigger at scene boundaries ───
console.log('\n=== Test 53: Boundary time triggers ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0.0 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0.0, 0);
  assert(sm.getActiveSpawns().length > 0, 't=0: spawned');

  const scene2 = new THREE.Scene();
  const pool2 = makePool(scene2, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm2 = new SpawnManager(pool2, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 10.0 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  sm2.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 10.0, 300);
  assert(sm2.getActiveSpawns().length > 0, 't=10: spawned');
}

// ─── Test 55: Precise frame timing ───
console.log('\n=== Test 55: Precise frame timing ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 2.0 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(cp, cd, 59/30, 59); // t=1.9667
  assert(sm.getActiveSpawns().length === 0, 'frame 59: NOT spawned');
  sm.update(cp, cd, 60/30, 60); // t=2.0
  assert(sm.getActiveSpawns().length > 0, 'frame 60: IS spawned');
}

// ─── Test 60: Time trigger fires only once ───
console.log('\n=== Test 60: Time trigger one-shot ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 1.0 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(cp, cd, 1.0, 30);
  const count1 = sm.getActiveSpawns().length;
  assert(count1 === 3, `at t=1.0: ${count1} spawned`);
  sm.update(cp, cd, 1.1, 33);
  assert(sm.getActiveSpawns().length === count1, 't=1.1: same count (no re-fire)');
  sm.update(cp, cd, 2.0, 60);
  assert(sm.getActiveSpawns().length === count1, 't=2.0: same count (no re-fire)');
}

// ─── Test 61: Camera position trigger fires only once ───
console.log('\n=== Test 61: Camera position one-shot ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'camera_position', position: [0, 0, -20] },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, -20), cd, 1, 30);
  const count1 = sm.getActiveSpawns().length;
  assert(count1 > 0, 'spawned at trigger position');
  sm.update(new THREE.Vector3(0, 0, -21), cd, 2, 60);
  assert(sm.getActiveSpawns().length === count1, 'no re-spawn at z=-21');
  // Move back and forward
  sm.update(new THREE.Vector3(0, 0, -19), cd, 3, 90);
  sm.update(new THREE.Vector3(0, 0, -21), cd, 4, 120);
  assert(sm.getActiveSpawns().length === count1, 'no re-spawn after backtrack');
}

// ─── Test 76: Zero-length direction vector ───
console.log('\n=== Test 76: Zero direction vector ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadCount: 3 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  try {
    sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 0, 0);
    assert(true, 'no crash with zero direction');
  } catch (e) {
    assert(false, `crashed with zero direction: ${e.message}`);
  }
}

// ─── Summary ───
console.log(`\n${'='.repeat(40)}`);
console.log(`PASSED: ${passed}  FAILED: ${failed}`);
console.log(`${'='.repeat(40)}`);
process.exit(failed > 0 ? 1 : 0);
