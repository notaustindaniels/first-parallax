/**
 * Tunnel push forward camera path preset for depthkit.
 *
 * Deep Z-axis push through a tunnel corridor, from z=5 to z=-20
 * (25 world units at speed=1.0). The camera pushes deep into the
 * tunnel where walls, floor, and ceiling undergo dramatic perspective
 * distortion — converging toward the end wall at z=-45.
 *
 * Includes a subtle Y-axis rise (from y=-0.3 to y=0) to simulate
 * a slightly grounded starting perspective that levels out.
 *
 * Default easing is ease_in_out_cubic for a heavier, cinematic feel.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * tunnel_push_forward — Camera pushes deep into Z-space along
 * the tunnel corridor, from z=5 to z=-20 (25 world units at speed=1.0).
 * lookAt is fixed at [0, 0, -45], anchored to the end wall.
 * FOV is static at 50°.
 *
 * Includes a subtle Y-axis rise from y=-0.3 to y=0, simulating a
 * camera that starts with a slightly low, grounded perspective and
 * levels out as it moves through the tunnel. This prevents the
 * motion from feeling perfectly robotic while remaining subtle
 * enough to not draw attention away from the forward push.
 *
 * Default easing is ease_in_out_cubic, producing a heavier
 * cinematic feel — the camera accelerates smoothly, sustains
 * through the middle of the tunnel, and decelerates to a halt
 * before the end wall. The cubic curve has a longer sustained
 * middle section than ease_in_out, which suits longer spatial
 * traversals.
 *
 * This is the tunnel geometry's default camera and the preset
 * that produces the defining "traveling through a space" effect
 * described in seed Section 4.2 and tested by TC-05.
 */
export declare const tunnelPushForward: CameraPathPreset;
//# sourceMappingURL=tunnel_push.d.ts.map