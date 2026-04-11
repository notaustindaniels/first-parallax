/**
 * Push/pull camera path presets for depthkit.
 *
 * Defines `slow_push_forward` and `slow_pull_back` — the defining 2.5D
 * camera motions. `slow_push_forward` moves the camera from z=5 toward
 * z=-3 along the Z axis, creating the "moving into the scene" effect
 * where WebGL's perspective projection naturally produces foreshortening,
 * vanishing points, and depth separation. `slow_pull_back` is the
 * mathematical mirror: same trajectory reversed.
 *
 * Both presets share a common internal helper (D5) and differ only in
 * which end of the trajectory maps to t=0 vs t=1.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Base Z position (camera start for push, camera end for pull).
 * Matches the Three.js default camera position per seed Section 8.1.
 */
const BASE_Z = 5;

/**
 * Total Z displacement at speed=1.0 (8 world units).
 * Camera travels from z=5 to z=-3 (push) or z=-3 to z=5 (pull).
 */
const DISPLACEMENT = 8;

/** Fixed lookAt target deep in the scene (D1). */
const LOOK_AT_TARGET: readonly [number, number, number] = [0, 0, -30];

/** Static FOV — no animation (seed Section 8.2 default). */
const FOV = 50;

/** Compatible geometries — all except panorama (D4). */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'stage',
  'tunnel',
  'canyon',
  'flyover',
  'diorama',
  'portal',
  'close_up',
];

/**
 * Internal helper: computes the Z position for the push/pull trajectory.
 *
 * For push_forward (direction = -1):
 *   Z = BASE_Z - DISPLACEMENT * speed * easedT
 *   At t=0: Z = 5, at t=1: Z = 5 - 8*speed
 *
 * For pull_back (direction = +1):
 *   startZ = BASE_Z - DISPLACEMENT * speed
 *   Z = startZ + DISPLACEMENT * speed * easedT
 *   At t=0: Z = 5 - 8*speed, at t=1: Z = 5
 *
 * @param t - Normalized time in [0, 1].
 * @param speed - Displacement multiplier (> 0).
 * @param easedT - Eased time value from the easing function.
 * @param direction - -1 for push (forward), +1 for pull (back).
 * @returns The camera Z position.
 */
function computeZ(easedT: number, speed: number, direction: -1 | 1): number {
  if (direction === -1) {
    // Push forward: start at BASE_Z, move toward negative Z
    return BASE_Z - DISPLACEMENT * speed * easedT;
  } else {
    // Pull back: start at BASE_Z - DISPLACEMENT*speed, move toward BASE_Z
    const startZ = BASE_Z - DISPLACEMENT * speed;
    return startZ + DISPLACEMENT * speed * easedT;
  }
}

/**
 * Internal evaluate implementation shared by both presets.
 *
 * @param t - Normalized time in [0, 1].
 * @param params - Optional camera params.
 * @param direction - -1 for push forward, +1 for pull back.
 * @returns A fresh CameraFrameState (D8).
 */
function evaluateInternal(
  t: number,
  params: CameraParams | undefined,
  direction: -1 | 1
): CameraFrameState {
  const resolved = resolveCameraParams(params, 'ease_in_out');
  const easedT = resolved.easing(t);
  const z = computeZ(easedT, resolved.speed, direction);

  return {
    position: [0, 0, z],
    lookAt: [LOOK_AT_TARGET[0], LOOK_AT_TARGET[1], LOOK_AT_TARGET[2]],
    fov: FOV,
  };
}

/**
 * slow_push_forward — Camera pushes forward along the Z axis into the scene.
 *
 * Camera moves from z=5 toward z=-3 (8 world units at speed=1.0).
 * lookAt is fixed at [0, 0, -30], deep in the scene.
 * FOV is static at 50 degrees.
 *
 * This is the defining 2.5D motion. As the camera pushes forward,
 * planes at different Z-depths undergo differential perspective
 * shift — near planes grow faster, far planes grow slower —
 * producing the parallax depth illusion natively via WebGL's
 * perspective projection matrix.
 *
 * The default easing is ease_in_out, producing a cinematic feel
 * where the camera gently accelerates, sustains, and gently
 * decelerates. Linear easing feels robotic; ease_in_out feels
 * like a dolly on a track.
 */
export const slowPushForward: CameraPathPreset = {
  name: 'slow_push_forward',

  description:
    'Camera pushes forward along the Z axis into the scene. The defining 2.5D motion — produces natural parallax through perspective projection.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    return evaluateInternal(t, params, -1);
  },

  defaultStartState: {
    position: [0, 0, 5],
    lookAt: [0, 0, -30],
    fov: 50,
  },

  defaultEndState: {
    position: [0, 0, -3],
    lookAt: [0, 0, -30],
    fov: 50,
  },

  defaultEasing: 'ease_in_out',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: 8,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.0,
  },

  tags: ['push', 'forward', 'z_axis', 'depth', 'cinematic', 'defining_motion'],
};

/**
 * slow_pull_back — Mathematical mirror of slow_push_forward.
 *
 * Camera starts at z=-3 and retreats to z=5.
 * lookAt remains fixed at [0, 0, -30].
 * FOV is static at 50 degrees.
 *
 * Creates a "scene reveal" — the viewer begins close to the
 * subject/environment and gradually pulls back to reveal the
 * full spatial arrangement. Effective for opening shots and
 * establishing context after a close-up.
 */
export const slowPullBack: CameraPathPreset = {
  name: 'slow_pull_back',

  description:
    'Camera pulls back along the Z axis away from the scene. Reveals the full spatial arrangement. The reverse of slow_push_forward.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    return evaluateInternal(t, params, 1);
  },

  defaultStartState: {
    position: [0, 0, -3],
    lookAt: [0, 0, -30],
    fov: 50,
  },

  defaultEndState: {
    position: [0, 0, 5],
    lookAt: [0, 0, -30],
    fov: 50,
  },

  defaultEasing: 'ease_in_out',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: 8,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.7,
  },

  tags: ['pull', 'back', 'z_axis', 'reveal', 'cinematic'],
};

// ─── Push Forward Factory ──────────────────────────────────────────────────

/**
 * Configuration for a custom push-forward preset variant.
 *
 * Supports `startPosition` to override the default start point.
 * This enables composite camera paths to chain a push segment
 * starting from the endpoint of a previous segment (e.g., an orbit)
 * rather than always starting from [0, 0, 5].
 */
export interface PushForwardConfig {
  /** Override start position [x, y, z]. Default: [0, 0, BASE_Z] */
  startPosition?: [number, number, number];
  /** Speed multiplier. Default: 1.0 */
  speed?: number;
}

/**
 * Creates a custom slow_push_forward preset variant.
 *
 * When `startPosition` is provided, the camera pushes forward (negative Z)
 * from that position instead of the default [0, 0, 5]. The displacement
 * magnitude and direction remain the same (−Z, 8 world units × speed).
 *
 * Used by CompositePath's factory system to configure per-segment overrides
 * via pathConfig. Without a startPosition, this produces the same result
 * as the default slowPushForward preset.
 *
 * @param config - Optional configuration overrides.
 * @param name - Optional preset name override. Defaults to 'slow_push_forward'.
 * @returns A CameraPathPreset that traces a forward push from the configured start.
 */
export function createPushForwardPreset(
  config?: Partial<PushForwardConfig> & Record<string, any>,
  name?: string,
): CameraPathPreset {
  const startPos: [number, number, number] = config?.startPosition
    ? [config.startPosition[0], config.startPosition[1], config.startPosition[2]]
    : [0, 0, BASE_Z];
  const cfgSpeed = config?.speed ?? 1.0;

  function evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, 'ease_in_out');
    const easedT = resolved.easing(t);
    // Push forward from startPos along negative Z
    const speed = resolved.speed !== 1.0 ? resolved.speed : cfgSpeed;
    const z = startPos[2] - DISPLACEMENT * speed * easedT;

    return {
      position: [startPos[0], startPos[1], z],
      lookAt: [LOOK_AT_TARGET[0], LOOK_AT_TARGET[1], LOOK_AT_TARGET[2]],
      fov: FOV,
    };
  }

  const endZ = startPos[2] - DISPLACEMENT * cfgSpeed;
  const presetName = name ?? 'slow_push_forward';

  return {
    name: presetName,

    description:
      'Camera pushes forward along the Z axis into the scene from a configurable start position. ' +
      'Produces natural parallax through perspective projection.',

    evaluate,

    defaultStartState: {
      position: [startPos[0], startPos[1], startPos[2]],
      lookAt: [0, 0, -30],
      fov: FOV,
    },

    defaultEndState: {
      position: [startPos[0], startPos[1], endZ],
      lookAt: [0, 0, -30],
      fov: FOV,
    },

    defaultEasing: 'ease_in_out',
    compatibleGeometries: COMPATIBLE_GEOMETRIES,

    oversizeRequirements: {
      maxDisplacementX: 0,
      maxDisplacementY: 0,
      maxDisplacementZ: DISPLACEMENT * cfgSpeed,
      fovRange: [FOV, FOV] as const,
      recommendedOversizeFactor: 1.0,
    },

    tags: ['push', 'forward', 'z_axis', 'depth', 'cinematic', 'defining_motion'],
  };
}
