import { SpawnManager } from './dist/scenes/spawn-manager.js';
import { ObjectPool } from './dist/scenes/object-pool.js';
import * as THREE from 'three';

// Detailed debug for test 51
const scene = new THREE.Scene();
const pool = new ObjectPool(scene, {
  objects: [{ src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' }],
  placementStrategy: 'random_offset',
});
pool.initialize();
console.log('Pool objects:', pool.getPooledObjects().length);
console.log('Active before release:', pool.getActiveCount());
for (const obj of pool.getPooledObjects()) { pool.releaseObject(obj); }
console.log('Active after release:', pool.getActiveCount());
console.log('Available:', pool.getAvailableCount());

const sm = new SpawnManager(pool, [{
  poolObjectId: 'trees',
  spawnTrigger: { type: 'time', timeSeconds: 0 },
  despawnBehindDistance: 15,
  spawnPosition: [0, 0, -10],
}]);
const cd = new THREE.Vector3(0, 0, -1);

// First update - spawn
sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
console.log('\nAfter spawn update:');
console.log('  ActiveSpawns:', sm.getActiveSpawns().length);
console.log('  Pool active:', pool.getActiveCount());
sm.getActiveSpawns().forEach((s, i) => {
  const p = s.pooledObject.meshRef.position;
  console.log(`  [${i}] pos=(${p.x},${p.y},${p.z}) state=${s.state} isActive=${s.pooledObject.isActive}`);
});

// Second update - despawn
console.log('\nCalling update with cam at (0,0,-40)...');
sm.update(new THREE.Vector3(0, 0, -40), cd, 2, 60);
console.log('After despawn update:');
console.log('  ActiveSpawns:', sm.getActiveSpawns().length);
console.log('  Pool active:', pool.getActiveCount());
console.log('  Pool available:', pool.getAvailableCount());
sm.getActiveSpawns().forEach((s, i) => {
  const p = s.pooledObject.meshRef.position;
  const toObj = new THREE.Vector3().subVectors(p, new THREE.Vector3(0, 0, -40));
  const dot = toObj.dot(cd);
  console.log(`  [${i}] pos=(${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}) dot=${dot.toFixed(2)} state=${s.state}`);
});

// Check scene children
console.log('\nScene children:', scene.children.length);
scene.children.forEach((c, i) => {
  console.log(`  [${i}] pos=(${c.position.x.toFixed(2)},${c.position.y.toFixed(2)},${c.position.z.toFixed(2)})`);
});
