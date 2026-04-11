# OBJ-218: Dynamic Plane Spawning and Despawning

## Summary

Extend the object pool (OBJ-205) and animation system (OBJ-206) with timed spawning: planes defined in the pool can be spawned at specific timestamps, camera positions, or frustum-relative positions along the camera path, and despawned when no longer needed. Enables long take sequences where the world populates itself around the camera.

## Design

### Spawn Triggers

```typescript
export interface SpawnTrigger {
  type: 'time' | 'camera_position' | 'frustum_ahead';
  // 'time': spawn at specific frame/timestamp
  // 'camera_position': spawn when camera passes a world position
  // 'frustum_ahead': maintain N objects always ahead of camera
  timeSeconds?: number;          // For type='time'
  position?: [number, number, number]; // For type='camera_position'
  aheadDistance?: number;        // For type='frustum_ahead'. Default: 20
  aheadCount?: number;           // For type='frustum_ahead'. Default: 5
}

export interface SpawnableObject {
  poolObjectId: string;          // References an object in the pool
  spawnTrigger: SpawnTrigger;
  despawnBehindDistance: number;  // Despawn when this far behind camera. Default: 15
  spawnPosition: [number, number, number] | 'auto';  // 'auto' = pool placement logic
  spawnAnimation?: PlaneAnimation; // Optional entrance animation (e.g., fade in)
  despawnAnimation?: PlaneAnimation; // Optional exit animation (e.g., fade out)
}
```

### Integration with Object Pool

The `ObjectPool` from OBJ-205 gains a `SpawnManager` that checks triggers each frame:

```typescript
export class SpawnManager {
  constructor(pool: ObjectPool, spawnables: SpawnableObject[]);

  /**
   * Called each frame. Checks triggers, spawns/despawns objects.
   */
  update(cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3, sceneTime: number, frame: number): void;

  /** Get all currently spawned objects */
  getActiveSpawns(): SpawnableObject[];
}
```

### Manifest Usage

```json
{
  "object_pool": {
    "enabled": true,
    "objects": [
      { "src": "./images/tree.png", "slot_type": "midground", "count": 8, "id": "trees" }
    ],
    "spawning": [
      {
        "poolObjectId": "trees",
        "spawnTrigger": { "type": "frustum_ahead", "aheadDistance": 25, "aheadCount": 4 },
        "despawnBehindDistance": 12,
        "spawnAnimation": {
          "opacity": [
            { "time": 0, "value": 0 },
            { "time": 0.5, "value": 1, "easing": "ease_in" }
          ]
        }
      }
    ]
  }
}
```

## Acceptance Criteria

1. `SpawnManager` exports from `src/scenes/spawn-manager.ts`
2. `type: 'time'` — objects spawn at the specified timestamp and don't exist before it
3. `type: 'camera_position'` — objects spawn when camera crosses the trigger position
4. `type: 'frustum_ahead'` — maintains `aheadCount` objects always `aheadDistance` ahead of camera
5. Despawned objects return to the pool for reuse
6. Spawn animations play when an object is spawned (e.g., fade from 0 to 1 opacity)
7. Despawn animations play before the object returns to the pool
8. Objects are never visibly popped in or out without animation (no instant appear/disappear within the visible frustum)
9. Multiple spawn triggers can reference the same pool objects
10. SpawnManager integrates cleanly with the ObjectPool's update cycle

## Test Strategy

- Time trigger: spawn 3 objects at t=2s, verify they're absent at t=1s and present at t=3s
- Position trigger: set trigger at Z=-20, move camera past it, verify spawning occurs
- Frustum ahead: verify count of objects ahead of camera stays at aheadCount during motion
- Animation: verify spawn animation plays (opacity goes from 0 to 1 over 0.5s)
- Despawn: move camera past objects, verify they're removed after despawnBehindDistance
- Pool reuse: after despawn, verify the pool object is available for re-spawning
