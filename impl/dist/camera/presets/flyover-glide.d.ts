/**
 * Flyover glide camera path preset for depthkit.
 *
 * Bird's-eye aerial glide — camera moves forward along the Z-axis
 * at elevated Y (Y_CAMERA = 8), looking slightly downward at the
 * ground plane (Y_LOOK = -2). The lookAt target co-moves with the
 * camera on Z, maintaining a constant LOOK_AHEAD offset of 15 units,
 * producing a steady ~33.7 degree downward viewing angle throughout.
 *
 * FOV is static at 50 degrees — the aerial feel comes from elevation
 * and forward motion, not lens distortion.
 *
 * Compatible only with the 'flyover' geometry.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * flyover_glide — Bird's-eye aerial glide. Camera moves forward
 * at elevated Y, looking down at the ground plane. Smooth, expansive
 * feel suited to landscapes, cityscapes, and environmental establishing shots.
 *
 * The camera maintains a constant viewing angle of approximately
 * 33.7 degrees below horizontal (atan2(10, 15)) throughout the flight.
 * Speed scales Z displacement only — elevation and viewing angle
 * are fixed properties of the vantage point.
 *
 * Default easing is ease_in_out for a natural "takeoff cruise landing"
 * rhythm.
 */
export declare const flyoverGlide: CameraPathPreset;
//# sourceMappingURL=flyover-glide.d.ts.map