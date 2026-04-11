import type { TextureMetadata, TextureSlotWarning } from './texture-types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';
/**
 * Checks loaded texture metadata against a geometry's slot expectations
 * and returns warnings for mismatches.
 *
 * Warnings are generated for:
 * 1. A slot has `transparent: true` but the loaded texture has `hasAlpha: false`.
 *    Severity: 'warning'.
 *
 * 2. A slot has `transparent: false` (or undefined) but the loaded texture has
 *    `hasAlpha: true`. Severity: 'info'.
 *
 * Slots not present in slotToTextureId are skipped (optional slots without textures).
 * Texture IDs in slotToTextureId not found in textureMetadata are skipped.
 *
 * @param textureMetadata - Record mapping texture ID -> TextureMetadata.
 * @param geometry - The SceneGeometry definition with slot expectations.
 * @param slotToTextureId - Record mapping slot name -> texture ID.
 * @returns Array of TextureSlotWarning. Empty if no mismatches.
 */
export declare function checkTextureSlotCompatibility(textureMetadata: Record<string, TextureMetadata>, geometry: SceneGeometry, slotToTextureId: Record<string, string>): TextureSlotWarning[];
//# sourceMappingURL=texture-warnings.d.ts.map