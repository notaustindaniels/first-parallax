/**
 * OBJ-211: Whip pan camera path presets for depthkit.
 *
 * Defines `whip_pan_right`, `whip_pan_left`, and `whip_pan_reveal` —
 * fast lateral rotation of the camera's lookAt target within a scene,
 * creating dramatic swinging/whipping motion. A whip pan in film is
 * when the camera rotates so fast the frame blurs — in 2.5D, this
 * creates dramatic transition moments that can mask scene composition
 * changes.
 *
 * The whip pan is an overlay on a base movement. The camera performs
 * its base movement (e.g., push forward), and at `whipStartT` the
 * lookAt target rapidly rotates by `whipAngle`, then settles into
 * the new orientation.
 *
 * Without the PhysicsCamera wrapper, the evaluate function produces
 * a clean rotation without overshoot — overshoot only comes from
 * the PhysicsCamera wrapper (OBJ-200).
 *
 * Three-phase motion:
 *   Phase 1 (t < whipStartT): Base movement only, lookAt follows
 *     the base direction.
 *   Phase 2 (whipStartT <= t < whipStartT + whipDuration): Rapid
 *     lookAt rotation by whipAngle in the specified direction.
 *   Phase 3 (t >= whipStartT + whipDuration): Camera settles at the
 *     new orientation and continues base movement.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * Configuration for a whip pan camera path.
 */
export interface WhipPanConfig {
    /** Total rotation in radians. Default: Math.PI/2 (90 degrees) */
    whipAngle: number;
    /** Direction of the whip rotation. Default: 'right' */
    whipDirection: 'left' | 'right' | 'up' | 'down';
    /** When in the path timeline the whip begins (0-1). Default: 0.4 */
    whipStartT: number;
    /** Duration of the whip as fraction of total. Default: 0.15 */
    whipDuration: number;
    /** How long to settle after whip. Default: 0.2 */
    settleTime: number;
    /** What the camera does outside the whip. Default: 'push_forward' */
    baseMovement: 'push_forward' | 'static' | 'lateral_track';
}
/**
 * Creates a whip pan camera path preset with the given configuration.
 *
 * This is the primary mechanism for creating custom whip pan variants
 * with different angles, directions, timing, and base movements.
 *
 * @param config - Whip pan configuration.
 * @param name - Preset name.
 * @param description - Human-readable description.
 * @returns A CameraPathPreset implementing the whip pan.
 */
export declare function createWhipPanPreset(config: WhipPanConfig, name: string, description: string): CameraPathPreset;
/**
 * whip_pan_right — 90-degree whip right at t=0.4, on a slow push forward base.
 *
 * The camera pushes forward along Z (like slow_push_forward), then at t=0.4
 * the lookAt target rapidly rotates 90 degrees to the right. The camera
 * settles at the new orientation and continues forward motion.
 *
 * With the PhysicsCamera (drone_whip profile), the camera body overshoots
 * past the 90-degree target and oscillates back, creating dramatic whip
 * motion. Without physics, the rotation is clean and smooth.
 */
export declare const whipPanRight: CameraPathPreset;
/**
 * whip_pan_left — Mirror of whip_pan_right. 90-degree whip left at t=0.4.
 *
 * Identical to whip_pan_right but the lookAt target rotates 90 degrees
 * to the left instead. The base forward push is the same.
 */
export declare const whipPanLeft: CameraPathPreset;
/**
 * whip_pan_reveal — 180-degree whip (half turn) on a static base.
 *
 * The camera stays in place (static base) and performs a 180-degree
 * rotation of the lookAt target, revealing what was behind.
 * Ideal for dramatic reveal moments or transition points.
 */
export declare const whipPanReveal: CameraPathPreset;
//# sourceMappingURL=whip_pan.d.ts.map