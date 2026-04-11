/**
 * OBJ-205: Object Pool and Scene Plane Recycling
 *
 * Implements an object pooling system that recycles scene planes. When a plane
 * exits the camera's view frustum (behind or far to the side), it's flagged as
 * available and can be repositioned ahead of the camera's travel direction.
 * This enables infinitely long camera takes without pre-placing every object
 * in the scene.
 *
 * Think of it like a treadmill: trees, rocks, and buildings pass behind the
 * camera and teleport ahead of it to be seen again. The viewer never notices
 * because by the time the camera reaches that position, it looks like a new
 * object.
 *
 * Uses "plane" consistently per seed vocabulary (Section 2).
 *
 * @module
 */

import * as THREE from 'three';
import { z } from 'zod';

// ────────────────────────────────────────────
// Interfaces
// ────────────────────────────────────────────

/**
 * A manifest-level definition for a pooled object type.
 */
export interface PooledObjectDef {
  /** Image source path for the plane's texture. */
  src: string;
  /** Semantic slot type (e.g., 'midground', 'near_fg'). Influences placement. */
  slotType: string;
  /** Number of instances of this object type in the pool. Must be >= 1. */
  count: number;
  /** Optional human-readable id for referencing from SpawnManager (OBJ-218). */
  id?: string;
}

/**
 * Runtime tracking for a single pooled plane in the scene.
 */
export interface PooledObject {
  /** Unique identifier for this pooled plane. */
  id: string;
  /** The Three.js mesh representing this plane in the scene graph. */
  meshRef: THREE.Mesh;
  /** Semantic slot type (e.g., 'midground', 'near_fg'). */
  slotType: string;
  /** Image source path for the plane's texture. */
  textureUrl: string;
  /** Base position in world units [x, y, z]. */
  basePosition: [number, number, number];
  /** Base rotation in radians [rx, ry, rz]. */
  baseRotation: [number, number, number];
  /** Base scale [sx, sy, sz]. */
  baseScale: [number, number, number];
  /** Whether this plane is currently positioned and visible. */
  isActive: boolean;
  /** Last frame number where this plane was inside the camera frustum. */
  lastSeenFrame: number;
}

/**
 * Configuration for the object pool system.
 */
export interface ObjectPoolConfig {
  /** Pool definitions from the manifest. */
  objects: PooledObjectDef[];
  /** How far behind camera (in world units) before recycling. Default: 10. */
  recycleDistanceBehind: number;
  /** How far ahead of camera to respawn (in world units). Default: 30. */
  spawnDistanceAhead: number;
  /** Check every N frames for recycling. Default: 5. */
  recycleCheckInterval: number;
  /** Placement strategy when respawning recycled planes. */
  placementStrategy: 'random_offset' | 'mirrored' | 'sequential';
  /** Random position offset when respawning. Default: 2.0. */
  placementJitter: number;
}

// ────────────────────────────────────────────
// Zod Schemas for manifest validation
// ────────────────────────────────────────────

/**
 * Schema for a single pooled object definition in the manifest.
 */
export const PooledObjectDefSchema = z.object({
  src: z.string().min(1),
  slotType: z.string().min(1),
  count: z.number().int().min(1).max(50),
  id: z.string().min(1).optional(),
}).strict();

// ────────────────────────────────────────────
// OBJ-218: Spawning Zod Schemas
// ────────────────────────────────────────────

/** Easing enum for spawn/despawn animations (mirrors manifest easings). */
const SpawnEasingEnum = z.enum([
  'linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic',
]);

/** Base keyframe for spawn/despawn animations. */
const SpawnAnimKeyframeBase = z.object({
  time: z.number().min(0),
  easing: SpawnEasingEnum.default('linear'),
});

/** PlaneAnimation-compatible schema for spawn/despawn animations. */
export const SpawnPlaneAnimationSchema = z.object({
  position: z.array(SpawnAnimKeyframeBase.extend({
    value: z.tuple([z.number(), z.number(), z.number()]),
  }).strict()).min(1).optional(),
  rotation: z.array(SpawnAnimKeyframeBase.extend({
    value: z.tuple([z.number(), z.number(), z.number()]),
  }).strict()).min(1).optional(),
  opacity: z.array(SpawnAnimKeyframeBase.extend({
    value: z.number().min(0).max(1),
  }).strict()).min(1).optional(),
  scale: z.array(SpawnAnimKeyframeBase.extend({
    value: z.union([z.number(), z.tuple([z.number(), z.number(), z.number()])]),
  }).strict()).min(1).optional(),
}).strict();

/** Spawn trigger configuration. */
export const SpawnTriggerSchema = z.object({
  type: z.enum(['time', 'camera_position', 'frustum_ahead']),
  timeSeconds: z.number().optional(),
  position: z.tuple([z.number(), z.number(), z.number()]).optional(),
  aheadDistance: z.number().positive().default(20),
  aheadCount: z.number().int().min(0).default(5),
}).strict();

/** Spawnable object configuration. */
export const SpawnableObjectSchema = z.object({
  poolObjectId: z.string().min(1),
  spawnTrigger: SpawnTriggerSchema,
  despawnBehindDistance: z.number().nonnegative().default(15),
  spawnPosition: z.union([
    z.tuple([z.number(), z.number(), z.number()]),
    z.literal('auto'),
  ]).default('auto'),
  spawnAnimation: SpawnPlaneAnimationSchema.optional(),
  despawnAnimation: SpawnPlaneAnimationSchema.optional(),
}).strict();

/**
 * Schema for the full object_pool configuration in the manifest.
 */
export const ObjectPoolConfigSchema = z.object({
  enabled: z.boolean(),
  objects: z.array(PooledObjectDefSchema).min(1),
  recycleDistanceBehind: z.number().positive().default(10),
  spawnDistanceAhead: z.number().positive().default(30),
  recycleCheckInterval: z.number().int().min(1).default(5),
  placementStrategy: z.enum(['random_offset', 'mirrored', 'sequential']).default('random_offset'),
  placementJitter: z.number().nonnegative().default(2.0),
  spawning: z.array(SpawnableObjectSchema).optional(),
}).strict();

export type ObjectPoolManifestConfig = z.infer<typeof ObjectPoolConfigSchema>;

// ────────────────────────────────────────────
// Slot-type placement parameters
// ────────────────────────────────────────────

export interface SlotPlacementParams {
  /** Y position for this slot type. */
  baseY: number;
  /** X spread range (±). */
  xSpread: number;
  /** Base scale for planes of this slot type. */
  defaultScale: [number, number, number];
  /** Z offset modifier (how close to camera path, relative to spawnDistanceAhead). */
  zOffsetFactor: number;
}

const SLOT_PLACEMENT: Record<string, SlotPlacementParams> = {
  near_fg: {
    baseY: -0.5,
    xSpread: 3,
    defaultScale: [2, 2, 1],
    zOffsetFactor: 0.5, // Closer to camera
  },
  midground: {
    baseY: 0,
    xSpread: 5,
    defaultScale: [3, 3, 1],
    zOffsetFactor: 1.0, // Standard distance
  },
  subject: {
    baseY: 0,
    xSpread: 2,
    defaultScale: [2, 3, 1],
    zOffsetFactor: 0.7,
  },
};

const DEFAULT_SLOT_PLACEMENT: SlotPlacementParams = {
  baseY: 0,
  xSpread: 4,
  defaultScale: [3, 3, 1],
  zOffsetFactor: 1.0,
};

export function getSlotPlacement(slotType: string): SlotPlacementParams {
  return SLOT_PLACEMENT[slotType] ?? DEFAULT_SLOT_PLACEMENT;
}

// ────────────────────────────────────────────
// Seeded PRNG for deterministic placement
// ────────────────────────────────────────────

class SeededRandom {
  private state: number;

  constructor(seed: number = 42) {
    this.state = seed;
  }

  /** Returns a pseudo-random number in [0, 1). */
  next(): number {
    // Mulberry32
    this.state |= 0;
    this.state = (this.state + 0x6D2B79F5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a pseudo-random number in [-range, range]. */
  nextRange(range: number): number {
    return (this.next() - 0.5) * 2 * range;
  }

  /** Reset to initial seed. */
  reset(seed: number = 42): void {
    this.state = seed;
  }
}

// ────────────────────────────────────────────
// Sequential position generator
// ────────────────────────────────────────────

/**
 * Generates predetermined sequential positions cycling through
 * a fixed set of offsets.
 */
const SEQUENTIAL_OFFSETS: [number, number][] = [
  [-3, 0],
  [3, 0],
  [-1.5, 0.5],
  [1.5, -0.5],
  [0, 0],
  [-4, -0.3],
  [4, 0.3],
  [2, 0],
];

// ────────────────────────────────────────────
// ObjectPool class
// ────────────────────────────────────────────

/**
 * Object pool for recycling scene planes.
 *
 * Planes that exit the camera frustum are flagged as available and
 * repositioned ahead of the camera's travel direction. Enables
 * infinitely long takes without pre-placing the entire world.
 */
export class ObjectPool {
  private scene: THREE.Scene;
  private config: ObjectPoolConfig;
  private pooledObjects: PooledObject[] = [];
  private initialized = false;
  private lastRecycleFrame = -Infinity;
  private mirrorIndex = 0;
  private sequentialIndex = 0;
  private rng: SeededRandom;
  private initialPositions: Map<string, THREE.Vector3> = new Map();
  private textureCache: Map<string, THREE.MeshBasicMaterial> = new Map();
  private recycleCount = 0;
  /** OBJ-218: Maps PooledObjectDef.id to their PooledObject instances. */
  private defIdMap: Map<string, PooledObject[]> = new Map();

  constructor(scene: THREE.Scene, config: Partial<ObjectPoolConfig> & { objects: PooledObjectDef[]; placementStrategy: ObjectPoolConfig['placementStrategy'] }) {
    this.scene = scene;
    this.config = {
      objects: config.objects,
      recycleDistanceBehind: config.recycleDistanceBehind ?? 10,
      spawnDistanceAhead: config.spawnDistanceAhead ?? 30,
      recycleCheckInterval: config.recycleCheckInterval ?? 5,
      placementStrategy: config.placementStrategy,
      placementJitter: config.placementJitter ?? 2.0,
    };
    this.rng = new SeededRandom(42);
  }

  /**
   * Initialize all pooled planes in the scene at their initial positions.
   * Creates meshes with PlaneGeometry and MeshBasicMaterial (transparent).
   * Idempotent: calling twice removes old meshes first.
   */
  initialize(): void {
    // If already initialized, clean up first (idempotent)
    if (this.initialized) {
      for (const obj of this.pooledObjects) {
        this.scene.remove(obj.meshRef);
      }
      this.pooledObjects = [];
      this.initialPositions.clear();
    }

    this.rng = new SeededRandom(42);
    this.mirrorIndex = 0;
    this.sequentialIndex = 0;
    this.lastRecycleFrame = -Infinity;
    this.recycleCount = 0;
    this.defIdMap.clear();

    let objectIndex = 0;

    for (const def of this.config.objects) {
      // Create or reuse material for this texture src
      let material = this.textureCache.get(def.src);
      if (!material) {
        material = new THREE.MeshBasicMaterial({
          transparent: true,
          side: THREE.DoubleSide,
        });
        this.textureCache.set(def.src, material);
      }

      const slotParams = getSlotPlacement(def.slotType);

      for (let i = 0; i < def.count; i++) {
        const id = `pool_${def.slotType}_${def.src}_${i}`;

        // Distribute objects along the forward path (-Z direction)
        // Spread them from near camera to spawnDistanceAhead
        const zFraction = (objectIndex + 1) / (this.getTotalObjectCount() + 1);
        const zPos = -(zFraction * this.config.spawnDistanceAhead * slotParams.zOffsetFactor);

        // Apply initial X spread
        const xPos = this.rng.nextRange(slotParams.xSpread);
        const yPos = slotParams.baseY;

        const geometry = new THREE.PlaneGeometry(
          slotParams.defaultScale[0],
          slotParams.defaultScale[1]
        );
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(xPos, yPos, zPos);

        this.scene.add(mesh);

        const basePosition: [number, number, number] = [xPos, yPos, zPos];
        const baseRotation: [number, number, number] = [0, 0, 0];
        const baseScale: [number, number, number] = [...slotParams.defaultScale];

        const pooledObj: PooledObject = {
          id,
          meshRef: mesh,
          slotType: def.slotType,
          textureUrl: def.src,
          basePosition,
          baseRotation,
          baseScale,
          isActive: true,
          lastSeenFrame: 0,
        };

        this.pooledObjects.push(pooledObj);
        this.initialPositions.set(id, mesh.position.clone());

        // OBJ-218: Track objects by def id for SpawnManager matching
        if (def.id) {
          const arr = this.defIdMap.get(def.id) ?? [];
          arr.push(pooledObj);
          this.defIdMap.set(def.id, arr);
        }

        objectIndex++;
      }
    }

    this.initialized = true;
  }

  /**
   * Called each frame. Checks frustum visibility, recycles planes behind camera,
   * spawns new instances ahead of camera.
   *
   * @param cameraPosition - Current camera world position
   * @param cameraDirection - Camera forward direction vector (normalized)
   * @param frame - Current frame number
   */
  update(cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3, frame: number): void {
    if (!this.initialized || this.pooledObjects.length === 0) {
      return; // Graceful no-op if not initialized
    }

    // Update lastSeenFrame for planes in frustum
    this.updateFrustumVisibility(cameraPosition, cameraDirection, frame);

    // Check recycleCheckInterval
    if (frame - this.lastRecycleFrame < this.config.recycleCheckInterval &&
        this.lastRecycleFrame >= 0) {
      return;
    }
    this.lastRecycleFrame = frame;

    // Recycle planes that are behind the camera beyond recycleDistanceBehind
    const dirNorm = cameraDirection.clone().normalize();

    for (const obj of this.pooledObjects) {
      const objPos = obj.meshRef.position;
      const toObj = new THREE.Vector3().subVectors(objPos, cameraPosition);
      const dotProduct = toObj.dot(dirNorm);

      // If dot product is negative, object is behind camera
      // The absolute value of dotProduct is the distance behind camera along its direction
      if (dotProduct < -this.config.recycleDistanceBehind) {
        // Object is far enough behind camera — recycle it
        this.recycleObject(obj, cameraPosition, dirNorm);
      }
    }
  }

  /**
   * Get count of active (in-scene, positioned) planes.
   */
  getActiveCount(): number {
    return this.pooledObjects.filter(o => o.isActive).length;
  }

  /**
   * Get count of available (not active) planes.
   */
  getAvailableCount(): number {
    return this.pooledObjects.filter(o => !o.isActive).length;
  }

  /**
   * Force reset all planes to their initial positions.
   */
  reset(): void {
    this.rng = new SeededRandom(42);
    this.mirrorIndex = 0;
    this.sequentialIndex = 0;
    this.lastRecycleFrame = -Infinity;
    this.recycleCount = 0;

    for (const obj of this.pooledObjects) {
      const initialPos = this.initialPositions.get(obj.id);
      if (initialPos) {
        obj.meshRef.position.copy(initialPos);
      }
      obj.isActive = true;
      obj.lastSeenFrame = 0;
    }
  }

  /**
   * Get the total recycle operations performed.
   */
  getRecycleCount(): number {
    return this.recycleCount;
  }

  /**
   * Get all tracked pooled objects (for inspection/testing).
   */
  getPooledObjects(): readonly PooledObject[] {
    return this.pooledObjects;
  }

  /**
   * Check if the pool has been initialized.
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  // ────────────────────────────────────────────
  // OBJ-218: SpawnManager integration methods
  // ────────────────────────────────────────────

  /**
   * Get pooled objects matching a definition id.
   * Returns empty array if the id doesn't exist.
   */
  getObjectsByDefId(defId: string): PooledObject[] {
    return this.defIdMap.get(defId) ?? [];
  }

  /**
   * Acquire an available (inactive) pooled object matching the given defId.
   * Returns null if no objects are available for the given defId.
   */
  acquireObject(defId: string): PooledObject | null {
    const candidates = this.defIdMap.get(defId);
    if (!candidates) return null;
    for (const obj of candidates) {
      if (!obj.isActive) {
        obj.isActive = true;
        return obj;
      }
    }
    return null;
  }

  /**
   * Release a pooled object back to the pool (mark as inactive/available).
   * Hides the mesh by moving it far offscreen.
   */
  releaseObject(obj: PooledObject): void {
    obj.isActive = false;
    obj.meshRef.position.set(0, -9999, 0);
    const mat = obj.meshRef.material as THREE.MeshBasicMaterial;
    mat.opacity = 1;
    mat.transparent = true;
  }

  /**
   * Get the configuration objects (for SpawnManager inspection).
   */
  getConfig(): ObjectPoolConfig {
    return this.config;
  }

  /**
   * Get the scene this pool operates on.
   */
  getScene(): THREE.Scene {
    return this.scene;
  }

  // ────────────────────────────────────────────
  // Private methods
  // ────────────────────────────────────────────

  private getTotalObjectCount(): number {
    return this.config.objects.reduce((sum, def) => sum + def.count, 0);
  }

  /**
   * Update lastSeenFrame for planes that are currently in the camera frustum.
   */
  private updateFrustumVisibility(
    cameraPosition: THREE.Vector3,
    cameraDirection: THREE.Vector3,
    frame: number
  ): void {
    // Build a frustum for visibility checks
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    camera.position.copy(cameraPosition);

    // lookAt target = cameraPosition + cameraDirection
    const lookTarget = cameraPosition.clone().add(cameraDirection.clone().multiplyScalar(10));
    camera.lookAt(lookTarget);
    camera.updateMatrixWorld(true);

    const frustum = new THREE.Frustum();
    const projScreenMatrix = new THREE.Matrix4();
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    for (const obj of this.pooledObjects) {
      // Use a bounding sphere for the mesh
      obj.meshRef.geometry.computeBoundingSphere();
      const sphere = obj.meshRef.geometry.boundingSphere;
      if (sphere) {
        const worldSphere = sphere.clone();
        worldSphere.center.applyMatrix4(obj.meshRef.matrixWorld);
        if (frustum.intersectsSphere(worldSphere)) {
          obj.lastSeenFrame = frame;
        }
      }
    }
  }

  /**
   * Check if a mesh is inside the camera frustum.
   */
  private isInFrustum(
    mesh: THREE.Mesh,
    cameraPosition: THREE.Vector3,
    cameraDirection: THREE.Vector3
  ): boolean {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    camera.position.copy(cameraPosition);
    const lookTarget = cameraPosition.clone().add(cameraDirection.clone().multiplyScalar(10));
    camera.lookAt(lookTarget);
    camera.updateMatrixWorld(true);

    const frustum = new THREE.Frustum();
    const projScreenMatrix = new THREE.Matrix4();
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    mesh.updateMatrixWorld(true);
    mesh.geometry.computeBoundingSphere();
    const sphere = mesh.geometry.boundingSphere;
    if (sphere) {
      const worldSphere = sphere.clone();
      worldSphere.center.applyMatrix4(mesh.matrixWorld);
      return frustum.intersectsSphere(worldSphere);
    }
    return false;
  }

  /**
   * Recycle a plane: reposition it ahead of the camera.
   */
  private recycleObject(
    obj: PooledObject,
    cameraPosition: THREE.Vector3,
    cameraDirection: THREE.Vector3
  ): void {
    const slotParams = getSlotPlacement(obj.slotType);

    // Calculate spawn position: spawnDistanceAhead units ahead of camera
    const spawnPos = cameraPosition.clone().add(
      cameraDirection.clone().multiplyScalar(this.config.spawnDistanceAhead)
    );

    // Apply placement strategy for lateral offset
    let xOffset = 0;
    let yOffset = 0;

    switch (this.config.placementStrategy) {
      case 'random_offset':
        xOffset = this.rng.nextRange(this.config.placementJitter);
        yOffset = this.rng.nextRange(this.config.placementJitter);
        break;

      case 'mirrored': {
        const mirrorSide = this.mirrorIndex % 2 === 0 ? 1 : -1;
        xOffset = mirrorSide * slotParams.xSpread * 0.5;
        yOffset = 0;
        this.mirrorIndex++;
        break;
      }

      case 'sequential': {
        const seqIdx = this.sequentialIndex % SEQUENTIAL_OFFSETS.length;
        xOffset = SEQUENTIAL_OFFSETS[seqIdx][0];
        yOffset = SEQUENTIAL_OFFSETS[seqIdx][1];
        this.sequentialIndex++;
        break;
      }
    }

    // Compute a perpendicular axis for X offset
    // We need a vector perpendicular to cameraDirection in the XZ plane
    const right = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    right.crossVectors(cameraDirection, worldUp).normalize();

    // If cameraDirection is parallel to worldUp, use a fallback
    if (right.length() < 0.001) {
      right.set(1, 0, 0);
    }

    const up = new THREE.Vector3();
    up.crossVectors(right, cameraDirection).normalize();

    // Apply offsets
    const finalPos = spawnPos.clone()
      .add(right.clone().multiplyScalar(xOffset))
      .add(up.clone().multiplyScalar(yOffset));

    // Set the Y to slot-appropriate value (relative offset)
    // Only add yOffset for strategies that modify it
    if (this.config.placementStrategy === 'random_offset') {
      // For random_offset, yOffset is already added via 'up' vector
    }

    obj.meshRef.position.copy(finalPos);
    obj.meshRef.updateMatrixWorld(true);

    // Maintain base rotation and scale
    obj.meshRef.rotation.set(
      obj.baseRotation[0],
      obj.baseRotation[1],
      obj.baseRotation[2]
    );
    obj.meshRef.scale.set(
      obj.baseScale[0],
      obj.baseScale[1],
      obj.baseScale[2]
    );

    obj.isActive = true;
    this.recycleCount++;
  }
}
