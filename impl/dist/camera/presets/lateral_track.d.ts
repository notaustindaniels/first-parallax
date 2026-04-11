/**
 * Lateral track camera path presets for depthkit.
 *
 * Defines `lateral_track_left` and `lateral_track_right` — cinematic
 * tracking shots that translate the camera along the X-axis. The camera
 * slides horizontally while looking slightly ahead of its travel direction,
 * creating the classic dolly-track effect where foreground planes move
 * faster than background planes due to perspective projection.
 *
 * Both presets share a common internal helper and differ only in
 * direction (sign of X displacement and lookAt lead).
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * lateral_track_left — Camera tracks left along the X-axis.
 *
 * Camera translates along the NEGATIVE X-axis (right to left in screen
 * space). Starts at X=+3 and ends at X=-3 (6 units total at speed=1.0).
 * lookAt is static at [-1, 0, -10], offset slightly toward the travel
 * direction by lookAtLeadX=1, creating subtle anticipatory framing.
 *
 * Y and Z positions are constant. FOV is constant at 50 degrees.
 * Default easing is ease_in_out (physical dolly feel).
 */
export declare const lateralTrackLeft: CameraPathPreset;
/**
 * lateral_track_right — Camera tracks right along the X-axis.
 *
 * Mirror of lateral_track_left. Camera translates along the POSITIVE
 * X-axis (left to right in screen space). Starts at X=-3 and ends at
 * X=+3 (6 units total at speed=1.0). lookAt is static at [1, 0, -10].
 */
export declare const lateralTrackRight: CameraPathPreset;
//# sourceMappingURL=lateral_track.d.ts.map