const NAME_REGEX = /^[a-z][a-z0-9_]*$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
/**
 * Validates a SceneGeometry definition for structural self-consistency.
 * This is NOT manifest validation (that's OBJ-017). This validates
 * the geometry definition itself — that it is internally coherent
 * before being registered.
 *
 * @param geometry - The geometry definition to validate.
 * @returns An array of validation errors. Empty array = valid.
 */
export function validateGeometryDefinition(geometry) {
    const errors = [];
    // Rule 1: name is non-empty and matches regex
    if (!geometry.name || !NAME_REGEX.test(geometry.name)) {
        errors.push({
            path: 'name',
            message: `name must be non-empty and match /^[a-z][a-z0-9_]*$/${geometry.name ? `, got '${geometry.name}'` : ''}`,
        });
    }
    // Rule 9: description is non-empty
    if (!geometry.description) {
        errors.push({
            path: 'description',
            message: 'description must be non-empty',
        });
    }
    const slotKeys = Object.keys(geometry.slots);
    // Rule 2: slots contains at least one entry
    if (slotKeys.length === 0) {
        errors.push({
            path: 'slots',
            message: 'slots must contain at least one entry',
        });
    }
    // Rule 3: All slot keys match regex
    for (const key of slotKeys) {
        if (!NAME_REGEX.test(key)) {
            errors.push({
                path: `slots.${key}`,
                message: `slot key must match /^[a-z][a-z0-9_]*$/, got '${key}'`,
            });
        }
    }
    // Rule 4: At least one slot is required
    {
        const hasRequired = slotKeys.some((k) => geometry.slots[k].required);
        if (!hasRequired) {
            errors.push({
                path: 'slots',
                message: 'at least one slot must be required',
            });
        }
    }
    // Per-slot validation
    for (const key of slotKeys) {
        const slot = geometry.slots[key];
        // Rule 11: slot description must be non-empty
        if (!slot.description) {
            errors.push({
                path: `slots.${key}.description`,
                message: `slot '${key}' description must be non-empty`,
            });
        }
        // Rule 10: slot size components must be > 0
        if (slot.size[0] <= 0 || slot.size[1] <= 0) {
            errors.push({
                path: `slots.${key}.size`,
                message: `slot '${key}' size components must be > 0, got [${slot.size[0]}, ${slot.size[1]}]`,
            });
        }
    }
    // Rule 5: compatible_cameras is non-empty
    if (geometry.compatible_cameras.length === 0) {
        errors.push({
            path: 'compatible_cameras',
            message: 'compatible_cameras must contain at least one entry',
        });
    }
    // Rule 6: All camera names match regex
    for (let i = 0; i < geometry.compatible_cameras.length; i++) {
        const cam = geometry.compatible_cameras[i];
        if (!NAME_REGEX.test(cam)) {
            errors.push({
                path: `compatible_cameras[${i}]`,
                message: `camera name must match /^[a-z][a-z0-9_]*$/, got '${cam}'`,
            });
        }
    }
    // Rule 7: default_camera appears in compatible_cameras
    if (!geometry.compatible_cameras.includes(geometry.default_camera)) {
        errors.push({
            path: 'default_camera',
            message: `default_camera '${geometry.default_camera}' must be in compatible_cameras`,
        });
    }
    // Dynamic slots validation (OBJ-080)
    if (geometry.dynamic_slots) {
        const dynamicGroupKeys = Object.keys(geometry.dynamic_slots);
        const seenNamePatterns = new Map(); // namePattern -> groupName
        for (const groupKey of dynamicGroupKeys) {
            const group = geometry.dynamic_slots[groupKey];
            // Group key must match naming regex
            if (!NAME_REGEX.test(groupKey)) {
                errors.push({
                    path: `dynamic_slots.${groupKey}`,
                    message: `dynamic_slots group key must match /^[a-z][a-z0-9_]*$/, got '${groupKey}'`,
                });
            }
            // min must be >= 0
            if (group.min < 0) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.min`,
                    message: `dynamic_slots group '${groupKey}' min must be >= 0, got ${group.min}`,
                });
            }
            // max must be >= 1
            if (group.max < 1) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.max`,
                    message: `dynamic_slots group '${groupKey}' max must be >= 1, got ${group.max}`,
                });
            }
            // max must be >= min
            if (group.max < group.min) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.max`,
                    message: `dynamic_slots group '${groupKey}' max must be >= min (got min=${group.min}, max=${group.max})`,
                });
            }
            // zSpacing must be > 0
            if (group.zSpacing <= 0) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.zSpacing`,
                    message: `dynamic_slots group '${groupKey}' zSpacing must be > 0, got ${group.zSpacing}`,
                });
            }
            // namePattern must contain {n}
            if (!group.namePattern.includes('{n}')) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.namePattern`,
                    message: `dynamic_slots group '${groupKey}' namePattern must contain '{n}' placeholder, got '${group.namePattern}'`,
                });
            }
            // Validate that namePattern generates valid slot names
            if (group.namePattern.includes('{n}')) {
                const testName = group.namePattern.replace('{n}', '1');
                if (!NAME_REGEX.test(testName)) {
                    errors.push({
                        path: `dynamic_slots.${groupKey}.namePattern`,
                        message: `dynamic_slots group '${groupKey}' namePattern generates slot names that don't match /^[a-z][a-z0-9_]*$/, e.g., '${testName}'`,
                    });
                }
            }
            // Check for duplicate namePatterns across groups
            if (seenNamePatterns.has(group.namePattern)) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.namePattern`,
                    message: `dynamic_slots group '${groupKey}' has duplicate namePattern '${group.namePattern}' (also used by group '${seenNamePatterns.get(group.namePattern)}')`,
                });
            }
            else {
                seenNamePatterns.set(group.namePattern, groupKey);
            }
            // Check for potential name conflicts between dynamic slot names and fixed slot names
            if (group.namePattern.includes('{n}')) {
                // Check if any generated name (for indices 1..max) conflicts with fixed slots
                const maxToCheck = Math.min(group.max, 100); // cap to avoid excessive checks
                for (let i = 1; i <= maxToCheck; i++) {
                    const generatedName = group.namePattern.replace('{n}', String(i));
                    if (slotKeys.includes(generatedName)) {
                        errors.push({
                            path: `dynamic_slots.${groupKey}.namePattern`,
                            message: `dynamic_slots group '${groupKey}' namePattern '${group.namePattern}' would generate slot name '${generatedName}' that conflicts with fixed slot '${generatedName}'`,
                        });
                        break; // One conflict is enough to report
                    }
                }
            }
            // Validate template description
            if (!group.template.description) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.template.description`,
                    message: `dynamic_slots group '${groupKey}' template description must be non-empty`,
                });
            }
            // Validate template size
            if (group.template.size[0] <= 0 || group.template.size[1] <= 0) {
                errors.push({
                    path: `dynamic_slots.${groupKey}.template.size`,
                    message: `dynamic_slots group '${groupKey}' template size components must be > 0, got [${group.template.size[0]}, ${group.template.size[1]}]`,
                });
            }
        }
    }
    // Lighting validation (OBJ-081)
    if (geometry.lighting) {
        const { lighting } = geometry;
        if (lighting.ambient) {
            const { ambient } = lighting;
            if (!HEX_COLOR_REGEX.test(ambient.color)) {
                errors.push({
                    path: 'lighting.ambient.color',
                    message: `lighting.ambient.color must be a hex color (#RRGGBB), got '${ambient.color}'`,
                });
            }
            if (typeof ambient.intensity !== 'number' || ambient.intensity < 0) {
                errors.push({
                    path: 'lighting.ambient.intensity',
                    message: `lighting.ambient.intensity must be >= 0, got ${ambient.intensity}`,
                });
            }
        }
        if (lighting.directional) {
            const { directional } = lighting;
            if (!HEX_COLOR_REGEX.test(directional.color)) {
                errors.push({
                    path: 'lighting.directional.color',
                    message: `lighting.directional.color must be a hex color (#RRGGBB), got '${directional.color}'`,
                });
            }
            if (typeof directional.intensity !== 'number' || directional.intensity < 0) {
                errors.push({
                    path: 'lighting.directional.intensity',
                    message: `lighting.directional.intensity must be >= 0, got ${directional.intensity}`,
                });
            }
            if (!directional.position || !Array.isArray(directional.position) || directional.position.length !== 3) {
                errors.push({
                    path: 'lighting.directional.position',
                    message: `lighting.directional.position is required and must be [x, y, z]`,
                });
            }
        }
    }
    // Rule 8: fog validation
    if (geometry.fog) {
        const { fog } = geometry;
        if (!HEX_COLOR_REGEX.test(fog.color)) {
            errors.push({
                path: 'fog.color',
                message: `fog.color must be a hex color (#RRGGBB), got '${fog.color}'`,
            });
        }
        if (fog.near < 0) {
            errors.push({
                path: 'fog.near',
                message: `fog.near must be >= 0, got ${fog.near}`,
            });
        }
        if (fog.far <= fog.near) {
            errors.push({
                path: 'fog.far',
                message: `fog.far must be > fog.near (got near=${fog.near}, far=${fog.far})`,
            });
        }
    }
    return errors;
}
//# sourceMappingURL=validate.js.map