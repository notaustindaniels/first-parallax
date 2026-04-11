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
/**
 * Schema for a single pooled object definition in the manifest.
 */
export declare const PooledObjectDefSchema: z.ZodObject<{
    src: z.ZodString;
    slotType: z.ZodString;
    count: z.ZodNumber;
    id: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    src: string;
    slotType: string;
    count: number;
    id?: string | undefined;
}, {
    src: string;
    slotType: string;
    count: number;
    id?: string | undefined;
}>;
/** PlaneAnimation-compatible schema for spawn/despawn animations. */
export declare const SpawnPlaneAnimationSchema: z.ZodObject<{
    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
    }, "strict", z.ZodTypeAny, {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
    }, "strict", z.ZodTypeAny, {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodNumber;
    }, "strict", z.ZodTypeAny, {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
    }, "strict", z.ZodTypeAny, {
        value: number | [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: number | [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
}, "strict", z.ZodTypeAny, {
    position?: {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    rotation?: {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    opacity?: {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    scale?: {
        value: number | [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
}, {
    position?: {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    rotation?: {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    opacity?: {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    scale?: {
        value: number | [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
}>;
/** Spawn trigger configuration. */
export declare const SpawnTriggerSchema: z.ZodObject<{
    type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
    timeSeconds: z.ZodOptional<z.ZodNumber>;
    position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
    aheadDistance: z.ZodDefault<z.ZodNumber>;
    aheadCount: z.ZodDefault<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    type: "time" | "camera_position" | "frustum_ahead";
    aheadDistance: number;
    aheadCount: number;
    position?: [number, number, number] | undefined;
    timeSeconds?: number | undefined;
}, {
    type: "time" | "camera_position" | "frustum_ahead";
    position?: [number, number, number] | undefined;
    timeSeconds?: number | undefined;
    aheadDistance?: number | undefined;
    aheadCount?: number | undefined;
}>;
/** Spawnable object configuration. */
export declare const SpawnableObjectSchema: z.ZodObject<{
    poolObjectId: z.ZodString;
    spawnTrigger: z.ZodObject<{
        type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
        timeSeconds: z.ZodOptional<z.ZodNumber>;
        position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        aheadDistance: z.ZodDefault<z.ZodNumber>;
        aheadCount: z.ZodDefault<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        type: "time" | "camera_position" | "frustum_ahead";
        aheadDistance: number;
        aheadCount: number;
        position?: [number, number, number] | undefined;
        timeSeconds?: number | undefined;
    }, {
        type: "time" | "camera_position" | "frustum_ahead";
        position?: [number, number, number] | undefined;
        timeSeconds?: number | undefined;
        aheadDistance?: number | undefined;
        aheadCount?: number | undefined;
    }>;
    despawnBehindDistance: z.ZodDefault<z.ZodNumber>;
    spawnPosition: z.ZodDefault<z.ZodUnion<[z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>, z.ZodLiteral<"auto">]>>;
    spawnAnimation: z.ZodOptional<z.ZodObject<{
        position: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        }, "strict", z.ZodTypeAny, {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        }, "strict", z.ZodTypeAny, {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
        }, "strict", z.ZodTypeAny, {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    }, {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    }>>;
    despawnAnimation: z.ZodOptional<z.ZodObject<{
        position: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        }, "strict", z.ZodTypeAny, {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        }, "strict", z.ZodTypeAny, {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
        }, "strict", z.ZodTypeAny, {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    }, {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    }>>;
}, "strict", z.ZodTypeAny, {
    poolObjectId: string;
    spawnTrigger: {
        type: "time" | "camera_position" | "frustum_ahead";
        aheadDistance: number;
        aheadCount: number;
        position?: [number, number, number] | undefined;
        timeSeconds?: number | undefined;
    };
    despawnBehindDistance: number;
    spawnPosition: [number, number, number] | "auto";
    spawnAnimation?: {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    } | undefined;
    despawnAnimation?: {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    } | undefined;
}, {
    poolObjectId: string;
    spawnTrigger: {
        type: "time" | "camera_position" | "frustum_ahead";
        position?: [number, number, number] | undefined;
        timeSeconds?: number | undefined;
        aheadDistance?: number | undefined;
        aheadCount?: number | undefined;
    };
    despawnBehindDistance?: number | undefined;
    spawnPosition?: [number, number, number] | "auto" | undefined;
    spawnAnimation?: {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    } | undefined;
    despawnAnimation?: {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    } | undefined;
}>;
/**
 * Schema for the full object_pool configuration in the manifest.
 */
export declare const ObjectPoolConfigSchema: z.ZodObject<{
    enabled: z.ZodBoolean;
    objects: z.ZodArray<z.ZodObject<{
        src: z.ZodString;
        slotType: z.ZodString;
        count: z.ZodNumber;
        id: z.ZodOptional<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        src: string;
        slotType: string;
        count: number;
        id?: string | undefined;
    }, {
        src: string;
        slotType: string;
        count: number;
        id?: string | undefined;
    }>, "many">;
    recycleDistanceBehind: z.ZodDefault<z.ZodNumber>;
    spawnDistanceAhead: z.ZodDefault<z.ZodNumber>;
    recycleCheckInterval: z.ZodDefault<z.ZodNumber>;
    placementStrategy: z.ZodDefault<z.ZodEnum<["random_offset", "mirrored", "sequential"]>>;
    placementJitter: z.ZodDefault<z.ZodNumber>;
    spawning: z.ZodOptional<z.ZodArray<z.ZodObject<{
        poolObjectId: z.ZodString;
        spawnTrigger: z.ZodObject<{
            type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
            timeSeconds: z.ZodOptional<z.ZodNumber>;
            position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            aheadDistance: z.ZodDefault<z.ZodNumber>;
            aheadCount: z.ZodDefault<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            type: "time" | "camera_position" | "frustum_ahead";
            aheadDistance: number;
            aheadCount: number;
            position?: [number, number, number] | undefined;
            timeSeconds?: number | undefined;
        }, {
            type: "time" | "camera_position" | "frustum_ahead";
            position?: [number, number, number] | undefined;
            timeSeconds?: number | undefined;
            aheadDistance?: number | undefined;
            aheadCount?: number | undefined;
        }>;
        despawnBehindDistance: z.ZodDefault<z.ZodNumber>;
        spawnPosition: z.ZodDefault<z.ZodUnion<[z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>, z.ZodLiteral<"auto">]>>;
        spawnAnimation: z.ZodOptional<z.ZodObject<{
            position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            }, "strict", z.ZodTypeAny, {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            }, "strict", z.ZodTypeAny, {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
            }, "strict", z.ZodTypeAny, {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        }, {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        }>>;
        despawnAnimation: z.ZodOptional<z.ZodObject<{
            position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            }, "strict", z.ZodTypeAny, {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            }, "strict", z.ZodTypeAny, {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
            }, "strict", z.ZodTypeAny, {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        }, {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        }>>;
    }, "strict", z.ZodTypeAny, {
        poolObjectId: string;
        spawnTrigger: {
            type: "time" | "camera_position" | "frustum_ahead";
            aheadDistance: number;
            aheadCount: number;
            position?: [number, number, number] | undefined;
            timeSeconds?: number | undefined;
        };
        despawnBehindDistance: number;
        spawnPosition: [number, number, number] | "auto";
        spawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        } | undefined;
        despawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        } | undefined;
    }, {
        poolObjectId: string;
        spawnTrigger: {
            type: "time" | "camera_position" | "frustum_ahead";
            position?: [number, number, number] | undefined;
            timeSeconds?: number | undefined;
            aheadDistance?: number | undefined;
            aheadCount?: number | undefined;
        };
        despawnBehindDistance?: number | undefined;
        spawnPosition?: [number, number, number] | "auto" | undefined;
        spawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        } | undefined;
        despawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        } | undefined;
    }>, "many">>;
}, "strict", z.ZodTypeAny, {
    enabled: boolean;
    objects: {
        src: string;
        slotType: string;
        count: number;
        id?: string | undefined;
    }[];
    recycleDistanceBehind: number;
    spawnDistanceAhead: number;
    recycleCheckInterval: number;
    placementStrategy: "random_offset" | "mirrored" | "sequential";
    placementJitter: number;
    spawning?: {
        poolObjectId: string;
        spawnTrigger: {
            type: "time" | "camera_position" | "frustum_ahead";
            aheadDistance: number;
            aheadCount: number;
            position?: [number, number, number] | undefined;
            timeSeconds?: number | undefined;
        };
        despawnBehindDistance: number;
        spawnPosition: [number, number, number] | "auto";
        spawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        } | undefined;
        despawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        } | undefined;
    }[] | undefined;
}, {
    enabled: boolean;
    objects: {
        src: string;
        slotType: string;
        count: number;
        id?: string | undefined;
    }[];
    recycleDistanceBehind?: number | undefined;
    spawnDistanceAhead?: number | undefined;
    recycleCheckInterval?: number | undefined;
    placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
    placementJitter?: number | undefined;
    spawning?: {
        poolObjectId: string;
        spawnTrigger: {
            type: "time" | "camera_position" | "frustum_ahead";
            position?: [number, number, number] | undefined;
            timeSeconds?: number | undefined;
            aheadDistance?: number | undefined;
            aheadCount?: number | undefined;
        };
        despawnBehindDistance?: number | undefined;
        spawnPosition?: [number, number, number] | "auto" | undefined;
        spawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        } | undefined;
        despawnAnimation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        } | undefined;
    }[] | undefined;
}>;
export type ObjectPoolManifestConfig = z.infer<typeof ObjectPoolConfigSchema>;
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
export declare function getSlotPlacement(slotType: string): SlotPlacementParams;
/**
 * Object pool for recycling scene planes.
 *
 * Planes that exit the camera frustum are flagged as available and
 * repositioned ahead of the camera's travel direction. Enables
 * infinitely long takes without pre-placing the entire world.
 */
export declare class ObjectPool {
    private scene;
    private config;
    private pooledObjects;
    private initialized;
    private lastRecycleFrame;
    private mirrorIndex;
    private sequentialIndex;
    private rng;
    private initialPositions;
    private textureCache;
    private recycleCount;
    /** OBJ-218: Maps PooledObjectDef.id to their PooledObject instances. */
    private defIdMap;
    constructor(scene: THREE.Scene, config: Partial<ObjectPoolConfig> & {
        objects: PooledObjectDef[];
        placementStrategy: ObjectPoolConfig['placementStrategy'];
    });
    /**
     * Initialize all pooled planes in the scene at their initial positions.
     * Creates meshes with PlaneGeometry and MeshBasicMaterial (transparent).
     * Idempotent: calling twice removes old meshes first.
     */
    initialize(): void;
    /**
     * Called each frame. Checks frustum visibility, recycles planes behind camera,
     * spawns new instances ahead of camera.
     *
     * @param cameraPosition - Current camera world position
     * @param cameraDirection - Camera forward direction vector (normalized)
     * @param frame - Current frame number
     */
    update(cameraPosition: THREE.Vector3, cameraDirection: THREE.Vector3, frame: number): void;
    /**
     * Get count of active (in-scene, positioned) planes.
     */
    getActiveCount(): number;
    /**
     * Get count of available (not active) planes.
     */
    getAvailableCount(): number;
    /**
     * Force reset all planes to their initial positions.
     */
    reset(): void;
    /**
     * Get the total recycle operations performed.
     */
    getRecycleCount(): number;
    /**
     * Get all tracked pooled objects (for inspection/testing).
     */
    getPooledObjects(): readonly PooledObject[];
    /**
     * Check if the pool has been initialized.
     */
    isInitialized(): boolean;
    /**
     * Get pooled objects matching a definition id.
     * Returns empty array if the id doesn't exist.
     */
    getObjectsByDefId(defId: string): PooledObject[];
    /**
     * Acquire an available (inactive) pooled object matching the given defId.
     * Returns null if no objects are available for the given defId.
     */
    acquireObject(defId: string): PooledObject | null;
    /**
     * Release a pooled object back to the pool (mark as inactive/available).
     * Hides the mesh by moving it far offscreen.
     */
    releaseObject(obj: PooledObject): void;
    /**
     * Get the configuration objects (for SpawnManager inspection).
     */
    getConfig(): ObjectPoolConfig;
    /**
     * Get the scene this pool operates on.
     */
    getScene(): THREE.Scene;
    private getTotalObjectCount;
    /**
     * Update lastSeenFrame for planes that are currently in the camera frustum.
     */
    private updateFrustumVisibility;
    /**
     * Check if a mesh is inside the camera frustum.
     */
    private isInFrustum;
    /**
     * Recycle a plane: reposition it ahead of the camera.
     */
    private recycleObject;
}
//# sourceMappingURL=object-pool.d.ts.map