import type { Vec3, Size2D, FrustumRect, PlaneSizingInput, PlaneSizingResult } from './types.js';

/** Converts degrees to radians. */
export function degToRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/** Converts radians to degrees. */
export function radToDeg(radians: number): number {
  return radians * (180 / Math.PI);
}

/** Computes the Euclidean distance between two points in 3D space. */
export function distance3D(a: Vec3, b: Vec3): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Normalizes a Vec3 to unit length. Returns [0,0,0] for zero-length input. */
export function normalize(v: Vec3): Vec3 {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len === 0) return [0, 0, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Computes the dot product of two Vec3s. */
export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Subtracts vector b from vector a: a - b. */
export function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/** Scales a Vec3 by a scalar. */
export function scale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/** Adds two Vec3s. */
export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/**
 * Computes the visible rectangle of the camera frustum at a given distance.
 *
 * Formula (seed Section 8.3):
 *   visibleHeight = 2 * distance * tan(fov / 2)
 *   visibleWidth  = visibleHeight * aspectRatio
 */
export function computeFrustumRect(
  distance: number,
  fov: number,
  aspectRatio: number
): FrustumRect {
  if (distance <= 0) {
    throw new RangeError(`distance must be positive, got ${distance}`);
  }
  if (fov <= 0 || fov >= 180) {
    throw new RangeError(`fov must be in (0, 180) degrees, got ${fov}`);
  }
  if (aspectRatio <= 0) {
    throw new RangeError(`aspectRatio must be positive, got ${aspectRatio}`);
  }

  const halfFovRad = degToRad(fov / 2);
  const visibleHeight = 2 * distance * Math.tan(halfFovRad);
  const visibleWidth = visibleHeight * aspectRatio;

  return {
    visibleHeight,
    visibleWidth,
    distance,
    fov,
    aspectRatio,
  };
}

/**
 * Computes the recommended plane size to fill (or overfill) the camera's
 * visible area at a given distance.
 */
export function computePlaneSize(input: PlaneSizingInput): PlaneSizingResult {
  const factor = input.oversizeFactor ?? 1.0;
  if (factor < 1.0) {
    throw new RangeError(`oversizeFactor must be >= 1.0, got ${factor}`);
  }

  const frustum = computeFrustumRect(
    input.distanceFromCamera,
    input.fov,
    input.aspectRatio
  );

  const size: Size2D = [
    frustum.visibleWidth * factor,
    frustum.visibleHeight * factor,
  ];

  return {
    size,
    frustum,
    oversizeFactor: factor,
  };
}

/**
 * Computes the signed distance from a camera position to a plane position
 * projected along the camera's forward direction.
 */
export function computeViewAxisDistance(
  cameraPosition: Vec3,
  cameraLookAt: Vec3,
  planePosition: Vec3
): number {
  const forward = subtract(cameraLookAt, cameraPosition);
  const forwardNorm = normalize(forward);

  // If camera equals lookAt, forward vector is undefined
  if (forwardNorm[0] === 0 && forwardNorm[1] === 0 && forwardNorm[2] === 0) {
    return 0;
  }

  const toPlane = subtract(planePosition, cameraPosition);
  return dot(toPlane, forwardNorm);
}

/**
 * Given a texture's native pixel dimensions, computes the aspect-correct
 * plane size that fits within a bounding box while preserving the image's
 * aspect ratio.
 */
export function computeAspectCorrectSize(
  textureWidth: number,
  textureHeight: number,
  maxWidth: number,
  maxHeight: number
): Size2D {
  if (textureWidth <= 0 || textureHeight <= 0 || maxWidth <= 0 || maxHeight <= 0) {
    throw new RangeError('dimensions must be positive');
  }

  const textureAspect = textureWidth / textureHeight;
  const boxAspect = maxWidth / maxHeight;

  if (textureAspect > boxAspect) {
    // Width-limited
    return [maxWidth, maxWidth / textureAspect];
  } else {
    // Height-limited
    return [maxHeight * textureAspect, maxHeight];
  }
}
