/**
 * Dramatic push camera path preset for depthkit.
 *
 * A faster, more aggressive forward push than `slow_push_forward`.
 * Designed for emphasis moments where the camera drives forcefully
 * into the scene with a strong ease-out (fast start, gradual
 * deceleration). Covers 15 world units of Z displacement at
 * speed=1.0 — nearly double the slow push's 8 units.
 *
 * The strong ease_out_cubic easing produces front-loaded motion:
 * the camera surges forward quickly in the first half and settles
 * gently in the second half. This creates a punchy, emphatic feel
 * suited to reveal moments, narrative beats, or dramatic scene
 * entries.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Base Z position (camera start).
 * Matches the Three.js default camera position per seed Section 8.1.
 */
const BASE_Z = 5;

/**
 * Total Z displacement at speed=1.0 (15 world units).
 * Camera travels from z=5 to z=-10.
 * Nearly double slow_push_forward's 8 units for more aggressive motion.
 */
const DISPLACEMENT = 15;

/** Fixed lookAt target deep in the scene. */
const LOOK_AT_TARGET: readonly [number, number, number] = [0, 0, -30];

/** Static FOV — no animation (seed Section 8.2 default). */
const FOV = 50;

/** Default easing — strong ease-out for dramatic front-loaded motion. */
const DEFAULT_EASING = 'ease_out_cubic' as const;

/** Compatible geometries — all except panorama. */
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
 * dramatic_push — Faster forward push with strong ease-out for emphasis moments.
 *
 * Camera surges forward from z=5 to z=-10 (15 world units at speed=1.0).
 * lookAt is fixed at [0, 0, -30], deep in the scene.
 * FOV is static at 50 degrees.
 *
 * The ease_out_cubic default easing produces front-loaded motion:
 * the camera covers most of its displacement in the first half of
 * the timeline, then decelerates gently. This is more aggressive
 * than slow_push_forward's ease_in_out, which distributes motion
 * more evenly.
 *
 * Use for: reveal moments, narrative emphasis, dramatic scene entries.
 * Avoid for: ambient/calm scenes (use gentle_float or slow_push_forward).
 */
export const dramaticPush: CameraPathPreset = {
  name: 'dramatic_push',

  description:
    'Faster dramatic forward push with strong ease-out for emphasis moments. More aggressive than slow_push_forward — covers nearly double the Z displacement with front-loaded motion.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, DEFAULT_EASING);
    const easedT = resolved.easing(t);
    const z = BASE_Z - DISPLACEMENT * resolved.speed * easedT;

    return {
      position: [0, 0, z],
      lookAt: [LOOK_AT_TARGET[0], LOOK_AT_TARGET[1], LOOK_AT_TARGET[2]],
      fov: FOV,
    };
  },

  defaultStartState: {
    position: [0, 0, 5],
    lookAt: [0, 0, -30],
    fov: 50,
  },

  defaultEndState: {
    position: [0, 0, -10],
    lookAt: [0, 0, -30],
    fov: 50,
  },

  defaultEasing: DEFAULT_EASING,

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: 15,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.2,
  },

  tags: ['push', 'forward', 'dramatic', 'emphasis', 'fast', 'z_axis'],
};
