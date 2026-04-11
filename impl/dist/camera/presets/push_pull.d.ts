/**
 * Push/pull camera path presets for depthkit.
 *
 * Defines `slow_push_forward` and `slow_pull_back` — the defining 2.5D
 * camera motions. `slow_push_forward` moves the camera from z=5 toward
 * z=-3 along the Z axis, creating the "moving into the scene" effect
 * where WebGL's perspective projection naturally produces foreshortening,
 * vanishing points, and depth separation. `slow_pull_back` is the
 * mathematical mirror: same trajectory reversed.
 *
 * Both presets share a common internal helper (D5) and differ only in
 * which end of the trajectory maps to t=0 vs t=1.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * slow_push_forward — Camera pushes forward along the Z axis into the scene.
 *
 * Camera moves from z=5 toward z=-3 (8 world units at speed=1.0).
 * lookAt is fixed at [0, 0, -30], deep in the scene.
 * FOV is static at 50 degrees.
 *
 * This is the defining 2.5D motion. As the camera pushes forward,
 * planes at different Z-depths undergo differential perspective
 * shift — near planes grow faster, far planes grow slower —
 * producing the parallax depth illusion natively via WebGL's
 * perspective projection matrix.
 *
 * The default easing is ease_in_out, producing a cinematic feel
 * where the camera gently accelerates, sustains, and gently
 * decelerates. Linear easing feels robotic; ease_in_out feels
 * like a dolly on a track.
 */
export declare const slowPushForward: CameraPathPreset;
/**
 * slow_pull_back — Mathematical mirror of slow_push_forward.
 *
 * Camera starts at z=-3 and retreats to z=5.
 * lookAt remains fixed at [0, 0, -30].
 * FOV is static at 50 degrees.
 *
 * Creates a "scene reveal" — the viewer begins close to the
 * subject/environment and gradually pulls back to reveal the
 * full spatial arrangement. Effective for opening shots and
 * establishing context after a close-up.
 */
export declare const slowPullBack: CameraPathPreset;
/**
 * Configuration for a custom push-forward preset variant.
 *
 * Supports `startPosition` to override the default start point.
 * This enables composite camera paths to chain a push segment
 * starting from the endpoint of a previous segment (e.g., an orbit)
 * rather than always starting from [0, 0, 5].
 */
export interface PushForwardConfig {
    /** Override start position [x, y, z]. Default: [0, 0, BASE_Z] */
    startPosition?: [number, number, number];
    /** Speed multiplier. Default: 1.0 */
    speed?: number;
}
/**
 * Creates a custom slow_push_forward preset variant.
 *
 * When `startPosition` is provided, the camera pushes forward (negative Z)
 * from that position instead of the default [0, 0, 5]. The displacement
 * magnitude and direction remain the same (−Z, 8 world units × speed).
 *
 * Used by CompositePath's factory system to configure per-segment overrides
 * via pathConfig. Without a startPosition, this produces the same result
 * as the default slowPushForward preset.
 *
 * @param config - Optional configuration overrides.
 * @param name - Optional preset name override. Defaults to 'slow_push_forward'.
 * @returns A CameraPathPreset that traces a forward push from the configured start.
 */
export declare function createPushForwardPreset(config?: Partial<PushForwardConfig> & Record<string, any>, name?: string): CameraPathPreset;
//# sourceMappingURL=push_pull.d.ts.map