/**
 * OBJ-044 — Per-frame opacity keyframe interpolation.
 *
 * Evaluates opacity at a given normalized time using keyframe data
 * with per-segment easing. Pure function, no side effects.
 *
 * @module
 */
import type { EasingName } from './easings.js';
/**
 * A single opacity keyframe (mirrors the Zod-parsed type from schema.ts).
 */
export interface OpacityKeyframeInput {
    time: number;
    value: number;
    easing?: EasingName | string;
}
/**
 * Evaluates opacity at a given normalized time t using opacity keyframes.
 *
 * Behavior:
 * - Before the first keyframe's time: returns first keyframe's value (clamped).
 * - After the last keyframe's time: returns last keyframe's value (clamped).
 * - Between keyframes: linearly interpolates using the segment's easing function.
 *   The easing is taken from the FIRST keyframe of each segment (the "from" keyframe).
 * - Output is always clamped to [0, 1].
 *
 * @param keyframes - Sorted array of opacity keyframes (at least 2).
 * @param t - Normalized time in [0, 1] (scene-relative).
 * @returns Opacity value in [0, 1].
 */
export declare function interpolateOpacityKeyframes(keyframes: OpacityKeyframeInput[], t: number): number;
//# sourceMappingURL=opacity.d.ts.map