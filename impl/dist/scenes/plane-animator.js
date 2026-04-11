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
// ─── Internal Helpers ────────────────────────────────────────────────
/** Normalize a scale keyframe value to [sx, sy, sz]. */
function normalizeScale(value) {
    if (typeof value === 'number') {
        return [value, value, value];
    }
    return value;
}
/**
 * Sort keyframes by time, with later entries winning on duplicate timestamps.
 * Returns a new sorted array with duplicates resolved (last value at a given time wins).
 */
function prepareKeyframes(keyframes) {
    if (keyframes.length === 0)
        return [];
    // Sort by time, preserving insertion order for equal times (stable sort)
    const sorted = [...keyframes].sort((a, b) => a.time - b.time);
    // Remove earlier duplicates (last value at same time wins)
    const deduped = [];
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
function findSegment(keyframes, time) {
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
function interpolateVec3(from, to, easedT) {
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
function resolveEasing(keyframe) {
    const name = keyframe.easing ?? 'linear';
    return getEasing(name);
}
// ─── PlaneAnimator Class ─────────────────────────────────────────────
export class PlaneAnimator {
    positionTrack;
    rotationTrack;
    opacityTrack;
    scaleTrack;
    constructor(animation) {
        this.positionTrack = prepareKeyframes(animation.position ?? []);
        this.rotationTrack = prepareKeyframes(animation.rotation ?? []);
        this.opacityTrack = prepareKeyframes(animation.opacity ?? []);
        this.scaleTrack = prepareKeyframes(animation.scale ?? []);
    }
    /**
     * Evaluate the animation state at a given scene-local time (in seconds).
     * Returns interpolated values for each animated property.
     */
    evaluate(sceneTime) {
        return {
            positionOffset: this.evaluatePosition(sceneTime),
            rotationOffset: this.evaluateRotation(sceneTime),
            opacity: this.evaluateOpacity(sceneTime),
            scale: this.evaluateScale(sceneTime),
        };
    }
    /** Does this animation have any keyframes at all? */
    hasAnimation() {
        return (this.positionTrack.length > 0 ||
            this.rotationTrack.length > 0 ||
            this.opacityTrack.length > 0 ||
            this.scaleTrack.length > 0);
    }
    /** Total animation duration (time of last keyframe across all tracks). */
    getDuration() {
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
    evaluatePosition(time) {
        if (this.positionTrack.length === 0)
            return [0, 0, 0];
        const seg = findSegment(this.positionTrack, time);
        if (seg.to === null)
            return [...seg.from.value];
        const easingFn = resolveEasing(seg.from);
        const easedT = easingFn(seg.localT);
        return interpolateVec3(seg.from.value, seg.to.value, easedT);
    }
    evaluateRotation(time) {
        if (this.rotationTrack.length === 0)
            return [0, 0, 0];
        const seg = findSegment(this.rotationTrack, time);
        if (seg.to === null)
            return [...seg.from.value];
        const easingFn = resolveEasing(seg.from);
        const easedT = easingFn(seg.localT);
        return interpolateVec3(seg.from.value, seg.to.value, easedT);
    }
    evaluateOpacity(time) {
        if (this.opacityTrack.length === 0)
            return 1;
        const seg = findSegment(this.opacityTrack, time);
        if (seg.to === null)
            return clampOpacity(seg.from.value);
        const easingFn = resolveEasing(seg.from);
        const easedT = easingFn(seg.localT);
        const raw = seg.from.value + (seg.to.value - seg.from.value) * easedT;
        return clampOpacity(raw);
    }
    evaluateScale(time) {
        if (this.scaleTrack.length === 0)
            return [1, 1, 1];
        const seg = findSegment(this.scaleTrack, time);
        const fromVec = normalizeScale(seg.from.value);
        if (seg.to === null)
            return [...fromVec];
        const toVec = normalizeScale(seg.to.value);
        const easingFn = resolveEasing(seg.from);
        const easedT = easingFn(seg.localT);
        return interpolateVec3(fromVec, toVec, easedT);
    }
}
/** Clamp opacity to [0, 1]. */
function clampOpacity(value) {
    return Math.max(0, Math.min(1, value));
}
//# sourceMappingURL=plane-animator.js.map