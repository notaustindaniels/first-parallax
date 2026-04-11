/**
 * OBJ-218: Dynamic Plane Spawning and Despawning
 *
 * Extends the object pool (OBJ-205) and animation system (OBJ-206) with
 * timed spawning: planes defined in the pool can be spawned at specific
 * timestamps, camera positions, or frustum-relative positions along the
 * camera path, and despawned when no longer needed. Enables long take
 * sequences where the world populates itself around the camera.
 *
 * Uses "plane" consistently per seed vocabulary (Section 2).
 *
 * @module
 */
import * as THREE from 'three';
import { z } from 'zod';
import { PlaneAnimator } from './plane-animator.js';
import type { PlaneAnimation } from './plane-animator.js';
import { ObjectPool, SpawnTriggerSchema, SpawnableObjectSchema, SpawnPlaneAnimationSchema } from './object-pool.js';
import type { PooledObject } from './object-pool.js';
export { SpawnTriggerSchema, SpawnableObjectSchema, SpawnPlaneAnimationSchema };
export type SpawningConfigSchema = z.infer<typeof SpawnableObjectSchema>;
/**
 * Spawn trigger configuration.
 *
 * - 'time': spawn at specific timestamp (one-shot)
 * - 'camera_position': spawn when camera crosses a world position (one-shot)
 * - 'frustum_ahead': maintain N objects always ahead of camera (continuous)
 */
export interface SpawnTrigger {
    type: 'time' | 'camera_position' | 'frustum_ahead';
    /** For type='time': when to spawn (seconds from scene start). */
    timeSeconds?: number;
    /** For type='camera_position': world position that triggers spawn. */
    position?: [number, number, number];
    /** For type='frustum_ahead': how far ahead to maintain objects. Default: 20. */
    aheadDistance?: number;
    /** For type='frustum_ahead': how many objects to keep ahead. Default: 5. */
    aheadCount?: number;
}
/**
 * A spawnable object configuration.
 * References a pool object definition and defines when/how to spawn/despawn.
 */
export interface SpawnableObject {
    /** References a PooledObjectDef.id in the pool. */
    poolObjectId: string;
    /** When/how to trigger spawning. */
    spawnTrigger: SpawnTrigger;
    /** How far behind the camera before despawning. Default: 15. */
    despawnBehindDistance: number;
    /** Where to place the object. 'auto' uses pool placement logic. */
    spawnPosition: [number, number, number] | 'auto';
    /** Optional animation to play when spawning (e.g., fade in). */
    spawnAnimation?: PlaneAnimation;
    /** Optional animation to play before despawning (e.g., fade out). */
    despawnAnimation?: PlaneAnimation;
}
/**
 * Internal tracking for an actively spawned object.
 */
interface ActiveSpawn {
    /** The pool object being used. */
    pooledObject: PooledObject;
    /** The spawnable config that created this spawn. */
    spawnableIndex: number;
    /** Scene time when this object was spawned. */
    spawnTime: number;
    /** Current lifecycle state. */
    state: 'spawning' | 'active' | 'despawning';
    /** Scene time when despawn animation began. */
    despawnStartTime: number;
    /** PlaneAnimator for the spawn animation (if any). */
    spawnAnimator: PlaneAnimator | null;
    /** PlaneAnimator for the despawn animation (if any). */
    despawnAnimator: PlaneAnimator | null;
    /** Base position (before animation offsets). */
    basePosition: [number, number, number];
    /** Base rotation. */
    baseRotation: [number, number, number];
    /** Base scale. */
    baseScale: [number, number, number];
}
/**
 * Manages dynamic spawning and despawning of pooled planes based on
 * trigger conditions (time, camera position, or frustum-ahead).
 *
 * Integrates with ObjectPool (OBJ-205) for mesh reuse and
 * PlaneAnimator (OBJ-206) for smooth spawn/despawn animations.
 */
export declare class SpawnManager {
    private pool;
    private spawnables;
    private activeSpawns;
    /** Set of spawnable indices that have already fired (for one-shot triggers). */
    private triggeredSet;
    private rng;
    /** Tracks whether frustum_ahead has done its initial fill. */
    private frustumInitialized;
    constructor(pool: ObjectPool, spawnables: SpawnableObject[]);
    /**
     * Called each frame. Checks triggers, spawns/despawns objects.
     *
     * @param cameraPosition - Current camera world position
     * @param cameraDirection - Camera forward direction vector (normalized)
     * @param sceneTime - Current scene time in seconds
     * @param frame - Current frame number
     */
    update(cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3, sceneTime: number, frame: number): void;
    /**
     * Get all currently spawned objects (includes spawning, active, and despawning).
     */
    getActiveSpawns(): ActiveSpawn[];
    /**
     * Reset all state. Used for deterministic replay.
     */
    reset(): void;
    private processTriggers;
    private processTimeTrigger;
    private processCameraPositionTrigger;
    private processFrustumAheadTrigger;
    private calculateFrustumAheadPosition;
    private spawnObjectsForTrigger;
    private calculateAutoPosition;
    private spawnSingleObject;
    private updateAnimations;
    private applyAnimationState;
    private checkDespawns;
    private finalizeDespawns;
}
//# sourceMappingURL=spawn-manager.d.ts.map