import { SpawnManager } from './dist/scenes/spawn-manager.js';
import { ObjectPool } from './dist/scenes/object-pool.js';
import * as THREE from 'three';

// Debug test 51: instant despawn
const scene = new THREE.Scene();
const pool = new ObjectPool(scene, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool.initialize();
for (const obj of pool.getPooledObjects()) { pool.releaseObject(obj); }

const sm = new SpawnManager(pool, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 0 },
  despawnBehindDistance: 15,
  spawnPosition: [0, 0, -10],
}]);
const cd = new THREE.Vector3(0, 0, -1);
sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
console.log('spawns after t=0:', sm.getActiveSpawns().length);
for (const s of sm.getActiveSpawns()) {
  const p = s.pooledObject.meshRef.position;
  console.log('  pos:', p.x, p.y, p.z, 'state:', s.state);
}
// Move camera far forward
sm.update(new THREE.Vector3(0, 0, -40), cd, 2, 60);
console.log('spawns after move to z=-40:', sm.getActiveSpawns().length);
for (const s of sm.getActiveSpawns()) {
  const p = s.pooledObject.meshRef.position;
  const toObj = new THREE.Vector3().subVectors(p, new THREE.Vector3(0, 0, -40));
  const dot = toObj.dot(cd);
  console.log('  pos:', p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2), 'dot:', dot.toFixed(2), 'state:', s.state);
}

// Debug test 46: despawnBehindDistance=0
console.log('\n--- Test 46 debug ---');
const scene2 = new THREE.Scene();
const pool2 = new ObjectPool(scene2, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool2.initialize();
for (const obj of pool2.getPooledObjects()) { pool2.releaseObject(obj); }

const sm2 = new SpawnManager(pool2, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 0 },
  despawnBehindDistance: 0,
  spawnPosition: [0, 0, -10],
}]);
sm2.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
console.log('spawns after t=0:', sm2.getActiveSpawns().length);
sm2.update(new THREE.Vector3(0, 0, -11), cd, 1, 30);
console.log('spawns after cam at z=-11:', sm2.getActiveSpawns().length);
for (const s of sm2.getActiveSpawns()) {
  const p = s.pooledObject.meshRef.position;
  const toObj = new THREE.Vector3().subVectors(p, new THREE.Vector3(0, 0, -11));
  const dot = toObj.dot(cd);
  console.log('  pos:', p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2), 'dot:', dot.toFixed(2), 'behind dist check: dot < -0 =', dot < 0);
}
