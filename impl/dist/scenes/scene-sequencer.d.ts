/**
 * Scene Sequencer for depthkit.
 *
 * Converts manifest scene timing into per-frame rendering plans.
 * Routes scenes to geometries, computes per-scene normalized time,
 * manages transition timing windows and overlap scheduling.
 *
 * Stateless query model: planFrame() is a pure function of frame number
 * and precomputed timeline. Thread-safe for concurrent reads.
 *
 * @module
 */
import type { TransitionSpec } from '../transitions/types.js';
import type { EasingName } from '../interpolation/easings.js';
/**
 * Minimal scene timing input for the sequencer.
 */
export interface SequencerSceneInput {
    /** Unique scene identifier. Must be non-empty. */
    id: string;
    /** Scene start time in seconds. Must be >= 0. */
    start_time: number;
    /** Scene duration in seconds. Must be > 0. */
    duration: number;
    /** Transition applied when this scene enters. Optional. Absent = cut. */
    transition_in?: TransitionSpec;
    /** Transition applied when this scene exits. Optional. Absent = cut. */
    transition_out?: TransitionSpec;
}
/**
 * Configuration for the SceneSequencer.
 */
export interface SequencerConfig {
    scenes: SequencerSceneInput[];
    fps: number;
}
export interface RenderPassPlan {
    sceneId: string;
    normalizedTime: number;
    opacity: number;
}
export interface FramePlan {
    frame: number;
    timestamp: number;
    passes: RenderPassPlan[];
    requiredSceneIds: string[];
    activeSceneIds: string[];
    isGap: boolean;
}
export type SequencerWarningCode = 'CROSSFADE_NO_OVERLAP' | 'CROSSFADE_FIRST_SCENE' | 'CROSSFADE_LAST_SCENE' | 'TRANSITION_CONFLICT' | 'TRANSITION_EXCEEDS_SCENE' | 'TRANSITION_OVERLAP_INTERNAL' | 'OVERLAP_EXCEEDS_TWO' | 'TRANSITION_DURATION_MISMATCH' | 'INVALID_EASING_FALLBACK' | 'ZERO_DURATION_FADE_FALLBACK';
export interface SequencerWarning {
    code: SequencerWarningCode;
    sceneId: string;
    message: string;
}
export interface TimelineEntry {
    sceneId: string;
    startFrame: number;
    endFrame: number;
    startTime: number;
    endTime: number;
    durationSeconds: number;
}
export interface ResolvedBoundary {
    outgoingSceneId: string;
    incomingSceneId: string;
    effectiveType: 'cut' | 'crossfade' | 'independent_fades';
    effectiveEasing: EasingName;
    overlapStartFrame: number;
    overlapEndFrame: number;
}
export interface ResolvedEdgeTransition {
    sceneId: string;
    direction: 'in' | 'out';
    effectiveType: 'fade';
    fadeStartFrame: number;
    fadeEndFrame: number;
    easing: EasingName;
}
export type SequencerErrorCode = 'NO_SCENES' | 'INVALID_FPS' | 'INVALID_SCENE_TIMING' | 'DUPLICATE_SCENE_ID' | 'FRAME_OUT_OF_RANGE';
export declare class SequencerError extends Error {
    readonly code: SequencerErrorCode;
    readonly sceneId?: string;
    constructor(code: SequencerErrorCode, message: string, sceneId?: string);
}
export declare class SceneSequencer {
    readonly totalFrames: number;
    readonly totalDuration: number;
    readonly fps: number;
    readonly warnings: readonly SequencerWarning[];
    readonly timeline: readonly TimelineEntry[];
    readonly boundaries: readonly ResolvedBoundary[];
    readonly edgeTransitions: readonly ResolvedEdgeTransition[];
    private readonly _scenes;
    constructor(config: SequencerConfig);
    /**
     * Normalize a TransitionSpec: handle degenerate cases (D17) and validate easing (D18).
     */
    private static _normalizeTransitionSpec;
    /**
     * Resolve boundary between two consecutive scenes (D2).
     */
    private _resolveBoundary;
    private _buildIndependentFadesBoundary;
    /**
     * Returns the rendering plan for a specific frame.
     * Pure function: same frame number always returns the same FramePlan.
     */
    planFrame(frame: number): FramePlan;
    /**
     * Compute normalized time for a scene at a given timestamp.
     */
    private _normalizedTime;
    /**
     * Compute opacity for a scene at a given frame, considering independent fades.
     * activeCrossfade is non-null if a crossfade boundary is currently active (for D14 override).
     */
    private _computeSceneOpacity;
}
//# sourceMappingURL=scene-sequencer.d.ts.map