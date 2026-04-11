/**
 * OBJ-040: Texture-to-plane auto-sizing system for depthkit.
 *
 * Provides three sizing modes (contain, cover, stretch) for reconciling
 * a texture's aspect ratio with a slot's defined size bounds, and a
 * heuristic function for suggesting the appropriate mode based on slot
 * metadata.
 *
 * Pure math module — isomorphic, no Three.js or platform-specific APIs.
 *
 * @module
 */
import type { PlaneSlot } from '../scenes/geometries/types.js';
/**
 * Determines how a texture's aspect ratio is reconciled with a
 * slot's defined size bounding box.
 */
export type TextureSizeMode = 'contain' | 'cover' | 'stretch';
/**
 * Result of computing a texture-adjusted plane size.
 */
export interface TexturePlaneSizeResult {
    /** Final plane dimensions in world units [width, height]. */
    size: readonly [number, number];
    /** The mode that was applied. */
    mode: TextureSizeMode;
    /**
     * Ratio of the slot's area that the final plane covers.
     * - contain: <= 1.0 (plane fits inside slot bounds)
     * - cover: >= 1.0 (plane covers all of slot bounds)
     * - stretch: exactly 1.0 (plane matches slot exactly)
     */
    areaCoverageRatio: number;
}
/**
 * Computes the plane dimensions after adjusting for a texture's
 * aspect ratio, given the slot's size bounds and a sizing mode.
 *
 * @param textureWidth - Texture width in pixels. Must be > 0.
 * @param textureHeight - Texture height in pixels. Must be > 0.
 * @param slotWidth - Slot's defined width in world units. Must be > 0.
 * @param slotHeight - Slot's defined height in world units. Must be > 0.
 * @param mode - Sizing mode. Defaults to 'contain'.
 * @returns TexturePlaneSizeResult with final size and metadata.
 * @throws RangeError if any dimension is <= 0.
 */
export declare function computeTexturePlaneSize(textureWidth: number, textureHeight: number, slotWidth: number, slotHeight: number, mode?: TextureSizeMode): TexturePlaneSizeResult;
/**
 * Suggests the appropriate TextureSizeMode for a given slot based on
 * its role in the geometry.
 *
 * Heuristic:
 * - Slots with transparent: true -> 'contain' (preserve subject outline)
 * - Slots with fogImmune: true -> 'cover' (sky/backdrop should fill)
 * - Slots whose rotation matches FLOOR, CEILING, LEFT_WALL, or RIGHT_WALL
 *   -> 'cover' (structural planes need full coverage)
 * - All other facing-camera slots -> 'cover' (backgrounds should fill)
 *
 * @param slot - The PlaneSlot to analyze.
 * @returns The suggested TextureSizeMode.
 */
export declare function suggestTextureSizeMode(slot: PlaneSlot): TextureSizeMode;
//# sourceMappingURL=plane-sizing.d.ts.map