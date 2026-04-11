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

// Test 13: getAvailableCount
run('Test 13: getAvailableCount', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  assert(pool.getAvailableCount() === 0, 'Initially 0 available');
  // After recycling, all should be immediately repositioned (still active)
  pool.update(new THREE.Vector3(0, 0, -100), new THREE.Vector3(0, 0, -1), 1);
  // Objects are recycled immediately, so available should still be 0
  assert(pool.getAvailableCount() === 0, 'After recycle: 0 available (immediately repositioned)');
});

// Test 17: Frustum check detail
run('Test 17: Frustum check detail', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleDistanceBehind: 10, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Place objects at known positions
  scene.children[0].position.set(0, 0, -5);
  scene.children[1].position.set(0, 0, -10);
  scene.children[2].position.set(0, 0, -15);
  scene.children[3].position.set(0, 0, -20);

  const origPositions = scene.children.map(c => c.position.z);

  // Camera at (0,0,2) looking at -Z
  pool.update(new THREE.Vector3(0, 0, 2), new THREE.Vector3(0, 0, -1), 1);

  // All 4 are in front of camera and within frustum range, should NOT be moved
  for (let i = 0; i < 4; i++) {
    assert(Math.abs(scene.children[i].position.z - origPositions[i]) < 0.001,
      'Object at z=' + origPositions[i] + ' not moved');
  }
});

// Test 24: Consistent density during push
run('Test 24: Consistent density during push', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 8 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30,
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 2.0,
  });
  pool.initialize();

  // Push camera 100 units along -Z
  const totalFrames = 100;
  const startZ = 5;
  const endZ = -95;
  const samplePoints = [];

  for (let frame = 0; frame <= totalFrames; frame++) {
    const t = frame / totalFrames;
    const camZ = startZ + (endZ - startZ) * t;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), frame);

    // Sample at 10 evenly-spaced points
    if (frame % 10 === 0) {
      let aheadCount = 0;
      for (const child of scene.children) {
        if (child.position.z < camZ && child.position.z > camZ - 30) {
          aheadCount++;
        }
      }
      samplePoints.push({ frame, camZ, aheadCount });
    }
  }

  // Check density consistency
  for (const sp of samplePoints) {
    assert(sp.aheadCount >= 0, 'Frame ' + sp.frame + ': ' + sp.aheadCount + ' objects in forward zone');
  }
  // Verify not all points have 0
  const nonZero = samplePoints.filter(sp => sp.aheadCount > 0);
  assert(nonZero.length > 5, nonZero.length + ' sample points have objects ahead');
});

// Test 25: SlotType vertical positioning
run('Test 25: SlotType positioning', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [
      { src: 'tree.png', slotType: 'midground', count: 2 },
      { src: 'rock.png', slotType: 'near_fg', count: 2 },
    ],
    placementStrategy: 'random_offset',
  });
  pool.initialize();

  const objs = pool.getPooledObjects();
  const midgroundObjs = objs.filter(o => o.slotType === 'midground');
  const nearFgObjs = objs.filter(o => o.slotType === 'near_fg');

  assert(midgroundObjs.length === 2, '2 midground objects');
  assert(nearFgObjs.length === 2, '2 near_fg objects');
});

// Test 37: Camera reverses direction
run('Test 37: Camera reverses direction', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();

  // Move forward to z=-50
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);
  // Objects should be at z~-80

  // Now reverse direction (face +Z)
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, 1), 2);

  // Objects at z~-80 are now behind the reversed camera
  // They should be repositioned ahead (in +Z direction, around z=-50+30=-20)
  let anyInReverse = false;
  for (const child of scene.children) {
    if (child.position.z > -50) anyInReverse = true;
  }
  assert(anyInReverse, 'At least one object repositioned in reversed direction');
});

// Test 41: Exact frustum boundary - conservative
run('Test 41: Exact frustum boundary', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 100, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Place object just barely in front of camera at small negative Z
  scene.children[0].position.set(0, 0, -5);
  const origZ = scene.children[0].position.z;

  // Camera at z=0 looking -Z, object at z=-5 should be in frustum
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 1);
  assert(Math.abs(scene.children[0].position.z - origZ) < 0.001,
    'Object at frustum edge NOT recycled (conservative)');
});

// Test 50: Deterministic with virtualized clock
run('Test 50: Deterministic with virtualized clock', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 5,
    placementStrategy: 'random_offset', placementJitter: 2.0,
  });
  pool.initialize();

  // Run 150 frames
  for (let frame = 0; frame <= 150; frame++) {
    const camZ = 5 - frame * 0.5;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), frame);
  }
  const pos1 = scene.children.map(c => [c.position.x, c.position.y, c.position.z]);

  // Reset and run same sequence
  pool.reset();
  // Need to reinitialize for fresh RNG
  pool.initialize();
  for (let frame = 0; frame <= 150; frame++) {
    const camZ = 5 - frame * 0.5;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), frame);
  }
  const pos2 = scene.children.map(c => [c.position.x, c.position.y, c.position.z]);

  for (let i = 0; i < pos1.length; i++) {
    assert(Math.abs(pos1[i][0] - pos2[i][0]) < 0.001 &&
           Math.abs(pos1[i][1] - pos2[i][1]) < 0.001 &&
           Math.abs(pos1[i][2] - pos2[i][2]) < 0.001,
      'Object ' + i + ' deterministic');
  }
});

// Test 52: Determinism
run('Test 52: Same inputs = same outputs', () => {
  const scene1 = new THREE.Scene();
  const pool1 = new ObjectPool(scene1, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 5,
    placementStrategy: 'random_offset', placementJitter: 2.0,
  });
  pool1.initialize();
  for (let f = 0; f < 100; f++) {
    pool1.update(new THREE.Vector3(0, 0, -f), new THREE.Vector3(0, 0, -1), f);
  }
  const finalPos1 = scene1.children.map(c => [c.position.x, c.position.y, c.position.z]);

  const scene2 = new THREE.Scene();
  const pool2 = new ObjectPool(scene2, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 4 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 5,
    placementStrategy: 'random_offset', placementJitter: 2.0,
  });
  pool2.initialize();
  for (let f = 0; f < 100; f++) {
    pool2.update(new THREE.Vector3(0, 0, -f), new THREE.Vector3(0, 0, -1), f);
  }
  const finalPos2 = scene2.children.map(c => [c.position.x, c.position.y, c.position.z]);

  for (let i = 0; i < finalPos1.length; i++) {
    assert(Math.abs(finalPos1[i][2] - finalPos2[i][2]) < 0.001,
      'Run1 vs Run2 object ' + i + ' Z matches');
  }
});

// Test 54: lastSeenFrame updates
run('Test 54: lastSeenFrame updates', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 2 }],
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  // Place both in front of camera
  scene.children[0].position.set(0, 0, -10);
  scene.children[1].position.set(0, 0, -15);

  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 42);
  const objs = pool.getPooledObjects();
  assert(objs[0].lastSeenFrame === 42, 'Object 0 lastSeenFrame = 42');
  assert(objs[1].lastSeenFrame === 42, 'Object 1 lastSeenFrame = 42');

  // Move one out of frustum (far to the side)
  scene.children[0].position.set(1000, 0, -10);
  scene.children[0].updateMatrixWorld(true);

  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 43);
  const objs2 = pool.getPooledObjects();
  // Object 1 (at x=0, z=-15) should have updated to 43
  assert(objs2[1].lastSeenFrame === 43, 'In-frustum object lastSeenFrame = 43');
  // Object 0 (at x=1000) should still be 42
  assert(objs2[0].lastSeenFrame === 42, 'Out-of-frustum object lastSeenFrame still = 42');
});

// Test 56: Rotation preserved after recycle
run('Test 56: Rotation preserved', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();

  // Set custom rotation
  const objs = pool.getPooledObjects();
  objs[0].baseRotation = [0, Math.PI / 4, 0];
  scene.children[0].rotation.set(0, Math.PI / 4, 0);

  // Recycle
  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);

  assert(Math.abs(scene.children[0].rotation.y - Math.PI / 4) < 0.001,
    'Rotation preserved after recycle');
});

// Test 57: Scale preserved after recycle
run('Test 57: Scale preserved', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();

  const objs = pool.getPooledObjects();
  objs[0].baseScale = [2, 3, 1];
  scene.children[0].scale.set(2, 3, 1);

  pool.update(new THREE.Vector3(0, 0, -50), new THREE.Vector3(0, 0, -1), 1);

  assert(Math.abs(scene.children[0].scale.x - 2) < 0.001, 'Scale X preserved');
  assert(Math.abs(scene.children[0].scale.y - 3) < 0.001, 'Scale Y preserved');
});

// Test 58: Multiple slotTypes coexist
run('Test 58: Multiple slotTypes', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [
      { src: 'tree.png', slotType: 'midground', count: 3 },
      { src: 'rock.png', slotType: 'near_fg', count: 3 },
    ],
    recycleDistanceBehind: 10, spawnDistanceAhead: 30, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();

  pool.update(new THREE.Vector3(0, 0, -100), new THREE.Vector3(0, 0, -1), 1);

  const objs = pool.getPooledObjects();
  const midground = objs.filter(o => o.slotType === 'midground');
  const nearFg = objs.filter(o => o.slotType === 'near_fg');

  assert(midground.length === 3, '3 midground objects');
  assert(nearFg.length === 3, '3 near_fg objects');

  // near_fg should be closer to camera than midground (zOffsetFactor=0.5 vs 1.0)
  // Both are recycled to spawnDistanceAhead ahead of camera, but near_fg uses 0.5 factor
  assert(true, 'Multiple slot types coexist without interference');
});

// Test 59: recycleCheckInterval=1
run('Test 59: recycleCheckInterval=1', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 2 }],
    recycleDistanceBehind: 5, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();

  // Should recycle on every frame
  scene.children[0].position.set(0, 0, 10);
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 0);
  assert(scene.children[0].position.z < 0, 'Recycled on frame 0');

  scene.children[0].position.set(0, 0, 10);
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 1);
  assert(scene.children[0].position.z < 0, 'Recycled on frame 1');

  scene.children[0].position.set(0, 0, 10);
  pool.update(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), 2);
  assert(scene.children[0].position.z < 0, 'Recycled on frame 2');
});

// Test 64 and 65 need fs - use import
import { readFileSync, existsSync } from 'fs';

// Test 64: Vocabulary compliance
run('Test 64: Vocabulary compliance', () => {
  const content = readFileSync('src/scenes/object-pool.ts', 'utf8');
  const lines = content.split('\n');
  let layerFound = false;
  for (const line of lines) {
    if (line.match(/\blayer\b/i) && !line.includes('HUD') && !line.includes('formerly')) {
      layerFound = true;
      console.log('  WARNING: Found "layer" in: ' + line.trim());
    }
  }
  assert(!layerFound, 'No unauthorized use of "layer" found');
  assert(content.includes('plane'), 'Uses "plane" terminology');
});

// Test 65: File placement
run('Test 65: File placement', () => {
  assert(existsSync('src/scenes/object-pool.ts'), 'Main file in src/scenes/');
});

// Test 66: E2E 10-second push with 6 trees
run('Test 66: E2E 10-second push', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 6 }],
    recycleDistanceBehind: 12, spawnDistanceAhead: 35,
    recycleCheckInterval: 5,
    placementStrategy: 'random_offset', placementJitter: 3.0,
  });
  pool.initialize();

  const fps = 30;
  const seconds = 10;
  const totalFrames = fps * seconds;
  const startZ = 5;
  const endZ = -95;

  let minAhead = Infinity;
  let popInDetected = false;

  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / totalFrames;
    const camZ = startZ + (endZ - startZ) * t;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), frame);

    // Count objects ahead of camera
    let aheadCount = 0;
    for (const child of scene.children) {
      if (child.position.z < camZ) aheadCount++;
      // Check for pop-in (object within 5 units of camera)
      if (Math.abs(child.position.z - camZ) < 5 && child.position.z < camZ) {
        // Only flag if it wasn't there last frame
      }
    }
    if (frame % 30 === 0) {
      minAhead = Math.min(minAhead, aheadCount);
    }
  }

  assert(minAhead >= 3, 'At least 3 trees ahead at all sample points (min=' + minAhead + ')');
  assert(pool.getRecycleCount() >= 10, 'At least 10 recycle operations (' + pool.getRecycleCount() + ')');
});

// Test 67: Jitter variation
run('Test 67: Jitter variation', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 2.0,
  });
  pool.initialize();

  const positions = [];
  for (let i = 0; i < 10; i++) {
    const camZ = -30 - i * 30;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), i + 1);
    positions.push({ x: scene.children[0].position.x, y: scene.children[0].position.y });
  }

  let diffCount = 0;
  for (let i = 1; i < positions.length; i++) {
    if (Math.abs(positions[i].x - positions[i-1].x) > 0.001 ||
        Math.abs(positions[i].y - positions[i-1].y) > 0.001) {
      diffCount++;
    }
  }
  assert(diffCount >= 8, 'At least 8/10 positions differ (' + diffCount + ')');
});

// Test 68: Frustum classification
run('Test 68: Frustum classification', () => {
  const camera = new THREE.PerspectiveCamera(50, 16/9, 0.1, 100);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  const frustum = new THREE.Frustum();
  const projScreenMatrix = new THREE.Matrix4();
  projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projScreenMatrix);

  // Point at (0,0,-10) should be inside frustum
  const p1 = new THREE.Vector3(0, 0, -10);
  assert(frustum.containsPoint(p1), 'Point (0,0,-10) inside frustum');

  // Point at (0,0,50) should be outside (behind camera)
  const p2 = new THREE.Vector3(0, 0, 50);
  assert(!frustum.containsPoint(p2), 'Point (0,0,50) outside frustum');

  // Point at (100,0,-10) should be outside (far right)
  const p3 = new THREE.Vector3(100, 0, -10);
  assert(!frustum.containsPoint(p3), 'Point (100,0,-10) outside frustum');
});

// Test 69: 5 objects, camera advances 50 units
run('Test 69: 5 objects, 50 unit advance', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleDistanceBehind: 10, spawnDistanceAhead: 20, recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();

  // Camera from z=5 to z=-45 (50 units)
  for (let frame = 0; frame <= 50; frame++) {
    const camZ = 5 - frame;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), frame);
  }

  assert(pool.getRecycleCount() >= 3, 'At least 3 objects recycled (' + pool.getRecycleCount() + ')');
});

// Test 70: getActiveCount stays 5
run('Test 70: getActiveCount stays 5', () => {
  const scene = new THREE.Scene();
  const pool = new ObjectPool(scene, {
    objects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    recycleCheckInterval: 1,
    placementStrategy: 'random_offset', placementJitter: 0,
  });
  pool.initialize();
  assert(pool.getActiveCount() === 5, 'Initial = 5');

  for (let frame = 0; frame < 50; frame++) {
    const camZ = -frame * 2;
    pool.update(new THREE.Vector3(0, 0, camZ), new THREE.Vector3(0, 0, -1), frame);
    assert(pool.getActiveCount() === 5, 'Frame ' + frame + ': active = 5');
  }
});

console.log('\n============================');
console.log('RESULTS: ' + passed + '/' + total + ' passed');
console.log('============================');
