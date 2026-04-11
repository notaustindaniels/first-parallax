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
/** Base keyframe with time in seconds from scene start and optional easing. */
export interface PlaneKeyframe {
    time: number;
    easing?: string;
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
export declare class PlaneAnimator {
    private positionTrack;
    private rotationTrack;
    private opacityTrack;
    private scaleTrack;
    constructor(animation: PlaneAnimation);
    /**
     * Evaluate the animation state at a given scene-local time (in seconds).
     * Returns interpolated values for each animated property.
     */
    evaluate(sceneTime: number): PlaneAnimationState;
    /** Does this animation have any keyframes at all? */
    hasAnimation(): boolean;
    /** Total animation duration (time of last keyframe across all tracks). */
    getDuration(): number;
    private evaluatePosition;
    private evaluateRotation;
    private evaluateOpacity;
    private evaluateScale;
}
//# sourceMappingURL=plane-animator.d.ts.map