/**
 * Camera path clearance validation — line-segment-vs-rectangular-plane
 * sweep test that detects when a camera path crosses through a scene plane.
 *
 * The previous point-in-AABB approach missed collisions because thin planes
 * could be crossed BETWEEN sample points without any sample being inside the
 * bounds. This sweep test correctly detects "the camera punched through this
 * plane between samples."
 *
 * @module
 */
import type { CameraPathPreset } from '../camera/types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';
export interface ClearanceError {
    /** Slot name the camera path collides with. */
    slot: string;
    /** Time t in [0,1] where the collision occurs (interpolated within segment). */
    t: number;
    /** Camera position at the moment of intersection. */
    intersectionPoint: [number, number, number];
    /** Plane center position. */
    planePosition: [number, number, number];
    /** Distance from intersection point to nearest plane edge (negative = inside). */
    distanceToEdge: number;
    /** Human-readable error message. */
    message: string;
}
/**
 * Validates that a camera path doesn't cross through any opaque scene plane.
 * Uses line-segment-vs-rectangular-plane sweep test with clearance margin.
 *
 * @param preset - Camera preset to evaluate
 * @param geometry - Scene geometry to check against
 * @param samples - Number of evenly-spaced t samples (default 200, more = more precise)
 * @param clearanceMargin - Required clearance from plane edges in world units (default 0.5)
 */
export declare function validateCameraPathClearance(preset: CameraPathPreset, geometry: SceneGeometry, samples?: number, clearanceMargin?: number): ClearanceError[];
//# sourceMappingURL=camera-clearance.d.ts.map