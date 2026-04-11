/**
 * OBJ-204: Spherical sky dome scene geometry -- a hemisphere of
 * THREE.SphereGeometry with interior-facing texture (THREE.BackSide)
 * providing overhead sky coverage for any ground-level geometry.
 *
 * Spatial arrangement: an upper hemisphere (thetaStart=0, thetaLength=PI/2)
 * centered at the origin, with the camera inside. The dome covers the
 * full upper hemisphere from zenith (north pole) to horizon (equator),
 * preventing void/black when the camera tilts upward.
 *
 * Complements the cylindrical backdrop (OBJ-203) -- together they create
 * a fully enclosed environment for continuous camera movement. The sky
 * dome radius (50) is larger than the cylindrical backdrop radius (25),
 * so the dome encloses the cylinder without clipping.
 *
 * Three.js SphereGeometry uses equirectangular UV mapping natively,
 * satisfying acceptance criterion 6 (no polar distortion).
 *
 * Good for: sky coverage, space/nebula backgrounds, cloud domes,
 * atmospheric gradients, and preventing void on upward camera tilts.
 */
import type { SceneGeometry } from './types.js';
/**
 * The spherical sky dome scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const skyDomeGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the sky dome geometry.
 * Consumed by SKILL.md and prompt template library to provide LLM authors
 * with sky-dome-specific image prompting advice.
 *
 * Keys match skyDomeGeometry.slots keys exactly.
 */
export declare const skyDomeSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=sky_dome.d.ts.map