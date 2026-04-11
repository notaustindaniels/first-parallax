/**
 * Per-plane keyframe animation evaluator for depthkit.
 *
 * Pure computation module — no Three.js imports, no side effects.
 * Runs identically in Node.js (for testing) and headless Chromium (for rendering).
 *
 * Position and rotation values are OFFSETS from the geometry's base values.
 *
 * @module
 */

import { getEasing } from '../interpolation/easings.js';
import type { EasingFn } from '../interpolation/easings.js';

// ─── Type Definitions ────────────────────────────────────────────────

/** Base keyframe with time in seconds from scene start and optional easing. */
export interface PlaneKeyframe {
  time: number;
  easing?: string; // Easing to use FROM this keyframe TO the next. Default: 'linear'
}

/** Position keyframe: value is [x, y, z] offset from base position. */
export interface PositionKeyframe extends PlaneKeyframe {
  value: [number, number, number];
}

/** Rotation keyframe: value is [rx, ry, rz] offset in radians. */
export interface RotationKeyframe extends PlaneKeyframe {
  value: [number, number, number];
}

/** Opacity keyframe: value in [0, 1]. */
export interface OpacityKeyframe extends PlaneKeyframe {
  value: number;
}

/** Scale keyframe: value is either uniform scalar or per-axis [sx, sy, sz]. */
export interface ScaleKeyframe extends PlaneKeyframe {
  value: [number, number, number] | number;
}

/** Per-plane animation block with independent tracks. */
export interface PlaneAnimation {
  position?: PositionKeyframe[];
  rotation?: RotationKeyframe[];
  opacity?: OpacityKeyframe[];
  scale?: ScaleKeyframe[];
}

/** Result of evaluating animation at a given time. */
export interface PlaneAnimationState {
  positionOffset: [number, number, number];
  rotationOffset: [number, number, number];
  opacity: number;
  scale: [number, number, number];
}

// ─── Internal Helpers ────────────────────────────────────────────────

/** Normalize a scale keyframe value to [sx, sy, sz]. */
function normalizeScale(value: [number, number, number] | number): [number, number, number] {
  if (typeof value === 'number') {
    return [value, value, value];
  }
  return value;
}

/**
 * Sort keyframes by time, with later entries winning on duplicate timestamps.
 * Returns a new sorted array with duplicates resolved (last value at a given time wins).
 */
function prepareKeyframes<T extends PlaneKeyframe>(keyframes: T[]): T[] {
  if (keyframes.length === 0) return [];

  // Sort by time, preserving insertion order for equal times (stable sort)
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);

  // Remove earlier duplicates (last value at same time wins)
  const deduped: T[] = [];
  for (let i = 0; i < sorted.length; i++) {
    // If next keyframe has the same time, skip this one
    if (i < sorted.length - 1 && sorted[i].time === sorted[i + 1].time) {
      continue;
    }
    deduped.push(sorted[i]);
  }

  return deduped;
}

/**
 * Find the two keyframes surrounding a given time and compute local t.
 * Returns { fromIdx, toIdx, localT } or null if the track is empty.
 */
function findSegment<T extends PlaneKeyframe>(
  keyframes: T[],
  time: number,
): { from: T; to: T; localT: number } | { from: T; to: null; localT: 0 } {
  if (keyframes.length === 1) {
    return { from: keyframes[0], to: null, localT: 0 };
  }

  // Before first keyframe: hold first value
  if (time <= keyframes[0].time) {
    return { from: keyframes[0], to: null, localT: 0 };
  }

  // After last keyframe: hold last value
  if (time >= keyframes[keyframes.length - 1].time) {
    return { from: keyframes[keyframes.length - 1], to: null, localT: 0 };
  }

  // Find the segment
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (time >= keyframes[i].time && time <= keyframes[i + 1].time) {
      const duration = keyframes[i + 1].time - keyframes[i].time;
      const localT = duration === 0 ? 0 : (time - keyframes[i].time) / duration;
      return { from: keyframes[i], to: keyframes[i + 1], localT };
    }
  }

  // Fallback (shouldn't reach here)
  return { from: keyframes[keyframes.length - 1], to: null, localT: 0 };
}

/**
 * Interpolate a 3-tuple between two values using eased local time.
 */
function interpolateVec3(
  from: [number, number, number],
  to: [number, number, number],
  easedT: number,
): [number, number, number] {
  return [
    from[0] + (to[0] - from[0]) * easedT,
    from[1] + (to[1] - from[1]) * easedT,
    from[2] + (to[2] - from[2]) * easedT,
  ];
}

/**
 * Resolve the easing function for a keyframe.
 * @throws {Error} if the easing name is invalid.
 */
function resolveEasing(keyframe: PlaneKeyframe): EasingFn {
  const name = keyframe.easing ?? 'linear';
  return getEasing(name);
}

// ─── PlaneAnimator Class ─────────────────────────────────────────────

export class PlaneAnimator {
  private positionTrack: PositionKeyframe[];
  private rotationTrack: RotationKeyframe[];
  private opacityTrack: OpacityKeyframe[];
  private scaleTrack: ScaleKeyframe[];

  constructor(animation: PlaneAnimation) {
    this.positionTrack = prepareKeyframes(animation.position ?? []);
    this.rotationTrack = prepareKeyframes(animation.rotation ?? []);
    this.opacityTrack = prepareKeyframes(animation.opacity ?? []);
    this.scaleTrack = prepareKeyframes(animation.scale ?? []);
  }

  /**
   * Evaluate the animation state at a given scene-local time (in seconds).
   * Returns interpolated values for each animated property.
   */
  evaluate(sceneTime: number): PlaneAnimationState {
    return {
      positionOffset: this.evaluatePosition(sceneTime),
      rotationOffset: this.evaluateRotation(sceneTime),
      opacity: this.evaluateOpacity(sceneTime),
      scale: this.evaluateScale(sceneTime),
    };
  }

  /** Does this animation have any keyframes at all? */
  hasAnimation(): boolean {
    return (
      this.positionTrack.length > 0 ||
      this.rotationTrack.length > 0 ||
      this.opacityTrack.length > 0 ||
      this.scaleTrack.length > 0
    );
  }

  /** Total animation duration (time of last keyframe across all tracks). */
  getDuration(): number {
    let max = 0;
    if (this.positionTrack.length > 0) {
      max = Math.max(max, this.positionTrack[this.positionTrack.length - 1].time);
    }
    if (this.rotationTrack.length > 0) {
      max = Math.max(max, this.rotationTrack[this.rotationTrack.length - 1].time);
    }
    if (this.opacityTrack.length > 0) {
      max = Math.max(max, this.opacityTrack[this.opacityTrack.length - 1].time);
    }
    if (this.scaleTrack.length > 0) {
      max = Math.max(max, this.scaleTrack[this.scaleTrack.length - 1].time);
    }
    return max;
  }

  // ─── Private Track Evaluators ────────────────────────────────────

  private evaluatePosition(time: number): [number, number, number] {
    if (this.positionTrack.length === 0) return [0, 0, 0];

    const seg = findSegment(this.positionTrack, time);
    if (seg.to === null) return [...seg.from.value];

    const easingFn = resolveEasing(seg.from);
    const easedT = easingFn(seg.localT);
    return interpolateVec3(seg.from.value, seg.to.value, easedT);
  }

  private evaluateRotation(time: number): [number, number, number] {
    if (this.rotationTrack.length === 0) return [0, 0, 0];

    const seg = findSegment(this.rotationTrack, time);
    if (seg.to === null) return [...seg.from.value];

    const easingFn = resolveEasing(seg.from);
    const easedT = easingFn(seg.localT);
    return interpolateVec3(seg.from.value, seg.to.value, easedT);
  }

  private evaluateOpacity(time: number): number {
    if (this.opacityTrack.length === 0) return 1;

    const seg = findSegment(this.opacityTrack, time);
    if (seg.to === null) return clampOpacity(seg.from.value);

    const easingFn = resolveEasing(seg.from);
    const easedT = easingFn(seg.localT);
    const raw = seg.from.value + (seg.to.value - seg.from.value) * easedT;
    return clampOpacity(raw);
  }

  private evaluateScale(time: number): [number, number, number] {
    if (this.scaleTrack.length === 0) return [1, 1, 1];

    const seg = findSegment(this.scaleTrack, time);
    const fromVec = normalizeScale(seg.from.value);
    if (seg.to === null) return [...fromVec];

    const toVec = normalizeScale(seg.to.value);
    const easingFn = resolveEasing(seg.from);
    const easedT = easingFn(seg.localT);
    return interpolateVec3(fromVec, toVec, easedT);
  }
}

/** Clamp opacity to [0, 1]. */
function clampOpacity(value: number): number {
  return Math.max(0, Math.min(1, value));
}
