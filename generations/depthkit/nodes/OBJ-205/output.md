# OBJ-205: Object Pool and Scene Plane Recycling

## Summary

Implement an object pooling system that recycles scene planes. When a plane exits the camera's view frustum (behind or far to the side), it's flagged as available and can be repositioned ahead of the camera's travel direction. This enables infinitely long camera takes without pre-placing every object in the scene.

## Design

### Concept

Think of it like a treadmill: trees, rocks, and buildings pass behind the camera and teleport ahead of it to be seen again. The viewer never notices because by the time the camera reaches that position, it looks like a new object.

### Interface

```typescript
// src/scenes/object-pool.ts

export interface PooledObject {
  id: string;
  meshRef: THREE.Mesh;            // The Three.js mesh in the scene
  slotType: string;               // e.g., 'midground', 'near_fg'
  textureUrl: string;             // Image source
  basePosition: [number, number, number];
  baseRotation: [number, number, number];
  baseScale: [number, number, number];
  isActive: boolean;              // Currently visible / in use
  lastSeenFrame: number;          // Last frame this object was in frustum
}

export interface ObjectPoolConfig {
  objects: PooledObjectDef[];       // Pool definitions from manifest
  recycleDistanceBehind: number;    // How far behind camera before recycling. Default: 10
  spawnDistanceAhead: number;       // How far ahead of camera to respawn. Default: 30
  recycleCheckInterval: number;     // Check every N frames. Default: 5
  placementStrategy: 'random_offset' | 'mirrored' | 'sequential';
  placementJitter: number;          // Random position offset when respawning. Default: 2.0
}

export class ObjectPool {
  constructor(scene: THREE.Scene, config: ObjectPoolConfig);

  /** Initialize all pooled objects in the scene */
  initialize(): void;

  /**
   * Called each frame. Checks frustum visibility, recycles objects behind camera,
   * spawns new instances ahead of camera.
   * @param cameraPosition - Current camera world position
   * @param cameraDirection - Camera forward direction vector (normalized)
   * @param frame - Current frame number
   */
  update(cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3, frame: number): void;

  /** Get count of active (visible) objects */
  getActiveCount(): number;

  /** Get count of available (recycled) objects */
  getAvailableCount(): number;

  /** Force recycle all objects */
  reset(): void;
}
```

### Frustum Checking

Use `THREE.Frustum` to determine which objects are visible:

```javascript
const frustum = new THREE.Frustum();
const projScreenMatrix = new THREE.Matrix4();
projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
frustum.setFromProjectionMatrix(projScreenMatrix);

// Object is behind camera if dot(objectPos - cameraPos, cameraForward) < -recycleDistance
```

### Respawn Strategy

When recycling an object:
1. Calculate a position `spawnDistanceAhead` units in front of the camera along its travel direction
2. Apply `placementJitter` — random X and Y offset within range to avoid uniform grid appearance
3. If `placementStrategy` is `mirrored`, place the object at a mirrored X position (left↔right)
4. If `sequential`, cycle through a list of predetermined positions along the path
5. Update the mesh position in the Three.js scene graph

### Manifest Schema

```json
{
  "object_pool": {
    "enabled": true,
    "objects": [
      { "src": "./images/tree_01.png", "slot_type": "midground", "count": 8 },
      { "src": "./images/rock_01.png", "slot_type": "near_fg", "count": 5 },
      { "src": "./images/bush_01.png", "slot_type": "midground", "count": 6 }
    ],
    "recycleDistanceBehind": 12,
    "spawnDistanceAhead": 35,
    "placementStrategy": "random_offset",
    "placementJitter": 3.0
  }
}
```

## Acceptance Criteria

1. `ObjectPool` class exports from `src/scenes/object-pool.ts`
2. `initialize()` creates all pooled objects in the scene at their initial positions
3. `update()` moves objects behind the camera to positions ahead of the camera
4. Objects that are in the camera frustum are never moved (no popping)
5. Recycled objects appear at positions with `placementJitter` applied (not identical positions each cycle)
6. `getActiveCount()` and `getAvailableCount()` return correct values
7. `recycleCheckInterval` limits how often frustum checking runs (performance optimization)
8. During a straight-line camera push of 100 world units, the pool maintains a consistent object density in front of the camera despite having only N objects total
9. The object pool manifest schema validates with Zod
10. `reset()` returns all objects to their initial positions
11. With `placementStrategy: 'mirrored'`, objects appear on alternating sides
12. Pool works correctly with the cylindrical backdrop geometry (objects inside the cylinder)

## Edge Cases

- Camera reverses direction: objects behind it are now "ahead" — pool should handle direction changes
- Camera stationary: no recycling needed, all objects stay in place
- Pool with 1 object: should still recycle correctly (appears, disappears, reappears)
- Very fast camera: objects may pass through the spawn zone — increase spawnDistanceAhead
- Object at exact frustum boundary: don't recycle (conservative — wait until fully behind)

## Test Strategy

- Unit: create pool with 5 objects, advance camera 50 units, verify at least 3 objects were recycled
- Unit: verify getActiveCount() changes as camera moves
- Frustum: place object at known position, verify frustum check correctly classifies it as inside/outside
- Integration: render 10 seconds of straight camera push with pool of 6 trees, verify trees are always visible ahead of camera
- Jitter: recycle same object 10 times, verify positions are not identical
