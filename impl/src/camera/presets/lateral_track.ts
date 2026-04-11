/**
 * Lateral track camera path presets for depthkit.
 *
 * Defines `lateral_track_left` and `lateral_track_right` — cinematic
 * tracking shots that translate the camera along the X-axis. The camera
 * slides horizontally while looking slightly ahead of its travel direction,
 * creating the classic dolly-track effect where foreground planes move
 * faster than background planes due to perspective projection.
 *
 * Both presets share a common internal helper and differ only in
 * direction (sign of X displacement and lookAt lead).
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Half of the total X displacement at speed=1.0.
 * Camera travels from +3 to -3 (left) or -3 to +3 (right),
 * giving 6 world units total displacement.
 */
const HALF_DISPLACEMENT = 3;

/**
 * lookAt lead offset toward travel direction (1 unit).
 * Creates subtle anticipatory framing rather than a flat perpendicular view.
 */
const LOOK_AT_LEAD_X = 1;

/** Camera Z position — constant throughout the track. */
const CAMERA_Z = 5;

/** lookAt Z target — points camera into the scene at natural depth. */
const LOOK_AT_Z = -10;

/** Static FOV — no animation (seed Section 8.2 default). */
const FOV = 50;

/** Compatible geometries for lateral tracks. */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'stage',
  'canyon',
  'diorama',
  'portal',
  'panorama',
];

/** Shared tags for both presets. */
const TAGS: readonly string[] = [
  'lateral',
  'track',
  'horizontal',
  'dolly',
  'cinematic',
];

/** Shared oversize requirements (symmetric per D5). */
const OVERSIZE_REQUIREMENTS = {
  maxDisplacementX: 6,
  maxDisplacementY: 0,
  maxDisplacementZ: 0,
  fovRange: [50, 50] as const as readonly [number, number],
  recommendedOversizeFactor: 2.5,
};

/**
 * Standard linear interpolation.
 */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Internal evaluate implementation shared by both presets.
 *
 * @param t - Normalized time in [0, 1].
 * @param params - Optional camera params.
 * @param direction - -1 for left track, +1 for right track.
 * @returns A fresh CameraFrameState.
 */
function evaluateInternal(
  t: number,
  params: CameraParams | undefined,
  direction: -1 | 1,
): CameraFrameState {
  const resolved = resolveCameraParams(params, 'ease_in_out');
  const easedT = resolved.easing(t);

  // For left track (direction=-1): camera moves from +HALF to -HALF
  //   startX = HALF_DISPLACEMENT * speed, endX = -HALF_DISPLACEMENT * speed
  // For right track (direction=+1): camera moves from -HALF to +HALF
  //   startX = -HALF_DISPLACEMENT * speed, endX = HALF_DISPLACEMENT * speed
  const startX = -direction * HALF_DISPLACEMENT * resolved.speed;
  const endX = direction * HALF_DISPLACEMENT * resolved.speed;
  const x = lerp(startX, endX, easedT);

  // lookAt lead: for left track, lead is toward negative X (-1)
  // for right track, lead is toward positive X (+1)
  const lookAtX = direction * LOOK_AT_LEAD_X;

  return {
    position: [x, 0, CAMERA_Z],
    lookAt: [lookAtX, 0, LOOK_AT_Z],
    fov: FOV,
  };
}

/**
 * lateral_track_left — Camera tracks left along the X-axis.
 *
 * Camera translates along the NEGATIVE X-axis (right to left in screen
 * space). Starts at X=+3 and ends at X=-3 (6 units total at speed=1.0).
 * lookAt is static at [-1, 0, -10], offset slightly toward the travel
 * direction by lookAtLeadX=1, creating subtle anticipatory framing.
 *
 * Y and Z positions are constant. FOV is constant at 50 degrees.
 * Default easing is ease_in_out (physical dolly feel).
 */
export const lateralTrackLeft: CameraPathPreset = {
  name: 'lateral_track_left',

  description:
    'Camera tracks left along the X-axis, sliding past the scene like a dolly shot. Background planes move right, foreground planes move right faster. Smooth ease-in-out by default.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    return evaluateInternal(t, params, -1);
  },

  defaultStartState: {
    position: [3, 0, 5],
    lookAt: [-1, 0, -10],
    fov: 50,
  },

  defaultEndState: {
    position: [-3, 0, 5],
    lookAt: [-1, 0, -10],
    fov: 50,
  },

  defaultEasing: 'ease_in_out',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: OVERSIZE_REQUIREMENTS,

  tags: TAGS,
};

/**
 * lateral_track_right — Camera tracks right along the X-axis.
 *
 * Mirror of lateral_track_left. Camera translates along the POSITIVE
 * X-axis (left to right in screen space). Starts at X=-3 and ends at
 * X=+3 (6 units total at speed=1.0). lookAt is static at [1, 0, -10].
 */
export const lateralTrackRight: CameraPathPreset = {
  name: 'lateral_track_right',

  description:
    'Camera tracks right along the X-axis, mirror of lateral_track_left. Background planes move left, foreground planes move left faster. Smooth ease-in-out by default.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    return evaluateInternal(t, params, 1);
  },

  defaultStartState: {
    position: [-3, 0, 5],
    lookAt: [1, 0, -10],
    fov: 50,
  },

  defaultEndState: {
    position: [3, 0, 5],
    lookAt: [1, 0, -10],
    fov: 50,
  },

  defaultEasing: 'ease_in_out',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: OVERSIZE_REQUIREMENTS,

  tags: TAGS,
};
