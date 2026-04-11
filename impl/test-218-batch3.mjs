import { SpawnManager } from './dist/scenes/spawn-manager.js';
import { ObjectPool } from './dist/scenes/object-pool.js';
import { PlaneAnimator } from './dist/scenes/plane-animator.js';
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
  for (const obj of pool.getPooledObjects()) { pool.releaseObject(obj); }
  return pool;
}

// ─── Test 19: Spawn animation - fade from 0 to 1 ───
console.log('\n=== Test 19: Spawn animation opacity ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 2.0 },
    despawnBehindDistance: 15,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0, easing: 'ease_in' },
        { time: 0.5, value: 1 },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  // Spawn at t=2.0
  sm.update(cp, cd, 2.0, 60);
  let spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'objects spawned');
  const mat0 = spawns[0].pooledObject.meshRef.material;
  assert(Math.abs(mat0.opacity - 0) < 0.01, `opacity at spawn time ~0: got ${mat0.opacity.toFixed(3)}`);

  // Simulate frames over 0.5s
  sm.update(cp, cd, 2.1, 63);
  sm.update(cp, cd, 2.2, 66);
  sm.update(cp, cd, 2.3, 69);
  sm.update(cp, cd, 2.4, 72);

  // Check at ~0.25s after spawn
  spawns = sm.getActiveSpawns();
  const midOpacity = (spawns[0].pooledObject.meshRef.material).opacity;
  assert(midOpacity > 0 && midOpacity < 1, `opacity increasing: ${midOpacity.toFixed(3)}`);

  // At 0.5s after spawn
  sm.update(cp, cd, 2.5, 75);
  spawns = sm.getActiveSpawns();
  const finalOpacity = (spawns[0].pooledObject.meshRef.material).opacity;
  assert(Math.abs(finalOpacity - 1) < 0.01, `opacity at 0.5s = 1: got ${finalOpacity.toFixed(3)}`);
}

// ─── Test 20: Despawn animation - fade from 1 to 0 ───
console.log('\n=== Test 20: Despawn animation opacity ===');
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
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 0.3, value: 0, easing: 'ease_out' },
      ],
    },
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert(sm.getActiveSpawns().length > 0, 'objects spawned');

  // Move camera past objects to trigger despawn
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1, 30);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'despawn animation in progress (still active)');
  const despawning = spawns.filter(s => s.state === 'despawning');
  assert(despawning.length > 0, 'some objects are in despawning state');

  // Over the next 0.3s
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.1, 33);
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.2, 36);
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.3, 39);
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.35, 41);
  // After 0.3s, despawn animation should complete and objects removed
  const afterDespawn = sm.getActiveSpawns();
  assert(afterDespawn.length === 0, `all despawned after animation: ${afterDespawn.length}`);
}

// ─── Test 21: No visible pop-in with animation ───
console.log('\n=== Test 21: No visible pop-in ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 1.0 },
    despawnBehindDistance: 15,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0 },
        { time: 0.5, value: 1 },
      ],
    },
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 1.0, 30);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'objects spawned');
  const mat = spawns[0].pooledObject.meshRef.material;
  assert(mat.opacity === 0, `opacity is 0 at spawn: got ${mat.opacity}`);
  assert(mat.transparent === true, 'material.transparent is true');
}

// ─── Test 22: No visible pop-out with animation ───
console.log('\n=== Test 22: No visible pop-out ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 10,
    spawnPosition: [0, 0, -10],
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 0.3, value: 0 },
      ],
    },
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  // Move camera to trigger despawn zone
  sm.update(new THREE.Vector3(0, 0, -25), cd, 1, 30);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'objects still present during despawn animation');
  const despawning = spawns.filter(s => s.state === 'despawning');
  assert(despawning.length > 0, 'despawn animation started');
  // Verify the object is NOT instantly removed
  assert(spawns.length > 0, 'not instantly popped out');
}

// ─── Test 23: Spawn animation uses PlaneAnimator ───
console.log('\n=== Test 23: PlaneAnimator integration ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  // Multi-track animation
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      position: [
        { time: 0, value: [0, -5, 0] },
        { time: 1.0, value: [0, 0, 0] },
      ],
      opacity: [
        { time: 0, value: 0 },
        { time: 0.5, value: 1 },
      ],
      scale: [
        { time: 0, value: 0 },
        { time: 1.0, value: 1 },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 0, 0);
  let spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'objects spawned');

  // Check PlaneAnimator is used internally
  const s0 = spawns[0];
  const mat = s0.pooledObject.meshRef.material;
  assert(mat.opacity === 0, 'opacity starts at 0');
  assert(s0.pooledObject.meshRef.position.y < -4, `position offset applied: y=${s0.pooledObject.meshRef.position.y.toFixed(2)}`);

  // Advance animation
  sm.update(cp, cd, 0.5, 15);
  spawns = sm.getActiveSpawns();
  const s1 = spawns[0];
  const mat1 = s1.pooledObject.meshRef.material;
  assert(mat1.opacity >= 0.9, `opacity at 0.5s ~1: got ${mat1.opacity.toFixed(3)}`);

  // After full animation duration
  sm.update(cp, cd, 1.0, 30);
  spawns = sm.getActiveSpawns();
  const s2 = spawns[0];
  assert(s2.state === 'active', 'state transitions to active after animation');
}

// ─── Test 28: Spawn animation position offset ───
console.log('\n=== Test 28: Position offset animation ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      position: [
        { time: 0, value: [0, -5, 0] },
        { time: 1.0, value: [0, 0, 0] },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 0, 0);
  let p = sm.getActiveSpawns()[0].pooledObject.meshRef.position;
  assert(Math.abs(p.y - (-5)) < 0.1, `at spawn: y=-5 (base 0 + offset -5): got ${p.y.toFixed(2)}`);
  assert(Math.abs(p.z - (-10)) < 0.1, `at spawn: z=-10: got ${p.z.toFixed(2)}`);

  sm.update(cp, cd, 0.5, 15);
  p = sm.getActiveSpawns()[0].pooledObject.meshRef.position;
  assert(Math.abs(p.y - (-2.5)) < 0.3, `at 0.5s: y~-2.5: got ${p.y.toFixed(2)}`);

  sm.update(cp, cd, 1.0, 30);
  p = sm.getActiveSpawns()[0].pooledObject.meshRef.position;
  assert(Math.abs(p.y - 0) < 0.1, `at 1.0s: y=0: got ${p.y.toFixed(2)}`);
}

// ─── Test 29: Spawn animation with scale track ───
console.log('\n=== Test 29: Scale animation ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      scale: [
        { time: 0, value: 0 },
        { time: 0.5, value: 1 },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 0, 0);
  let s = sm.getActiveSpawns()[0].pooledObject.meshRef.scale;
  assert(Math.abs(s.x) < 0.01 && Math.abs(s.y) < 0.01, `scale at 0s ~0: got ${s.x.toFixed(2)}`);

  sm.update(cp, cd, 0.25, 8);
  s = sm.getActiveSpawns()[0].pooledObject.meshRef.scale;
  const expected25 = 0.5; // linear midpoint
  assert(Math.abs(s.x / 3 - expected25) < 0.15, `scale at 0.25s ~0.5: got ${(s.x/3).toFixed(2)}`);

  sm.update(cp, cd, 0.5, 15);
  s = sm.getActiveSpawns()[0].pooledObject.meshRef.scale;
  // Base scale for midground is [3, 3, 1]. Scale animation * base scale.
  assert(Math.abs(s.x - 3) < 0.1, `scale at 0.5s: x=${s.x.toFixed(2)} (base=3 * 1)`);
}

// ─── Test 30: Spawn animation with ease_in differs from linear ───
console.log('\n=== Test 30: Easing differs from linear ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0, easing: 'ease_in' },
        { time: 1.0, value: 1 },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 0, 0);
  sm.update(cp, cd, 0.5, 15);
  const mat = sm.getActiveSpawns()[0].pooledObject.meshRef.material;
  // ease_in is quadratic: midpoint = 0.25, not 0.5
  assert(mat.opacity < 0.5, `ease_in at midpoint < 0.5: got ${mat.opacity.toFixed(3)}`);
}

// ─── Test 31: PlaneAnimator internal usage ───
console.log('\n=== Test 31: PlaneAnimator internal usage ===');
{
  // Verify the import exists
  assert(typeof PlaneAnimator === 'function', 'PlaneAnimator importable');

  // Verify SpawnManager uses it (already tested via Test 23/28/29)
  // Check source code import
  const fs = await import('fs');
  const source = fs.readFileSync('./src/scenes/spawn-manager.ts', 'utf8');
  assert(source.includes("from './plane-animator.js'"), 'imports from plane-animator.js');
  assert(source.includes('PlaneAnimator'), 'uses PlaneAnimator');
}

// ─── Test 56: Despawn animation duration prevents premature return ───
console.log('\n=== Test 56: Despawn animation duration ===');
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
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 1.0, value: 0 },
      ],
    },
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);

  // Trigger despawn
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1, 30);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length > 0, 'still active during despawn animation');

  // 0.5s into despawn animation
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.5, 45);
  assert(sm.getActiveSpawns().length > 0, '0.5s in: still active');
  const midMat = sm.getActiveSpawns()[0].pooledObject.meshRef.material;
  assert(midMat.opacity < 0.6, `opacity midway ~0.5: got ${midMat.opacity.toFixed(3)}`);

  // After 1.0s, animation complete
  sm.update(new THREE.Vector3(0, 0, -40), cd, 2.0, 60);
  sm.update(new THREE.Vector3(0, 0, -40), cd, 2.1, 63);
  assert(sm.getActiveSpawns().length === 0, 'all removed after animation');
  assert(pool.getAvailableCount() === 3, 'all returned to pool');
}

// ─── Test 57: Easing functions from OBJ-206 ───
console.log('\n=== Test 57: ease_in_out_cubic ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0, easing: 'ease_in_out_cubic' },
        { time: 1.0, value: 1 },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 0, 0);
  sm.update(cp, cd, 0.5, 15);
  const mat = sm.getActiveSpawns()[0].pooledObject.meshRef.material;
  // ease_in_out_cubic at 0.5 = 4*(0.5)^3 = 0.5
  assert(Math.abs(mat.opacity - 0.5) < 0.1, `ease_in_out_cubic at 0.5 ~0.5: got ${mat.opacity.toFixed(3)}`);

  sm.update(cp, cd, 0.25, 8);
  const mat25 = sm.getActiveSpawns()[0].pooledObject.meshRef.material;
  assert(mat25.opacity < 0.25, `at 0.25: opacity < 0.25 (cubic ease-in): got ${mat25.opacity.toFixed(3)}`);
}

// ─── Test 59: Spawn timestamps for animation timing ───
console.log('\n=== Test 59: Animation timing relative to spawn time ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 3.0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0 },
        { time: 1.0, value: 1 },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 3.0, 90);
  assert((sm.getActiveSpawns()[0].pooledObject.meshRef.material).opacity === 0, 'opacity=0 at t=3.0 (spawn time)');

  sm.update(cp, cd, 3.5, 105);
  const mid = (sm.getActiveSpawns()[0].pooledObject.meshRef.material).opacity;
  assert(Math.abs(mid - 0.5) < 0.1, `at t=3.5 (0.5s after spawn): opacity ~0.5: got ${mid.toFixed(3)}`);

  sm.update(cp, cd, 4.0, 120);
  const end = (sm.getActiveSpawns()[0].pooledObject.meshRef.material).opacity;
  assert(Math.abs(end - 1.0) < 0.01, `at t=4.0 (1.0s after spawn): opacity ~1.0: got ${end.toFixed(3)}`);
}

// ─── Test 80: material.transparent = true during animation ───
console.log('\n=== Test 80: transparent during opacity animation ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0 },
        { time: 1.0, value: 1 },
      ],
    },
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
  const mat = sm.getActiveSpawns()[0].pooledObject.meshRef.material;
  assert(mat.transparent === true, 'material.transparent = true during animation');
}

// ─── Test 81: Despawn animation opacity on mesh ───
console.log('\n=== Test 81: Despawn animation opacity on mesh ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15,
    spawnPosition: [0, 0, -10],
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 0.5, value: 0 },
      ],
    },
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert((sm.getActiveSpawns()[0].pooledObject.meshRef.material).opacity === 1, 'opacity=1 initially');

  // Trigger despawn
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1, 30);
  // 0.25s into despawn
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.25, 38);
  const midO = (sm.getActiveSpawns()[0].pooledObject.meshRef.material).opacity;
  assert(Math.abs(midO - 0.5) < 0.15, `at 0.25s despawn: opacity ~0.5: got ${midO.toFixed(3)}`);

  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.5, 45);
  sm.update(new THREE.Vector3(0, 0, -40), cd, 1.6, 48);
  assert(sm.getActiveSpawns().length === 0, 'removed after despawn animation');
}

// ─── Test 82: Spawn animation with rotation track ───
console.log('\n=== Test 82: Rotation offset animation ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      rotation: [
        { time: 0, value: [0, Math.PI, 0] },
        { time: 1.0, value: [0, 0, 0] },
      ],
    },
  }]);
  const cp = new THREE.Vector3(0, 0, 5);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(cp, cd, 0, 0);
  const r0 = sm.getActiveSpawns()[0].pooledObject.meshRef.rotation;
  // Base rotation is [0,0,0], offset is [0, PI, 0]
  assert(Math.abs(r0.y - Math.PI) < 0.1, `rotation at 0s: y~PI: got ${r0.y.toFixed(3)}`);

  sm.update(cp, cd, 1.0, 30);
  const r1 = sm.getActiveSpawns()[0].pooledObject.meshRef.rotation;
  assert(Math.abs(r1.y - 0) < 0.1, `rotation at 1.0s: y~0: got ${r1.y.toFixed(3)}`);
}

// ─── Summary ───
console.log(`\n${'='.repeat(40)}`);
console.log(`PASSED: ${passed}  FAILED: ${failed}`);
console.log(`${'='.repeat(40)}`);
process.exit(failed > 0 ? 1 : 0);
