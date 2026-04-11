/**
 * OBJ-208: Vertical shaft transition geometry — a vertical column
 * connecting above-ground and below-ground scenes. Features a ground
 * surface with a transparent center hole, four shaft walls showing
 * geological cross-section (soil layers, roots, rocks, bones), a floor
 * at the bottom, and optional embedded objects at various depths.
 *
 * The camera descends vertically through the shaft, transitioning
 * from above-ground (seeing sky and surface) to underground (seeing
 * shaft walls and floor). This is the "going underground" transition.
 *
 * Shaft dimensions:
 *   depth = 15 world units (Y=0 to Y=-15)
 *   width = 6 world units (half_width = 3)
 *   surfaceHoleRadius ~ 2.5 units
 *
 * Walls form a square column: north/south on Z-axis, east/west on X-axis.
 * All walls span the full shaft depth (15 units) and width (6 units).
 *
 * Designed for: underground exploration transitions, archaeological
 * descent sequences, fantasy dungeon entries, vertical reveals.
 */
import type { SceneGeometry } from './types.js';
/**
 * The vertical shaft scene geometry definition.
 *
 * A vertical column with a ground-level surface (with alpha hole),
 * four walls showing geological cross-section, a floor at the bottom,
 * an optional sky plane above, and three optional embedded object slots
 * at various depths along the shaft walls.
 *
 * No displacement, no lighting — clean flat planes with fog for atmosphere.
 */
export declare const verticalShaftGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the vertical shaft geometry.
 * Provides prompt engineering hints and alpha expectations for each slot.
 */
export declare const verticalShaftSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=vertical_shaft.d.ts.map