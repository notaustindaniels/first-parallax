import type { Vec3, EulerRotation, Size2D } from './types.js';

// ─── Slot Name Validation ───────────────────────────────────────────────

/**
 * Slot names must match: lowercase alpha start, then lowercase
 * alphanumeric or underscores.
 * Pattern: /^[a-z][a-z0-9_]*$/
 */
export type SlotName = string;

/** Regex for valid slot names. Exported for reuse by OBJ-005 and OBJ-010. */
export const SLOT_NAME_PATTERN: RegExp = /^[a-z][a-z0-9_]*$/;

/**
 * Validates a single slot name against SLOT_NAME_PATTERN.
 * @returns true if the name is valid, false otherwise.
 */
export function isValidSlotName(name: string): name is SlotName {
  return SLOT_NAME_PATTERN.test(name);
}

// ─── DepthSlot ──────────────────────────────────────────────────────────

/**
 * A single depth slot definition: the spatial contract for one named
 * plane position within a scene geometry.
 */
export interface DepthSlot {
  /** Slot name. Must match SLOT_NAME_PATTERN. */
  readonly name: SlotName;

  /** Default position in world space [x, y, z]. */
  readonly position: Vec3;

  /** Default rotation in radians [rx, ry, rz]. */
  readonly rotation: EulerRotation;

  /** Default plane size in world units [width, height]. */
  readonly size: Size2D;

  /** Whether this slot must be filled in the manifest. */
  readonly required: boolean;

  /**
   * Human-readable description for SKILL.md and error messages.
   */
  readonly description: string;

  /**
   * Suggested image generation prompt guidance for this slot type.
   */
  readonly promptGuidance: string;

  /**
   * Whether images in this slot typically need alpha transparency.
   */
  readonly expectsAlpha: boolean;

  /**
   * Render order hint. Lower values render first (farther back).
   */
  readonly renderOrder: number;
}

/**
 * The complete slot set for a scene geometry.
 */
export type SlotSet = Readonly<Record<SlotName, DepthSlot>>;

// ─── Default Slot Taxonomy ──────────────────────────────────────────────

/**
 * The default depth slot taxonomy from seed Section 4.1.
 */
export const DEFAULT_SLOT_TAXONOMY: SlotSet = {
  sky: {
    name: 'sky',
    position: [0, 0, -50] as Vec3,
    rotation: [0, 0, 0] as EulerRotation,
    size: [120, 70] as Size2D,
    required: true,
    description: 'Sky, space, distant gradient. Large plane filling the far background.',
    promptGuidance: 'Wide atmospheric scene, no foreground objects, expansive horizon or sky.',
    expectsAlpha: false,
    renderOrder: 0,
  },
  back_wall: {
    name: 'back_wall',
    position: [0, 0, -30] as Vec3,
    rotation: [0, 0, 0] as EulerRotation,
    size: [70, 40] as Size2D,
    required: false,
    description: 'Distant landscape, city skyline, or environmental backdrop.',
    promptGuidance: 'Environmental backdrop element, atmospheric perspective, slightly hazy.',
    expectsAlpha: false,
    renderOrder: 1,
  },
  midground: {
    name: 'midground',
    position: [0, 0, -15] as Vec3,
    rotation: [0, 0, 0] as EulerRotation,
    size: [40, 25] as Size2D,
    required: false,
    description: 'Buildings, terrain, environmental props at middle distance.',
    promptGuidance: 'Mid-distance environmental element. May need transparent background if isolated object.',
    expectsAlpha: false,
    renderOrder: 2,
  },
  subject: {
    name: 'subject',
    position: [0, 0, -5] as Vec3,
    rotation: [0, 0, 0] as EulerRotation,
    size: [12, 12] as Size2D,
    required: true,
    description: 'Primary subject (person, object, animal). Upright plane facing camera.',
    promptGuidance: 'Primary subject, isolated on transparent background, dramatic lighting.',
    expectsAlpha: true,
    renderOrder: 3,
  },
  near_fg: {
    name: 'near_fg',
    position: [0, 0, -1] as Vec3,
    rotation: [0, 0, 0] as EulerRotation,
    size: [25, 16] as Size2D,
    required: false,
    description: 'Foreground foliage, particles, framing elements. Close to camera.',
    promptGuidance: 'Foreground element, transparent background, may be partially blurred/bokeh.',
    expectsAlpha: true,
    renderOrder: 4,
  },
} as const;

// ─── PlaneOverride ──────────────────────────────────────────────────────

/**
 * Per-plane spatial override that a manifest author can specify
 * to adjust a slot's default position/rotation/size.
 */
export interface PlaneOverride {
  /** Override position [x, y, z] in world units. */
  readonly position?: Vec3;

  /** Override rotation [rx, ry, rz] in radians. */
  readonly rotation?: EulerRotation;

  /** Override size [width, height] in world units. */
  readonly size?: Size2D;

  /**
   * Override opacity [0.0-1.0]. Default: 1.0.
   */
  readonly opacity?: number;
}

// ─── ResolvedSlot ───────────────────────────────────────────────────────

/**
 * The fully resolved spatial state of a plane, after merging
 * geometry defaults with manifest overrides.
 */
export interface ResolvedSlot {
  readonly position: Vec3;
  readonly rotation: EulerRotation;
  readonly size: Size2D;
  readonly opacity: number;
  readonly renderOrder: number;
}

// ─── SlotValidationResult ───────────────────────────────────────────────

/**
 * Result of validating manifest plane keys and overrides against
 * a geometry's slot set.
 */
export interface SlotValidationResult {
  /** True if validation passed with no errors. */
  readonly valid: boolean;

  /** Error messages (empty if valid). */
  readonly errors: readonly string[];

  /** Warning messages (non-fatal issues). */
  readonly warnings: readonly string[];
}

// ─── Validation Helpers ─────────────────────────────────────────────────

function isFiniteNumber(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v);
}

function validateOverride(
  slotName: string,
  override: PlaneOverride,
  errors: string[]
): void {
  // Validate position
  if (override.position !== undefined) {
    for (let i = 0; i < 3; i++) {
      if (!isFiniteNumber(override.position[i])) {
        errors.push(
          `Slot '${slotName}': position component [${i}] must be a finite number, got ${override.position[i]}`
        );
      }
    }
  }

  // Validate rotation
  if (override.rotation !== undefined) {
    for (let i = 0; i < 3; i++) {
      if (!isFiniteNumber(override.rotation[i])) {
        errors.push(
          `Slot '${slotName}': rotation component [${i}] must be a finite number, got ${override.rotation[i]}`
        );
      }
    }
  }

  // Validate size
  if (override.size !== undefined) {
    for (let i = 0; i < 2; i++) {
      if (!isFiniteNumber(override.size[i]) || override.size[i] <= 0) {
        errors.push(
          `Slot '${slotName}': size component [${i}] must be a positive finite number, got ${override.size[i]}`
        );
      }
    }
  }

  // Validate opacity
  if (override.opacity !== undefined) {
    if (!isFiniteNumber(override.opacity) || override.opacity < 0.0 || override.opacity > 1.0) {
      errors.push(
        `Slot '${slotName}': opacity must be a finite number in [0.0, 1.0], got ${override.opacity}`
      );
    }
  }
}

// ─── validatePlaneSlots ─────────────────────────────────────────────────

/**
 * Validates that a manifest scene's plane keys match its geometry's
 * slot declarations and that any overrides are within safe ranges.
 */
export function validatePlaneSlots(
  planes: Readonly<Record<string, PlaneOverride | undefined>>,
  slots: SlotSet,
  geometryName: string
): SlotValidationResult {
  const missingRequiredErrors: string[] = [];
  const formatErrors: string[] = [];
  const unknownKeyErrors: string[] = [];
  const overrideErrors: string[] = [];
  const warnings: string[] = [];

  const slotNames = Object.keys(slots).sort();
  const planeKeys = Object.keys(planes).sort();

  // Track keys that fail format check so we don't also report as unknown
  const formatFailedKeys = new Set<string>();

  // 1. Check all plane keys for valid format
  for (const key of planeKeys) {
    if (!isValidSlotName(key)) {
      formatErrors.push(
        `Plane key '${key}' does not match the required slot name pattern (${SLOT_NAME_PATTERN.source})`
      );
      formatFailedKeys.add(key);
    }
  }

  // 2. Check for missing required slots
  for (const slotName of slotNames) {
    const slot = slots[slotName];
    if (slot.required && !(slotName in planes)) {
      missingRequiredErrors.push(
        `Geometry '${geometryName}' requires slot '${slotName}' but it was not provided`
      );
    }
  }

  // 3. Check for unknown keys (only those that passed format check)
  const validSlotNamesList = slotNames.join(', ');
  for (const key of planeKeys) {
    if (formatFailedKeys.has(key)) continue;
    if (!(key in slots)) {
      unknownKeyErrors.push(
        `Plane '${key}' is not a valid slot for geometry '${geometryName}'. Valid slots: ${validSlotNamesList}`
      );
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
      warnings.push(
        `Optional slot '${slotName}' not provided for geometry '${geometryName}'. It will be empty.`
      );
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
export function resolveSlotTransform(
  slot: DepthSlot,
  override?: PlaneOverride
): ResolvedSlot {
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
