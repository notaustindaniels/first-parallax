import type { SceneGeometry } from './types.js';
/**
 * Returns the names of all required slots for a geometry.
 */
export declare function getRequiredSlotNames(geometry: SceneGeometry): string[];
/**
 * Returns the names of all optional slots for a geometry.
 */
export declare function getOptionalSlotNames(geometry: SceneGeometry): string[];
/**
 * Returns all valid slot names for a geometry (required + optional).
 */
export declare function getAllSlotNames(geometry: SceneGeometry): string[];
/**
 * Checks whether a camera path name is compatible with a geometry.
 */
export declare function isCameraCompatible(geometry: SceneGeometry, cameraPathName: string): boolean;
//# sourceMappingURL=slot-utils.d.ts.map