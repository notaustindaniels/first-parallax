/**
 * OBJ-019: Tunnel scene geometry -- a corridor with floor, ceiling,
 * and walls receding to a vanishing point.
 *
 * Spatial arrangement: floor (rotation [-PI/2,0,0]), ceiling
 * (rotation [PI/2,0,0]), left wall (rotation [0,PI/2,0]), right wall
 * (rotation [0,-PI/2,0]), and end wall at deep Z. Camera pushes
 * forward on Z-axis; walls undergo real perspective distortion
 * converging toward the vanishing point.
 *
 * The signature 2.5D effect -- walls receding to a vanishing point.
 * Best for: corridors, hallways, underwater passages, cave systems,
 * sci-fi tunnels, forest paths, and any scene where the viewer
 * moves through an enclosed space.
 *
 * Cross-section: 8 units wide x 6 units tall.
 * Corridor depth: 50 units (Z=+5 to Z=-45).
 * Fog: black, near=15, far=50.
 */
import type { SceneGeometry } from './types.js';
/**
 * The tunnel scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const tunnelGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the tunnel geometry.
 * Consumed by OBJ-051 (SKILL.md) and OBJ-053 (prompt template library)
 * to provide LLM authors with tunnel-specific image prompting advice.
 *
 * Keys match tunnelGeometry.slots keys exactly.
 */
export declare const tunnelSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=tunnel.d.ts.map