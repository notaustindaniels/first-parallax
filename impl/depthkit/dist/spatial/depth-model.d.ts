import type { Vec3, EulerRotation, Size2D } from './types.js';
/**
 * Slot names must match: lowercase alpha start, then lowercase
 * alphanumeric or underscores.
 * Pattern: /^[a-z][a-z0-9_]*$/
 */
export type SlotName = string;
/** Regex for valid slot names. Exported for reuse by OBJ-005 and OBJ-010. */
export declare const SLOT_NAME_PATTERN: RegExp;
/**
 * Validates a single slot name against SLOT_NAME_PATTERN.
 * @returns true if the name is valid, false otherwise.
 */
export declare function isValidSlotName(name: string): name is SlotName;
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
/**
 * The default depth slot taxonomy from seed Section 4.1.
 */
export declare const DEFAULT_SLOT_TAXONOMY: SlotSet;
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
/**
 * Validates that a manifest scene's plane keys match its geometry's
 * slot declarations and that any overrides are within safe ranges.
 */
export declare function validatePlaneSlots(planes: Readonly<Record<string, PlaneOverride | undefined>>, slots: SlotSet, geometryName: string): SlotValidationResult;
/**
 * Resolves a manifest plane's effective spatial transform by
 * merging the geometry's default slot values with any overrides.
 */
export declare function resolveSlotTransform(slot: DepthSlot, override?: PlaneOverride): ResolvedSlot;
//# sourceMappingURL=depth-model.d.ts.map