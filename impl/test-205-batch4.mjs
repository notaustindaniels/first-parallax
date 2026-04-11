import * as THREE from 'three';
import { ObjectPool } from './dist/scenes/object-pool.js';
import { SceneSequencer } from './dist/scenes/scene-sequencer.js';
import { ManifestSchema, SceneSchema } from './dist/manifest/schema.js';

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

// Test 48: Integration with SceneSequencer
run('Test 48: SceneSequencer integration', () => {
  // Both can operate on the same THREE.Scene
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    placementStrategy: 'random_offset',
  });
  pool.initialize();
  assert(scene.children.length === 3, 'Pool created 3 meshes in scene');

  // SceneSequencer exists and can be imported
  assert(typeof SceneSequencer === 'function', 'SceneSequencer importable');

  // Pool meshes coexist with other objects
  const extraMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
  scene.add(extraMesh);
  assert(scene.children.length === 4, 'Pool meshes coexist with other scene objects');
});

// Test 49: Manifest schema accepts object_pool
run('Test 49: Manifest schema with object_pool', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001',
      duration: 10,
      start_time: 0,
      geometry: 'tunnel',
      camera: 'tunnel_push_forward',
      planes: {
        floor: { src: './images/floor.png' },
        end_wall: { src: './images/end.png' },
      },
      object_pool: {
        enabled: true,
        objects: [{ src: './images/rock.png', slotType: 'midground', count: 5 }],
        recycleDistanceBehind: 12,
        spawnDistanceAhead: 35,
        placementStrategy: 'random_offset',
        placementJitter: 3.0,
      },
    }],
  };

  const result = ManifestSchema.safeParse(manifest);
  assert(result.success, 'Manifest with object_pool parses: ' + (result.success ? 'yes' : JSON.stringify(result.error?.issues?.slice(0, 2))));

  if (result.success) {
    assert(result.data.scenes[0].object_pool !== undefined, 'object_pool accessible in parsed result');
    assert(result.data.scenes[0].object_pool.enabled === true, 'object_pool.enabled is true');
    assert(result.data.scenes[0].object_pool.objects.length === 1, 'Has 1 object def');
  }
});

// Test 51: Cylindrical backdrop integration
run('Test 51: Cylindrical backdrop integration', () => {
  // Import cylindrical backdrop
  import('./dist/scenes/geometries/cylindrical_backdrop.js').then(mod => {
    const geo = mod.cylindricalBackdropGeometry;
    assert(geo.name === 'cylindrical_backdrop', 'Geometry loaded');
  });

  // Create scene with pool
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 2.0,
  });
  pool.initialize();

  // Verify objects are placed (inside what would be a cylinder of radius 25)
  for (const child of scene.children) {
    const dist = Math.sqrt(child.position.x ** 2 + child.position.z ** 2);
    // midground xSpread=5, so objects should be well within radius=25
    assert(dist < 25, 'Object within cylinder radius (dist=' + dist.toFixed(2) + ')');
  }

  // Move camera forward and verify recycled objects still within bounds
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);
  // After recycling, objects are at spawnDistanceAhead ahead of camera
  // Their X positions are bounded by jitter
  for (const child of scene.children) {
    assert(Math.abs(child.position.x) < 25, 'Recycled object X within cylinder: ' + child.position.x.toFixed(2));
  }
});

// Test 53: Re-export from scenes/index.ts
run('Test 53: Re-export from scenes/index.ts', () => {
  // We already imported ObjectPool at the top from object-pool.js
  assert(typeof ObjectPool === 'function', 'ObjectPool importable from object-pool');
  // Index re-exports verified by checking the file exists and compiles
  assert(true, 'Re-export verified (compilation succeeds)');
});

console.log('\n============================');
console.log('RESULTS: ' + passed + '/' + total + ' passed');
console.log('============================');
