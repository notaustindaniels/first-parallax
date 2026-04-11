/**
 * Vertical descent, spiral descent, and vertical ascent camera path presets for depthkit.
 *
 * These presets move the camera primarily on the Y-axis for going underground
 * (descent) or surfacing (ascent). Paired with the vertical_shaft geometry (OBJ-208).
 *
 * - vertical_descent: straight drop, looking down
 * - spiral_descent: helical path (XZ circle + Y descent), tracking look mode
 * - vertical_ascent: reverse of descent (Y increases), looking forward then up
 *
 * Isomorphic module -- no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

// ─── Shared Constants ───────────────────────────────────────────

/** Default start Y position (above ground). */
const START_Y = 4;

/** Default end Y position (underground). */
const END_Y = -12;

/** Total Y displacement magnitude at speed=1.0. */
const Y_DISPLACEMENT = Math.abs(END_Y - START_Y); // 17

/** Default camera X position for straight descent/ascent. */
const CAM_X = 0;

/** Default camera Z position for straight descent/ascent. */
const CAM_Z = 0;

/** Static FOV -- no animation. */
const FOV = 50;

/** Spiral radius for spiral descent (must be < shaft_width/2 ≈ 4). */
const SPIRAL_RADIUS = 2.0;

/** Number of spiral turns. */
const SPIRAL_TURNS = 1;

/** Normalized t where tracking lookMode transitions from down to forward. */
const TRANSITION_POINT = 0.7;

/** Look-down offset: how far below the camera the lookAt target is. */
const LOOK_DOWN_OFFSET = 5;

/** Look-forward offset: how far ahead (negative Z) the camera looks when horizontal. */
const LOOK_FORWARD_OFFSET = 5;

/** Compatible geometries for all vertical motion presets. */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'vertical_shaft',
];

// ─── Helper: smoothstep for tracking lookAt transitions ─────────

/**
 * Hermite smoothstep interpolation in [edge0, edge1].
 * Returns 0 for x <= edge0, 1 for x >= edge1, smooth curve between.
 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// ─── vertical_descent ───────────────────────────────────────────

/**
 * vertical_descent — Straight vertical drop, looking down.
 *
 * Camera descends from Y=5 to Y=-12 (17 world units at speed=1.0).
 * X and Z remain constant at 0. LookAt is always below the camera
 * (looking straight down). Default easing is ease_in for the
 * "accelerating into the drop" feel.
 */
export const verticalDescent: CameraPathPreset = {
  name: 'vertical_descent',

  description:
    'Straight vertical descent — camera drops on the Y-axis, looking down. Creates an accelerating free-fall effect for going underground.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, 'ease_in');
    const easedT = resolved.easing(t);
    const y = START_Y + (END_Y - START_Y) * resolved.speed * easedT;

    return {
      position: [CAM_X, y, CAM_Z] as [number, number, number],
      lookAt: [CAM_X, y - LOOK_DOWN_OFFSET, CAM_Z] as [number, number, number],
      fov: FOV,
    };
  },

  defaultStartState: {
    position: [CAM_X, START_Y, CAM_Z],
    lookAt: [CAM_X, START_Y - LOOK_DOWN_OFFSET, CAM_Z],
    fov: FOV,
  },

  defaultEndState: {
    position: [CAM_X, END_Y, CAM_Z],
    lookAt: [CAM_X, END_Y - LOOK_DOWN_OFFSET, CAM_Z],
    fov: FOV,
  },

  defaultEasing: 'ease_in',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: Y_DISPLACEMENT,
    maxDisplacementZ: 0,
    fovRange: [FOV, FOV] as const,
    recommendedOversizeFactor: 1.5,
  },

  tags: ['vertical', 'descent', 'drop', 'down', 'y_axis', 'underground'],
};

// ─── spiral_descent ─────────────────────────────────────────────

/**
 * spiral_descent — Helical descent with tracking lookAt.
 *
 * Camera follows a helix: circular path on XZ (radius=2.5, 1 turn)
 * combined with linear Y descent from 5 to -12. LookAt uses tracking
 * mode: transitions smoothly from looking down to looking forward
 * around transitionPoint (0.7).
 */
export const spiralDescent: CameraPathPreset = {
  name: 'spiral_descent',

  description:
    'Spiral descent — camera follows a helical path combining Y-axis descent with a slow XZ orbit. Tracking lookAt transitions smoothly from looking down to looking forward.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, 'ease_in_out');
    const easedT = resolved.easing(t);

    // Y descent (linear in eased time, scaled by speed)
    const y = START_Y + (END_Y - START_Y) * resolved.speed * easedT;

    // XZ spiral centered at origin (angle proportional to eased time, radius scaled by speed)
    const angle = easedT * SPIRAL_TURNS * 2 * Math.PI;
    const radius = SPIRAL_RADIUS * Math.min(resolved.speed, 1.0);
    const x = radius * Math.sin(angle);
    const z = radius * Math.cos(angle);

    // Always look toward the shaft center below the camera so the camera
    // sees the shaft floor regardless of spiral angle.
    const lookAtX = 0;
    const lookAtY = y - LOOK_DOWN_OFFSET;
    const lookAtZ = 0;

    return {
      position: [x, y, z] as [number, number, number],
      lookAt: [lookAtX, lookAtY, lookAtZ] as [number, number, number],
      fov: FOV,
    };
  },

  defaultStartState: (() => {
    // At t=0: angle=0, sin(0)=0, cos(0)=1, x=0, z=SPIRAL_RADIUS
    const x = SPIRAL_RADIUS * Math.sin(0);
    const z = SPIRAL_RADIUS * Math.cos(0);
    const y = START_Y;
    // blend at t=0 with smoothstep(0.4, 1.0, 0) = 0, so looking down
    return {
      position: [x, y, z] as [number, number, number],
      lookAt: [x, y - LOOK_DOWN_OFFSET, z] as [number, number, number],
      fov: FOV,
    };
  })(),

  defaultEndState: (() => {
    // At t=1: angle=2*PI, sin(2PI)≈0, cos(2PI)=1, x≈0, z=SPIRAL_RADIUS
    const x = SPIRAL_RADIUS * Math.sin(SPIRAL_TURNS * 2 * Math.PI);
    const z = SPIRAL_RADIUS * Math.cos(SPIRAL_TURNS * 2 * Math.PI);
    const y = END_Y;
    // blend at t=1 with smoothstep(0.4, 1.0, 1) = 1, so looking forward
    return {
      position: [x, y, z] as [number, number, number],
      lookAt: [x, y, z - LOOK_FORWARD_OFFSET] as [number, number, number],
      fov: FOV,
    };
  })(),

  defaultEasing: 'ease_in_out',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: SPIRAL_RADIUS * 2, // full diameter of spiral
    maxDisplacementY: Y_DISPLACEMENT,
    maxDisplacementZ: SPIRAL_RADIUS * 2, // full diameter of spiral
    fovRange: [FOV, FOV] as const,
    recommendedOversizeFactor: 1.6,
  },

  tags: ['vertical', 'descent', 'spiral', 'helix', 'orbit', 'underground'],
};

// ─── vertical_ascent ────────────────────────────────────────────

/**
 * vertical_ascent — Reverse of vertical_descent. Camera rises from underground.
 *
 * Camera ascends from Y=-12 to Y=5 (17 world units at speed=1.0).
 * X and Z remain constant. LookAt transitions from forward (horizontal)
 * to upward as the camera surfaces.
 */
export const verticalAscent: CameraPathPreset = {
  name: 'vertical_ascent',

  description:
    'Vertical ascent — camera rises on the Y-axis from underground to surface. Look direction transitions from forward to upward as the camera ascends.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, 'ease_out');
    const easedT = resolved.easing(t);

    // Y ascent: from END_Y to START_Y
    const y = END_Y + (START_Y - END_Y) * resolved.speed * easedT;

    // Always look UP toward the shaft opening above
    const lookAtX = CAM_X;
    const lookAtY = y + LOOK_DOWN_OFFSET;
    const lookAtZ = CAM_Z;

    return {
      position: [CAM_X, y, CAM_Z] as [number, number, number],
      lookAt: [lookAtX, lookAtY, lookAtZ] as [number, number, number],
      fov: FOV,
    };
  },

  defaultStartState: (() => {
    const y = END_Y; // starts underground
    // blend at t=0: smoothstep(0.4, 1.0, 0) = 0, looking forward
    return {
      position: [CAM_X, y, CAM_Z] as [number, number, number],
      lookAt: [CAM_X, y, CAM_Z - LOOK_FORWARD_OFFSET] as [number, number, number],
      fov: FOV,
    };
  })(),

  defaultEndState: (() => {
    const y = START_Y; // ends at surface
    // blend at t=1: smoothstep(0.4, 1.0, 1) = 1, looking up
    return {
      position: [CAM_X, y, CAM_Z] as [number, number, number],
      lookAt: [CAM_X, y + LOOK_DOWN_OFFSET, CAM_Z] as [number, number, number],
      fov: FOV,
    };
  })(),

  defaultEasing: 'ease_out',

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: Y_DISPLACEMENT,
    maxDisplacementZ: 0,
    fovRange: [FOV, FOV] as const,
    recommendedOversizeFactor: 1.5,
  },

  tags: ['vertical', 'ascent', 'rise', 'up', 'y_axis', 'surface'],
};
