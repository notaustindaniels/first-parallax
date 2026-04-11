/**
 * OBJ-207: Underground/cavern scene geometry — an irregular
 * underground space with displaced surfaces creating organic,
 * rough cave walls, stalactite-studded ceiling, and rubble floor.
 *
 * Uses simplex noise FBM vertex displacement on high-poly PlaneGeometry
 * to create natural, non-flat surfaces. Inspired by the terrain.html
 * displacement model. Each surface gets a unique noise seed so no two
 * surfaces share the same displacement pattern.
 *
 * Different from tunnel: the cavern is wider, taller, more irregular.
 * Walls are angled slightly inward and displaced for organic rock feel.
 * Inner wall layers at different depths provide parallax layering.
 *
 * Designed for: fantasy dungeons, archaeological sites, caves,
 * underground exploration, and subterranean environments.
 *
 * Cross-section: ~12 units wide x 6.5 units tall.
 * Cavern depth: ~50 units (Z=+5 to Z=-45).
 * Fog: deep near-black (#0a0a0f), near=5, far=35.
 */
import type { SceneGeometry } from './types.js';
/**
 * The cavern scene geometry definition.
 *
 * All structural surfaces (ceiling, floor, walls) use vertex displacement
 * via displacementConfig. The light_crack and subject slots remain flat
 * (they are small overlay planes, not structural surfaces).
 */
export declare const cavernGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the cavern geometry.
 */
export declare const cavernSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=cavern.d.ts.map