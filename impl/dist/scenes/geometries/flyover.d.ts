/**
 * OBJ-021: Flyover scene geometry -- aerial/bird's-eye perspective.
 *
 * Spatial arrangement: a large ground plane below the camera
 * (FLOOR rotation), a distant sky backdrop above, and optional
 * landmark planes rising from the ground at varying depths.
 * Camera moves forward for a "flying over terrain" effect where
 * the ground undergoes strong perspective foreshortening and
 * landmarks pass by laterally.
 *
 * The ground plane is the defining spatial element — it provides
 * the primary depth cue through perspective convergence as the
 * camera moves forward. Landmarks add lateral interest and
 * depth layering.
 *
 * Best suited for landscape, environment, and travel themes.
 * Designed primarily for 16:9 landscape orientation where
 * the wide frame emphasizes the panoramic ground coverage.
 */
import type { SceneGeometry } from './types.js';
/**
 * The flyover scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const flyoverGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the flyover geometry.
 * Consumed by OBJ-071 (SKILL.md) and OBJ-053 (prompt template library)
 * to provide LLM authors with flyover-specific image prompting advice.
 *
 * Keys match flyoverGeometry.slots keys exactly.
 */
export declare const flyoverSlotGuidance: Record<string, {
    name: string;
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=flyover.d.ts.map