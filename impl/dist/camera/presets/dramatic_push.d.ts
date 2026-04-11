/**
 * Dramatic push camera path preset for depthkit.
 *
 * A faster, more aggressive forward push than `slow_push_forward`.
 * Designed for emphasis moments where the camera drives forcefully
 * into the scene with a strong ease-out (fast start, gradual
 * deceleration). Covers 15 world units of Z displacement at
 * speed=1.0 — nearly double the slow push's 8 units.
 *
 * The strong ease_out_cubic easing produces front-loaded motion:
 * the camera surges forward quickly in the first half and settles
 * gently in the second half. This creates a punchy, emphatic feel
 * suited to reveal moments, narrative beats, or dramatic scene
 * entries.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * dramatic_push — Faster forward push with strong ease-out for emphasis moments.
 *
 * Camera surges forward from z=5 to z=-10 (15 world units at speed=1.0).
 * lookAt is fixed at [0, 0, -30], deep in the scene.
 * FOV is static at 50 degrees.
 *
 * The ease_out_cubic default easing produces front-loaded motion:
 * the camera covers most of its displacement in the first half of
 * the timeline, then decelerates gently. This is more aggressive
 * than slow_push_forward's ease_in_out, which distributes motion
 * more evenly.
 *
 * Use for: reveal moments, narrative emphasis, dramatic scene entries.
 * Avoid for: ambient/calm scenes (use gentle_float or slow_push_forward).
 */
export declare const dramaticPush: CameraPathPreset;
//# sourceMappingURL=dramatic_push.d.ts.map