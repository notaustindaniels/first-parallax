import type { SceneGeometry, PlaneSlot, DynamicSlotDefinition } from './types.js';
/**
 * Returns the names of all required slots for a geometry.
 * Only considers fixed slots — dynamic slot required-ness is resolved at expansion time.
 */
export declare function getRequiredSlotNames(geometry: SceneGeometry): string[];
/**
 * Returns the names of all optional slots for a geometry.
 * Only considers fixed slots.
 */
export declare function getOptionalSlotNames(geometry: SceneGeometry): string[];
/**
 * Returns all valid slot names for a geometry (required + optional).
 * Only returns fixed slot names — dynamic slots are expanded separately.
 */
export declare function getAllSlotNames(geometry: SceneGeometry): string[];
/**
 * Checks whether a camera path name is compatible with a geometry.
 */
export declare function isCameraCompatible(geometry: SceneGeometry, cameraPathName: string): boolean;
/**
 * Returns the dynamic slot groups for a geometry.
 * Returns an empty object if the geometry has no dynamic_slots.
 */
export declare function getDynamicSlotGroups(geometry: SceneGeometry): Record<string, DynamicSlotDefinition>;
/**
 * Checks whether a geometry has any dynamic slot groups defined.
 * Returns false if dynamic_slots is undefined or an empty object.
 */
export declare function isDynamicGeometry(geometry: SceneGeometry): boolean;
/**
 * Expands dynamic slot groups into concrete PlaneSlot instances
 * based on the requested counts.
 *
 * @param geometry - The geometry containing dynamic_slots definitions.
 * @param counts - Map of group names to desired instance counts.
 *   If a group is omitted from counts, its min value is used as default.
 * @returns A record of generated PlaneSlot instances with computed names and positions.
 * @throws Error if a count is below min or above max for any group.
 * @throws Error if counts references a group that doesn't exist in dynamic_slots.
 */
export declare function expandDynamicSlots(geometry: SceneGeometry, counts: Record<string, number>): Record<string, PlaneSlot>;
/**
 * Combines fixed slots and expanded dynamic slots into a single record.
 * If dynamicCounts is omitted, uses min count for each dynamic group.
 *
 * @param geometry - The geometry with fixed and optional dynamic slots.
 * @param dynamicCounts - Optional map of group names to desired instance counts.
 * @returns A merged record of all PlaneSlot instances.
 */
export declare function getMergedSlots(geometry: SceneGeometry, dynamicCounts?: Record<string, number>): Record<string, PlaneSlot>;
//# sourceMappingURL=slot-utils.d.ts.map