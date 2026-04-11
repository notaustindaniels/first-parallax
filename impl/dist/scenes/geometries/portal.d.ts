/**
 * OBJ-023: Portal scene geometry — concentric frames/planes at
 * increasing Z-depth, creating a 'looking through layers' effect.
 *
 * Spatial arrangement: a series of concentric frame planes arranged
 * at increasing Z-depth, each one smaller than the last, creating
 * the visual illusion of looking through nested doorways, arches,
 * or windows into a distant scene. The camera pushes forward through
 * the frames, producing dramatic parallax as each layer moves at
 * a different apparent speed due to perspective projection.
 *
 * Frame planes require alpha transparency so the layers behind them
 * are visible. The deepest slot is a backdrop/vista — the focal
 * point visible through all the concentric frames.
 *
 * Good for: transitions, dreamlike sequences, fantasy portals,
 * nested doorways, tunnel entrances, picture-frame compositions,
 * and any scene where the viewer looks through layered openings
 * into a distant vista.
 *
 * Frame count: 3 required frames + 1 optional frame = 4 frame layers.
 * Backdrop: 1 required vista slot at deepest Z.
 * Optional: near_fg foreground element.
 * Total slots: 6 (4 required, 2 optional).
 *
 * Camera default position: [0, 0, 5] (DEFAULT_CAMERA).
 * Frame Z range: -3 (nearest) to -25 (farthest frame).
 * Backdrop Z: -35.
 * Fog: dark atmospheric (#0a0a1e), near=10, far=45.
 */
import type { SceneGeometry } from './types.js';
/**
 * The portal scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const portalGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the portal geometry.
 * Keys match portalGeometry.slots keys exactly.
 */
export declare const portalSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=portal.d.ts.map