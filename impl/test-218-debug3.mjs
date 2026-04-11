import { SpawnManager } from './dist/scenes/spawn-manager.js';
import { ObjectPool } from './dist/scenes/object-pool.js';
import * as THREE from 'three';

// Monkey-patch checkDespawns to add debug
const origUpdate = SpawnManager.prototype.update;
SpawnManager.prototype.update = function(cp, cd, st, frame) {
  console.log(`  update(cam=${cp.z.toFixed(1)}, t=${st}, f=${frame}) spawns=${this.getActiveSpawns().length}`);
  return origUpdate.call(this, cp, cd, st, frame);
};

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

console.log('--- First update (spawn) ---');
sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
console.log('  result: activeSpawns =', sm.getActiveSpawns().length);

console.log('--- Second update (despawn) ---');
sm.update(new THREE.Vector3(0, 0, -40), cd, 2, 60);
console.log('  result: activeSpawns =', sm.getActiveSpawns().length);

// Try calling again
console.log('--- Third update (cleanup) ---');
sm.update(new THREE.Vector3(0, 0, -40), cd, 2.1, 63);
console.log('  result: activeSpawns =', sm.getActiveSpawns().length);

console.log('--- Fourth update ---');
sm.update(new THREE.Vector3(0, 0, -40), cd, 2.2, 66);
console.log('  result: activeSpawns =', sm.getActiveSpawns().length);
