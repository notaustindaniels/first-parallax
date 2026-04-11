import type { SceneGeometry } from './types.js';

/**
 * Returns the names of all required slots for a geometry.
 */
export function getRequiredSlotNames(geometry: SceneGeometry): string[] {
  return Object.keys(geometry.slots).filter((k) => geometry.slots[k].required);
}

/**
 * Returns the names of all optional slots for a geometry.
 */
export function getOptionalSlotNames(geometry: SceneGeometry): string[] {
  return Object.keys(geometry.slots).filter((k) => !geometry.slots[k].required);
}

/**
 * Returns all valid slot names for a geometry (required + optional).
 */
export function getAllSlotNames(geometry: SceneGeometry): string[] {
  return Object.keys(geometry.slots);
}

/**
 * Checks whether a camera path name is compatible with a geometry.
 */
export function isCameraCompatible(
  geometry: SceneGeometry,
  cameraPathName: string
): boolean {
  return geometry.compatible_cameras.includes(cameraPathName);
}
