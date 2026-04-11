/**
 * Camera path type contract for depthkit.
 *
 * Defines the type system for camera path presets: CameraFrameState,
 * CameraParams, ResolvedCameraParams, OversizeRequirements,
 * CameraPathEvaluator, CameraPathPreset, and utility functions
 * toCameraState() and resolveCameraParams().
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { Vec3, CameraState } from '../spatial/types.js';
import type { EasingName, EasingFn } from '../interpolation/easings.js';
import { getEasing, isEasingName } from '../interpolation/easings.js';
import { DEFAULT_CAMERA } from '../spatial/constants.js';

/**
 * The path-controlled subset of camera state at a single moment in time.
 * Returned by a camera path's evaluate() function.
 *
 * Relationship to CameraState (OBJ-003): CameraFrameState contains only
 * the properties that a camera PATH controls — position, lookAt, fov.
 * The complete CameraState also includes aspectRatio, near, and far,
 * which are composition-level constants.
 */
export interface CameraFrameState {
  /** Camera position in world space [x, y, z] */
  position: Vec3;
  /** Camera lookAt target in world space [x, y, z] */
  lookAt: Vec3;
  /** Vertical field of view in degrees. Must be in (0, 180). */
  fov: number;
}

/**
 * Parameters the manifest author can pass to customize a camera path
 * at the scene level. These override the preset's defaults.
 *
 * Unrecognized fields are ignored (not rejected).
 */
export interface CameraParams {
  /**
   * Amplitude/displacement multiplier. Scales the spatial intensity
   * of the path's motion, NOT its temporal rate.
   * Must be > 0. Default: 1.0.
   */
  speed?: number;

  /**
   * Easing override for the primary motion.
   * Replaces the preset's default easing.
   */
  easing?: EasingName;

  /**
   * Additive offset to the camera's position, in world units.
   * Applied OUTSIDE evaluate() by the scene renderer.
   * lookAt is NOT shifted.
   * Default: [0, 0, 0].
   */
  offset?: Vec3;
}

/**
 * Resolved and validated CameraParams, ready for preset consumption.
 * Produced by resolveCameraParams(). Presets receive this, not raw CameraParams.
 *
 * Note: offset is NOT included here because it is applied outside
 * evaluate() by the renderer.
 */
export interface ResolvedCameraParams {
  /** Guaranteed > 0. */
  speed: number;
  /** Resolved easing function. */
  easing: EasingFn;
}

/**
 * Oversizing metadata that a camera path preset provides so that
 * OBJ-040 (edge-reveal validation) and geometry definitions can
 * compute the minimum plane sizes needed to prevent edge reveals.
 */
export interface OversizeRequirements {
  /** Maximum camera displacement along the X axis (world units). >= 0. */
  maxDisplacementX: number;
  /** Maximum camera displacement along the Y axis (world units). >= 0. */
  maxDisplacementY: number;
  /** Maximum camera displacement along the Z axis (world units). >= 0. */
  maxDisplacementZ: number;
  /**
   * The FOV range across the path's duration: [min, max] in degrees.
   * Both values must be in (0, 180). min <= max.
   */
  fovRange: readonly [number, number];
  /**
   * Recommended uniform oversize factor for "simple" plane sizing.
   * A single scalar >= 1.0 that is sufficient to prevent edge reveals.
   */
  recommendedOversizeFactor: number;
}

/**
 * A camera path evaluation function.
 * Given normalized time t in [0, 1], returns the path-controlled camera state.
 */
export type CameraPathEvaluator = (
  t: number,
  params?: CameraParams
) => CameraFrameState;

/**
 * The complete definition of a camera path preset.
 */
export interface CameraPathPreset {
  /** Unique preset name. Must match the key in the registry. Lowercase snake_case. */
  name: string;

  /** Human-readable description for SKILL.md and error messages. */
  description: string;

  /** The evaluation function. */
  evaluate: CameraPathEvaluator;

  /** The camera state at t=0 with default params. */
  defaultStartState: CameraFrameState;

  /** The camera state at t=1 with default params. */
  defaultEndState: CameraFrameState;

  /** Default easing applied to the primary motion. */
  defaultEasing: EasingName;

  /**
   * Names of scene geometries this path is designed to work with.
   * Must be non-empty.
   */
  compatibleGeometries: readonly string[];

  /** Oversizing metadata for edge-reveal prevention. */
  oversizeRequirements: OversizeRequirements;

  /** Tags for categorizing and searching presets. Lowercase. */
  tags: readonly string[];
}

/**
 * Combines path-controlled camera state with composition-level constants
 * to produce a complete CameraState (as defined by OBJ-003).
 */
export function toCameraState(
  frame: CameraFrameState,
  aspectRatio: number,
  near?: number,
  far?: number
): CameraState {
  return {
    position: frame.position,
    lookAt: frame.lookAt,
    fov: frame.fov,
    aspectRatio,
    near: near ?? DEFAULT_CAMERA.near,
    far: far ?? DEFAULT_CAMERA.far,
  };
}

/**
 * Resolves raw CameraParams into validated, defaulted values.
 *
 * @param params - Raw params from manifest (may be undefined).
 * @param defaultEasing - The preset's own default easing name.
 * @returns Resolved params with defaults applied.
 * @throws {Error} if speed <= 0 or easing is not a valid EasingName.
 */
export function resolveCameraParams(
  params: CameraParams | undefined,
  defaultEasing: EasingName
): ResolvedCameraParams {
  const speed = params?.speed ?? 1.0;
  const easingName = params?.easing ?? defaultEasing;

  if (speed <= 0) {
    throw new Error(`speed must be greater than 0, got ${speed}`);
  }

  if (!isEasingName(easingName)) {
    // getEasing will throw with the proper message including valid names
    getEasing(easingName);
  }

  return {
    speed,
    easing: getEasing(easingName),
  };
}
