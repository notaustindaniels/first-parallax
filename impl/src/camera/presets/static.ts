/**
 * Static camera path preset for depthkit.
 *
 * The simplest camera path: fixed position and orientation, no movement.
 * Returns identical CameraFrameState for all values of t in [0, 1].
 * Compatible with all eight scene geometries. Requires zero plane oversizing.
 *
 * This is the canonical reference implementation of CameraPathPreset.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * The constant camera frame state returned by the static preset
 * for every value of t. Position [0, 0, 5] looking at [0, 0, 0]
 * with FOV 50 degrees — the Three.js default per seed Section 8.1-8.2.
 */
const STATIC_STATE: Readonly<CameraFrameState> = {
  position: [0, 0, 5] as const,
  lookAt: [0, 0, 0] as const,
  fov: 50,
};

/**
 * The static camera path preset.
 * Camera remains at a fixed position looking at a fixed target.
 * FOV does not animate. All oversizing requirements are zero.
 *
 * This is the canonical reference implementation of CameraPathPreset.
 * Every geometry is compatible because a static camera cannot
 * cause edge reveals, depth mismatches, or spatial conflicts.
 */
export const staticPreset: CameraPathPreset = {
  name: 'static',

  description: 'Camera at fixed position and orientation. No movement.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    // Validate params even though speed and easing have no effect
    // on zero displacement. This ensures consistent error behavior
    // across all presets (D2).
    resolveCameraParams(params, 'linear');

    // Return a fresh object each call to prevent mutation corruption (OQ-3).
    return {
      position: [STATIC_STATE.position[0], STATIC_STATE.position[1], STATIC_STATE.position[2]],
      lookAt: [STATIC_STATE.lookAt[0], STATIC_STATE.lookAt[1], STATIC_STATE.lookAt[2]],
      fov: STATIC_STATE.fov,
    };
  },

  defaultStartState: {
    position: [0, 0, 5],
    lookAt: [0, 0, 0],
    fov: 50,
  },

  defaultEndState: {
    position: [0, 0, 5],
    lookAt: [0, 0, 0],
    fov: 50,
  },

  defaultEasing: 'linear',

  compatibleGeometries: [
    'stage',
    'tunnel',
    'canyon',
    'flyover',
    'diorama',
    'portal',
    'panorama',
    'close_up',
  ],

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: 0,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.0,
  },

  tags: ['static', 'fixed', 'no_motion', 'baseline'],
};
