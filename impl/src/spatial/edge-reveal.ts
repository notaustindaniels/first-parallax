/**
 * OBJ-040: Edge-reveal prevention system for depthkit.
 *
 * Provides sampling-based validation for facing-camera planes,
 * analytical oversize factor computation from OversizeRequirements,
 * and margin computation. Rotated planes are explicitly skipped
 * in V1 with documented skipReason.
 *
 * Pure math module — isomorphic, no Three.js or platform-specific APIs.
 *
 * @module
 */

import type { Vec3, Size2D } from './types.js';
import type {
  CameraPathPreset,
  CameraParams,
  OversizeRequirements,
} from '../camera/types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';
import { computeFrustumRect, computeViewAxisDistance, add, normalize, subtract } from './math.js';
import { PLANE_ROTATIONS } from './constants.js';

/**
 * Margin on each side of a facing-camera plane.
 * Positive values indicate safe coverage beyond the visible area.
 * Negative values indicate the visible area extends past the plane edge.
 */
export interface PlaneMargins {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Result of checking edge reveal for a single plane at a single moment.
 */
export interface EdgeRevealCheck {
  safe: boolean;
  margins: PlaneMargins;
  worstMargin: number;
  t: number;
  cameraPosition: Vec3;
  fov: number;
  distanceToPlane: number;
}

/**
 * Result of validating edge reveal for a single plane across a camera path.
 */
export interface PlaneEdgeRevealResult {
  slotName: string;
  safe: boolean;
  worstCheck: EdgeRevealCheck | null;
  skipped: boolean;
  skipReason: string | null;
}

/**
 * Result of validating edge reveal for an entire geometry against a camera path.
 */
export interface GeometryEdgeRevealReport {
  safe: boolean;
  geometryName: string;
  cameraPathName: string;
  speed: number;
  offset: Vec3;
  aspectRatio: number;
  planes: PlaneEdgeRevealResult[];
  sampleCount: number;
}

/**
 * Determines whether a plane's rotation represents a facing-camera
 * orientation (normal approximately along +Z).
 *
 * @param rotation - Euler rotation [rx, ry, rz] in radians.
 * @param tolerance - Max deviation per component in radians. Default: 0.01.
 * @returns true if the plane faces the camera.
 */
export function isFacingCameraRotation(
  rotation: readonly [number, number, number],
  tolerance: number = 0.01
): boolean {
  return (
    Math.abs(rotation[0]) <= tolerance &&
    Math.abs(rotation[1]) <= tolerance &&
    Math.abs(rotation[2]) <= tolerance
  );
}

/**
 * Computes where the camera's view center falls on a facing-camera
 * plane at a given Z depth.
 *
 * @param cameraPosition - Camera position in world space.
 * @param cameraLookAt - Camera lookAt target in world space.
 * @param planeZ - The Z coordinate of the facing-camera plane.
 * @returns [x, y] — the point on the plane where the view center falls.
 */
export function computeFrustumCenterAtDepth(
  cameraPosition: Vec3,
  cameraLookAt: Vec3,
  planeZ: number
): readonly [number, number] {
  const forward = subtract(cameraLookAt, cameraPosition);
  const forwardNorm = normalize(forward);

  // If forward Z component is zero, camera is parallel to the plane
  if (forwardNorm[2] === 0) {
    return [cameraPosition[0], cameraPosition[1]];
  }

  const tIntersect = (planeZ - cameraPosition[2]) / forwardNorm[2];
  const x = cameraPosition[0] + tIntersect * forwardNorm[0];
  const y = cameraPosition[1] + tIntersect * forwardNorm[1];

  return [x, y];
}

/**
 * Computes the per-side margins for a facing-camera plane at a single camera state.
 *
 * @param planePosition - Plane center position [x, y, z].
 * @param planeSize - Plane dimensions [width, height] in world units.
 * @param cameraPosition - Camera position [x, y, z].
 * @param cameraLookAt - Camera lookAt target [x, y, z].
 * @param fov - Vertical FOV in degrees. Must be in (0, 180).
 * @param aspectRatio - Viewport width / height. Must be > 0.
 * @returns PlaneMargins with per-side margin values.
 * @throws RangeError if distance from camera to plane along view axis is <= 0.
 */
export function computeFacingPlaneMargins(
  planePosition: Vec3,
  planeSize: Size2D,
  cameraPosition: Vec3,
  cameraLookAt: Vec3,
  fov: number,
  aspectRatio: number
): PlaneMargins {
  const dist = computeViewAxisDistance(cameraPosition, cameraLookAt, planePosition);

  if (dist <= 0) {
    throw new RangeError(
      `plane is at or behind camera (view-axis distance: ${dist})`
    );
  }

  const frustum = computeFrustumRect(dist, fov, aspectRatio);
  const fc = computeFrustumCenterAtDepth(cameraPosition, cameraLookAt, planePosition[2]);

  const vw = frustum.visibleWidth;
  const vh = frustum.visibleHeight;
  const px = planePosition[0];
  const py = planePosition[1];
  const pw = planeSize[0];
  const ph = planeSize[1];

  const left = (fc[0] - vw / 2) - (px - pw / 2);
  const right = (px + pw / 2) - (fc[0] + vw / 2);
  const top = (py + ph / 2) - (fc[1] + vh / 2);
  const bottom = (fc[1] - vh / 2) - (py - ph / 2);

  return { left, right, top, bottom };
}

/**
 * Creates an EdgeRevealCheck from margins and metadata.
 */
function makeCheck(
  margins: PlaneMargins,
  t: number,
  cameraPosition: Vec3,
  fov: number,
  distanceToPlane: number
): EdgeRevealCheck {
  const worstMargin = Math.min(margins.left, margins.right, margins.top, margins.bottom);
  return {
    safe: worstMargin >= 0,
    margins,
    worstMargin,
    t,
    cameraPosition,
    fov,
    distanceToPlane,
  };
}

/**
 * Creates a maximally-failed EdgeRevealCheck for behind-camera cases.
 */
function makeBehindCameraCheck(
  t: number,
  cameraPosition: Vec3,
  fov: number,
  distanceToPlane: number
): EdgeRevealCheck {
  return {
    safe: false,
    margins: {
      left: -Infinity,
      right: -Infinity,
      top: -Infinity,
      bottom: -Infinity,
    },
    worstMargin: -Infinity,
    t,
    cameraPosition,
    fov,
    distanceToPlane,
  };
}

/**
 * Computes the sample time for index i out of N total samples.
 */
function sampleTime(i: number, n: number): number {
  if (n === 1) return 0;
  return i / (n - 1);
}

/**
 * Validates whether a facing-camera plane is free of edge reveals
 * across an entire camera path.
 *
 * @param slotName - Name of the slot (for the result report).
 * @param planePosition - Plane center position [x, y, z].
 * @param planeSize - Plane dimensions [width, height] in world units.
 * @param cameraPath - The camera path preset to evaluate.
 * @param params - Optional camera params (speed, easing, offset).
 * @param aspectRatio - Viewport width / height.
 * @param sampleCount - Number of evenly-spaced samples. Default: 100. Must be >= 1.
 * @returns PlaneEdgeRevealResult with safe status and worst check.
 * @throws RangeError if sampleCount < 1.
 */
export function validateFacingPlaneEdgeReveal(
  slotName: string,
  planePosition: Vec3,
  planeSize: Size2D,
  cameraPath: CameraPathPreset,
  params: CameraParams | undefined,
  aspectRatio: number,
  sampleCount: number = 100
): PlaneEdgeRevealResult {
  if (sampleCount < 1) {
    throw new RangeError('sampleCount must be >= 1');
  }

  const offset: Vec3 = params?.offset ?? [0, 0, 0];
  let worstCheck: EdgeRevealCheck | null = null;

  for (let i = 0; i < sampleCount; i++) {
    const t = sampleTime(i, sampleCount);
    const state = cameraPath.evaluate(t, params);
    const effectivePosition = add(state.position, offset);

    const dist = computeViewAxisDistance(effectivePosition, state.lookAt, planePosition);

    let check: EdgeRevealCheck;
    if (dist <= 0) {
      check = makeBehindCameraCheck(t, effectivePosition, state.fov, dist);
    } else {
      try {
        const margins = computeFacingPlaneMargins(
          planePosition,
          planeSize,
          effectivePosition,
          state.lookAt,
          state.fov,
          aspectRatio
        );
        check = makeCheck(margins, t, effectivePosition, state.fov, dist);
      } catch {
        check = makeBehindCameraCheck(t, effectivePosition, state.fov, dist);
      }
    }

    if (worstCheck === null || check.worstMargin < worstCheck.worstMargin) {
      worstCheck = check;
    }
  }

  return {
    slotName,
    safe: worstCheck !== null ? worstCheck.safe : true,
    worstCheck,
    skipped: false,
    skipReason: null,
  };
}

/**
 * Determines the skip reason for a rotated (non-facing-camera) plane.
 */
function getRotatedPlaneSkipReason(rotation: readonly [number, number, number]): string {
  const tolerance = 0.01;

  const matchesRotation = (target: readonly [number, number, number]) =>
    Math.abs(rotation[0] - target[0]) < tolerance &&
    Math.abs(rotation[1] - target[1]) < tolerance &&
    Math.abs(rotation[2] - target[2]) < tolerance;

  if (matchesRotation(PLANE_ROTATIONS.FLOOR)) return 'rotated plane: floor orientation';
  if (matchesRotation(PLANE_ROTATIONS.CEILING)) return 'rotated plane: ceiling orientation';
  if (matchesRotation(PLANE_ROTATIONS.LEFT_WALL)) return 'rotated plane: left wall orientation';
  if (matchesRotation(PLANE_ROTATIONS.RIGHT_WALL)) return 'rotated plane: right wall orientation';
  return 'rotated plane: non-facing-camera orientation';
}

/**
 * Validates all facing-camera planes in a geometry against a camera path.
 *
 * @param geometry - The scene geometry definition.
 * @param cameraPath - The camera path preset.
 * @param params - Optional camera params.
 * @param aspectRatio - Viewport width / height.
 * @param sampleCount - Samples per plane. Default: 100.
 * @param textureSizeOverrides - Optional map from slot name to actual rendered plane size.
 * @returns GeometryEdgeRevealReport with per-plane results.
 */
export function validateGeometryEdgeReveal(
  geometry: SceneGeometry,
  cameraPath: CameraPathPreset,
  params: CameraParams | undefined,
  aspectRatio: number,
  sampleCount: number = 100,
  textureSizeOverrides?: Record<string, Size2D>
): GeometryEdgeRevealReport {
  const offset: Vec3 = params?.offset ?? [0, 0, 0];
  const speed = params?.speed ?? 1.0;
  const planes: PlaneEdgeRevealResult[] = [];

  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    if (!isFacingCameraRotation(slot.rotation)) {
      planes.push({
        slotName,
        safe: true,
        worstCheck: null,
        skipped: true,
        skipReason: getRotatedPlaneSkipReason(slot.rotation),
      });
      continue;
    }

    // Use texture size override if provided, otherwise slot definition size
    const planeSize: Size2D =
      textureSizeOverrides && slotName in textureSizeOverrides
        ? textureSizeOverrides[slotName]
        : slot.size;

    const result = validateFacingPlaneEdgeReveal(
      slotName,
      slot.position,
      planeSize,
      cameraPath,
      params,
      aspectRatio,
      sampleCount
    );
    planes.push(result);
  }

  const safe = planes.every((p) => p.safe);

  return {
    safe,
    geometryName: geometry.name,
    cameraPathName: cameraPath.name,
    speed,
    offset,
    aspectRatio,
    planes,
    sampleCount,
  };
}

/**
 * Computes the minimum plane size for a facing-camera plane that
 * prevents edge reveals across an entire camera path.
 *
 * @param planePosition - Plane center position [x, y, z].
 * @param cameraPath - The camera path preset.
 * @param params - Optional camera params.
 * @param aspectRatio - Viewport width / height.
 * @param sampleCount - Samples. Default: 100.
 * @returns Size2D — the minimum [width, height] in world units.
 * @throws RangeError if camera is behind the plane at all sample points.
 */
export function computeMinimumFacingPlaneSize(
  planePosition: Vec3,
  cameraPath: CameraPathPreset,
  params: CameraParams | undefined,
  aspectRatio: number,
  sampleCount: number = 100
): Size2D {
  const offset: Vec3 = params?.offset ?? [0, 0, 0];
  let maxRequiredWidth = 0;
  let maxRequiredHeight = 0;
  let validSamples = 0;

  for (let i = 0; i < sampleCount; i++) {
    const t = sampleTime(i, sampleCount);
    const state = cameraPath.evaluate(t, params);
    const effectivePosition = add(state.position, offset);

    const dist = computeViewAxisDistance(effectivePosition, state.lookAt, planePosition);
    if (dist <= 0) continue;

    validSamples++;

    const frustum = computeFrustumRect(dist, state.fov, aspectRatio);
    const fc = computeFrustumCenterAtDepth(effectivePosition, state.lookAt, planePosition[2]);

    // The plane must extend from the leftmost frustum edge to the rightmost,
    // centered at the plane's position
    const px = planePosition[0];
    const py = planePosition[1];

    // Required extents relative to plane center
    const leftExtent = Math.abs((fc[0] - frustum.visibleWidth / 2) - px);
    const rightExtent = Math.abs((fc[0] + frustum.visibleWidth / 2) - px);
    const topExtent = Math.abs((fc[1] + frustum.visibleHeight / 2) - py);
    const bottomExtent = Math.abs((fc[1] - frustum.visibleHeight / 2) - py);

    const requiredWidth = leftExtent + rightExtent;
    const requiredHeight = topExtent + bottomExtent;

    // Actually, let's compute it more simply:
    // The plane needs to cover from min(frustum_left) to max(frustum_right) across all samples
    // But since we're computing per-sample, we need the max width/height that a single
    // plane centered at planePosition needs to cover the frustum at each moment.
    // That's: 2 * max(|fc_x - px| + vw/2) for width, similar for height
    // Actually simpler: the required half-width from plane center is max(|fc_x + vw/2 - px|, |fc_x - vw/2 - px|)
    const halfWidthNeeded = Math.max(
      Math.abs(fc[0] + frustum.visibleWidth / 2 - px),
      Math.abs(fc[0] - frustum.visibleWidth / 2 - px)
    );
    const halfHeightNeeded = Math.max(
      Math.abs(fc[1] + frustum.visibleHeight / 2 - py),
      Math.abs(fc[1] - frustum.visibleHeight / 2 - py)
    );

    const neededWidth = halfWidthNeeded * 2;
    const neededHeight = halfHeightNeeded * 2;

    if (neededWidth > maxRequiredWidth) maxRequiredWidth = neededWidth;
    if (neededHeight > maxRequiredHeight) maxRequiredHeight = neededHeight;
  }

  if (validSamples === 0) {
    throw new RangeError('camera is behind the plane at all sample points');
  }

  return [maxRequiredWidth, maxRequiredHeight];
}

/**
 * Computes a per-plane oversize factor for a facing-camera plane,
 * given the camera path's OversizeRequirements.
 *
 * @param planePosition - Plane center position [x, y, z].
 * @param cameraStartPosition - Camera position at t=0.
 * @param oversizeReqs - The camera path's OversizeRequirements.
 * @param speed - The speed parameter. Default: 1.0.
 * @param offset - The offset parameter [x, y, z]. Default: [0, 0, 0].
 * @param fov - Base FOV in degrees. Default: 50.
 * @param aspectRatio - Viewport width / height. Default: 16/9.
 * @returns A scalar >= 1.0.
 */
export function computeOversizeFactor(
  planePosition: Vec3,
  cameraStartPosition: Vec3,
  oversizeReqs: OversizeRequirements,
  speed: number = 1.0,
  offset: Vec3 = [0, 0, 0],
  fov: number = 50,
  aspectRatio: number = 16 / 9
): number {
  // Base distance from camera start to plane (along Z axis for simplicity)
  const baseDistance = Math.abs(cameraStartPosition[2] - planePosition[2]);

  // Worst-case distance: camera could move maxDisplacementZ * speed units
  // along Z, potentially increasing the distance to the plane. The largest
  // frustum (and thus worst case for edge reveals) occurs at the farthest
  // distance. This is conservative — the camera may not actually reach this
  // distance, but it ensures the oversize factor is a safe upper bound.
  const worstDistance = Math.max(0.1, baseDistance + oversizeReqs.maxDisplacementZ * speed);

  // Worst FOV (widest)
  const worstFov = oversizeReqs.fovRange[1];

  // Frustum at worst case (closest approach + widest FOV)
  const frustumAtWorst = computeFrustumRect(worstDistance, worstFov, aspectRatio);

  // Frustum at base (initial sizing reference)
  const frustumAtBase = computeFrustumRect(baseDistance, fov, aspectRatio);

  // Extra width/height needed for lateral shift of frustum center
  const extraWidth = 2 * (oversizeReqs.maxDisplacementX * speed + Math.abs(offset[0]));
  const extraHeight = 2 * (oversizeReqs.maxDisplacementY * speed + Math.abs(offset[1]));

  const requiredWidth = frustumAtWorst.visibleWidth + extraWidth;
  const requiredHeight = frustumAtWorst.visibleHeight + extraHeight;

  const oversizeX = requiredWidth / frustumAtBase.visibleWidth;
  const oversizeY = requiredHeight / frustumAtBase.visibleHeight;

  return Math.max(1.0, oversizeX, oversizeY);
}
