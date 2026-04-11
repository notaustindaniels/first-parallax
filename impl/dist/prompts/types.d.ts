/**
 * OBJ-051: Image Generation Strategy — Prompt Engineering Types
 *
 * Core type definitions for the slot prompt guidance system.
 * Zero runtime dependencies — types only.
 */
/**
 * Perspective orientation of the generated image.
 * Controls prompt engineering to match how the plane is
 * rotated in 3D space.
 *
 * - 'frontal': Image viewed straight-on (camera-facing planes).
 * - 'top_down': Image viewed from above, mapped onto a floor plane.
 * - 'bottom_up': Image viewed from below, mapped onto a ceiling plane.
 * - 'side': Image viewed from the side, mapped onto a wall plane.
 */
export type PerspectiveOrientation = 'frontal' | 'top_down' | 'bottom_up' | 'side';
/**
 * Canonical slot categories for the semantic cache.
 * Maps to the AssetLibrary.slot_type column (OBJ-053).
 *
 * Multiple geometry-specific slot names may map to the same
 * category, enabling cross-geometry cache reuse.
 */
export type SlotCacheCategory = 'sky' | 'backdrop' | 'floor' | 'ceiling' | 'wall' | 'midground' | 'subject' | 'foreground' | 'landmark';
/**
 * Structured prompt guidance for a single slot within a geometry.
 */
export interface SlotPromptGuidance {
    readonly slotName: string;
    readonly geometryName: string;
    readonly perspective: PerspectiveOrientation;
    readonly requiresAlpha: boolean;
    readonly alphaSuffix: string;
    readonly contentDescription: string;
    readonly promptTemplate: string;
    readonly themeUsageNote: string;
    readonly perspectiveNotes: string;
    readonly examplePrompts: readonly string[];
    readonly avoidList: readonly string[];
    readonly cacheCategory: SlotCacheCategory;
}
//# sourceMappingURL=types.d.ts.map