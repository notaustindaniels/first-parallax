/**
 * Dolly zoom camera path preset for depthkit.
 *
 * Implements the Hitchcock/Spielberg vertigo effect: simultaneous
 * Z push forward + FOV widen. As the camera moves closer to the
 * subject, the field of view widens to compensate, keeping the
 * subject roughly the same apparent size while dramatically
 * distorting the background perspective. This creates the
 * characteristic "background rushing in/away" feel.
 *
 * At speed=1.0 the camera pushes from z=5 to z=-3 (8 world units)
 * while FOV widens from 35 to 80 degrees. The Z motion and FOV
 * animation share the same eased time parameter, maintaining the
 * dolly zoom ratio regardless of easing or speed settings.
 *
 * The lookAt target is fixed at [0, 0, -15], deep enough that the
 * camera-to-lookAt distance ratio produces the classic dolly zoom
 * effect: background perspective distortion exceeds foreground
 * distortion.
 *
 * FOV is clamped to (1, 179) for safety at extreme speed values.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * dolly_zoom — Simultaneous Z push forward + FOV widen (Hitchcock vertigo effect).
 *
 * Camera pushes from z=5 to z=-3 (8 world units at speed=1.0)
 * while FOV widens from 35 to 80 degrees. The Z motion and FOV
 * animation are driven by the same eased time parameter, maintaining
 * the dolly zoom character at any speed or easing setting.
 *
 * The effect keeps the subject at the lookAt distance roughly the
 * same apparent size while dramatically warping background perspective.
 * Use sparingly for maximum dramatic impact.
 *
 * Use for: dramatic reveals, psychological tension, disorientation.
 * Avoid for: ambient scenes, panoramas, subtle moods.
 */
export declare const dollyZoom: CameraPathPreset;
//# sourceMappingURL=dolly_zoom.d.ts.map