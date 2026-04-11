import { SpawnManager } from './dist/scenes/spawn-manager.js';
import { ObjectPool } from './dist/scenes/object-pool.js';
import * as THREE from 'three';

// No monkey-patching, clean test
const scene = new THREE.Scene();
const pool = new ObjectPool(scene, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool.initialize();
for (const obj of pool.getPooledObjects()) { pool.releaseObject(obj); }
console.log('Pool available:', pool.getAvailableCount());

const sm = new SpawnManager(pool, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 0 },
  despawnBehindDistance: 15,
  spawnPosition: [0, 0, -10],
}]);

const cd = new THREE.Vector3(0, 0, -1);

// Spawn
sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
console.log('After spawn:', sm.getActiveSpawns().length);

// Check positions
for (const s of sm.getActiveSpawns()) {
  console.log('  mesh pos:', s.pooledObject.meshRef.position.x, s.pooledObject.meshRef.position.y, s.pooledObject.meshRef.position.z);
  console.log('  base pos:', s.basePosition);
  console.log('  state:', s.state);
}

// Despawn
sm.update(new THREE.Vector3(0, 0, -40), cd, 2, 60);
const remaining = sm.getActiveSpawns();
console.log('After despawn:', remaining.length);

for (const s of remaining) {
  const p = s.pooledObject.meshRef.position;
  const toObj = new THREE.Vector3().subVectors(p, new THREE.Vector3(0, 0, -40));
  const dot = toObj.dot(cd);
  console.log('  REMAINING: mesh pos:', p.x, p.y, p.z, 'dot:', dot, 'state:', s.state, 'isActive:', s.pooledObject.isActive);
}

// Check: are the remaining spawns the SAME objects or new ones?
console.log('\nPool state:');
for (const obj of pool.getPooledObjects()) {
  console.log('  id:', obj.id, 'isActive:', obj.isActive, 'pos:', obj.meshRef.position.x, obj.meshRef.position.y, obj.meshRef.position.z);
}
