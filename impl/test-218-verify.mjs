import { SpawnManager, SpawnTriggerSchema, SpawnableObjectSchema, SpawnPlaneAnimationSchema } from './dist/scenes/spawn-manager.js';
import { ObjectPool, PooledObjectDefSchema, ObjectPoolConfigSchema } from './dist/scenes/object-pool.js';
import * as THREE from 'three';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

// ─── Test 1: Module exists and SpawnManager is a class ───
console.log('\n=== Test 1: SpawnManager module exists ===');
assert(typeof SpawnManager === 'function', 'SpawnManager is a function/class');
assert(SpawnManager.prototype.update !== undefined, 'SpawnManager has update method');
assert(SpawnManager.prototype.getActiveSpawns !== undefined, 'SpawnManager has getActiveSpawns method');

// ─── Test 2: SpawnTrigger interface via Zod ───
console.log('\n=== Test 2: SpawnTrigger schema ===');
const t1 = SpawnTriggerSchema.parse({ type: 'time', timeSeconds: 2.0 });
assert(t1.type === 'time', 'time trigger parsed');
assert(t1.timeSeconds === 2.0, 'timeSeconds parsed');

const t2 = SpawnTriggerSchema.parse({ type: 'camera_position', position: [0, 0, -20] });
assert(t2.type === 'camera_position', 'camera_position trigger parsed');
assert(Array.isArray(t2.position) && t2.position[2] === -20, 'position parsed');

const t3 = SpawnTriggerSchema.parse({ type: 'frustum_ahead' });
assert(t3.aheadDistance === 20, 'aheadDistance defaults to 20');
assert(t3.aheadCount === 5, 'aheadCount defaults to 5');

// Verify invalid type is rejected
try {
  SpawnTriggerSchema.parse({ type: 'invalid_trigger' });
  assert(false, 'should reject invalid trigger type');
} catch (e) {
  assert(true, 'rejects invalid trigger type');
}

// ─── Test 3: SpawnableObject schema ───
console.log('\n=== Test 3: SpawnableObject schema ===');
const so = SpawnableObjectSchema.parse({
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 2.0 },
});
assert(so.poolObjectId === 'trees', 'poolObjectId parsed');
assert(so.despawnBehindDistance === 15, 'despawnBehindDistance defaults to 15');
assert(so.spawnPosition === 'auto', 'spawnPosition defaults to auto');
assert(so.spawnAnimation === undefined, 'spawnAnimation optional');
assert(so.despawnAnimation === undefined, 'despawnAnimation optional');

// ─── Test 4: SpawnManager constructor ───
console.log('\n=== Test 4: SpawnManager constructor ===');
const scene = new THREE.Scene();
const pool = new ObjectPool(scene, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool.initialize();
const spawnables = [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 2.0 },
  despawnBehindDistance: 15,
  spawnPosition: 'auto',
}];
const sm = new SpawnManager(pool, spawnables);
assert(sm !== undefined, 'SpawnManager constructed');
assert(typeof sm.update === 'function', 'has update method');

// ─── Test 5: update method signature ───
console.log('\n=== Test 5: update method ===');
const result = sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
assert(result === undefined, 'update returns void');

// ─── Test 6: getActiveSpawns ───
console.log('\n=== Test 6: getActiveSpawns ===');
const scene2 = new THREE.Scene();
const pool2 = new ObjectPool(scene2, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool2.initialize();
// Make objects inactive so they can be acquired
for (const obj of pool2.getPooledObjects()) {
  pool2.releaseObject(obj);
}
const sm2 = new SpawnManager(pool2, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 0 },
  despawnBehindDistance: 15,
  spawnPosition: 'auto',
}]);
assert(sm2.getActiveSpawns().length === 0, 'before update: no active spawns');
sm2.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
assert(sm2.getActiveSpawns().length > 0, 'after update at t=0: has active spawns');

// ─── Test 7: Re-exports from index.ts ───
console.log('\n=== Test 7: Barrel exports ===');
const scenes = await import('./dist/scenes/index.js');
assert(typeof scenes.SpawnManager === 'function', 'SpawnManager exported from index');
assert(scenes.SpawnTriggerSchema !== undefined, 'SpawnTriggerSchema exported');
assert(scenes.SpawnableObjectSchema !== undefined, 'SpawnableObjectSchema exported');

// ─── Test 8: Time trigger - objects spawn at timestamp, not before ───
console.log('\n=== Test 8: Time trigger timing ===');
const scene8 = new THREE.Scene();
const pool8 = new ObjectPool(scene8, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool8.initialize();
for (const obj of pool8.getPooledObjects()) { pool8.releaseObject(obj); }
const sm8 = new SpawnManager(pool8, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 2.0 },
  despawnBehindDistance: 15,
  spawnPosition: 'auto',
}]);
const camPos = new THREE.Vector3(0, 0, 5);
const camDir = new THREE.Vector3(0, 0, -1);
sm8.update(camPos, camDir, 0.5, 15);
assert(sm8.getActiveSpawns().length === 0, 't=0.5: NOT spawned');
sm8.update(camPos, camDir, 1.0, 30);
assert(sm8.getActiveSpawns().length === 0, 't=1.0: NOT spawned');
sm8.update(camPos, camDir, 2.0, 60);
assert(sm8.getActiveSpawns().length > 0, 't=2.0: IS spawned');
sm8.update(camPos, camDir, 3.0, 90);
assert(sm8.getActiveSpawns().length > 0, 't=3.0: remains spawned');

// ─── Test 9: Time trigger at t=0 ───
console.log('\n=== Test 9: Time trigger at t=0 ===');
const scene9 = new THREE.Scene();
const pool9 = new ObjectPool(scene9, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool9.initialize();
for (const obj of pool9.getPooledObjects()) { pool9.releaseObject(obj); }
const sm9 = new SpawnManager(pool9, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 0 },
  despawnBehindDistance: 15,
  spawnPosition: 'auto',
}]);
sm9.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
assert(sm9.getActiveSpawns().length > 0, 'spawned at t=0');

// ─── Test 33: Zod schemas exported ───
console.log('\n=== Test 33: Zod schema exports ===');
assert(SpawnTriggerSchema !== undefined, 'SpawnTriggerSchema exported');
assert(SpawnableObjectSchema !== undefined, 'SpawnableObjectSchema exported');
// Verify validation
const valid = SpawnableObjectSchema.safeParse({
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 2.0 },
  despawnBehindDistance: 15,
  spawnPosition: 'auto',
});
assert(valid.success, 'valid config parses');
const invalid = SpawnableObjectSchema.safeParse({ spawnTrigger: { type: 'time' } });
assert(!invalid.success, 'invalid config (missing poolObjectId) fails');

// ─── Test 34: ObjectPoolConfigSchema with spawning ───
console.log('\n=== Test 34: ObjectPoolConfigSchema with spawning ===');
const poolCfg = ObjectPoolConfigSchema.parse({
  enabled: true,
  objects: [{ src: 'tree.png', slotType: 'midground', count: 8 }],
  spawning: [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 4 },
    despawnBehindDistance: 12,
  }],
});
assert(Array.isArray(poolCfg.spawning), 'spawning is array');
assert(poolCfg.spawning.length === 1, 'spawning has 1 entry');
assert(poolCfg.spawning[0].poolObjectId === 'trees', 'poolObjectId correct');

// ─── Test 35: Invalid trigger type rejected ───
console.log('\n=== Test 35: Invalid trigger type rejected ===');
const invalidTrigger = SpawnTriggerSchema.safeParse({ type: 'invalid_trigger' });
assert(!invalidTrigger.success, 'invalid trigger type rejected');

// ─── Test 36: Defaults for omitted optional fields ───
console.log('\n=== Test 36: Schema defaults ===');
const minimal = SpawnableObjectSchema.parse({
  poolObjectId: 'trees',
  spawnTrigger: { type: 'frustum_ahead' },
});
assert(minimal.despawnBehindDistance === 15, 'despawnBehindDistance defaults to 15');
assert(minimal.spawnTrigger.aheadDistance === 20, 'aheadDistance defaults to 20');
assert(minimal.spawnTrigger.aheadCount === 5, 'aheadCount defaults to 5');
assert(minimal.spawnPosition === 'auto', 'spawnPosition defaults to auto');

// ─── Test 47: Invalid poolObjectId ───
console.log('\n=== Test 47: Invalid poolObjectId ===');
const scene47 = new THREE.Scene();
const pool47 = new ObjectPool(scene47, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'actual_trees' }],
  placementStrategy: 'random_offset',
});
pool47.initialize();
try {
  new SpawnManager(pool47, [{
    poolObjectId: 'nonexistent_pool',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  assert(false, 'should throw for invalid poolObjectId');
} catch (e) {
  assert(e.message.includes('nonexistent_pool'), 'error mentions the bad poolObjectId');
}

// ─── Test 79: PooledObjectDef with id field ───
console.log('\n=== Test 79: PooledObjectDef id field ===');
const defWithId = PooledObjectDefSchema.parse({
  src: 'tree.png', slotType: 'midground', count: 8, id: 'trees',
});
assert(defWithId.id === 'trees', 'id field parsed correctly');
const defWithoutId = PooledObjectDefSchema.parse({
  src: 'tree.png', slotType: 'midground', count: 8,
});
assert(defWithoutId.id === undefined, 'id field optional');

// ─── Summary ───
console.log(`\n${'='.repeat(40)}`);
console.log(`PASSED: ${passed}  FAILED: ${failed}`);
console.log(`${'='.repeat(40)}`);
process.exit(failed > 0 ? 1 : 0);
