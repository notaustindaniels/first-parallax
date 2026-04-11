// src/engine/texture-warnings.ts
// OBJ-015 — Node-side warning utility for texture/slot compatibility checking.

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
export function checkTextureSlotCompatibility(
  textureMetadata: Record<string, TextureMetadata>,
  geometry: SceneGeometry,
  slotToTextureId: Record<string, string>
): TextureSlotWarning[] {
  const warnings: TextureSlotWarning[] = [];

  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    // Skip slots not in slotToTextureId
    const textureId = slotToTextureId[slotName];
    if (textureId === undefined) {
      continue;
    }

    // Skip texture IDs not in metadata record
    const meta = textureMetadata[textureId];
    if (!meta) {
      continue;
    }

    const slotExpectsTransparency = slot.transparent === true;
    const textureHasAlpha = meta.hasAlpha;

    if (slotExpectsTransparency && !textureHasAlpha) {
      // Slot expects transparency but texture has no alpha
      warnings.push({
        textureId,
        slotName,
        geometryName: geometry.name,
        severity: 'warning',
        message:
          `Texture '${textureId}' for slot '${slotName}' in geometry '${geometry.name}' has no alpha ` +
          `channel, but this slot expects transparency. The image will appear as a ` +
          `hard-edged rectangle. Consider using an image with a transparent background ` +
          `or applying background removal before rendering.`,
      });
    } else if (!slotExpectsTransparency && textureHasAlpha) {
      // Slot does not expect transparency but texture has alpha
      warnings.push({
        textureId,
        slotName,
        geometryName: geometry.name,
        severity: 'info',
        message:
          `Texture '${textureId}' for slot '${slotName}' in geometry '${geometry.name}' has an alpha ` +
          `channel, but this slot does not use transparency. Alpha will be ignored.`,
      });
    }
    // If both match (both true or both false/undefined), no warning.
  }

  return warnings;
}
