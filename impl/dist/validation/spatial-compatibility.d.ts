/**
 * Geometry-camera spatial compatibility validation for depthkit.
 *
 * Three tiers of validation:
 * 1. Scene-level compatibility (camera path compatible with geometry)
 * 2. Registry-level consistency (bidirectional cross-references)
 * 3. Oversizing sufficiency (planes large enough for camera motion)
 *
 * Imports only from OBJ-005 (geometries), OBJ-006 (camera), OBJ-003 (spatial).
 *
 * @module
 */
import type { SceneGeometry, GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathPreset, CameraParams } from '../camera/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
import type { Vec3 } from '../spatial/types.js';
/**
 * A single spatial validation error. Structured for programmatic
 * error handling and actionable LLM feedback (seed C-06, C-10).
 */
export interface SpatialValidationError {
    /** Error category for filtering/grouping */
    category: 'compatibility' | 'registry_consistency' | 'oversizing';
    /** Identifier of the scene in the manifest, or null for registry-level errors */
    sceneId: string | null;
    /** Human-readable error message, actionable for an LLM author */
    message: string;
    /**
     * Suggested fix, phrased as an instruction the LLM can act on.
     */
    suggestion: string;
}
/**
 * Result of an oversizing check for a single plane slot.
 */
export interface OversizingCheckResult {
    /** Slot name (e.g., 'floor', 'left_wall') */
    slotName: string;
    /** Whether the plane is large enough to prevent edge reveals */
    sufficient: boolean;
    /**
     * Required plane size [width, height] in the plane's local coordinate system.
     */
    requiredSize: readonly [number, number];
    /** Actual plane size from the geometry definition */
    actualSize: readonly [number, number];
    /**
     * Effective oversize factor: min(actualSize[i]/requiredSize[i]).
     * Values >= 1.0 indicate the plane is sufficiently sized.
     */
    effectiveOversizeFactor: number;
    /**
     * If the camera's movement range includes the plane's perpendicular
     * coordinate, this is true. sufficient is always false when true.
     */
    cameraPassesThrough: boolean;
    /**
     * Set to true when the plane has a non-axis-aligned rotation that
     * the oversizing check cannot validate. sufficient is set to true.
     */
    skippedNonAxisAligned: boolean;
}
/**
 * Checks whether all planes in a geometry are large enough to prevent
 * edge reveals for a given camera path preset.
 */
export declare function checkOversizingSufficiency(geometry: SceneGeometry, cameraPreset: CameraPathPreset, speed: number, offset: Vec3, aspectRatio: number): OversizingCheckResult[];
/**
 * Convenience wrapper that converts OversizingCheckResult entries into
 * SpatialValidationError entries for slots that fail.
 */
export declare function validateOversizing(sceneId: string, geometry: SceneGeometry, cameraPreset: CameraPathPreset, speed: number, offset: Vec3, aspectRatio: number): SpatialValidationError[];
/**
 * Validates that a single manifest scene's camera path is spatially
 * compatible with its chosen geometry.
 */
export declare function validateSceneSpatialCompatibility(sceneId: string, geometryName: string, cameraName: string, cameraParams: CameraParams | undefined, aspectRatio: number, geometryRegistry: Readonly<GeometryRegistry>, cameraRegistry: Readonly<CameraPathRegistry>): SpatialValidationError[];
/**
 * Validates bidirectional consistency between the geometry and camera registries.
 */
export declare function validateRegistryConsistency(geometryRegistry: Readonly<GeometryRegistry>, cameraRegistry: Readonly<CameraPathRegistry>): SpatialValidationError[];
//# sourceMappingURL=spatial-compatibility.d.ts.map