/** Regex for valid slot names. Exported for reuse by OBJ-005 and OBJ-010. */
export const SLOT_NAME_PATTERN = /^[a-z][a-z0-9_]*$/;
/**
 * Validates a single slot name against SLOT_NAME_PATTERN.
 * @returns true if the name is valid, false otherwise.
 */
export function isValidSlotName(name) {
    return SLOT_NAME_PATTERN.test(name);
}
// ─── Default Slot Taxonomy ──────────────────────────────────────────────
/**
 * The default depth slot taxonomy from seed Section 4.1.
 */
export const DEFAULT_SLOT_TAXONOMY = {
    sky: {
        name: 'sky',
        position: [0, 0, -50],
        rotation: [0, 0, 0],
        size: [120, 70],
        required: true,
        description: 'Sky, space, distant gradient. Large plane filling the far background.',
        promptGuidance: 'Wide atmospheric scene, no foreground objects, expansive horizon or sky.',
        expectsAlpha: false,
        renderOrder: 0,
    },
    back_wall: {
        name: 'back_wall',
        position: [0, 0, -30],
        rotation: [0, 0, 0],
        size: [70, 40],
        required: false,
        description: 'Distant landscape, city skyline, or environmental backdrop.',
        promptGuidance: 'Environmental backdrop element, atmospheric perspective, slightly hazy.',
        expectsAlpha: false,
        renderOrder: 1,
    },
    midground: {
        name: 'midground',
        position: [0, 0, -15],
        rotation: [0, 0, 0],
        size: [40, 25],
        required: false,
        description: 'Buildings, terrain, environmental props at middle distance.',
        promptGuidance: 'Mid-distance environmental element. May need transparent background if isolated object.',
        expectsAlpha: false,
        renderOrder: 2,
    },
    subject: {
        name: 'subject',
        position: [0, 0, -5],
        rotation: [0, 0, 0],
        size: [12, 12],
        required: true,
        description: 'Primary subject (person, object, animal). Upright plane facing camera.',
        promptGuidance: 'Primary subject, isolated on transparent background, dramatic lighting.',
        expectsAlpha: true,
        renderOrder: 3,
    },
    near_fg: {
        name: 'near_fg',
        position: [0, 0, -1],
        rotation: [0, 0, 0],
        size: [25, 16],
        required: false,
        description: 'Foreground foliage, particles, framing elements. Close to camera.',
        promptGuidance: 'Foreground element, transparent background, may be partially blurred/bokeh.',
        expectsAlpha: true,
        renderOrder: 4,
    },
};
// ─── Validation Helpers ─────────────────────────────────────────────────
function isFiniteNumber(v) {
    return typeof v === 'number' && Number.isFinite(v);
}
function validateOverride(slotName, override, errors) {
    // Validate position
    if (override.position !== undefined) {
        for (let i = 0; i < 3; i++) {
            if (!isFiniteNumber(override.position[i])) {
                errors.push(`Slot '${slotName}': position component [${i}] must be a finite number, got ${override.position[i]}`);
            }
        }
    }
    // Validate rotation
    if (override.rotation !== undefined) {
        for (let i = 0; i < 3; i++) {
            if (!isFiniteNumber(override.rotation[i])) {
                errors.push(`Slot '${slotName}': rotation component [${i}] must be a finite number, got ${override.rotation[i]}`);
            }
        }
    }
    // Validate size
    if (override.size !== undefined) {
        for (let i = 0; i < 2; i++) {
            if (!isFiniteNumber(override.size[i]) || override.size[i] <= 0) {
                errors.push(`Slot '${slotName}': size component [${i}] must be a positive finite number, got ${override.size[i]}`);
            }
        }
    }
    // Validate opacity
    if (override.opacity !== undefined) {
        if (!isFiniteNumber(override.opacity) || override.opacity < 0.0 || override.opacity > 1.0) {
            errors.push(`Slot '${slotName}': opacity must be a finite number in [0.0, 1.0], got ${override.opacity}`);
        }
    }
}
// ─── validatePlaneSlots ─────────────────────────────────────────────────
/**
 * Validates that a manifest scene's plane keys match its geometry's
 * slot declarations and that any overrides are within safe ranges.
 */
export function validatePlaneSlots(planes, slots, geometryName) {
    const missingRequiredErrors = [];
    const formatErrors = [];
    const unknownKeyErrors = [];
    const overrideErrors = [];
    const warnings = [];
    const slotNames = Object.keys(slots).sort();
    const planeKeys = Object.keys(planes).sort();
    // Track keys that fail format check so we don't also report as unknown
    const formatFailedKeys = new Set();
    // 1. Check all plane keys for valid format
    for (const key of planeKeys) {
        if (!isValidSlotName(key)) {
            formatErrors.push(`Plane key '${key}' does not match the required slot name pattern (${SLOT_NAME_PATTERN.source})`);
            formatFailedKeys.add(key);
        }
    }
    // 2. Check for missing required slots
    for (const slotName of slotNames) {
        const slot = slots[slotName];
        if (slot.required && !(slotName in planes)) {
            missingRequiredErrors.push(`Geometry '${geometryName}' requires slot '${slotName}' but it was not provided`);
        }
    }
    // 3. Check for unknown keys (only those that passed format check)
    const validSlotNamesList = slotNames.join(', ');
    for (const key of planeKeys) {
        if (formatFailedKeys.has(key))
            continue;
        if (!(key in slots)) {
            unknownKeyErrors.push(`Plane '${key}' is not a valid slot for geometry '${geometryName}'. Valid slots: ${validSlotNamesList}`);
        }
    }
    // 4. Validate overrides for known slots (sorted alphabetically by slot name)
    const knownPlaneKeys = planeKeys
        .filter((k) => !formatFailedKeys.has(k) && k in slots)
        .sort();
    for (const key of knownPlaneKeys) {
        const override = planes[key];
        if (override !== undefined && Object.keys(override).length > 0) {
            validateOverride(key, override, overrideErrors);
        }
    }
    // 5. Warnings for missing optional slots
    for (const slotName of slotNames) {
        const slot = slots[slotName];
        if (!slot.required && !(slotName in planes)) {
            warnings.push(`Optional slot '${slotName}' not provided for geometry '${geometryName}'. It will be empty.`);
        }
    }
    const allErrors = [
        ...missingRequiredErrors,
        ...formatErrors,
        ...unknownKeyErrors,
        ...overrideErrors,
    ];
    return {
        valid: allErrors.length === 0,
        errors: allErrors,
        warnings,
    };
}
// ─── resolveSlotTransform ───────────────────────────────────────────────
/**
 * Resolves a manifest plane's effective spatial transform by
 * merging the geometry's default slot values with any overrides.
 */
export function resolveSlotTransform(slot, override) {
    if (!override || Object.keys(override).length === 0) {
        return {
            position: slot.position,
            rotation: slot.rotation,
            size: slot.size,
            opacity: 1.0,
            renderOrder: slot.renderOrder,
        };
    }
    return {
        position: override.position !== undefined ? override.position : slot.position,
        rotation: override.rotation !== undefined ? override.rotation : slot.rotation,
        size: override.size !== undefined ? override.size : slot.size,
        opacity: override.opacity !== undefined ? override.opacity : 1.0,
        renderOrder: slot.renderOrder,
    };
}
//# sourceMappingURL=depth-model.js.map