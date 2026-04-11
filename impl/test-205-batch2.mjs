import * as THREE from 'three';
import { ObjectPool, ObjectPoolConfigSchema } from './dist/scenes/object-pool.js';

function assert(condition, msg) {
  if (!condition) throw new Error('FAIL: ' + msg);
  console.log('  PASS: ' + msg);
}

let passed = 0, total = 0;
function run(name, fn) {
  total++;
  console.log('\n=== ' + name + ' ===');
  try { fn(); console.log('  ✓ PASSED'); passed++; }
  catch (e) { console.log('  ✗ FAILED: ' + e.message); }
}

// Test 12: getActiveCount stays 5 after recycling (objects immediately repositioned)
run('Test 12: getActiveCount after recycling', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleCheckInterval: 1, recycleDistanceBehind: 10, spawnDistanceAhead: 30,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  assert(pool.getActiveCount() === 5, 'Initial active = 5');
  pool.update(new THREE.Vector3(0, 0, -40), new THREE.Vector3(0, 0, -1), 1);
  assert(pool.getActiveCount() === 5, 'After recycling, active still = 5');
});

// Test 16: Objects in frustum not recycled
run('Test 16: In-frustum objects not moved', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    recycleDistanceBehind: 10, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Manually place objects at known positions in front of camera
  scene.children[0].position.set(0, 0, -10);
  scene.children[1].position.set(0, 0, -15);
  scene.children[2].position.set(0, 0, -20);
  const origZ = scene.children.map(c => c.position.z);
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 1);
  for (let i = 0; i < 3; i++) {
    assert(Math.abs(scene.children[i].position.z - origZ[i]) < 0.001,
      'Object ' + i + ' not moved (z=' + scene.children[i].position.z + ')');
  }
});

// Test 18: recycleCheckInterval
run('Test 18: recycleCheckInterval', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 5,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Frame 0: should recycle
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 0);
  const z0 = scene.children[0].position.z;
  assert(z0 < -50, 'Frame 0: recycled to z=' + z0);

  // Manually move object behind camera again
  scene.children[0].position.set(0, 0, -30);

  // Frames 1-4: should NOT recycle
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);
  assert(Math.abs(scene.children[0].position.z - (-30)) < 0.001, 'Frame 1: not recycled');
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 2);
  assert(Math.abs(scene.children[0].position.z - (-30)) < 0.001, 'Frame 2: not recycled');
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 4);
  assert(Math.abs(scene.children[0].position.z - (-30)) < 0.001, 'Frame 4: not recycled');

  // Frame 5: should recycle
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 5);
  assert(scene.children[0].position.z < -50, 'Frame 5: recycled to z=' + scene.children[0].position.z);
});

// Test 19: random_offset jitter
run('Test 19: Random offset jitter', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 3.0,
  });
  pool.initialize();
  const xPositions = [];
  for (let i = 0; i < 10; i++) {
    const camZ = -30 - i * 30;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), i + 1);
    xPositions.push(scene.children[0].position.x);
  }
  // Not all identical
  const uniqueX = new Set(xPositions.map(x => x.toFixed(4)));
  assert(uniqueX.size > 1, 'X positions vary: ' + uniqueX.size + ' unique values');
  // All within [-3, 3]
  for (const x of xPositions) {
    assert(Math.abs(x) <= 3.001, 'X=' + x + ' within jitter range');
  }
});

// Test 20: mirrored placement
run('Test 20: Mirrored placement', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'mirrored', placementJitter: 0,
  });
  pool.initialize();
  const xPositions = [];
  for (let i = 0; i < 6; i++) {
    const camZ = -30 - i * 30;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), i + 1);
    xPositions.push(scene.children[0].position.x);
  }
  // Check alternating signs
  for (let i = 1; i < xPositions.length; i++) {
    const sign1 = Math.sign(xPositions[i - 1]);
    const sign2 = Math.sign(xPositions[i]);
    assert(sign1 !== sign2 || sign1 === 0, 'X alternates: ' + xPositions[i-1].toFixed(2) + ' -> ' + xPositions[i].toFixed(2));
  }
});

// Test 21: sequential placement
run('Test 21: Sequential placement', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'sequential', placementJitter: 0,
  });
  pool.initialize();
  const xPositions = [];
  for (let i = 0; i < 16; i++) { // 2 full cycles of 8
    const camZ = -30 - i * 30;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), i + 1);
    xPositions.push(scene.children[0].position.x);
  }
  // First 8 should match second 8 (cycling)
  for (let i = 0; i < 8; i++) {
    assert(Math.abs(xPositions[i] - xPositions[i + 8]) < 0.001,
      'Position ' + i + ' matches position ' + (i+8));
  }
});

// Test 22: spawnDistanceAhead accuracy
run('Test 22: spawnDistanceAhead', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 35, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);
  for (const child of scene.children) {
    const expectedZ = -50 + (-35); // -85
    assert(Math.abs(child.position.z - expectedZ) < 1,
      'Z position ' + child.position.z.toFixed(1) + ' close to expected ' + expectedZ);
  }
});

// Test 23: reset() returns to initial positions
run('Test 23: reset()', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  const initPos = scene.children.map(c => c.position.clone());
  pool.update(new THREE.Vector3(0, 0, -80), new THREE.Vector3(0, 0, -1), 1);
  pool.update(new THREE.Vector3(0, 0, -160), new THREE.Vector3(0, 0, -1), 2);
  // Verify positions changed
  let anyMoved = false;
  for (let i = 0; i < 4; i++) {
    if (Math.abs(scene.children[i].position.z - initPos[i].z) > 0.1) anyMoved = true;
  }
  assert(anyMoved, 'Objects moved from initial positions');
  pool.reset();
  for (let i = 0; i < 4; i++) {
    assert(Math.abs(scene.children[i].position.z - initPos[i].z) < 0.001,
      'Object ' + i + ' back at initial z=' + initPos[i].z.toFixed(2));
  }
  assert(pool.getActiveCount() === 4, 'getActiveCount() is 4 after reset');
});

// Test 40: Very fast camera
run('Test 40: Very fast camera jump', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  pool.update(new THREE.Vector3(0, 0, -200), new THREE.Vector3(0, 0, -1), 1);
  let allAhead = true;
  for (const child of scene.children) {
    if (child.position.z > -200) allAhead = false;
  }
  assert(allAhead, 'All 4 objects recycled ahead of camera at z=-200');
});

// Test 42: recycleDistanceBehind of 0
run('Test 42: recycleDistanceBehind=0', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 0, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Place at z=-5
  scene.children[0].position.set(0, 0, -5);
  // Camera at z=-6 (just past the object)
  pool.update(new THREE.Vector3(0, 0, -6), new THREE.Vector3(0, 0, -1), 1);
  assert(scene.children[0].position.z < -6, 'Object recycled when behind camera with dist=0');
});

// Test 43: Large jitter bounded
run('Test 43: Large jitter bounded', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 100.0,
  });
  pool.initialize();
  for (let i = 0; i < 10; i++) {
    const camZ = -30 - i * 30;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), i + 1);
    const x = scene.children[0].position.x;
    assert(Math.abs(x) <= 100.1, 'X=' + x + ' bounded by jitter');
  }
});

// Test 46: Lateral camera movement
run('Test 46: Lateral camera (X-axis)', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Camera moves along +X
  pool.update(new THREE.Vector3(50, 0, 0), new THREE.Vector3(1, 0, 0), 1);
  // Objects should be repositioned ahead in +X direction
  let anyAhead = false;
  for (const child of scene.children) {
    if (child.position.x > 50) anyAhead = true;
  }
  assert(anyAhead, 'At least one object repositioned ahead in +X direction');
});

// Test 47: Vertical camera movement
run('Test 47: Vertical camera (Y-axis)', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  pool.update(new THREE.Vector3(0, 100, 0), new THREE.Vector3(0, 1, 0), 1);
  let anyAbove = false;
  for (const child of scene.children) {
    if (child.position.y > 100) anyAbove = true;
  }
  assert(anyAbove, 'At least one object repositioned above camera in +Y direction');
});

// Test 55: Dot product for behind-camera check
run('Test 55: Dot product behind-camera check', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Camera at origin, facing -Z
  // Object at z=3 (3 units behind camera, < recycleDistanceBehind=5)
  scene.children[0].position.set(0, 0, 3);
  const z0 = scene.children[0].position.z;
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 1);
  assert(Math.abs(scene.children[0].position.z - z0) < 0.001, 'Not recycled at dist=3 (< 5)');

  // Move to z=6 (6 units behind, > recycleDistanceBehind=5)
  scene.children[0].position.set(0, 0, 6);
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 2);
  assert(scene.children[0].position.z < 0, 'Recycled at dist=6 (> 5)');
});

// Test 60: All objects behind camera simultaneously
run('Test 60: All objects behind camera', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  pool.update(new THREE.Vector3(0, 0, -500), new THREE.Vector3(0, 0, -1), 1);
  for (const child of scene.children) {
    assert(child.position.z < -500, 'Object at z=' + child.position.z.toFixed(1) + ' ahead of camera');
  }
});

// Schema validation tests
run('Test 26: Valid schema parse', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleDistanceBehind: 12,
    spawnDistanceAhead: 35,
    placementStrategy: 'random_offset',
    placementJitter: 3.0,
  });
  assert(result.success, 'Valid config parses');
  assert(result.data.recycleDistanceBehind === 12, 'recycleDistanceBehind preserved');
});

run('Test 27: Invalid strategy rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    placementStrategy: 'invalid_strategy',
  });
  assert(!result.success, 'Invalid strategy rejected');
});

run('Test 28: Negative count rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'tree.png', slotType: 'midground', count: -1 }],
    placementStrategy: 'random_offset',
  });
  assert(!result.success, 'Negative count rejected');
});

run('Test 29: Zero count rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'tree.png', slotType: 'midground', count: 0 }],
    placementStrategy: 'random_offset',
  });
  assert(!result.success, 'Zero count rejected');
});

run('Test 30: Negative recycleDistanceBehind rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: -5,
    placementStrategy: 'random_offset',
  });
  assert(!result.success, 'Negative recycleDistanceBehind rejected');
});

run('Test 31: Negative spawnDistanceAhead rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    spawnDistanceAhead: -10,
    placementStrategy: 'random_offset',
  });
  assert(!result.success, 'Negative spawnDistanceAhead rejected');
});

run('Test 32: enabled:false accepted', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: false,
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    placementStrategy: 'random_offset',
  });
  assert(result.success, 'enabled:false accepted');
  assert(result.data.enabled === false, 'enabled is false');
});

run('Test 33: Empty objects rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [],
    placementStrategy: 'random_offset',
  });
  assert(!result.success, 'Empty objects array rejected');
});

run('Test 34: Missing src rejected', () => {
  const result = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  });
  assert(!result.success, 'Missing src rejected');
});

console.log('\n============================');
console.log('RESULTS: ' + passed + '/' + total + ' passed');
console.log('============================');
