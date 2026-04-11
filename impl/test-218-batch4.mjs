import { SpawnManager } from './dist/scenes/spawn-manager.js';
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
  for (const obj of pool.getPooledObjects()) { pool.releaseObject(obj); }
  return pool;
}

// ─── Test 17: despawnBehindDistance default = 15 ───
console.log('\n=== Test 17: despawnBehindDistance default ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15, // explicitly using the default value
    spawnPosition: [0, 0, -10],
  }]);
  const cd = new THREE.Vector3(0, 0, -1);

  // Spawn at t=0
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert(sm.getActiveSpawns().length === 3, 'spawned 3 objects');

  // Move camera to -10 (objects at z=-10, so dot=0 → not behind by 15 yet)
  sm.update(new THREE.Vector3(0, 0, -10), cd, 0.5, 15);
  assert(sm.getActiveSpawns().length === 3, 'objects still active at z=-10 (0 behind)');

  // Move camera to -20 → objects 10 behind, still < 15
  sm.update(new THREE.Vector3(0, 0, -20), cd, 1.0, 30);
  assert(sm.getActiveSpawns().length === 3, 'objects still active at z=-20 (10 behind < 15)');

  // Move camera to -26 → objects 16 behind, > 15 → should despawn
  sm.update(new THREE.Vector3(0, 0, -26), cd, 1.5, 45);
  assert(sm.getActiveSpawns().length === 0, 'all despawned at z=-26 (16 behind > 15)');
}

// ─── Test 25: ObjectPool integration over 60 frames ───
console.log('\n=== Test 25: ObjectPool integration ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
    despawnBehindDistance: 12,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  let noError = true;
  for (let f = 0; f < 60; f++) {
    try {
      const z = -f;
      sm.update(new THREE.Vector3(0, 0, z), cd, f / 30, f);
    } catch (e) {
      noError = false;
      console.log('  Error at frame', f, e.message);
      break;
    }
  }
  assert(noError, 'no errors during 60 frames');
  assert(pool.getActiveCount() >= 0, 'pool active count non-negative');
  // Scene graph integrity: children should not exceed pool size
  assert(scene.children.length <= 5, `scene children <= pool size: ${scene.children.length}`);
}

// ─── Test 26: spawnPosition 'auto' uses slot placement ───
console.log('\n=== Test 26: spawnPosition auto ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 100,
    spawnPosition: 'auto',
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length === 1, 'one object spawned');
  const p = spawns[0].pooledObject.meshRef.position;
  // Auto position should not be exactly (0,0,0) — slot placement assigns real coords
  const notZero = p.x !== 0 || p.y !== 0 || p.z !== 0;
  assert(notZero, `auto position is not (0,0,0): (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
}

// ─── Test 32: Imports from correct module paths ───
console.log('\n=== Test 32: Import paths ===');
{
  const fs = await import('fs');
  const source = fs.readFileSync('./src/scenes/spawn-manager.ts', 'utf8');
  assert(source.includes("from './object-pool.js'"), 'imports from ./object-pool.js');
  assert(source.includes("from './plane-animator.js'"), 'imports from ./plane-animator.js');
  assert(source.includes('ObjectPool'), 'uses ObjectPool');
  assert(source.includes('PooledObject'), 'uses PooledObject type');
  assert(source.includes('PlaneAnimator'), 'uses PlaneAnimator');
}

// ─── Test 37: SpawnManager with existing pool recycle settings ───
console.log('\n=== Test 37: Pool recycle integration ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
  ], { recycleDistanceBehind: 10, spawnDistanceAhead: 30 });
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 4 },
    despawnBehindDistance: 12,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  let noError = true;
  for (let f = 0; f < 100; f++) {
    try {
      sm.update(new THREE.Vector3(0, 0, -f), cd, f / 30, f);
    } catch (e) {
      noError = false;
      console.log('  Error at frame', f, e.message);
      break;
    }
  }
  assert(noError, 'no errors in 100 frames with recycle settings');
  // Objects should still be maintained ahead
  const aheadSpawns = sm.getActiveSpawns().filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, new THREE.Vector3(0, 0, -99));
    return toObj.dot(cd) > 0;
  });
  assert(aheadSpawns.length > 0, `objects still ahead: ${aheadSpawns.length}`);
  assert(sm.getActiveSpawns().length <= 8, `no object leak: ${sm.getActiveSpawns().length}`);
}

// ─── Test 38: Easing validation in schema ───
console.log('\n=== Test 38: Easing validation ===');
{
  const { SpawnPlaneAnimationSchema } = await import('./dist/scenes/spawn-manager.js');
  // Valid easing
  const validResult = SpawnPlaneAnimationSchema.safeParse({
    opacity: [
      { time: 0, value: 0, easing: 'ease_in_out' },
      { time: 1.0, value: 1 },
    ],
  });
  assert(validResult.success, 'valid easing passes');

  // Invalid easing
  const invalidResult = SpawnPlaneAnimationSchema.safeParse({
    opacity: [
      { time: 0, value: 0, easing: 'invalid_easing' },
      { time: 1.0, value: 1 },
    ],
  });
  assert(!invalidResult.success, 'invalid easing rejected');
}

// ─── Test 41: Camera reversal ───
console.log('\n=== Test 41: Camera reversal ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);

  // Forward pass
  const cdForward = new THREE.Vector3(0, 0, -1);
  for (let f = 0; f < 10; f++) {
    sm.update(new THREE.Vector3(0, 0, -f * 3), cdForward, f / 30, f);
  }
  assert(sm.getActiveSpawns().length > 0, 'objects exist after forward');

  // Reverse direction
  const cdBackward = new THREE.Vector3(0, 0, 1);
  let noError = true;
  try {
    sm.update(new THREE.Vector3(0, 0, -27), cdBackward, 0.5, 15);
    sm.update(new THREE.Vector3(0, 0, -24), cdBackward, 0.6, 18);
  } catch (e) {
    noError = false;
    console.log('  Error:', e.message);
  }
  assert(noError, 'no crash on camera reversal');
}

// ─── Test 42: Stationary camera ───
console.log('\n=== Test 42: Stationary camera ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  const cp = new THREE.Vector3(0, 0, 0);

  sm.update(cp, cd, 0, 0);
  const initialCount = sm.getActiveSpawns().length;

  // 30 more frames, same position
  for (let f = 1; f <= 30; f++) {
    sm.update(cp, cd, f / 30, f);
  }
  const finalCount = sm.getActiveSpawns().length;
  assert(finalCount === initialCount, `count stable: initial=${initialCount} final=${finalCount}`);
}

// ─── Test 48: Fast camera jump ───
console.log('\n=== Test 48: Fast camera jump ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);

  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);
  // Big jump
  sm.update(new THREE.Vector3(0, 0, -100), cd, 3.3, 100);
  const spawns = sm.getActiveSpawns();
  // Should have objects ahead of new position
  const ahead = spawns.filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, new THREE.Vector3(0, 0, -100));
    return toObj.dot(cd) > 0;
  });
  assert(ahead.length > 0, `objects ahead after jump: ${ahead.length}`);
}

// ─── Test 52: Concurrent spawn and despawn animations ───
console.log('\n=== Test 52: Concurrent animations ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
    { src: 'rock.png', slotType: 'near_fg', count: 3, id: 'rocks' },
  ]);
  const sm = new SpawnManager(pool, [
    {
      poolObjectId: 'trees',
      spawnTrigger: { type: 'time', timeSeconds: 0 },
      despawnBehindDistance: 10,
      spawnPosition: [0, 0, -5],
      despawnAnimation: {
        opacity: [
          { time: 0, value: 1 },
          { time: 0.5, value: 0 },
        ],
      },
    },
    {
      poolObjectId: 'rocks',
      spawnTrigger: { type: 'time', timeSeconds: 1.0 },
      despawnBehindDistance: 50,
      spawnPosition: [0, 0, -50],
      spawnAnimation: {
        opacity: [
          { time: 0, value: 0 },
          { time: 0.5, value: 1 },
        ],
      },
    },
  ]);
  const cd = new THREE.Vector3(0, 0, -1);

  // Spawn trees at t=0
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert(sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'tree.png').length === 3, 'trees spawned');

  // At t=1.0: rocks spawn (animation), move camera past trees to trigger despawn
  sm.update(new THREE.Vector3(0, 0, -20), cd, 1.0, 30);
  const spawns = sm.getActiveSpawns();
  const despawning = spawns.filter(s => s.state === 'despawning');
  const spawning = spawns.filter(s => s.state === 'spawning');
  assert(despawning.length > 0, `some despawning: ${despawning.length}`);
  assert(spawning.length > 0, `some spawning: ${spawning.length}`);

  // Advance to let both animations progress
  sm.update(new THREE.Vector3(0, 0, -20), cd, 1.25, 38);
  // Check that spawn animation is increasing opacity and despawn is decreasing
  const rockSpawns = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'rock.png');
  const treeSpawns = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'tree.png');
  if (rockSpawns.length > 0) {
    const rockOpacity = rockSpawns[0].pooledObject.meshRef.material.opacity;
    assert(rockOpacity > 0 && rockOpacity < 1, `rock opacity increasing: ${rockOpacity.toFixed(3)}`);
  }
  if (treeSpawns.length > 0) {
    const treeOpacity = treeSpawns[0].pooledObject.meshRef.material.opacity;
    assert(treeOpacity < 1, `tree opacity decreasing: ${treeOpacity.toFixed(3)}`);
  }
  // No crash is itself a pass
  assert(true, 'no crash with concurrent animations');
}

// ─── Test 54: Multiple frustum_ahead triggers for different objects ───
console.log('\n=== Test 54: Multiple frustum_ahead triggers ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 4, id: 'trees' },
    { src: 'rock.png', slotType: 'near_fg', count: 3, id: 'rocks' },
  ]);
  const sm = new SpawnManager(pool, [
    {
      poolObjectId: 'trees',
      spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
      despawnBehindDistance: 15,
      spawnPosition: 'auto',
    },
    {
      poolObjectId: 'rocks',
      spawnTrigger: { type: 'frustum_ahead', aheadDistance: 15, aheadCount: 2 },
      despawnBehindDistance: 15,
      spawnPosition: 'auto',
    },
  ]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);

  const trees = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'tree.png');
  const rocks = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'rock.png');
  assert(trees.length === 3, `3 trees ahead: ${trees.length}`);
  assert(rocks.length === 2, `2 rocks ahead: ${rocks.length}`);

  // Move forward and verify maintenance
  sm.update(new THREE.Vector3(0, 0, -30), cd, 1, 30);
  const trees2 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'tree.png');
  const rocks2 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'rock.png');
  assert(trees2.length > 0, `trees maintained after move: ${trees2.length}`);
  assert(rocks2.length > 0, `rocks maintained after move: ${rocks2.length}`);
}

// ─── Test 58: Frustum ahead spread positions ───
console.log('\n=== Test 58: Frustum ahead spread ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 6, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 4 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);

  const positions = sm.getActiveSpawns().map(s => {
    const p = s.pooledObject.meshRef.position;
    return { x: p.x, y: p.y, z: p.z };
  });
  assert(positions.length >= 4, `at least 4 spawned: ${positions.length}`);

  // Check Z spread: not all the same Z
  const zValues = new Set(positions.map(p => p.z.toFixed(1)));
  assert(zValues.size > 1, `Z values spread: ${[...zValues].join(', ')}`);

  // Check X spread (lateral)
  const xValues = new Set(positions.map(p => p.x.toFixed(1)));
  assert(xValues.size > 1 || positions.length === 1, `X values spread: ${[...xValues].join(', ')}`);
}

// ─── Test 62: Full lifecycle end-to-end ───
console.log('\n=== Test 62: Full lifecycle ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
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
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 0.3, value: 0 },
      ],
    },
  }]);
  const cd = new THREE.Vector3(0, 0, -1);

  // Phase 1: before spawn
  for (let t = 0; t < 1.0; t += 0.1) {
    sm.update(new THREE.Vector3(0, 0, 5), cd, t, Math.round(t * 30));
  }
  assert(sm.getActiveSpawns().length === 0, 'no spawns before t=1.0');

  // Phase 2: spawn + animation
  sm.update(new THREE.Vector3(0, 0, 5), cd, 1.0, 30);
  assert(sm.getActiveSpawns().length === 5, 'spawned at t=1.0');
  assert(sm.getActiveSpawns()[0].pooledObject.meshRef.material.opacity === 0, 'opacity=0 at spawn');

  sm.update(new THREE.Vector3(0, 0, 5), cd, 1.25, 38);
  const mid = sm.getActiveSpawns()[0].pooledObject.meshRef.material.opacity;
  assert(mid > 0 && mid < 1, `opacity midway: ${mid.toFixed(3)}`);

  sm.update(new THREE.Vector3(0, 0, 5), cd, 1.5, 45);
  assert(Math.abs(sm.getActiveSpawns()[0].pooledObject.meshRef.material.opacity - 1) < 0.01, 'opacity=1 after spawn anim');

  // Phase 3: persist
  for (let t = 2; t <= 5; t++) {
    sm.update(new THREE.Vector3(0, 0, 5 - t * 5), cd, t, t * 30);
  }
  // Don't check exact count since camera may have moved past objects
  // Just ensure no crash

  // Phase 4: despawn (move camera way past objects)
  sm.update(new THREE.Vector3(0, 0, -40), cd, 6, 180);
  const despawning = sm.getActiveSpawns().filter(s => s.state === 'despawning');
  const active = sm.getActiveSpawns().length;

  if (despawning.length > 0) {
    // Despawn animation running
    sm.update(new THREE.Vector3(0, 0, -40), cd, 6.15, 185);
    sm.update(new THREE.Vector3(0, 0, -40), cd, 6.3, 189);
    sm.update(new THREE.Vector3(0, 0, -40), cd, 6.35, 191);
  }
  assert(sm.getActiveSpawns().length === 0, 'all despawned after animation');
  assert(pool.getAvailableCount() === 5, 'all returned to pool');
}

// ─── Test 63: Frustum ahead through 200 units ───
console.log('\n=== Test 63: Frustum density over 200 units ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 10, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 5 },
    despawnBehindDistance: 12,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  let failures = [];

  for (let step = 0; step < 40; step++) {
    const z = -step * 5;
    sm.update(new THREE.Vector3(0, 0, z), cd, step * 0.5, step * 15);

    if (step > 2) { // Allow first few frames for setup
      const aheadCount = sm.getActiveSpawns().filter(s => {
        const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, new THREE.Vector3(0, 0, z));
        const dot = toObj.dot(cd);
        return dot > 0 && dot <= 25;
      }).length;

      if (aheadCount < 3) { // Allow some tolerance
        failures.push(`step ${step}: only ${aheadCount} ahead`);
      }
    }
    // Never exceed pool size
    if (sm.getActiveSpawns().length > 10) {
      failures.push(`step ${step}: ${sm.getActiveSpawns().length} > 10 active`);
    }
  }
  assert(failures.length === 0, failures.length > 0 ? `failures: ${failures.join('; ')}` : 'density maintained');
}

// ─── Test 64: Mixed trigger types ───
console.log('\n=== Test 64: Mixed trigger types ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 4, id: 'trees' },
    { src: 'rock.png', slotType: 'near_fg', count: 3, id: 'rocks' },
    { src: 'bird.png', slotType: 'far_bg', count: 2, id: 'birds' },
  ]);
  const sm = new SpawnManager(pool, [
    {
      poolObjectId: 'trees',
      spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
      despawnBehindDistance: 15,
      spawnPosition: 'auto',
    },
    {
      poolObjectId: 'rocks',
      spawnTrigger: { type: 'camera_position', position: [0, 0, -30] },
      despawnBehindDistance: 20,
      spawnPosition: [5, 0, -35],
    },
    {
      poolObjectId: 'birds',
      spawnTrigger: { type: 'time', timeSeconds: 5.0 },
      despawnBehindDistance: 30,
      spawnPosition: [0, 5, -40],
    },
  ]);
  const cd = new THREE.Vector3(0, 0, -1);

  // t=0, cam at origin: trees spawn, rocks/birds not
  sm.update(new THREE.Vector3(0, 0, 0), cd, 0, 0);
  const trees0 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'tree.png');
  const rocks0 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'rock.png');
  const birds0 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'bird.png');
  assert(trees0.length > 0, `trees spawned at t=0: ${trees0.length}`);
  assert(rocks0.length === 0, 'rocks not spawned at t=0');
  assert(birds0.length === 0, 'birds not spawned at t=0');

  // t=2, cam at -30: rocks trigger
  sm.update(new THREE.Vector3(0, 0, -30), cd, 2, 60);
  const rocks1 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'rock.png');
  assert(rocks1.length > 0, `rocks spawned at cam z=-30: ${rocks1.length}`);

  // t=5, cam at -50: birds trigger
  sm.update(new THREE.Vector3(0, 0, -50), cd, 5, 150);
  const birds1 = sm.getActiveSpawns().filter(s => s.pooledObject.textureUrl === 'bird.png');
  assert(birds1.length > 0, `birds spawned at t=5: ${birds1.length}`);
}

// ─── Test 65: Barrel exports ───
console.log('\n=== Test 65: Barrel exports ===');
{
  const scenes = await import('./dist/scenes/index.js');
  assert(typeof scenes.SpawnManager === 'function', 'SpawnManager exported from barrel');
  // SpawnTrigger and SpawnableObject are TypeScript interfaces (type-only), so we check schemas
  assert(typeof scenes.SpawnTriggerSchema !== 'undefined', 'SpawnTriggerSchema from barrel');
  assert(typeof scenes.SpawnableObjectSchema !== 'undefined', 'SpawnableObjectSchema from barrel');
}

// ─── Test 66: Manifest spawning config with animations ───
console.log('\n=== Test 66: Manifest spawning config with animations ===');
{
  const { SpawnableObjectSchema } = await import('./dist/scenes/spawn-manager.js');
  const result = SpawnableObjectSchema.safeParse({
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 2.0 },
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0 },
        { time: 0.5, value: 1, easing: 'ease_in' },
      ],
    },
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 0.3, value: 0, easing: 'ease_out' },
      ],
    },
  });
  assert(result.success, 'full spawn config parses');
  if (result.success) {
    assert(result.data.spawnAnimation.opacity.length === 2, 'spawn animation has 2 entries');
    assert(result.data.despawnAnimation.opacity.length === 2, 'despawn animation has 2 entries');
  }
}

// ─── Test 67: aheadDistance < despawnBehindDistance ───
console.log('\n=== Test 67: aheadDistance < despawnBehindDistance ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 10, aheadCount: 3 },
    despawnBehindDistance: 20,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  let noError = true;
  for (let f = 0; f < 50; f++) {
    try {
      sm.update(new THREE.Vector3(0, 0, -f * 2), cd, f / 30, f);
    } catch (e) {
      noError = false;
      break;
    }
  }
  assert(noError, 'no crash with aheadDistance < despawnBehindDistance');
  assert(sm.getActiveSpawns().length > 0, 'objects still active');
}

// ─── Test 68: spawnPosition far outside frustum ───
console.log('\n=== Test 68: Spawn far outside frustum ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 1, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 200,
    spawnPosition: [100, 100, -100],
  }]);
  sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0, 0);
  const spawns = sm.getActiveSpawns();
  assert(spawns.length === 1, 'object spawned');
  const p = spawns[0].pooledObject.meshRef.position;
  assert(Math.abs(p.x - 100) < 0.1 && Math.abs(p.y - 100) < 0.1 && Math.abs(p.z - (-100)) < 0.1,
    `position at (100, 100, -100): (${p.x}, ${p.y}, ${p.z})`);
}

// ─── Test 69: Mesh reuse / no new meshes ───
console.log('\n=== Test 69: Mesh reuse ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const initChildCount = scene.children.length;

  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
    despawnBehindDistance: 10,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  for (let f = 0; f < 50; f++) {
    sm.update(new THREE.Vector3(0, 0, -f * 3), cd, f / 30, f);
  }
  assert(scene.children.length === initChildCount, `no new meshes: ${scene.children.length} === ${initChildCount}`);
}

// ─── Test 73: Determinism ───
console.log('\n=== Test 73: Determinism ===');
{
  function runSequence() {
    const scene = new THREE.Scene();
    const pool = makePool(scene, [
      { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
    ]);
    const sm = new SpawnManager(pool, [{
      poolObjectId: 'trees',
      spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
      despawnBehindDistance: 12,
      spawnPosition: 'auto',
    }]);
    const cd = new THREE.Vector3(0, 0, -1);
    const snapshots = [];
    for (let f = 0; f < 30; f++) {
      const z = -f * 2;
      sm.update(new THREE.Vector3(0, 0, z), cd, f / 30, f);
      const positions = sm.getActiveSpawns().map(s => {
        const p = s.pooledObject.meshRef.position;
        return `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`;
      }).sort().join('|');
      snapshots.push(positions);
    }
    return snapshots;
  }

  const run1 = runSequence();
  const run2 = runSequence();
  let allMatch = true;
  for (let i = 0; i < run1.length; i++) {
    if (run1[i] !== run2[i]) {
      allMatch = false;
      console.log(`  Mismatch at frame ${i}: ${run1[i]} !== ${run2[i]}`);
      break;
    }
  }
  assert(allMatch, 'deterministic: both runs produce identical positions');
}

// ─── Test 74: Spawn anim overlapping with despawn zone ───
console.log('\n=== Test 74: Spawn animation interrupted by despawn ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 3, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 5,
    spawnPosition: [0, 0, -10],
    spawnAnimation: {
      opacity: [
        { time: 0, value: 0 },
        { time: 2.0, value: 1 }, // Long 2s animation
      ],
    },
    despawnAnimation: {
      opacity: [
        { time: 0, value: 1 },
        { time: 0.3, value: 0 },
      ],
    },
  }]);
  const cd = new THREE.Vector3(0, 0, -1);

  // Spawn
  sm.update(new THREE.Vector3(0, 0, 5), cd, 0, 0);
  assert(sm.getActiveSpawns().length === 3, 'spawned');
  assert(sm.getActiveSpawns()[0].state === 'spawning', 'in spawning state');

  // Move camera past immediately (before spawn anim completes)
  let noError = true;
  try {
    sm.update(new THREE.Vector3(0, 0, -20), cd, 0.5, 15);
    sm.update(new THREE.Vector3(0, 0, -20), cd, 0.8, 24);
    sm.update(new THREE.Vector3(0, 0, -20), cd, 1.1, 33);
  } catch (e) {
    noError = false;
    console.log('  Error:', e.message);
  }
  assert(noError, 'no crash when despawn interrupts spawn');
}

// ─── Test 75: Camera looking straight up ───
console.log('\n=== Test 75: Camera looking up ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 3 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);

  let noError = true;
  try {
    sm.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 0, 0);
  } catch (e) {
    noError = false;
    console.log('  Error:', e.message);
  }
  assert(noError, 'no crash with vertical camera direction');
  // Check no NaN positions
  const hasNaN = sm.getActiveSpawns().some(s => {
    const p = s.pooledObject.meshRef.position;
    return isNaN(p.x) || isNaN(p.y) || isNaN(p.z);
  });
  assert(!hasNaN, 'no NaN positions');
}

// ─── Test 77: Full manifest round-trip ───
console.log('\n=== Test 77: Manifest round-trip ===');
{
  const { ManifestSchema } = await import('./dist/manifest/schema.js');
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene1',
      duration: 10,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      planes: {
        bg: { src: './images/bg.png' },
      },
      object_pool: {
        enabled: true,
        objects: [
          { src: 'tree.png', slotType: 'midground', count: 8, id: 'trees' },
          { src: 'rock.png', slotType: 'near_fg', count: 3, id: 'rocks' },
        ],
        spawning: [
          {
            poolObjectId: 'trees',
            spawnTrigger: { type: 'frustum_ahead', aheadDistance: 25, aheadCount: 4 },
            despawnBehindDistance: 12,
          },
          {
            poolObjectId: 'rocks',
            spawnTrigger: { type: 'time', timeSeconds: 2.0 },
            spawnPosition: [5, 0, -20],
          },
          {
            poolObjectId: 'trees',
            spawnTrigger: { type: 'camera_position', position: [0, 0, -30] },
            spawnPosition: 'auto',
          },
        ],
      },
    }],
  };

  const result = ManifestSchema.safeParse(manifest);
  assert(result.success, `manifest parse succeeds: ${result.success ? 'yes' : result.error?.message}`);
  if (result.success) {
    const spawning = result.data.scenes[0].object_pool?.spawning;
    assert(spawning !== undefined, 'spawning array present');
    assert(spawning?.length === 3, `spawning has 3 entries: ${spawning?.length}`);
    assert(spawning?.[0].spawnTrigger.type === 'frustum_ahead', 'first trigger is frustum_ahead');
    assert(spawning?.[0].spawnTrigger.aheadDistance === 25, 'aheadDistance=25');
    assert(spawning?.[0].despawnBehindDistance === 12, 'despawnBehindDistance=12');
    // Check defaults
    assert(spawning?.[1].despawnBehindDistance === 15, 'default despawnBehindDistance=15');
    assert(spawning?.[1].spawnPosition?.[0] === 5, 'explicit spawnPosition preserved');
    assert(spawning?.[2].spawnPosition === 'auto', 'auto spawnPosition preserved');
  }
}

// ─── Test 78: PooledObjectDef.id used by SpawnManager ───
console.log('\n=== Test 78: PooledObjectDef.id matching ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);

  // Verify the pool can find objects by def id
  const byId = pool.getObjectsByDefId('trees');
  assert(byId.length === 5, `getObjectsByDefId('trees') returns 5: ${byId.length}`);

  // Verify SpawnManager can acquire from this id
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'time', timeSeconds: 0 },
    despawnBehindDistance: 15,
    spawnPosition: [0, 0, -10],
  }]);
  sm.update(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1), 0, 0);
  assert(sm.getActiveSpawns().length === 5, 'all 5 acquired via poolObjectId');
}

// ─── Test 83: Frustum ahead incremental fill ───
console.log('\n=== Test 83: Frustum ahead incremental ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 10, id: 'trees' },
  ]);
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 20, aheadCount: 4 },
    despawnBehindDistance: 15,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  const cp = new THREE.Vector3(0, 0, 0);

  sm.update(cp, cd, 0, 0);
  // After first frame, should have ~4 objects
  const count0 = sm.getActiveSpawns().filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, cp);
    return toObj.dot(cd) > 0 && toObj.dot(cd) <= 20;
  }).length;

  // After a few more stationary frames, should converge
  for (let f = 1; f <= 5; f++) {
    sm.update(cp, cd, f / 30, f);
  }
  const count5 = sm.getActiveSpawns().filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, cp);
    return toObj.dot(cd) > 0 && toObj.dot(cd) <= 20;
  }).length;
  assert(count5 >= 4, `converged to aheadCount: ${count5}`);
}

// ─── Test 84: Stress test (200 frames fast travel) ───
console.log('\n=== Test 84: Stress test ===');
{
  const scene = new THREE.Scene();
  const pool = makePool(scene, [
    { src: 'tree.png', slotType: 'midground', count: 5, id: 'trees' },
  ]);
  const initChildCount = scene.children.length;
  const sm = new SpawnManager(pool, [{
    poolObjectId: 'trees',
    spawnTrigger: { type: 'frustum_ahead', aheadDistance: 10, aheadCount: 3 },
    despawnBehindDistance: 5,
    spawnPosition: 'auto',
  }]);
  const cd = new THREE.Vector3(0, 0, -1);
  let noError = true;
  for (let f = 0; f < 200; f++) {
    try {
      sm.update(new THREE.Vector3(0, 0, -f * 2), cd, f / 30, f);
    } catch (e) {
      noError = false;
      console.log('  Error at frame', f, e.message);
      break;
    }
  }
  assert(noError, 'no errors in 200 frames');
  assert(scene.children.length <= initChildCount, `no mesh leak: ${scene.children.length} <= ${initChildCount}`);
  // Objects should still be ahead
  const ahead = sm.getActiveSpawns().filter(s => {
    const toObj = new THREE.Vector3().subVectors(s.pooledObject.meshRef.position, new THREE.Vector3(0, 0, -398));
    return toObj.dot(cd) > 0;
  });
  assert(ahead.length > 0, `objects ahead at end: ${ahead.length}`);
}

// ─── Summary ───
console.log(`\n${'='.repeat(40)}`);
console.log(`PASSED: ${passed}  FAILED: ${failed}`);
console.log(`${'='.repeat(40)}`);
process.exit(failed > 0 ? 1 : 0);
