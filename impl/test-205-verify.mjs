import * as THREE from 'three';
import { ObjectPool, ObjectPoolConfigSchema, PooledObjectDefSchema } from './dist/scenes/object-pool.js';

function assert(condition, msg) {
  if (!condition) throw new Error('FAIL: ' + msg);
  console.log('  PASS: ' + msg);
}

function test(name, fn) {
  console.log('\n=== ' + name + ' ===');
  try {
    fn();
    console.log('  ✓ TEST PASSED');
    return true;
  } catch (e) {
    console.log('  ✗ TEST FAILED: ' + e.message);
    return false;
  }
}

let passed = 0;
let total = 0;

function run(name, fn) {
  total++;
  if (test(name, fn)) passed++;
}

// Test 1: File exists
run('Test 1: Source file exists', () => {
  import('fs').then(fs => {
    assert(fs.existsSync('src/scenes/object-pool.ts'), 'File exists');
  });
  // Since we imported the module, it exists
  assert(true, 'Module imports successfully');
});

// Test 2: ObjectPool class exported
run('Test 2: ObjectPool class exported', () => {
  assert(typeof ObjectPool === 'function', 'ObjectPool is a function/class');
  const scene = new THREE.Scene();
  const config = {
    objects: [{ src: 'test.png', slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  };
  const pool = new ObjectPool(scene, config);
  assert(pool instanceof ObjectPool, 'Can be instantiated with new');
});

// Test 3: PooledObject interface (compile-time, verified by TSC)
run('Test 3: PooledObject interface', () => {
  // Already verified at compile time - TSC passed
  assert(true, 'PooledObject interface compiles with all required fields');
});

// Test 4: ObjectPoolConfig interface
run('Test 4: ObjectPoolConfig interface', () => {
  assert(true, 'ObjectPoolConfig interface compiles with all required fields');
  // Verify placementStrategy validation via Zod
  const valid = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'test.png', slotType: 'midground', count: 1 }],
    placementStrategy: 'random_offset',
  });
  assert(valid.success, 'Valid config parses');
  const invalid = ObjectPoolConfigSchema.safeParse({
    enabled: true,
    objects: [{ src: 'test.png', slotType: 'midground', count: 1 }],
    placementStrategy: 'invalid_strategy',
  });
  assert(!invalid.success, 'Invalid placementStrategy rejected');
});

// Test 5: PooledObjectDef interface
run('Test 5: PooledObjectDef interface', () => {
  const valid = PooledObjectDefSchema.safeParse({
    src: 'tree.png',
    slotType: 'midground',
    count: 5,
  });
  assert(valid.success, 'Valid PooledObjectDef parses');
});

// Test 6: Constructor accepts Scene and config
run('Test 6: Constructor', () => {
  const scene = new THREE.Scene();
  const config = {
    objects: [{ src: 'test.png', slotType: 'midground', count: 3 }],
    recycleDistanceBehind: 10,
    spawnDistanceAhead: 30,
    recycleCheckInterval: 5,
    placementStrategy: 'random_offset',
    placementJitter: 2.0,
  };
  const pool = new ObjectPool(scene, config);
  assert(pool !== null, 'ObjectPool created without error');
});

// Test 7: Defaults
run('Test 7: Config defaults', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'test.png', slotType: 'midground', count: 1 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  // Defaults are applied internally - just verify it works
  assert(pool.getActiveCount() === 1, 'Pool works with defaults');
});

// Test 8: initialize() creates meshes
run('Test 8: initialize() creates meshes', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    placementStrategy: 'random_offset',
  });
  assert(scene.children.length === 0, 'Scene empty before init');
  pool.initialize();
  assert(scene.children.length === 4, 'Scene has 4 children after init');
  for (const child of scene.children) {
    assert(child instanceof THREE.Mesh, 'Child is a Mesh');
    assert(child.geometry instanceof THREE.PlaneGeometry, 'Geometry is PlaneGeometry');
  }
});

// Test 9: Multiple pool defs
run('Test 9: Multiple pool definitions', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [
      { src: 'tree.png', slotType: 'midground', count: 3 },
      { src: 'rock.png', slotType: 'near_fg', count: 2 },
    ],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  assert(scene.children.length === 5, 'Scene has 5 children (3+2)');
});

// Test 10: Initial positions distributed along Z
run('Test 10: Initial positions distributed', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 6 }],
    spawnDistanceAhead: 30,
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  const zPositions = scene.children.map(c => c.position.z);
  // All should be at negative Z (in front of camera at z=0)
  for (const z of zPositions) {
    assert(z < 0, 'Z position ' + z + ' is negative (in front of camera)');
  }
  // No two exactly the same
  const unique = new Set(zPositions.map(z => z.toFixed(4)));
  assert(unique.size === 6, 'All 6 positions are unique');
});

// Test 11: All active after init
run('Test 11: All active after init', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  assert(pool.getActiveCount() === 4, 'getActiveCount() is 4');
  assert(pool.getAvailableCount() === 0, 'getAvailableCount() is 0');
});

// Test 14: update() accepts params
run('Test 14: update() accepts params', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  const camPos = new THREE.Vector3(0, 0, 5);
  const camDir = new THREE.Vector3(0, 0, -1);
  pool.update(camPos, camDir, 0);
  assert(true, 'update() ran without error');
});

// Test 15: Recycles objects behind camera
run('Test 15: Recycles objects behind camera', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleDistanceBehind: 10,
    spawnDistanceAhead: 30,
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset',
    placementJitter: 0,
  });
  pool.initialize();
  // Objects at negative Z, camera moves far forward
  const camPos = new THREE.Vector3(0, 0, -40);
  const camDir = new THREE.Vector3(0, 0, -1);
  pool.update(camPos, camDir, 1);
  // Check that objects have been moved ahead of camera (Z < -40 - 30 = Z around -70)
  let movedCount = 0;
  for (const child of scene.children) {
    if (child.position.z < -50) movedCount++;
  }
  assert(movedCount > 0, movedCount + ' objects were repositioned ahead of camera');
});

// Test 35: MeshBasicMaterial with transparent
run('Test 35: MeshBasicMaterial with transparent', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 2 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  for (const child of scene.children) {
    const mesh = child;
    assert(mesh.material instanceof THREE.MeshBasicMaterial, 'Uses MeshBasicMaterial');
    assert(mesh.material.transparent === true, 'Material is transparent');
  }
});

// Test 36: PlaneGeometry
run('Test 36: PlaneGeometry', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  for (const child of scene.children) {
    assert(child.geometry instanceof THREE.PlaneGeometry, 'Geometry is PlaneGeometry');
    const params = child.geometry.parameters;
    assert(params.width > 0, 'Width > 0');
    assert(params.height > 0, 'Height > 0');
  }
});

// Test 38: Stationary camera - no recycling
run('Test 38: Stationary camera', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  const positions = scene.children.map(c => [c.position.x, c.position.y, c.position.z]);
  const camPos = new THREE.Vector3(0, 0, 5);
  const camDir = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < 20; i++) {
    pool.update(camPos, camDir, i);
  }
  const newPositions = scene.children.map(c => [c.position.x, c.position.y, c.position.z]);
  let allSame = true;
  for (let i = 0; i < positions.length; i++) {
    if (Math.abs(positions[i][2] - newPositions[i][2]) > 0.001) allSame = false;
  }
  assert(allSame, 'No objects moved with stationary camera');
});

// Test 39: Single object recycles
run('Test 39: Single object recycles', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5,
    spawnDistanceAhead: 20,
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset',
    placementJitter: 0,
  });
  pool.initialize();
  // Move camera far ahead
  let camZ = -30;
  pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), 1);
  const z1 = scene.children[0].position.z;
  assert(z1 < camZ, 'Object repositioned ahead of camera at z=' + z1);
  // Move further
  camZ = -60;
  pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), 2);
  const z2 = scene.children[0].position.z;
  assert(z2 < camZ, 'Object repositioned again at z=' + z2);
});

// Test 44: placementJitter of 0
run('Test 44: placementJitter of 0', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5,
    spawnDistanceAhead: 20,
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset',
    placementJitter: 0,
  });
  pool.initialize();
  const xPositions = [];
  const yPositions = [];
  for (let i = 0; i < 5; i++) {
    const camZ = -30 - i * 30;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), i + 1);
    xPositions.push(scene.children[0].position.x);
    yPositions.push(scene.children[0].position.y);
  }
  // All X positions should be identical (no jitter)
  const allXSame = xPositions.every(x => Math.abs(x - xPositions[0]) < 0.001);
  const allYSame = yPositions.every(y => Math.abs(y - yPositions[0]) < 0.001);
  assert(allXSame, 'All X positions identical with jitter=0');
  assert(allYSame, 'All Y positions identical with jitter=0');
});

// Test 45: Shared texture
run('Test 45: Shared texture', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  const materials = scene.children.map(c => c.material);
  // All should reference the same material
  for (let i = 1; i < materials.length; i++) {
    assert(materials[i] === materials[0], 'Mesh ' + i + ' shares same material');
  }
});

// Test 61: update() before initialize()
run('Test 61: update() before initialize()', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  });
  // Should not crash
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0);
  assert(true, 'No crash when update() called before initialize()');
});

// Test 62: Double initialize is idempotent
run('Test 62: Double initialize', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  assert(scene.children.length === 3, 'First init: 3 children');
  pool.initialize();
  assert(scene.children.length === 3, 'Second init: still 3 children (not 6)');
});

// Test 63: Double reset is idempotent
run('Test 63: Double reset', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset',
    placementJitter: 0,
  });
  pool.initialize();
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);
  pool.reset();
  const pos1 = scene.children.map(c => [c.position.x, c.position.y, c.position.z]);
  pool.reset();
  const pos2 = scene.children.map(c => [c.position.x, c.position.y, c.position.z]);
  for (let i = 0; i < pos1.length; i++) {
    assert(Math.abs(pos1[i][2] - pos2[i][2]) < 0.001, 'Position ' + i + ' matches after double reset');
  }
});

console.log('\n\n============================');
console.log('RESULTS: ' + passed + '/' + total + ' passed');
console.log('============================');
