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
import {
  ObjectPool,
  getSlotPlacement,
  SpawnTriggerSchema,
  SpawnableObjectSchema,
  SpawnPlaneAnimationSchema,
} from './object-pool.js';
import type { PooledObject } from './object-pool.js';

// Re-export Zod schemas for manifest validation (Test 33)
export { SpawnTriggerSchema, SpawnableObjectSchema, SpawnPlaneAnimationSchema };

// Re-export the schema type for convenience
export type SpawningConfigSchema = z.infer<typeof SpawnableObjectSchema>;

// ────────────────────────────────────────────
// Interfaces
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Seeded PRNG for deterministic placement
// ────────────────────────────────────────────

class SeededRandom {
  private state: number;

  constructor(seed: number = 42) {
    this.state = seed;
  }

  next(): number {
    this.state |= 0;
    this.state = (this.state + 0x6D2B79F5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextRange(range: number): number {
    return (this.next() - 0.5) * 2 * range;
  }

  reset(seed: number = 42): void {
    this.state = seed;
  }
}

// ────────────────────────────────────────────
// SpawnManager class
// ────────────────────────────────────────────

/**
 * Manages dynamic spawning and despawning of pooled planes based on
 * trigger conditions (time, camera position, or frustum-ahead).
 *
 * Integrates with ObjectPool (OBJ-205) for mesh reuse and
 * PlaneAnimator (OBJ-206) for smooth spawn/despawn animations.
 */
export class SpawnManager {
  private pool: ObjectPool;
  private spawnables: SpawnableObject[];
  private activeSpawns: ActiveSpawn[] = [];
  /** Set of spawnable indices that have already fired (for one-shot triggers). */
  private triggeredSet: Set<number> = new Set();
  private rng: SeededRandom;
  /** Tracks whether frustum_ahead has done its initial fill. */
  private frustumInitialized: Map<number, boolean> = new Map();

  constructor(pool: ObjectPool, spawnables: SpawnableObject[]) {
    this.pool = pool;
    this.spawnables = spawnables;
    this.rng = new SeededRandom(42);

    // Validate poolObjectIds exist in the pool
    for (let i = 0; i < spawnables.length; i++) {
      const s = spawnables[i];
      const poolObjs = pool.getObjectsByDefId(s.poolObjectId);
      if (poolObjs.length === 0) {
        throw new Error(
          `SpawnManager: poolObjectId '${s.poolObjectId}' does not match any pool object definition. ` +
          `Ensure the ObjectPool has a PooledObjectDef with id: '${s.poolObjectId}'.`
        );
      }
    }
  }

  /**
   * Called each frame. Checks triggers, spawns/despawns objects.
   *
   * @param cameraPosition - Current camera world position
   * @param cameraDirection - Camera forward direction vector (normalized)
   * @param sceneTime - Current scene time in seconds
   * @param frame - Current frame number
   */
  update(
    cameraPosition: THREE.Vector3,
    cameraDirection: THREE.Vector3,
    sceneTime: number,
    frame: number,
  ): void {
    // Guard against zero-length direction vector
    const dirLen = cameraDirection.length();
    if (dirLen < 1e-10) {
      // Still update animations for existing spawns but skip trigger/despawn checks
      this.updateAnimations(cameraPosition, cameraDirection, sceneTime);
      return;
    }

    const camDir = cameraDirection.clone().normalize();

    // Step 1: Process triggers
    this.processTriggers(cameraPosition, camDir, sceneTime, frame);

    // Step 2: Update animations and check despawn conditions
    this.updateAnimations(cameraPosition, camDir, sceneTime);

    // Step 3: Check despawn conditions for 'active' spawns
    this.checkDespawns(cameraPosition, camDir, sceneTime);

    // Step 4: Finalize completed despawn animations
    this.finalizeDespawns(sceneTime);
  }

  /**
   * Get all currently spawned objects (includes spawning, active, and despawning).
   */
  getActiveSpawns(): ActiveSpawn[] {
    return [...this.activeSpawns];
  }

  /**
   * Reset all state. Used for deterministic replay.
   */
  reset(): void {
    // Release all active spawns back to pool
    for (const spawn of this.activeSpawns) {
      this.pool.releaseObject(spawn.pooledObject);
    }
    this.activeSpawns = [];
    this.triggeredSet.clear();
    this.frustumInitialized.clear();
    this.rng = new SeededRandom(42);
  }

  // ────────────────────────────────────────────
  // Private: Trigger processing
  // ────────────────────────────────────────────

  private processTriggers(
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
    sceneTime: number,
    frame: number,
  ): void {
    for (let i = 0; i < this.spawnables.length; i++) {
      const spawnable = this.spawnables[i];
      const trigger = spawnable.spawnTrigger;

      switch (trigger.type) {
        case 'time':
          this.processTimeTrigger(i, spawnable, sceneTime);
          break;
        case 'camera_position':
          this.processCameraPositionTrigger(i, spawnable, cameraPosition, camDir);
          break;
        case 'frustum_ahead':
          this.processFrustumAheadTrigger(i, spawnable, cameraPosition, camDir, sceneTime);
          break;
      }
    }
  }

  private processTimeTrigger(
    index: number,
    spawnable: SpawnableObject,
    sceneTime: number,
  ): void {
    if (this.triggeredSet.has(index)) return;
    const triggerTime = spawnable.spawnTrigger.timeSeconds ?? 0;
    if (sceneTime >= triggerTime) {
      this.triggeredSet.add(index);
      this.spawnObjectsForTrigger(index, spawnable, new THREE.Vector3(), new THREE.Vector3(0, 0, -1), sceneTime);
    }
  }

  private processCameraPositionTrigger(
    index: number,
    spawnable: SpawnableObject,
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
  ): void {
    if (this.triggeredSet.has(index)) return;
    const triggerPos = spawnable.spawnTrigger.position;
    if (!triggerPos) return;

    const triggerVec = new THREE.Vector3(triggerPos[0], triggerPos[1], triggerPos[2]);

    // Fire when camera has reached or passed the trigger position.
    // Check: the trigger is at or behind the camera (dot product of trigger-camera vector with direction)
    const toTrigger = new THREE.Vector3().subVectors(triggerVec, cameraPosition);
    const dot = toTrigger.dot(camDir);

    // Trigger fires when the camera is at or past the trigger position
    // (dot <= 0 means trigger is behind or at camera) OR very close
    const distance = cameraPosition.distanceTo(triggerVec);
    if (dot <= 0 || distance <= 2.0) {
      this.triggeredSet.add(index);
      this.spawnObjectsForTrigger(index, spawnable, cameraPosition, camDir, 0);
    }
  }

  private processFrustumAheadTrigger(
    index: number,
    spawnable: SpawnableObject,
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
    sceneTime: number,
  ): void {
    const aheadDistance = spawnable.spawnTrigger.aheadDistance ?? 20;
    const aheadCount = spawnable.spawnTrigger.aheadCount ?? 5;

    if (aheadCount <= 0) return;

    // Count how many active spawns for this spawnable are currently ahead
    const aheadSpawns = this.activeSpawns.filter(s => {
      if (s.spawnableIndex !== index) return false;
      if (s.state === 'despawning') return false;
      const objPos = s.pooledObject.meshRef.position;
      const toObj = new THREE.Vector3().subVectors(objPos, cameraPosition);
      const dotProduct = toObj.dot(camDir);
      return dotProduct > 0 && dotProduct <= aheadDistance;
    });

    const deficit = aheadCount - aheadSpawns.length;
    if (deficit <= 0) return;

    // Spawn more objects to fill the gap
    for (let j = 0; j < deficit; j++) {
      const poolObj = this.pool.acquireObject(spawnable.poolObjectId);
      if (!poolObj) break; // No more available objects in pool

      // Calculate placement position along the camera's forward vector
      const position = this.calculateFrustumAheadPosition(
        cameraPosition, camDir, aheadDistance, aheadSpawns.length + j, aheadCount,
        poolObj.slotType,
      );

      this.spawnSingleObject(index, spawnable, poolObj, position, sceneTime);
    }
  }

  private calculateFrustumAheadPosition(
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
    aheadDistance: number,
    objectIndex: number,
    totalCount: number,
    slotType: string,
  ): [number, number, number] {
    const slotParams = getSlotPlacement(slotType);

    // Distribute along the forward direction at varying distances
    const fraction = (objectIndex + 1) / (totalCount + 1);
    const forwardDistance = aheadDistance * fraction;

    // Use seeded random for lateral spread
    const xOffset = this.rng.nextRange(slotParams.xSpread);

    // Compute right vector for lateral placement
    const right = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    right.crossVectors(camDir, worldUp).normalize();
    if (right.length() < 0.001) {
      right.set(1, 0, 0);
    }

    const pos = cameraPosition.clone()
      .add(camDir.clone().multiplyScalar(forwardDistance))
      .add(right.clone().multiplyScalar(xOffset));
    pos.y = slotParams.baseY;

    return [pos.x, pos.y, pos.z];
  }

  // ────────────────────────────────────────────
  // Private: Spawning
  // ────────────────────────────────────────────

  private spawnObjectsForTrigger(
    index: number,
    spawnable: SpawnableObject,
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
    sceneTime: number,
  ): void {
    // For time/camera_position triggers, spawn ALL available pool objects for this id
    const poolObjects = this.pool.getObjectsByDefId(spawnable.poolObjectId);
    const availableObjects = poolObjects.filter(o => !o.isActive);

    for (const poolObj of availableObjects) {
      let position: [number, number, number];
      if (spawnable.spawnPosition === 'auto') {
        // Use pool placement logic based on slot type
        position = this.calculateAutoPosition(poolObj, cameraPosition, camDir);
      } else {
        position = [...spawnable.spawnPosition];
      }

      this.spawnSingleObject(index, spawnable, poolObj, position, sceneTime);
      // Mark object as active in the pool
      poolObj.isActive = true;
    }
  }

  private calculateAutoPosition(
    poolObj: PooledObject,
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
  ): [number, number, number] {
    const slotParams = getSlotPlacement(poolObj.slotType);
    const xOffset = this.rng.nextRange(slotParams.xSpread);
    const zOffset = -(this.rng.next() * 20 + 5); // Place objects in front of initial area

    return [
      poolObj.basePosition[0] + xOffset,
      slotParams.baseY,
      poolObj.basePosition[2] + zOffset * slotParams.zOffsetFactor,
    ];
  }

  private spawnSingleObject(
    spawnableIndex: number,
    spawnable: SpawnableObject,
    poolObj: PooledObject,
    position: [number, number, number],
    sceneTime: number,
  ): void {
    poolObj.isActive = true;

    const spawnAnimator = spawnable.spawnAnimation
      ? new PlaneAnimator(spawnable.spawnAnimation)
      : null;
    const despawnAnimator = spawnable.despawnAnimation
      ? new PlaneAnimator(spawnable.despawnAnimation)
      : null;

    const baseRotation: [number, number, number] = [...poolObj.baseRotation];
    const baseScale: [number, number, number] = [...poolObj.baseScale];

    const activeSpawn: ActiveSpawn = {
      pooledObject: poolObj,
      spawnableIndex,
      spawnTime: sceneTime,
      state: spawnAnimator ? 'spawning' : 'active',
      despawnStartTime: 0,
      spawnAnimator,
      despawnAnimator,
      basePosition: [...position],
      baseRotation,
      baseScale,
    };

    // Set initial position
    poolObj.meshRef.position.set(position[0], position[1], position[2]);

    // Apply initial animation state if spawn animation exists
    if (spawnAnimator) {
      const state = spawnAnimator.evaluate(0);
      this.applyAnimationState(activeSpawn, state);
    } else {
      // No animation - show at full opacity immediately
      const mat = poolObj.meshRef.material as THREE.MeshBasicMaterial;
      mat.opacity = 1;
      mat.transparent = true;
      poolObj.meshRef.scale.set(baseScale[0], baseScale[1], baseScale[2]);
      poolObj.meshRef.rotation.set(baseRotation[0], baseRotation[1], baseRotation[2]);
    }

    this.activeSpawns.push(activeSpawn);
  }

  // ────────────────────────────────────────────
  // Private: Animation updates
  // ────────────────────────────────────────────

  private updateAnimations(
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
    sceneTime: number,
  ): void {
    for (const spawn of this.activeSpawns) {
      if (spawn.state === 'spawning' && spawn.spawnAnimator) {
        const animTime = sceneTime - spawn.spawnTime;
        const state = spawn.spawnAnimator.evaluate(animTime);
        this.applyAnimationState(spawn, state);

        // Check if spawn animation is complete
        if (animTime >= spawn.spawnAnimator.getDuration()) {
          spawn.state = 'active';
          // Apply final animation state
          const finalState = spawn.spawnAnimator.evaluate(spawn.spawnAnimator.getDuration());
          this.applyAnimationState(spawn, finalState);
        }
      } else if (spawn.state === 'despawning' && spawn.despawnAnimator) {
        const animTime = sceneTime - spawn.despawnStartTime;
        const state = spawn.despawnAnimator.evaluate(animTime);
        this.applyAnimationState(spawn, state);
      }
    }
  }

  private applyAnimationState(
    spawn: ActiveSpawn,
    state: { positionOffset: [number, number, number]; rotationOffset: [number, number, number]; opacity: number; scale: [number, number, number] },
  ): void {
    const mesh = spawn.pooledObject.meshRef;
    const mat = mesh.material as THREE.MeshBasicMaterial;

    // Position = base + offset
    mesh.position.set(
      spawn.basePosition[0] + state.positionOffset[0],
      spawn.basePosition[1] + state.positionOffset[1],
      spawn.basePosition[2] + state.positionOffset[2],
    );

    // Rotation = base + offset
    mesh.rotation.set(
      spawn.baseRotation[0] + state.rotationOffset[0],
      spawn.baseRotation[1] + state.rotationOffset[1],
      spawn.baseRotation[2] + state.rotationOffset[2],
    );

    // Opacity
    mat.opacity = state.opacity;
    mat.transparent = true;

    // Scale
    mesh.scale.set(
      spawn.baseScale[0] * state.scale[0],
      spawn.baseScale[1] * state.scale[1],
      spawn.baseScale[2] * state.scale[2],
    );
  }

  // ────────────────────────────────────────────
  // Private: Despawn processing
  // ────────────────────────────────────────────

  private checkDespawns(
    cameraPosition: THREE.Vector3,
    camDir: THREE.Vector3,
    sceneTime: number,
  ): void {
    const toRelease: Set<ActiveSpawn> = new Set();

    for (const spawn of this.activeSpawns) {
      // Only check active or spawning objects for despawn
      if (spawn.state === 'despawning') continue;

      const objPos = spawn.pooledObject.meshRef.position;
      const toObj = new THREE.Vector3().subVectors(objPos, cameraPosition);
      const dot = toObj.dot(camDir);

      const spawnable = this.spawnables[spawn.spawnableIndex];
      const despawnDist = spawnable.despawnBehindDistance;

      // Object is behind camera and beyond despawn distance
      if (dot < -despawnDist) {
        if (spawn.despawnAnimator) {
          spawn.state = 'despawning';
          spawn.despawnStartTime = sceneTime;
          // Start despawn animation
          const state = spawn.despawnAnimator.evaluate(0);
          this.applyAnimationState(spawn, state);
        } else {
          // No despawn animation - immediately release
          toRelease.add(spawn);
        }
      }
    }

    // Release after iteration to avoid modifying array during traversal
    if (toRelease.size > 0) {
      for (const spawn of toRelease) {
        this.pool.releaseObject(spawn.pooledObject);
      }
      this.activeSpawns = this.activeSpawns.filter(s => !toRelease.has(s));
    }
  }

  private finalizeDespawns(sceneTime: number): void {
    const toRemove: Set<ActiveSpawn> = new Set();

    for (const spawn of this.activeSpawns) {
      if (spawn.state === 'despawning' && spawn.despawnAnimator) {
        const animTime = sceneTime - spawn.despawnStartTime;
        if (animTime >= spawn.despawnAnimator.getDuration()) {
          toRemove.add(spawn);
        }
      }
    }

    if (toRemove.size > 0) {
      for (const spawn of toRemove) {
        this.pool.releaseObject(spawn.pooledObject);
      }
      this.activeSpawns = this.activeSpawns.filter(s => !toRemove.has(s));
    }
  }
}
