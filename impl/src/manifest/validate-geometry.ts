// OBJ-017 — Geometry-Specific Structural Manifest Validation
// Validates that scene plane keys match geometry slot requirements.
// Authoritative source for UNKNOWN_GEOMETRY, MISSING_REQUIRED_SLOT, UNKNOWN_SLOT error codes.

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
export function validateSceneGeometrySlots(
  scene: Scene,
  sceneIndex: number,
  resolveGeometry: GeometryResolver,
  listGeometryNames: GeometryNameLister,
): ManifestError[] {
  const scenePath = `scenes[${sceneIndex}]`;
  const geometry = resolveGeometry(scene.geometry);

  // D-03: Early exit on unknown geometry
  if (!geometry) {
    const names = listGeometryNames();
    let message: string;
    if (names.length === 0) {
      message = `Scene '${scene.id}' references unknown geometry '${scene.geometry}'. No geometries are registered. Did you forget to import geometry modules before validation?`;
    } else {
      message = `Scene '${scene.id}' references unknown geometry '${scene.geometry}'. Registered geometries: ${Array.from(names).join(', ')}.`;
    }
    return [{
      path: `${scenePath}.geometry`,
      code: 'UNKNOWN_GEOMETRY',
      message,
      severity: 'error',
    }];
  }

  const errors: ManifestError[] = [];
  const missingErrors: ManifestError[] = [];
  const unknownErrors: ManifestError[] = [];

  // Check for missing required slots
  const slotNames = Object.keys(geometry.slots).sort();
  for (const slotName of slotNames) {
    const slot = geometry.slots[slotName];
    if (slot.required && !(slotName in scene.planes)) {
      missingErrors.push({
        path: `${scenePath}.planes`,
        code: 'MISSING_REQUIRED_SLOT',
        message: `Scene '${scene.id}' (geometry '${scene.geometry}') is missing required plane slot '${slotName}' (${slot.description}).`,
        severity: 'error',
      });
    }
  }

  // Check for unknown slots
  const planeKeys = Object.keys(scene.planes).sort();
  const allValidSlots = Object.keys(geometry.slots);
  const validSlotsList = allValidSlots.sort().join(', ');

  for (const key of planeKeys) {
    if (!(key in geometry.slots)) {
      unknownErrors.push({
        path: `${scenePath}.planes.${key}`,
        code: 'UNKNOWN_SLOT',
        message: `Scene '${scene.id}' (geometry '${scene.geometry}') has unknown plane slot '${key}'. Valid slots for '${scene.geometry}': ${validSlotsList}.`,
        severity: 'error',
      });
    }
  }

  // D-11: Deterministic ordering - MISSING_REQUIRED_SLOT first (alphabetical), then UNKNOWN_SLOT (alphabetical)
  errors.push(...missingErrors, ...unknownErrors);

  return errors;
}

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
export function validateGeometrySlots(
  manifest: Manifest,
  resolveGeometry: GeometryResolver,
  listGeometryNames: GeometryNameLister,
): ManifestError[] {
  const errors: ManifestError[] = [];

  for (let i = 0; i < manifest.scenes.length; i++) {
    const sceneErrors = validateSceneGeometrySlots(
      manifest.scenes[i],
      i,
      resolveGeometry,
      listGeometryNames,
    );
    errors.push(...sceneErrors);
  }

  return errors;
}
