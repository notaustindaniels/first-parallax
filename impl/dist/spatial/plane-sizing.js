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
import { PLANE_ROTATIONS } from './constants.js';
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
export function computeTexturePlaneSize(textureWidth, textureHeight, slotWidth, slotHeight, mode) {
    if (textureWidth <= 0) {
        throw new RangeError(`textureWidth must be > 0, got ${textureWidth}`);
    }
    if (textureHeight <= 0) {
        throw new RangeError(`textureHeight must be > 0, got ${textureHeight}`);
    }
    if (slotWidth <= 0) {
        throw new RangeError(`slotWidth must be > 0, got ${slotWidth}`);
    }
    if (slotHeight <= 0) {
        throw new RangeError(`slotHeight must be > 0, got ${slotHeight}`);
    }
    const resolvedMode = mode ?? 'contain';
    const textureAR = textureWidth / textureHeight;
    const slotAR = slotWidth / slotHeight;
    const slotArea = slotWidth * slotHeight;
    let w;
    let h;
    switch (resolvedMode) {
        case 'contain': {
            // Fit texture AR within slot bounds (letterbox/pillarbox)
            if (textureAR > slotAR) {
                // Width-limited: width matches slot, height shrinks
                w = slotWidth;
                h = slotWidth / textureAR;
            }
            else {
                // Height-limited: height matches slot, width shrinks
                h = slotHeight;
                w = slotHeight * textureAR;
            }
            break;
        }
        case 'cover': {
            // Texture AR covers slot bounds completely (inverse of contain)
            if (textureAR > slotAR) {
                // Height matches slot, width exceeds
                h = slotHeight;
                w = slotHeight * textureAR;
            }
            else {
                // Width matches slot, height exceeds
                w = slotWidth;
                h = slotWidth / textureAR;
            }
            break;
        }
        case 'stretch': {
            w = slotWidth;
            h = slotHeight;
            break;
        }
    }
    const resultArea = w * h;
    const areaCoverageRatio = resultArea / slotArea;
    return {
        size: [w, h],
        mode: resolvedMode,
        areaCoverageRatio,
    };
}
/**
 * Helper: checks if a rotation approximately matches a target rotation.
 */
function rotationMatches(rotation, target, tolerance = 0.01) {
    return (Math.abs(rotation[0] - target[0]) < tolerance &&
        Math.abs(rotation[1] - target[1]) < tolerance &&
        Math.abs(rotation[2] - target[2]) < tolerance);
}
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
export function suggestTextureSizeMode(slot) {
    // Transparent slots -> contain (preserve subject outline)
    if (slot.transparent === true) {
        return 'contain';
    }
    // FogImmune slots -> cover (sky/backdrop should fill)
    if (slot.fogImmune === true) {
        return 'cover';
    }
    // Rotated planes -> cover (structural planes need full coverage)
    if (rotationMatches(slot.rotation, PLANE_ROTATIONS.FLOOR) ||
        rotationMatches(slot.rotation, PLANE_ROTATIONS.CEILING) ||
        rotationMatches(slot.rotation, PLANE_ROTATIONS.LEFT_WALL) ||
        rotationMatches(slot.rotation, PLANE_ROTATIONS.RIGHT_WALL)) {
        return 'cover';
    }
    // Default facing-camera slot -> cover
    return 'cover';
}
//# sourceMappingURL=plane-sizing.js.map