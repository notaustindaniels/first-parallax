/**
 * Vertical descent, spiral descent, and vertical ascent camera path presets for depthkit.
 *
 * These presets move the camera primarily on the Y-axis for going underground
 * (descent) or surfacing (ascent). Paired with the vertical_shaft geometry (OBJ-208).
 *
 * - vertical_descent: straight drop, looking down
 * - spiral_descent: helical path (XZ circle + Y descent), tracking look mode
 * - vertical_ascent: reverse of descent (Y increases), looking forward then up
 *
 * Isomorphic module -- no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * vertical_descent — Straight vertical drop, looking down.
 *
 * Camera descends from Y=5 to Y=-12 (17 world units at speed=1.0).
 * X and Z remain constant at 0. LookAt is always below the camera
 * (looking straight down). Default easing is ease_in for the
 * "accelerating into the drop" feel.
 */
export declare const verticalDescent: CameraPathPreset;
/**
 * spiral_descent — Helical descent with tracking lookAt.
 *
 * Camera follows a helix: circular path on XZ (radius=2.5, 1 turn)
 * combined with linear Y descent from 5 to -12. LookAt uses tracking
 * mode: transitions smoothly from looking down to looking forward
 * around transitionPoint (0.7).
 */
export declare const spiralDescent: CameraPathPreset;
/**
 * vertical_ascent — Reverse of vertical_descent. Camera rises from underground.
 *
 * Camera ascends from Y=-12 to Y=5 (17 world units at speed=1.0).
 * X and Z remain constant. LookAt transitions from forward (horizontal)
 * to upward as the camera surfaces.
 */
export declare const verticalAscent: CameraPathPreset;
//# sourceMappingURL=vertical_motion.d.ts.map