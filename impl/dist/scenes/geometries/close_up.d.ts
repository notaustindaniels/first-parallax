/**
 * OBJ-025: Close-up scene geometry — subject fills most of the view
 * at shallow Z depth. Minimal background visible. Very subtle
 * camera motion (slight drift or breathing zoom via FOV animation).
 *
 * Spatial arrangement: a backdrop plane at moderate depth (closer
 * than other geometries' backdrops to keep it visible behind the
 * tightly-framed subject), a large subject plane at very shallow Z
 * that dominates the view, and an optional accent plane for subtle
 * foreground atmosphere.
 *
 * This is the simplest geometry by slot count (3 slots, 2 required)
 * and is designed for emphasis moments, character portraits, detail
 * shots, and emotional beats. Camera motion should be felt, not
 * noticed — gentle_float is the default camera.
 */
import type { SceneGeometry } from './types.js';
export declare const closeUpGeometry: SceneGeometry;
//# sourceMappingURL=close_up.d.ts.map