/**
 * Crane up camera path preset for depthkit.
 *
 * Camera rises on the Y-axis while keeping the lookAt target steady,
 * creating a vertical reveal effect. As the camera ascends, it
 * naturally tilts downward (because it continues looking at the same
 * target), progressively revealing more of the scene below.
 *
 * The primary motion is purely vertical (Y-axis rise). X and Z
 * positions remain constant throughout. This makes crane_up ideal
 * for canyon and stage geometries where vertical space is meaningful
 * -- tall canyon walls are revealed as the camera rises, or a stage
 * scene gains a more elevated, establishing perspective.
 *
 * Not compatible with tunnel geometry (rising through a tunnel
 * ceiling makes no spatial sense) or panorama (which uses rotation
 * rather than translation).
 *
 * Isomorphic module -- no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Starting Y position (camera begins at eye level).
 */
const START_Y = 0;

/**
 * Total Y displacement at speed=1.0 (5 world units).
 * Camera rises from y=0 to y=5.
 * Significant enough for visible crane effect (>= 3 units per test 56)
 * but not excessive (<= 15 units per test 57).
 */
const Y_DISPLACEMENT = 5;

/**
 * Camera X position -- centered, constant throughout.
 */
const CAM_X = 0;

/**
 * Camera Z position -- constant throughout (no forward/backward motion).
 */
const CAM_Z = 5;

/** Fixed lookAt target at the scene center. */
const LOOK_AT_TARGET: readonly [number, number, number] = [0, 0, -15];

/** Static FOV -- no animation (seed Section 8.2 default). */
const FOV = 50;

/** Default easing -- ease_out_cubic for gentle deceleration at the top. */
const DEFAULT_EASING = 'ease_out_cubic' as const;

/**
 * Compatible geometries -- canyon and stage (plus others where
 * vertical reveal makes sense). NOT tunnel (enclosed ceiling)
 * or panorama (rotation-based).
 */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'stage',
  'canyon',
  'diorama',
  'flyover',
  'close_up',
];

/**
 * crane_up -- Camera rises on Y-axis while keeping the lookAt target steady.
 *
 * Camera ascends from y=0 to y=5 (5 world units at speed=1.0).
 * X and Z positions remain constant at [0, 5].
 * lookAt is fixed at [0, 0, -15], centered in the scene.
 * FOV is static at 50 degrees.
 *
 * The ease_out_cubic default easing creates smooth deceleration
 * as the camera reaches its apex -- mimicking the physical feel
 * of a real crane slowing to a stop at its highest point.
 *
 * As the camera rises while looking at the fixed target, the
 * viewing angle tilts progressively downward, creating a
 * "reveal" effect where more ground/floor area becomes visible.
 *
 * Use for: establishing shots, vertical reveals, canyon/wall reveals.
 * Avoid for: enclosed spaces (tunnel), rotation-based scenes (panorama).
 */
export const craneUp: CameraPathPreset = {
  name: 'crane_up',

  description:
    'Camera rises vertically on the Y-axis while keeping the lookAt target steady, creating an upward crane reveal effect. Reveals vertical space as the camera ascends.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, DEFAULT_EASING);
    const easedT = resolved.easing(t);
    const y = START_Y + Y_DISPLACEMENT * resolved.speed * easedT;

    return {
      position: [CAM_X, y, CAM_Z],
      lookAt: [LOOK_AT_TARGET[0], LOOK_AT_TARGET[1], LOOK_AT_TARGET[2]],
      fov: FOV,
    };
  },

  defaultStartState: {
    position: [0, 0, 5],
    lookAt: [0, 0, -15],
    fov: 50,
  },

  defaultEndState: {
    position: [0, 5, 5],
    lookAt: [0, 0, -15],
    fov: 50,
  },

  defaultEasing: DEFAULT_EASING,

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 5,
    maxDisplacementZ: 0,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.3,
  },

  tags: ['crane', 'up', 'vertical', 'rise', 'y_axis', 'reveal'],
};
