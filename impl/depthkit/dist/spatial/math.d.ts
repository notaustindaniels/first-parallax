import type { Vec3, Size2D, FrustumRect, PlaneSizingInput, PlaneSizingResult } from './types.js';
/** Converts degrees to radians. */
export declare function degToRad(degrees: number): number;
/** Converts radians to degrees. */
export declare function radToDeg(radians: number): number;
/** Computes the Euclidean distance between two points in 3D space. */
export declare function distance3D(a: Vec3, b: Vec3): number;
/** Normalizes a Vec3 to unit length. Returns [0,0,0] for zero-length input. */
export declare function normalize(v: Vec3): Vec3;
/** Computes the dot product of two Vec3s. */
export declare function dot(a: Vec3, b: Vec3): number;
/** Subtracts vector b from vector a: a - b. */
export declare function subtract(a: Vec3, b: Vec3): Vec3;
/** Scales a Vec3 by a scalar. */
export declare function scale(v: Vec3, s: number): Vec3;
/** Adds two Vec3s. */
export declare function add(a: Vec3, b: Vec3): Vec3;
/**
 * Computes the visible rectangle of the camera frustum at a given distance.
 *
 * Formula (seed Section 8.3):
 *   visibleHeight = 2 * distance * tan(fov / 2)
 *   visibleWidth  = visibleHeight * aspectRatio
 */
export declare function computeFrustumRect(distance: number, fov: number, aspectRatio: number): FrustumRect;
/**
 * Computes the recommended plane size to fill (or overfill) the camera's
 * visible area at a given distance.
 */
export declare function computePlaneSize(input: PlaneSizingInput): PlaneSizingResult;
/**
 * Computes the signed distance from a camera position to a plane position
 * projected along the camera's forward direction.
 */
export declare function computeViewAxisDistance(cameraPosition: Vec3, cameraLookAt: Vec3, planePosition: Vec3): number;
/**
 * Given a texture's native pixel dimensions, computes the aspect-correct
 * plane size that fits within a bounding box while preserving the image's
 * aspect ratio.
 */
export declare function computeAspectCorrectSize(textureWidth: number, textureHeight: number, maxWidth: number, maxHeight: number): Size2D;
//# sourceMappingURL=math.d.ts.map