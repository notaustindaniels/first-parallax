/**
 * OBJ-038 — Audio Sync and Scene Timing
 *
 * Resolves manifest scene timing into concrete frame-level ranges.
 * Three timing modes: explicit, audio_proportional, audio_cue.
 * Pure synchronous functions — no I/O, no side effects.
 */
import type { Manifest, Scene } from '../manifest/schema.js';
import { FrameClock } from './frame-clock.js';
export type TimingMode = 'explicit' | 'audio_proportional' | 'audio_cue';
export interface AudioInfo {
    durationSeconds: number;
}
export interface ResolveTimelineConfig {
    mode?: TimingMode;
    audioDurationToleranceMs?: number;
}
export interface ResolvedTransition {
    type: 'crossfade' | 'dip_to_black';
    durationSeconds: number;
    startFrame: number;
    endFrame: number;
    frameCount: number;
}
export interface ResolvedScene {
    id: string;
    sceneIndex: number;
    geometry: string;
    camera: string;
    startTime: number;
    duration: number;
    endTime: number;
    startFrame: number;
    endFrame: number;
    frameCount: number;
    transitionIn: ResolvedTransition | null;
    transitionOut: ResolvedTransition | null;
}
export interface ResolvedTimeline {
    fps: number;
    totalFrames: number;
    totalDuration: number;
    mode: TimingMode;
    clock: FrameClock;
    scenes: ResolvedScene[];
    audioDurationSeconds: number | null;
    warnings: TimingWarning[];
}
export interface TimingWarning {
    code: 'AUDIO_DURATION_MISMATCH' | 'SCENE_DURATION_ADJUSTED' | 'TRANSITION_TRUNCATED' | 'START_TIMES_IGNORED';
    message: string;
}
export declare class TimingError extends Error {
    readonly code: string;
    constructor(message: string, code: string);
}
export interface FrameSceneState {
    scene: ResolvedScene;
    normalizedTime: number;
    opacity: number;
}
export type FrameState = {
    type: 'scene';
    primary: FrameSceneState;
    secondary: FrameSceneState | null;
    transitionType: 'crossfade' | 'dip_to_black' | null;
} | {
    type: 'gap';
};
export declare function computeTransitionOverlap(outgoing: Pick<Scene, 'transition_out'>, incoming: Pick<Scene, 'transition_in'>): number;
export declare function resolveTimeline(manifest: Manifest, audioInfo?: AudioInfo, config?: ResolveTimelineConfig): ResolvedTimeline;
export declare function resolveFrameState(frame: number, timeline: ResolvedTimeline): FrameState;
//# sourceMappingURL=scene-timing.d.ts.map