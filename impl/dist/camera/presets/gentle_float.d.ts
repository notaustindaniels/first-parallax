/**
 * Gentle float camera path preset for depthkit.
 *
 * Produces very slow, subtle movement across all three axes using
 * incommensurate sinusoidal oscillations. The motion is designed to
 * feel organic and non-repeating within typical scene durations (5–30s).
 *
 * At speed=1.0, the camera drifts within a small spatial envelope:
 *   X: ±0.3 world units
 *   Y: ±0.2 world units
 *   Z: ±0.4 world units (centered on start position)
 *
 * lookAt target drifts with dampened, phase-offset oscillations to
 * create subtle gaze wander rather than a fixed stare point.
 * lookAt drift is independent of both speed and easing parameters.
 *
 * FOV is static at 50°.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * The gentle_float camera path preset.
 *
 * Produces very slow, subtle drift in all three axes. Almost subliminal.
 * Creates a sense of life without drawing attention to camera movement.
 * Good for ambient scenes, close-ups, and any geometry where stillness
 * would feel lifeless.
 */
export declare const gentleFloat: CameraPathPreset;
//# sourceMappingURL=gentle_float.d.ts.map