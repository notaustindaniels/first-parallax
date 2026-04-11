import type { SceneGeometry, PlaneSlot, DynamicSlotDefinition } from './types.js';

/**
 * Returns the names of all required slots for a geometry.
 * Only considers fixed slots — dynamic slot required-ness is resolved at expansion time.
 */
export function getRequiredSlotNames(geometry: SceneGeometry): string[] {
  return Object.keys(geometry.slots).filter((k) => geometry.slots[k].required);
}

/**
 * Returns the names of all optional slots for a geometry.
 * Only considers fixed slots.
 */
export function getOptionalSlotNames(geometry: SceneGeometry): string[] {
  return Object.keys(geometry.slots).filter((k) => !geometry.slots[k].required);
}

/**
 * Returns all valid slot names for a geometry (required + optional).
 * Only returns fixed slot names — dynamic slots are expanded separately.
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

/**
 * Returns the dynamic slot groups for a geometry.
 * Returns an empty object if the geometry has no dynamic_slots.
 */
export function getDynamicSlotGroups(
  geometry: SceneGeometry
): Record<string, DynamicSlotDefinition> {
  return geometry.dynamic_slots ?? {};
}

/**
 * Checks whether a geometry has any dynamic slot groups defined.
 * Returns false if dynamic_slots is undefined or an empty object.
 */
export function isDynamicGeometry(geometry: SceneGeometry): boolean {
  if (!geometry.dynamic_slots) return false;
  return Object.keys(geometry.dynamic_slots).length > 0;
}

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
export function expandDynamicSlots(
  geometry: SceneGeometry,
  counts: Record<string, number>
): Record<string, PlaneSlot> {
  const result: Record<string, PlaneSlot> = {};
  const dynamicSlots = geometry.dynamic_slots;

  if (!dynamicSlots) {
    // Check for unknown group references
    for (const groupName of Object.keys(counts)) {
      throw new Error(
        `Dynamic slot group '${groupName}' is not defined in geometry '${geometry.name}'`
      );
    }
    return result;
  }

  // Validate that all requested groups exist
  for (const groupName of Object.keys(counts)) {
    if (!dynamicSlots[groupName]) {
      throw new Error(
        `Dynamic slot group '${groupName}' is not defined in geometry '${geometry.name}'`
      );
    }
  }

  for (const [groupName, groupDef] of Object.entries(dynamicSlots)) {
    const count = counts[groupName] ?? groupDef.min;

    // Validate count bounds
    if (count < groupDef.min) {
      throw new Error(
        `Dynamic slot group '${groupName}' count ${count} is below the minimum ${groupDef.min}`
      );
    }
    if (count > groupDef.max) {
      throw new Error(
        `Dynamic slot group '${groupName}' count ${count} exceeds the maximum ${groupDef.max}`
      );
    }

    const direction = groupDef.zDirection ?? 'recede';
    const zSign = direction === 'recede' ? -1 : 1;

    for (let i = 1; i <= count; i++) {
      const slotName = groupDef.namePattern.replace('{n}', String(i));
      const zOffset = (i - 1) * groupDef.zSpacing * zSign;

      const newPosition: [number, number, number] = [
        groupDef.template.position[0],
        groupDef.template.position[1],
        groupDef.template.position[2] + zOffset,
      ];

      const slot: PlaneSlot = {
        position: newPosition,
        rotation: [...groupDef.template.rotation] as [number, number, number],
        size: [...groupDef.template.size] as [number, number],
        required: i <= groupDef.min,
        description: `${groupDef.template.description} (${i} of ${count})`,
      };

      // Copy optional fields from template
      if (groupDef.template.renderOrder !== undefined) {
        slot.renderOrder = groupDef.template.renderOrder;
      }
      if (groupDef.template.transparent !== undefined) {
        slot.transparent = groupDef.template.transparent;
      }
      if (groupDef.template.fogImmune !== undefined) {
        slot.fogImmune = groupDef.template.fogImmune;
      }

      result[slotName] = slot;
    }
  }

  return result;
}

/**
 * Combines fixed slots and expanded dynamic slots into a single record.
 * If dynamicCounts is omitted, uses min count for each dynamic group.
 *
 * @param geometry - The geometry with fixed and optional dynamic slots.
 * @param dynamicCounts - Optional map of group names to desired instance counts.
 * @returns A merged record of all PlaneSlot instances.
 */
export function getMergedSlots(
  geometry: SceneGeometry,
  dynamicCounts?: Record<string, number>
): Record<string, PlaneSlot> {
  const result: Record<string, PlaneSlot> = { ...geometry.slots };
  const expanded = expandDynamicSlots(geometry, dynamicCounts ?? {});
  Object.assign(result, expanded);
  return result;
}
