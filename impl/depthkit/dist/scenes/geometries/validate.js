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
    if (slotKeys.length > 0) {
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