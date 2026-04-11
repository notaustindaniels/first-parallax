/**
 * OBJ-038 — Audio Sync and Scene Timing
 *
 * Resolves manifest scene timing into concrete frame-level ranges.
 * Three timing modes: explicit, audio_proportional, audio_cue.
 * Pure synchronous functions — no I/O, no side effects.
 */

import type { Manifest, Scene } from '../manifest/schema.js';
import { FrameClock } from './frame-clock.js';

// ─── Configuration Types ───

export type TimingMode = 'explicit' | 'audio_proportional' | 'audio_cue';

export interface AudioInfo {
  durationSeconds: number;
}

export interface ResolveTimelineConfig {
  mode?: TimingMode;
  audioDurationToleranceMs?: number;
}

// ─── Output Types ───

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
  code:
    | 'AUDIO_DURATION_MISMATCH'
    | 'SCENE_DURATION_ADJUSTED'
    | 'TRANSITION_TRUNCATED'
    | 'START_TIMES_IGNORED';
  message: string;
}

export class TimingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'TimingError';
  }
}

// ─── Per-Frame Lookup Types ───

export interface FrameSceneState {
  scene: ResolvedScene;
  normalizedTime: number;
  opacity: number;
}

export type FrameState =
  | {
      type: 'scene';
      primary: FrameSceneState;
      secondary: FrameSceneState | null;
      transitionType: 'crossfade' | 'dip_to_black' | null;
    }
  | {
      type: 'gap';
    };

// ─── Helper Functions ───

function computeTotalDurationFromManifest(scenes: Scene[]): number {
  return Math.max(...scenes.map(s => s.start_time + s.duration));
}

function validateAudioInfo(audioInfo: AudioInfo): void {
  if (
    typeof audioInfo.durationSeconds !== 'number' ||
    !Number.isFinite(audioInfo.durationSeconds) ||
    audioInfo.durationSeconds <= 0
  ) {
    throw new TimingError(
      `Audio duration must be a positive finite number, got ${audioInfo.durationSeconds}`,
      'INVALID_AUDIO_DURATION',
    );
  }
}

// ─── Exported Functions ───

export function computeTransitionOverlap(
  outgoing: Pick<Scene, 'transition_out'>,
  incoming: Pick<Scene, 'transition_in'>,
): number {
  const out = outgoing.transition_out;
  const inn = incoming.transition_in;

  if (!out || !inn) return 0;
  if (out.type === 'cut' || inn.type === 'cut') return 0;

  return Math.min(out.duration, inn.duration);
}

export function resolveTimeline(
  manifest: Manifest,
  audioInfo?: AudioInfo,
  config?: ResolveTimelineConfig,
): ResolvedTimeline {
  const scenes = manifest.scenes;
  const fps = manifest.composition.fps;
  const warnings: TimingWarning[] = [];

  // Guard: NO_SCENES
  if (!scenes || scenes.length === 0) {
    throw new TimingError('Manifest contains no scenes', 'NO_SCENES');
  }

  // Validate audioInfo if provided
  if (audioInfo) {
    validateAudioInfo(audioInfo);
  }

  // Determine mode (D-04)
  let mode: TimingMode;
  if (config?.mode) {
    mode = config.mode;
  } else if (audioInfo) {
    mode = 'audio_proportional';
  } else {
    mode = 'explicit';
  }

  // Validate audio requirement for audio modes
  if ((mode === 'audio_proportional' || mode === 'audio_cue') && !audioInfo) {
    throw new TimingError(
      `Timing mode '${mode}' requires audioInfo but none was provided`,
      'NO_AUDIO',
    );
  }

  const toleranceMs = config?.audioDurationToleranceMs ?? 100;

  // Create sorted scene entries with original indices
  interface SceneEntry {
    scene: Scene;
    originalIndex: number;
    resolvedStartTime: number;
    resolvedDuration: number;
  }

  let entries: SceneEntry[];

  if (mode === 'explicit') {
    // Use manifest values as-is
    entries = scenes.map((s, i) => ({
      scene: s,
      originalIndex: i,
      resolvedStartTime: s.start_time,
      resolvedDuration: s.duration,
    }));

    // Check audio mismatch warning
    if (audioInfo) {
      const totalDuration = computeTotalDurationFromManifest(scenes);
      const diff = Math.abs(totalDuration - audioInfo.durationSeconds) * 1000;
      if (diff > toleranceMs) {
        warnings.push({
          code: 'AUDIO_DURATION_MISMATCH',
          message: `Audio duration (${audioInfo.durationSeconds}s) differs from total scene duration (${totalDuration}s) by ${diff.toFixed(0)}ms (tolerance: ${toleranceMs}ms)`,
        });
      }
    }
  } else if (mode === 'audio_proportional') {
    const audioDur = audioInfo!.durationSeconds;

    // Sort scenes by start_time for computing overlaps (but we use original array order for sequential layout)
    // In audio_proportional, we treat scenes in array order as sequential
    const sortedByArray = scenes.map((s, i) => ({ scene: s, originalIndex: i }));

    // Compute overlaps between consecutive scenes (in array order)
    const overlaps: number[] = [];
    for (let i = 0; i < sortedByArray.length - 1; i++) {
      overlaps.push(
        computeTransitionOverlap(sortedByArray[i].scene, sortedByArray[i + 1].scene),
      );
    }
    const totalOverlap = overlaps.reduce((a, b) => a + b, 0);

    // D-07: Scale factor
    const sumManifestDurations = scenes.reduce((a, s) => a + s.duration, 0);
    const targetSumDurations = audioDur + totalOverlap;
    const scaleFactor = targetSumDurations / sumManifestDurations;

    // Compute scaled durations
    const scaledDurations = scenes.map(s => s.duration * scaleFactor);

    // Check SCENE_TOO_SHORT
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const transInDur = (s.transition_in && s.transition_in.type !== 'cut') ? s.transition_in.duration : 0;
      const transOutDur = (s.transition_out && s.transition_out.type !== 'cut') ? s.transition_out.duration : 0;
      const combinedTransDur = transInDur + transOutDur;
      if (scaledDurations[i] < combinedTransDur) {
        throw new TimingError(
          `Scene '${s.id}' has resolved duration ${scaledDurations[i].toFixed(3)}s which is shorter than its combined transition durations of ${combinedTransDur}s. Increase audio duration or reduce transition durations.`,
          'SCENE_TOO_SHORT',
        );
      }
    }

    // Recompute start_times sequentially
    const recomputedStartTimes: number[] = [0];
    for (let i = 1; i < scenes.length; i++) {
      recomputedStartTimes[i] = recomputedStartTimes[i - 1] + scaledDurations[i - 1] - (overlaps[i - 1] || 0);
    }

    // Check if manifest start_times differ from recomputed
    let anyDiffers = false;
    for (let i = 0; i < scenes.length; i++) {
      if (Math.abs(scenes[i].start_time - recomputedStartTimes[i]) > 0.001) {
        anyDiffers = true;
        break;
      }
    }
    if (anyDiffers) {
      warnings.push({
        code: 'START_TIMES_IGNORED',
        message: 'In audio_proportional mode, manifest start_time values are ignored. Start times have been recomputed sequentially. To preserve specific start times, use audio_cue mode.',
      });
    }

    entries = scenes.map((s, i) => ({
      scene: s,
      originalIndex: i,
      resolvedStartTime: recomputedStartTimes[i],
      resolvedDuration: scaledDurations[i],
    }));
  } else {
    // audio_cue mode
    const audioDur = audioInfo!.durationSeconds;

    // First check monotonically non-decreasing in original manifest order
    for (let i = 1; i < scenes.length; i++) {
      if (scenes[i].start_time < scenes[i - 1].start_time) {
        throw new TimingError(
          `In audio_cue mode, start_times must be monotonically non-decreasing. Scene '${scenes[i].id}' at ${scenes[i].start_time}s comes after '${scenes[i - 1].id}' at ${scenes[i - 1].start_time}s.`,
          'INVALID_CUE_ORDER',
        );
      }
    }

    // Scenes sorted by start_time for cue computation
    const sortedScenes = scenes
      .map((s, i) => ({ scene: s, originalIndex: i }))
      .sort((a, b) => a.scene.start_time - b.scene.start_time || a.originalIndex - b.originalIndex);

    // Check cue doesn't exceed audio
    for (const entry of sortedScenes) {
      if (entry.scene.start_time >= audioDur) {
        throw new TimingError(
          `In audio_cue mode, scene '${entry.scene.id}' has start_time ${entry.scene.start_time}s which is >= audio duration ${audioDur}s.`,
          'CUE_EXCEEDS_AUDIO',
        );
      }
    }

    // Compute overlaps between consecutive sorted scenes
    const overlaps: number[] = [];
    for (let i = 0; i < sortedScenes.length - 1; i++) {
      overlaps.push(
        computeTransitionOverlap(sortedScenes[i].scene, sortedScenes[i + 1].scene),
      );
    }

    // D-08: Compute durations from cue gaps
    const durations: number[] = [];
    for (let i = 0; i < sortedScenes.length - 1; i++) {
      durations.push(
        (sortedScenes[i + 1].scene.start_time - sortedScenes[i].scene.start_time) + (overlaps[i] || 0),
      );
    }
    durations.push(audioDur - sortedScenes[sortedScenes.length - 1].scene.start_time);

    // Check SCENE_TOO_SHORT
    for (let i = 0; i < sortedScenes.length; i++) {
      const s = sortedScenes[i].scene;
      const transInDur = (s.transition_in && s.transition_in.type !== 'cut') ? s.transition_in.duration : 0;
      const transOutDur = (s.transition_out && s.transition_out.type !== 'cut') ? s.transition_out.duration : 0;
      const combinedTransDur = transInDur + transOutDur;
      if (durations[i] < combinedTransDur) {
        throw new TimingError(
          `Scene '${s.id}' has resolved duration ${durations[i].toFixed(3)}s which is shorter than its combined transition durations of ${combinedTransDur}s. Increase audio duration or reduce transition durations.`,
          'SCENE_TOO_SHORT',
        );
      }
    }

    entries = sortedScenes.map((e, i) => ({
      scene: e.scene,
      originalIndex: e.originalIndex,
      resolvedStartTime: e.scene.start_time,
      resolvedDuration: durations[i],
    }));
  }

  // Sort entries by resolvedStartTime (stable sort preserving original order for equal times)
  entries.sort((a, b) => a.resolvedStartTime - b.resolvedStartTime || a.originalIndex - b.originalIndex);

  // Compute total duration
  let totalDuration = 0;
  for (const e of entries) {
    const end = e.resolvedStartTime + e.resolvedDuration;
    if (end > totalDuration) totalDuration = end;
  }

  if (totalDuration <= 0) {
    throw new TimingError(
      'Resolved total duration is 0 — no renderable content.',
      'ZERO_DURATION',
    );
  }

  // Create FrameClock
  const clock = FrameClock.fromDuration(fps, totalDuration);

  // Resolve frame ranges and transitions
  const resolvedScenes: ResolvedScene[] = [];

  // Find which entry has the latest endTime to set endFrame = clock.totalFrames
  let latestEndTime = 0;
  let latestEndIdx = 0;
  for (let i = 0; i < entries.length; i++) {
    const endTime = entries[i].resolvedStartTime + entries[i].resolvedDuration;
    if (endTime >= latestEndTime) {
      latestEndTime = endTime;
      latestEndIdx = i;
    }
  }

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const startTime = e.resolvedStartTime;
    const duration = e.resolvedDuration;
    const endTime = startTime + duration;

    let startFrame = clock.timestampToFrame(startTime);
    let endFrame: number;

    if (i === latestEndIdx) {
      endFrame = clock.totalFrames;
    } else {
      endFrame = clock.timestampToFrame(endTime);
    }

    // D-22: Zero-frame scene handling
    if (startFrame >= clock.totalFrames) {
      warnings.push({
        code: 'SCENE_DURATION_ADJUSTED',
        message: `Scene '${e.scene.id}' resolved to zero frames beyond the composition end and was dropped.`,
      });
      continue;
    }
    if (endFrame <= startFrame) {
      endFrame = startFrame + 1;
      warnings.push({
        code: 'SCENE_DURATION_ADJUSTED',
        message: `Scene '${e.scene.id}' resolved to zero frames and was adjusted to 1 frame.`,
      });
    }

    const frameCount = endFrame - startFrame;

    // Resolve transitions
    const transitionIn = resolveTransitionIn(e.scene, startTime, startFrame, endFrame, clock);
    const transitionOut = resolveTransitionOut(e.scene, endTime, startFrame, endFrame, clock);

    resolvedScenes.push({
      id: e.scene.id,
      sceneIndex: e.originalIndex,
      geometry: e.scene.geometry,
      camera: e.scene.camera,
      startTime,
      duration,
      endTime,
      startFrame,
      endFrame,
      frameCount,
      transitionIn,
      transitionOut,
    });
  }

  // Check for TRANSITION_TRUNCATED warnings (D-20)
  for (let i = 0; i < resolvedScenes.length; i++) {
    const scene = resolvedScenes[i];

    // Check transition_out crossfade truncation (not for last scene — solo)
    if (scene.transitionOut && scene.transitionOut.type === 'crossfade') {
      // Find next scene
      const nextScene = resolvedScenes[i + 1];
      if (nextScene) {
        const overlap = computeOverlapBetweenResolved(scene, nextScene);
        if (scene.transitionOut.durationSeconds > overlap + 0.001) {
          warnings.push({
            code: 'TRANSITION_TRUNCATED',
            message: `Scene '${scene.id}': transition_out crossfade duration (${scene.transitionOut.durationSeconds}s) exceeds overlap with next scene (${overlap.toFixed(3)}s). The crossfade will only be visible for ${overlap.toFixed(3)}s.`,
          });
        }
      }
      // Solo (last scene) — no warning per D-20
    }

    // Check transition_in crossfade truncation (not for first scene — solo)
    if (scene.transitionIn && scene.transitionIn.type === 'crossfade') {
      const prevScene = resolvedScenes[i - 1];
      if (prevScene) {
        const overlap = computeOverlapBetweenResolved(prevScene, scene);
        if (scene.transitionIn.durationSeconds > overlap + 0.001) {
          warnings.push({
            code: 'TRANSITION_TRUNCATED',
            message: `Scene '${scene.id}': transition_in crossfade duration (${scene.transitionIn.durationSeconds}s) exceeds overlap with previous scene (${overlap.toFixed(3)}s). The crossfade will only be visible for ${overlap.toFixed(3)}s.`,
          });
        }
      }
      // Solo (first scene) — no warning per D-20
    }
  }

  if (resolvedScenes.length === 0) {
    throw new TimingError(
      'All scenes were dropped — resolved total duration is 0.',
      'ZERO_DURATION',
    );
  }

  return {
    fps,
    totalFrames: clock.totalFrames,
    totalDuration,
    mode,
    clock,
    scenes: resolvedScenes,
    audioDurationSeconds: audioInfo?.durationSeconds ?? null,
    warnings,
  };
}

function computeOverlapBetweenResolved(a: ResolvedScene, b: ResolvedScene): number {
  const overlap = Math.max(0, a.endTime - b.startTime);
  return overlap;
}

function resolveTransitionIn(
  scene: Scene,
  startTime: number,
  startFrame: number,
  endFrame: number,
  clock: FrameClock,
): ResolvedTransition | null {
  const t = scene.transition_in;
  if (!t || t.type === 'cut') return null;

  const transEndFrame = Math.min(
    clock.timestampToFrame(startTime + t.duration),
    endFrame,
  );

  return {
    type: t.type as 'crossfade' | 'dip_to_black',
    durationSeconds: t.duration,
    startFrame,
    endFrame: transEndFrame,
    frameCount: transEndFrame - startFrame,
  };
}

function resolveTransitionOut(
  scene: Scene,
  endTime: number,
  startFrame: number,
  endFrame: number,
  clock: FrameClock,
): ResolvedTransition | null {
  const t = scene.transition_out;
  if (!t || t.type === 'cut') return null;

  const transStartFrame = Math.max(
    clock.timestampToFrame(endTime - t.duration),
    startFrame,
  );

  return {
    type: t.type as 'crossfade' | 'dip_to_black',
    durationSeconds: t.duration,
    startFrame: transStartFrame,
    endFrame,
    frameCount: endFrame - transStartFrame,
  };
}

// ─── Per-Frame Lookup ───

export function resolveFrameState(
  frame: number,
  timeline: ResolvedTimeline,
): FrameState {
  if (frame < 0 || frame >= timeline.totalFrames) {
    throw new TimingError(
      `Frame ${frame} is out of range [0, ${timeline.totalFrames - 1}]`,
      'FRAME_OUT_OF_RANGE',
    );
  }

  const frameTimestamp = frame / timeline.fps;

  // Find all active scenes for this frame
  const activeScenes: ResolvedScene[] = [];
  for (const scene of timeline.scenes) {
    if (frame >= scene.startFrame && frame < scene.endFrame) {
      activeScenes.push(scene);
    }
  }

  if (activeScenes.length === 0) {
    return { type: 'gap' };
  }

  // If only one scene active
  if (activeScenes.length === 1) {
    const scene = activeScenes[0];
    const normalizedTime = clamp((frameTimestamp - scene.startTime) / scene.duration, 0, 1);

    // Check if we're in a transition region
    const { opacity, transitionType } = computeSoloOpacity(frame, scene);

    return {
      type: 'scene',
      primary: { scene, normalizedTime, opacity },
      secondary: null,
      transitionType,
    };
  }

  // Two or more scenes active — handle overlap
  // The earlier scene (by startTime) is outgoing, later is incoming
  // If same startTime, use sort order (first in array is primary)
  const sorted = [...activeScenes].sort((a, b) => a.startTime - b.startTime || a.sceneIndex - b.sceneIndex);

  // Handle cut-boundary tie-breaking (D-10): incoming scene wins
  // Check if this is a cut boundary (no non-cut transitions between them)
  const outgoing = sorted[0];
  const incoming = sorted[sorted.length - 1];

  // If it's a pure cut boundary (no active non-cut transitions), incoming wins
  const outHasNonCutTransOut = outgoing.transitionOut !== null;
  const inHasNonCutTransIn = incoming.transitionIn !== null;

  if (!outHasNonCutTransOut && !inHasNonCutTransIn) {
    // Cut boundary — D-10: incoming scene wins (the later scene by startTime)
    // But if startTimes are identical, use manifest order (lower sceneIndex is primary)
    const winner = outgoing.startTime === incoming.startTime ? outgoing : incoming;
    const normalizedTime = clamp((frameTimestamp - winner.startTime) / winner.duration, 0, 1);
    return {
      type: 'scene',
      primary: { scene: winner, normalizedTime, opacity: 1.0 },
      secondary: null,
      transitionType: null,
    };
  }

  // Determine if we're in an overlap region between outgoing and incoming
  const overlapStart = incoming.startTime;
  const overlapEnd = Math.min(outgoing.endTime, incoming.endTime);
  const overlapStartFrame = Math.max(outgoing.startFrame, incoming.startFrame);
  const overlapEndFrame = Math.min(outgoing.endFrame, incoming.endFrame);

  const inOverlap = frame >= overlapStartFrame && frame < overlapEndFrame;

  // Determine which transition type governs this overlap
  const outTransType = outgoing.transitionOut?.type;
  const inTransType = incoming.transitionIn?.type;

  // Determine if the frame is actually in the transition region of each scene
  const frameInOutTrans = outgoing.transitionOut && frame >= outgoing.transitionOut.startFrame && frame < outgoing.transitionOut.endFrame;
  const frameInInTrans = incoming.transitionIn && frame >= incoming.transitionIn.startFrame && frame < incoming.transitionIn.endFrame;

  const outNt = clamp((frameTimestamp - outgoing.startTime) / outgoing.duration, 0, 1);
  const inNt = clamp((frameTimestamp - incoming.startTime) / incoming.duration, 0, 1);

  // Handle based on transition types
  if (inOverlap && (frameInOutTrans || frameInInTrans)) {
    // We're in an overlap AND at least one transition is active

    // Determine the governing transition type
    let govType: 'crossfade' | 'dip_to_black';
    if (outTransType === 'crossfade' && inTransType === 'crossfade') {
      govType = 'crossfade';
    } else if (outTransType === 'dip_to_black' || inTransType === 'dip_to_black') {
      govType = 'dip_to_black';
    } else if (outTransType === 'crossfade' || inTransType === 'crossfade') {
      govType = 'crossfade';
    } else {
      govType = 'dip_to_black';
    }

    if (govType === 'crossfade') {
      // Check if we're in the actual overlap portion for crossfade
      // Crossfade only applies within the overlap region (D-14)
      const p = overlapEndFrame > overlapStartFrame
        ? (frame - overlapStartFrame) / (overlapEndFrame - overlapStartFrame)
        : 0;
      const clampedP = clamp(p, 0, 1);

      // But crossfade non-overlap portion renders at full opacity (D-15)
      // If the frame is in out's transition range but NOT in the crossfade overlap with incoming,
      // then opacity = 1.0 and transitionType = null
      // The "overlap" for crossfade purposes is the actual overlap region
      const outOpacity = 1 - clampedP;
      const inOpacity = clampedP;

      return {
        type: 'scene',
        primary: { scene: outgoing, normalizedTime: outNt, opacity: outOpacity },
        secondary: { scene: incoming, normalizedTime: inNt, opacity: inOpacity },
        transitionType: 'crossfade',
      };
    } else {
      // dip_to_black
      const outOpacity = computeDipToBlackOpacity(frame, outgoing, 'out');
      const inOpacity = computeDipToBlackOpacity(frame, incoming, 'in');

      return {
        type: 'scene',
        primary: { scene: outgoing, normalizedTime: outNt, opacity: outOpacity },
        secondary: { scene: incoming, normalizedTime: inNt, opacity: inOpacity },
        transitionType: 'dip_to_black',
      };
    }
  }

  // In overlap but not in transition regions — handle based on transition context
  // Or one scene's transition is active but not the other's overlap area

  // Fall back: compute each scene's opacity independently
  const { opacity: outOpacity, transitionType: outTT } = computeSoloOpacity(frame, outgoing);
  const { opacity: inOpacity, transitionType: inTT } = computeSoloOpacity(frame, incoming);

  // If one has a transition active, use that context
  const activeTransType = outTT || inTT;

  if (activeTransType === 'crossfade') {
    // Crossfade in non-overlap portion: outgoing at full opacity, no secondary
    // Per D-15: crossfade non-overlap -> opacity 1.0, transitionType null
    // Just return whichever scene is "more relevant"
    if (outTT === 'crossfade' && !inOverlap) {
      return {
        type: 'scene',
        primary: { scene: outgoing, normalizedTime: outNt, opacity: 1.0 },
        secondary: null,
        transitionType: null,
      };
    }
  }

  if (activeTransType) {
    return {
      type: 'scene',
      primary: { scene: outgoing, normalizedTime: outNt, opacity: outOpacity },
      secondary: { scene: incoming, normalizedTime: inNt, opacity: inOpacity },
      transitionType: activeTransType,
    };
  }

  // Both at full opacity, cut-like — incoming wins
  return {
    type: 'scene',
    primary: { scene: incoming, normalizedTime: inNt, opacity: 1.0 },
    secondary: null,
    transitionType: null,
  };
}

function computeSoloOpacity(
  frame: number,
  scene: ResolvedScene,
): { opacity: number; transitionType: 'crossfade' | 'dip_to_black' | null } {
  const inTrans = scene.transitionIn;
  const outTrans = scene.transitionOut;

  const inActive = inTrans && frame >= inTrans.startFrame && frame < inTrans.endFrame;
  const outActive = outTrans && frame >= outTrans.startFrame && frame < outTrans.endFrame;

  if (inActive && outActive) {
    // Both transitions overlap (degenerate case)
    const inOpacity = computeTransitionInOpacity(frame, inTrans!, scene);
    const outOpacity = computeTransitionOutOpacity(frame, outTrans!, scene);
    const transType = inTrans!.type === 'dip_to_black' || outTrans!.type === 'dip_to_black'
      ? 'dip_to_black' as const
      : inTrans!.type as 'crossfade' | 'dip_to_black';
    return { opacity: Math.min(inOpacity, outOpacity), transitionType: transType };
  }

  if (inActive) {
    const opacity = computeTransitionInOpacity(frame, inTrans!, scene);
    // Solo crossfade treated as dip_to_black (D-14)
    const type = inTrans!.type === 'crossfade' ? 'dip_to_black' as const : inTrans!.type;
    return { opacity, transitionType: type };
  }

  if (outActive) {
    const opacity = computeTransitionOutOpacity(frame, outTrans!, scene);
    // Crossfade non-overlap: opacity 1.0, transitionType null (D-15)
    if (outTrans!.type === 'crossfade') {
      return { opacity: 1.0, transitionType: null };
    }
    return { opacity, transitionType: outTrans!.type };
  }

  return { opacity: 1.0, transitionType: null };
}

function computeTransitionInOpacity(
  frame: number,
  trans: ResolvedTransition,
  _scene: ResolvedScene,
): number {
  if (trans.type === 'dip_to_black' || trans.type === 'crossfade') {
    // For solo crossfade, use dip_to_black formula (D-14 defensive)
    // For dip_to_black, use D-13 formula
    const p = trans.frameCount > 0
      ? (frame - trans.startFrame) / (trans.endFrame - trans.startFrame)
      : 1;
    return Math.max(0, 2 * p - 1);
  }
  return 1.0;
}

function computeTransitionOutOpacity(
  frame: number,
  trans: ResolvedTransition,
  _scene: ResolvedScene,
): number {
  if (trans.type === 'dip_to_black') {
    const p = trans.frameCount > 0
      ? (frame - trans.startFrame) / (trans.endFrame - trans.startFrame)
      : 1;
    return Math.max(0, 1 - 2 * p);
  }
  // Crossfade non-overlap: opacity 1.0 (handled by caller)
  return 1.0;
}

function computeDipToBlackOpacity(
  frame: number,
  scene: ResolvedScene,
  direction: 'in' | 'out',
): number {
  if (direction === 'out' && scene.transitionOut) {
    const t = scene.transitionOut;
    const p = t.frameCount > 0
      ? (frame - t.startFrame) / (t.endFrame - t.startFrame)
      : 1;
    return Math.max(0, 1 - 2 * clamp(p, 0, 1));
  }
  if (direction === 'in' && scene.transitionIn) {
    const t = scene.transitionIn;
    const p = t.frameCount > 0
      ? (frame - t.startFrame) / (t.endFrame - t.startFrame)
      : 1;
    return Math.max(0, 2 * clamp(p, 0, 1) - 1);
  }
  return 1.0;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}
