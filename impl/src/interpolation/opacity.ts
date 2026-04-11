/**
 * OBJ-044 — Per-frame opacity keyframe interpolation.
 *
 * Evaluates opacity at a given normalized time using keyframe data
 * with per-segment easing. Pure function, no side effects.
 *
 * @module
 */

import { getEasing } from './easings.js';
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
export function interpolateOpacityKeyframes(
  keyframes: OpacityKeyframeInput[],
  t: number,
): number {
  if (keyframes.length === 0) {
    return 1.0; // fallback
  }

  // Clamp before first keyframe
  if (t <= keyframes[0].time) {
    return clamp01(keyframes[0].value);
  }

  // Clamp after last keyframe
  if (t >= keyframes[keyframes.length - 1].time) {
    return clamp01(keyframes[keyframes.length - 1].value);
  }

  // Find the segment containing t
  for (let i = 0; i < keyframes.length - 1; i++) {
    const from = keyframes[i];
    const to = keyframes[i + 1];

    if (t >= from.time && t <= to.time) {
      const segmentDuration = to.time - from.time;
      if (segmentDuration === 0) {
        return clamp01(from.value);
      }

      // Local t within the segment [0, 1]
      const localT = (t - from.time) / segmentDuration;

      // Apply the easing from the "from" keyframe
      const easingName = (from.easing || 'linear') as EasingName;
      const easingFn = getEasing(easingName);
      const easedT = easingFn(localT);

      // Interpolate between from.value and to.value
      const result = from.value + (to.value - from.value) * easedT;
      return clamp01(result);
    }
  }

  // Fallback (should not reach here with valid sorted keyframes)
  return clamp01(keyframes[keyframes.length - 1].value);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
