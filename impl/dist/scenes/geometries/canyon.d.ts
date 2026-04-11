/**
 * OBJ-020: Canyon scene geometry -- tall wall planes on left and right,
 * floor plane, open sky above.
 *
 * Spatial arrangement: two tall, deep wall planes forming a narrow
 * corridor, a floor extending into depth, an open sky visible above,
 * and an optional end wall providing a visual terminus. An optional
 * subject slot places a focal element within the canyon.
 *
 * The canyon's defining spatial distinction from a tunnel is the open
 * sky above (no ceiling). Walls are tall (18 units) relative to the
 * narrow gap (8 units), creating dramatic vertical emphasis.
 *
 * Cross-section: 8 units wide x 18 units tall walls.
 * Canyon depth: 56 units (Z=+8 to Z=-48).
 * Fog: dark blue-gray #1a1a2e, near=15, far=48.
 */
import type { SceneGeometry } from './types.js';
/**
 * The canyon scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const canyonGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the canyon geometry.
 * Consumed by OBJ-051 (SKILL.md) and OBJ-053 (prompt template library)
 * to provide LLM authors with canyon-specific image prompting advice.
 *
 * Keys match canyonGeometry.slots keys exactly.
 */
export declare const canyonSlotGuidance: Record<string, {
    name: string;
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=canyon.d.ts.map