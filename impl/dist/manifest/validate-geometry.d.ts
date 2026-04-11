import type { Manifest, Scene, ManifestError } from './schema.js';
/**
 * Minimal slot information needed for structural validation.
 * Both OBJ-004's PlaneSlotDef and OBJ-005's PlaneSlot structurally
 * satisfy this interface (PlaneSlot is a superset).
 */
export interface GeometrySlotInfo {
    required: boolean;
    description: string;
}
/**
 * Minimal geometry information needed for structural slot validation.
 * Both OBJ-004's GeometryRegistration and OBJ-005's SceneGeometry
 * structurally satisfy this interface.
 */
export interface ValidatableGeometry {
    name: string;
    slots: Record<string, GeometrySlotInfo>;
}
/**
 * Geometry resolution function type.
 * Abstracts the geometry lookup so this module doesn't directly
 * import any global registry.
 */
export type GeometryResolver = (name: string) => ValidatableGeometry | undefined;
/**
 * Function type that returns all known geometry names.
 * Used for error messages ("expected one of: stage, tunnel, ...").
 */
export type GeometryNameLister = () => readonly string[];
/**
 * Validates geometry-specific structural correctness for a single scene.
 * Extracted for reuse and testability.
 *
 * @param scene - A single scene from the manifest.
 * @param sceneIndex - The scene's index in the manifest's scenes array (for error paths).
 * @param resolveGeometry - Lookup function for geometry definitions.
 * @param listGeometryNames - Function returning all registered geometry names.
 * @returns Array of ManifestErrors for this scene.
 */
export declare function validateSceneGeometrySlots(scene: Scene, sceneIndex: number, resolveGeometry: GeometryResolver, listGeometryNames: GeometryNameLister): ManifestError[];
/**
 * Validates geometry-specific structural correctness for all scenes
 * in a manifest. Checks geometry existence and plane-slot matching.
 *
 * This is the authoritative source for UNKNOWN_GEOMETRY,
 * MISSING_REQUIRED_SLOT, and UNKNOWN_SLOT error codes.
 *
 * @param manifest - A structurally valid Manifest (passed Phase 1 Zod parsing).
 * @param resolveGeometry - Lookup function for geometry definitions.
 * @param listGeometryNames - Function returning all registered geometry names.
 * @returns Array of ManifestErrors. Empty array = all scenes pass geometry validation.
 */
export declare function validateGeometrySlots(manifest: Manifest, resolveGeometry: GeometryResolver, listGeometryNames: GeometryNameLister): ManifestError[];
//# sourceMappingURL=validate-geometry.d.ts.map