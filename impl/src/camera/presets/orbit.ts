/**
 * OBJ-209: Orbit camera path preset for depthkit.
 *
 * Camera circles around a focal point at configurable radius, elevation,
 * speed, and arc angle. Supports partial orbits (90°, 180°, 270°) and
 * full 360°. Essential for dramatic reveal shots and for long takes
 * inside the cylindrical backdrop.
 *
 * Position at normalized time t:
 *   angle = startAngle + (endAngle - startAngle) × speed × easedT × directionSign
 *   x = centerPoint.x + radius × cos(angle)
 *   z = centerPoint.z + radius × sin(angle)
 *   y = elevation
 *
 * LookAt always points at centerPoint + lookAtOffset when lookAtCenter is true.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

// ─── OrbitPathConfig Interface ────────────────────────────────────────────────

/**
 * Configuration for an orbit camera path.
 * All fields have defaults; the default config produces a full 360° CCW orbit
 * at radius 8 around center [0, 0, -10] at elevation 0.
 */
export interface OrbitPathConfig {
  /** Orbit center point in world space. Default: [0, 0, -10] */
  centerPoint: [number, number, number];
  /** Orbit radius in world units. Default: 8 */
  radius: number;
  /** Camera Y position (constant throughout orbit). Default: 0 */
  elevation: number;
  /** Start angle in radians. Default: 0 */
  startAngle: number;
  /** End angle in radians. Default: 2π (full orbit) */
  endAngle: number;
  /** Orbit direction: 'cw' (clockwise from above) or 'ccw' (counter-clockwise). Default: 'ccw' */
  direction: 'cw' | 'ccw';
  /** Whether lookAt always points at centerPoint (+ offset). Default: true */
  lookAtCenter: boolean;
  /** Offset from center for lookAt target. Default: [0, 0, 0] */
  lookAtOffset: [number, number, number];
}

// ─── Default Configuration ────────────────────────────────────────────────────

/** Default orbit configuration values per OBJ-209 spec.
 *  Wide orbit at radius 15 around origin — clears all inner planes
 *  (subject, near_fg, midground 1-4) with comfortable visual margin.
 *  Verified by sweep-test validator (validateCameraPathClearance). */
export const DEFAULT_ORBIT_CONFIG: Readonly<OrbitPathConfig> = Object.freeze({
  centerPoint: [0, 0, 0] as [number, number, number],
  radius: 15,
  elevation: 1,
  startAngle: 0,
  endAngle: 2 * Math.PI,
  direction: 'ccw' as const,
  lookAtCenter: true,
  lookAtOffset: [0, 0, 0] as [number, number, number],
});

// ─── Constants ────────────────────────────────────────────────────────────────

/** Static FOV — no animation. Seed Section 8.2 default. */
const FOV = 50;

/** Default easing for orbit motion. */
const DEFAULT_EASING = 'ease_in_out' as const;

/** Compatible geometries per OBJ-209 spec. */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'cylindrical_backdrop',
  'stage',
  'diorama',
  'close_up',
];

// ─── Internal Helpers ─────────────────────────────────────────────────────────

/**
 * Computes the camera position on the orbit circle at the given angle.
 *
 * Uses the trigonometric convention from the OBJ-209 spec:
 *   x = centerPoint.x + radius × cos(angle)
 *   z = centerPoint.z + radius × sin(angle)
 *   y = elevation
 */
function computePosition(
  cfg: OrbitPathConfig,
  angle: number,
): [number, number, number] {
  const x = cfg.centerPoint[0] + cfg.radius * Math.cos(angle);
  const z = cfg.centerPoint[2] + cfg.radius * Math.sin(angle);
  return [x, cfg.elevation, z];
}

/**
 * Computes the lookAt target based on config.
 * Always returns centerPoint + lookAtOffset (fresh array).
 */
function computeLookAt(cfg: OrbitPathConfig): [number, number, number] {
  return [
    cfg.centerPoint[0] + cfg.lookAtOffset[0],
    cfg.centerPoint[1] + cfg.lookAtOffset[1],
    cfg.centerPoint[2] + cfg.lookAtOffset[2],
  ];
}

// ─── Factory Function ─────────────────────────────────────────────────────────

/**
 * Creates an orbit camera path preset with the given configuration.
 *
 * This is the primary mechanism for creating custom orbit variants:
 * partial orbits (90°, 180°), different radii, elevations, center points,
 * clockwise vs counter-clockwise, and lookAt offsets.
 *
 * @param config - Partial orbit configuration. Unspecified fields use defaults.
 * @param name - Optional preset name override. Defaults to 'orbit'.
 * @returns A CameraPathPreset that traces a circular orbit.
 */
export function createOrbitPreset(
  config?: Partial<OrbitPathConfig>,
  name?: string,
): CameraPathPreset {
  // Merge provided config with defaults
  const cfg: OrbitPathConfig = {
    centerPoint: config?.centerPoint
      ? [config.centerPoint[0], config.centerPoint[1], config.centerPoint[2]]
      : [DEFAULT_ORBIT_CONFIG.centerPoint[0], DEFAULT_ORBIT_CONFIG.centerPoint[1], DEFAULT_ORBIT_CONFIG.centerPoint[2]],
    radius: config?.radius ?? DEFAULT_ORBIT_CONFIG.radius,
    elevation: config?.elevation ?? DEFAULT_ORBIT_CONFIG.elevation,
    startAngle: config?.startAngle ?? DEFAULT_ORBIT_CONFIG.startAngle,
    endAngle: config?.endAngle ?? DEFAULT_ORBIT_CONFIG.endAngle,
    direction: config?.direction ?? DEFAULT_ORBIT_CONFIG.direction,
    lookAtCenter: config?.lookAtCenter ?? DEFAULT_ORBIT_CONFIG.lookAtCenter,
    lookAtOffset: config?.lookAtOffset
      ? [config.lookAtOffset[0], config.lookAtOffset[1], config.lookAtOffset[2]]
      : [DEFAULT_ORBIT_CONFIG.lookAtOffset[0], DEFAULT_ORBIT_CONFIG.lookAtOffset[1], DEFAULT_ORBIT_CONFIG.lookAtOffset[2]],
  };

  const directionSign = cfg.direction === 'cw' ? -1 : 1;
  const angularSweep = cfg.endAngle - cfg.startAngle;

  /**
   * Internal evaluate: computes camera state at normalized time t.
   *
   * The easing function is applied to the angle progression, producing
   * slower angular motion at the eased portion and faster in the middle
   * (for ease_in_out). Speed scales the total angular coverage.
   */
  function evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, DEFAULT_EASING);
    const easedT = resolved.easing(t);
    const angle = cfg.startAngle + angularSweep * resolved.speed * easedT * directionSign;

    const position = computePosition(cfg, angle);
    const lookAt = computeLookAt(cfg);

    return {
      position,
      lookAt,
      fov: FOV,
    };
  }

  // Compute defaultStartState and defaultEndState by evaluating at t=0 and t=1
  // with default params (speed=1.0, default easing). Since easing(0)=0 and
  // easing(1)=1 for all valid easing functions, this is equivalent to computing
  // the positions at startAngle and endAngle directly.
  const startAngleValue = cfg.startAngle;
  const endAngleValue = cfg.startAngle + angularSweep * 1.0 * 1.0 * directionSign;

  const startPos = computePosition(cfg, startAngleValue);
  const endPos = computePosition(cfg, endAngleValue);
  const lookAtTarget = computeLookAt(cfg);

  const defaultStartState: CameraFrameState = {
    position: [startPos[0], startPos[1], startPos[2]],
    lookAt: [lookAtTarget[0], lookAtTarget[1], lookAtTarget[2]],
    fov: FOV,
  };

  const defaultEndState: CameraFrameState = {
    position: [endPos[0], endPos[1], endPos[2]],
    lookAt: [lookAtTarget[0], lookAtTarget[1], lookAtTarget[2]],
    fov: FOV,
  };

  // Compute oversize requirements based on the actual radius
  const oversizeRequirements = {
    maxDisplacementX: cfg.radius,
    maxDisplacementY: 0,
    maxDisplacementZ: cfg.radius,
    fovRange: [FOV, FOV] as readonly [number, number],
    recommendedOversizeFactor: 1.5,
  };

  const presetName = name ?? 'orbit';

  return {
    name: presetName,

    description:
      'Camera orbits around a focal point in a circular path. Produces distinctly circular parallax ' +
      'where objects at different distances from the orbit center move at different angular rates. ' +
      'Essential for dramatic reveal shots and continuous rotation inside cylindrical backdrops.',

    evaluate,

    defaultStartState,
    defaultEndState,
    defaultEasing: DEFAULT_EASING,
    compatibleGeometries: COMPATIBLE_GEOMETRIES,
    oversizeRequirements,

    tags: ['orbit', 'circular', 'rotation', '360', 'reveal', 'cinematic'],
  };
}

// ─── Default Export ───────────────────────────────────────────────────────────

/**
 * The default orbit preset: full 360° counter-clockwise orbit.
 *
 * Camera orbits around center [0, 0, -10] at radius 8, elevation 0.
 * Completes a full circle from angle 0 to 2π, returning to the
 * starting position at t=1.0.
 *
 * Compatible with: cylindrical_backdrop, stage, diorama, close_up.
 */
export const orbit: CameraPathPreset = createOrbitPreset();
