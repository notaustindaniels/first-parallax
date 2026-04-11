/**
 * OBJ-018: Stage scene geometry — the default geometry for depthkit.
 *
 * Spatial arrangement: a large backdrop plane at deep Z, a floor
 * plane angled down from the camera (FLOOR rotation), and a
 * subject plane at shallow Z. Optional sky, midground, and
 * near_fg planes provide additional depth layering.
 *
 * Classic "subject in front of a background" setup with real
 * perspective on the floor. The floor's perspective foreshortening
 * as the camera pushes forward is the primary 2.5D effect.
 *
 * This is the most commonly used geometry and the basis for
 * SKILL.md examples.
 */
import type { SceneGeometry } from './types.js';
export declare const stageGeometry: SceneGeometry;
//# sourceMappingURL=stage.d.ts.map