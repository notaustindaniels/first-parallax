/**
 * Backdrop coverage validation — ensures outermost geometry slots
 * (cylinders, sky domes, flat backdrops) cover the camera's full FOV
 * at every point along every compatible camera path.
 *
 * Backdrop dimensions must be DERIVED from camera frustum math,
 * not hardcoded. This module computes minimum required sizes and
 * validates existing geometries against them.
 *
 * @module
 */
import type { CameraPathPreset } from '../camera/types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';
export interface CylinderExtents {
    /** Minimum Y the cylinder must reach (world space). */
    requiredTop: number;
    /** Maximum Y (lowest point) the cylinder must reach. */
    requiredBottom: number;
    /** Required height (top - bottom). */
    requiredHeight: number;
    /** Which camera preset drives the worst case. */
    worstCaseCamera: string;
    /** Time value (0-1) of the worst-case camera position. */
    worstCaseT: number;
}
export interface BackdropCoverageError {
    /** Slot name that fails coverage. */
    slot: string;
    /** Human-readable error message with specifics. */
    message: string;
    /** Required dimensions to pass validation. */
    required: {
        top: number;
        bottom: number;
        height: number;
    };
    /** Actual dimensions from the geometry definition. */
    actual: {
        top: number;
        bottom: number;
        height: number;
    };
}
/**
 * Computes the minimum vertical extents a cylinder must have to fully
 * cover the camera's FOV at every sampled point along every provided
 * camera path.
 *
 * The cylinder axis is assumed to be vertical (Y-axis) centered at
 * x=0, z=0 in world space.
 *
 * @param cylinderRadius - Radius of the cylinder.
 * @param cameraPresets - Camera presets to validate against.
 * @param safetyFactor - Multiplier on the required extents (default 1.3 = 30% margin).
 * @param samples - Number of evenly-spaced time samples per preset (default 50).
 */
export declare function computeMinCylinderExtents(cylinderRadius: number, cameraPresets: CameraPathPreset[], safetyFactor?: number, samples?: number): CylinderExtents;
/**
 * Validates that all backdrop-type slots in a geometry definition
 * fully cover the camera's FOV across all compatible camera paths.
 *
 * Currently handles:
 * - Cylindrical backdrops (meshType === 'cylinder')
 *
 * Returns an empty array if all backdrops pass coverage checks.
 *
 * @param geometry - The geometry definition to validate.
 * @param allCameraPresets - All available camera presets (filtered to compatible ones internally).
 */
export declare function validateBackdropCoverage(geometry: SceneGeometry, allCameraPresets: CameraPathPreset[]): BackdropCoverageError[];
//# sourceMappingURL=backdrop-coverage.d.ts.map