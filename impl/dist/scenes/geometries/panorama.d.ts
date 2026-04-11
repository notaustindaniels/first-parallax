/**
 * OBJ-024: Panorama scene geometry — a very wide backdrop plane
 * for panoramic environments. Camera rotates (pans) rather than
 * translates, sweeping across a vast, immersive landscape.
 *
 * Spatial arrangement: a single ultra-wide backdrop plane positioned
 * at moderate depth, extending far beyond the viewport horizontally
 * to allow the camera to pan across it. The panorama is "pure
 * environment" — no foreground subject or near_fg elements. Optional
 * sky and ground slots provide vertical spatial context.
 *
 * The defining characteristic of the panorama geometry is that the
 * camera rotates in place (or nearly so) rather than translating
 * through the scene. This creates the classic panoramic sweep effect
 * seen in nature documentaries and establishing shots, where the
 * viewer's gaze sweeps across a wide landscape, cityscape, or
 * atmospheric vista.
 *
 * Good for: establishing shots, scenic vistas, ambient mood pieces,
 * nature documentaries, landscape reveals, skyline pans, and any
 * scene showcasing a wide environment without a specific subject.
 *
 * Slot count: 1 required (backdrop) + 2 optional (sky, ground) = 3 total.
 *
 * Camera default position: [0, 0, 5] (DEFAULT_CAMERA).
 * Backdrop Z: -25 (distance 30 from camera).
 * Fog: subtle atmospheric (#1a1a2e), near=15, far=50.
 */
import type { SceneGeometry } from './types.js';
/**
 * The panorama scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const panoramaGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the panorama geometry.
 * Keys match panoramaGeometry.slots keys exactly.
 */
export declare const panoramaSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=panorama.d.ts.map