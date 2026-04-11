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

import type { TransitionSpec, TransitionTypeName } from '../transitions/types.js';
import type { EasingName } from '../interpolation/easings.js';
import { getEasing, isEasingName } from '../interpolation/easings.js';
import { computeTransitionOpacity } from '../transitions/compute.js';
import { isTransitionTypeName, getTransitionPreset } from '../transitions/presets.js';

/**
 * Returns true if the transition type behaves like a crossfade
 * (requires overlap, produces complementary opacity).
 * Includes the core 'crossfade' type plus OBJ-214 environment transitions
 * (descent, ascent, environment_morph).
 */
function isCrossfadeLikeType(type: string): boolean {
  return type === 'crossfade' || type === 'descent' || type === 'ascent' || type === 'environment_morph';
}

/**
 * Returns true if the transition type produces a fade effect
 * (either crossfade-like or dip_to_black).
 */
function isFadeType(type: string): boolean {
  return isCrossfadeLikeType(type) || type === 'dip_to_black';
}

// ────────────────────────────────────────────
// Input Types
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Output Types
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Warning Types
// ────────────────────────────────────────────

export type SequencerWarningCode =
  | 'CROSSFADE_NO_OVERLAP'
  | 'CROSSFADE_FIRST_SCENE'
  | 'CROSSFADE_LAST_SCENE'
  | 'TRANSITION_CONFLICT'
  | 'TRANSITION_EXCEEDS_SCENE'
  | 'TRANSITION_OVERLAP_INTERNAL'
  | 'OVERLAP_EXCEEDS_TWO'
  | 'TRANSITION_DURATION_MISMATCH'
  | 'INVALID_EASING_FALLBACK'
  | 'ZERO_DURATION_FADE_FALLBACK';

export interface SequencerWarning {
  code: SequencerWarningCode;
  sceneId: string;
  message: string;
}

// ────────────────────────────────────────────
// Diagnostic Types
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Errors
// ────────────────────────────────────────────

export type SequencerErrorCode =
  | 'NO_SCENES'
  | 'INVALID_FPS'
  | 'INVALID_SCENE_TIMING'
  | 'DUPLICATE_SCENE_ID'
  | 'FRAME_OUT_OF_RANGE';

export class SequencerError extends Error {
  readonly code: SequencerErrorCode;
  readonly sceneId?: string;

  constructor(code: SequencerErrorCode, message: string, sceneId?: string) {
    super(message);
    this.name = 'SequencerError';
    this.code = code;
    this.sceneId = sceneId;
  }
}

// ────────────────────────────────────────────
// Internal Types
// ────────────────────────────────────────────

interface InternalScene {
  id: string;
  startTime: number;
  duration: number;
  endTime: number;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  transitionIn?: TransitionSpec;
  transitionOut?: TransitionSpec;
  /** Resolved fade-in frames */
  fadeInStartFrame: number;
  fadeInEndFrame: number;
  fadeInEasing: EasingName;
  hasFadeIn: boolean;
  /** Resolved fade-out frames */
  fadeOutStartFrame: number;
  fadeOutEndFrame: number;
  fadeOutEasing: EasingName;
  hasFadeOut: boolean;
}

// ────────────────────────────────────────────
// Main Class
// ────────────────────────────────────────────

export class SceneSequencer {
  readonly totalFrames: number;
  readonly totalDuration: number;
  readonly fps: number;
  readonly warnings: readonly SequencerWarning[];
  readonly timeline: readonly TimelineEntry[];
  readonly boundaries: readonly ResolvedBoundary[];
  readonly edgeTransitions: readonly ResolvedEdgeTransition[];

  private readonly _scenes: readonly InternalScene[];

  constructor(config: SequencerConfig) {
    // Validate inputs
    if (!config.scenes || config.scenes.length === 0) {
      throw new SequencerError('NO_SCENES', 'scenes array must not be empty');
    }

    if (!Number.isFinite(config.fps) || config.fps <= 0) {
      throw new SequencerError('INVALID_FPS', `fps must be a positive finite number, got ${config.fps}`);
    }

    this.fps = config.fps;

    // Validate scenes
    const seenIds = new Set<string>();
    for (const scene of config.scenes) {
      if (!scene.id || scene.id.length === 0) {
        throw new SequencerError('INVALID_SCENE_TIMING', `Scene id must be non-empty`, scene.id);
      }
      if (seenIds.has(scene.id)) {
        throw new SequencerError('DUPLICATE_SCENE_ID', `Duplicate scene id '${scene.id}'`, scene.id);
      }
      seenIds.add(scene.id);

      if (!Number.isFinite(scene.start_time) || scene.start_time < 0) {
        throw new SequencerError('INVALID_SCENE_TIMING', `Scene '${scene.id}' has invalid start_time: ${scene.start_time}`, scene.id);
      }
      if (!Number.isFinite(scene.duration) || scene.duration <= 0) {
        throw new SequencerError('INVALID_SCENE_TIMING', `Scene '${scene.id}' has invalid duration: ${scene.duration}`, scene.id);
      }
    }

    const warnings: SequencerWarning[] = [];

    // Normalize degenerate TransitionSpecs (D17) and validate easings (D18)
    const normalizedScenes = config.scenes.map(s => {
      const normalized = { ...s };

      if (s.transition_in) {
        normalized.transition_in = SceneSequencer._normalizeTransitionSpec(s.transition_in, s.id, warnings);
      }
      if (s.transition_out) {
        normalized.transition_out = SceneSequencer._normalizeTransitionSpec(s.transition_out, s.id, warnings);
      }

      return normalized;
    });

    // Sort by start_time (stable sort, D9)
    const sorted = [...normalizedScenes].sort((a, b) => a.start_time - b.start_time);

    // Build internal scene representations
    const scenes: InternalScene[] = sorted.map(s => {
      const startFrame = Math.round(s.start_time * this.fps);
      const endFrame = Math.round((s.start_time + s.duration) * this.fps);
      return {
        id: s.id,
        startTime: s.start_time,
        duration: s.duration,
        endTime: s.start_time + s.duration,
        startFrame,
        endFrame,
        frameCount: endFrame - startFrame,
        transitionIn: s.transition_in,
        transitionOut: s.transition_out,
        fadeInStartFrame: -1,
        fadeInEndFrame: -1,
        fadeInEasing: 'ease_in_out',
        hasFadeIn: false,
        fadeOutStartFrame: -1,
        fadeOutEndFrame: -1,
        fadeOutEasing: 'ease_in_out',
        hasFadeOut: false,
      };
    });

    // Compute total duration and frames (D10)
    this.totalDuration = Math.max(...scenes.map(s => s.endTime));
    this.totalFrames = Math.round(this.totalDuration * this.fps);

    // Build timeline entries
    this.timeline = Object.freeze(scenes.map(s => Object.freeze({
      sceneId: s.id,
      startFrame: s.startFrame,
      endFrame: s.endFrame,
      startTime: s.startTime,
      endTime: s.endTime,
      durationSeconds: s.duration,
    })));

    // Resolve boundaries between consecutive scenes (D2)
    const resolvedBoundaries: ResolvedBoundary[] = [];
    for (let i = 0; i < scenes.length - 1; i++) {
      const boundary = this._resolveBoundary(scenes[i], scenes[i + 1], warnings);
      resolvedBoundaries.push(boundary);
    }

    // Resolve edge transitions (D7)
    const edgeTransitions: ResolvedEdgeTransition[] = [];
    if (scenes.length > 0) {
      const first = scenes[0];
      const last = scenes[scenes.length - 1];

      // First scene transition_in
      if (first.transitionIn) {
        const spec = first.transitionIn;
        if (isFadeType(spec.type)) {
          if (isCrossfadeLikeType(spec.type)) {
            warnings.push({
              code: 'CROSSFADE_FIRST_SCENE',
              sceneId: first.id,
              message: `Scene '${first.id}' has ${spec.type} transition_in but is the first scene (no preceding scene). Treated as fade-in.`,
            });
          }
          const durationFrames = Math.round(spec.duration * this.fps);
          if (durationFrames > 0) {
            const easing = spec.easing ?? getTransitionPreset(spec.type).defaultEasing;
            if (durationFrames > first.frameCount) {
              warnings.push({
                code: 'TRANSITION_EXCEEDS_SCENE',
                sceneId: first.id,
                message: `Scene '${first.id}' fade-in duration (${durationFrames} frames) exceeds scene duration (${first.frameCount} frames). Clamped.`,
              });
            }
            const fadeEndFrame = Math.min(first.startFrame + durationFrames, first.endFrame);
            edgeTransitions.push(Object.freeze({
              sceneId: first.id,
              direction: 'in' as const,
              effectiveType: 'fade' as const,
              fadeStartFrame: first.startFrame,
              fadeEndFrame,
              easing,
            }));
            first.hasFadeIn = true;
            first.fadeInStartFrame = first.startFrame;
            first.fadeInEndFrame = fadeEndFrame;
            first.fadeInEasing = easing;
          }
        }
      }

      // Last scene transition_out
      if (last.transitionOut) {
        const spec = last.transitionOut;
        if (isFadeType(spec.type)) {
          // Check if this scene's transition_out is already consumed by a crossfade boundary
          const lastBoundaryIdx = resolvedBoundaries.length - 1;
          const isConsumedByCrossfade = lastBoundaryIdx >= 0 &&
            resolvedBoundaries[lastBoundaryIdx].outgoingSceneId === last.id &&
            resolvedBoundaries[lastBoundaryIdx].effectiveType === 'crossfade';

          if (!isConsumedByCrossfade) {
            if (isCrossfadeLikeType(spec.type)) {
              warnings.push({
                code: 'CROSSFADE_LAST_SCENE',
                sceneId: last.id,
                message: `Scene '${last.id}' has ${spec.type} transition_out but is the last scene (no following scene). Treated as fade-out.`,
              });
            }
            const durationFrames = Math.round(spec.duration * this.fps);
            if (durationFrames > 0) {
              const easing = spec.easing ?? getTransitionPreset(spec.type).defaultEasing;
              if (durationFrames > last.frameCount) {
                warnings.push({
                  code: 'TRANSITION_EXCEEDS_SCENE',
                  sceneId: last.id,
                  message: `Scene '${last.id}' fade-out duration (${durationFrames} frames) exceeds scene duration (${last.frameCount} frames). Clamped.`,
                });
              }
              const fadeStartFrame = Math.max(last.endFrame - durationFrames, last.startFrame);
              edgeTransitions.push(Object.freeze({
                sceneId: last.id,
                direction: 'out' as const,
                effectiveType: 'fade' as const,
                fadeStartFrame,
                fadeEndFrame: last.endFrame,
                easing,
              }));
              last.hasFadeOut = true;
              last.fadeOutStartFrame = fadeStartFrame;
              last.fadeOutEndFrame = last.endFrame;
              last.fadeOutEasing = easing;
            }
          }
        }
      }
    }

    // Resolve independent fade modifiers from boundaries onto scenes
    for (const boundary of resolvedBoundaries) {
      if (boundary.effectiveType === 'independent_fades') {
        const outScene = scenes.find(s => s.id === boundary.outgoingSceneId)!;
        const inScene = scenes.find(s => s.id === boundary.incomingSceneId)!;

        // Outgoing scene fade-out (from its transition_out)
        if (outScene.transitionOut && isFadeType(outScene.transitionOut.type)) {
          const spec = outScene.transitionOut;
          const durationFrames = Math.round(spec.duration * this.fps);
          if (durationFrames > 0 && !outScene.hasFadeOut) {
            const easing = spec.easing ?? getTransitionPreset(spec.type).defaultEasing;
            const fadeStartFrame = Math.max(outScene.endFrame - durationFrames, outScene.startFrame);
            outScene.hasFadeOut = true;
            outScene.fadeOutStartFrame = fadeStartFrame;
            outScene.fadeOutEndFrame = outScene.endFrame;
            outScene.fadeOutEasing = easing;
          }
        }

        // Incoming scene fade-in (from its transition_in)
        if (inScene.transitionIn && isFadeType(inScene.transitionIn.type)) {
          const spec = inScene.transitionIn;
          const durationFrames = Math.round(spec.duration * this.fps);
          if (durationFrames > 0 && !inScene.hasFadeIn) {
            const easing = spec.easing ?? getTransitionPreset(spec.type).defaultEasing;
            const fadeEndFrame = Math.min(inScene.startFrame + durationFrames, inScene.endFrame);
            inScene.hasFadeIn = true;
            inScene.fadeInStartFrame = inScene.startFrame;
            inScene.fadeInEndFrame = fadeEndFrame;
            inScene.fadeInEasing = easing;
          }
        }
      }
    }

    // Duration clamping (D8): clamp combined in+out fade durations
    for (const scene of scenes) {
      if (scene.hasFadeIn && scene.hasFadeOut) {
        const fadeInDuration = scene.fadeInEndFrame - scene.fadeInStartFrame;
        const fadeOutDuration = scene.fadeOutEndFrame - scene.fadeOutStartFrame;
        if (fadeInDuration + fadeOutDuration > scene.frameCount) {
          warnings.push({
            code: 'TRANSITION_OVERLAP_INTERNAL',
            sceneId: scene.id,
            message: `Scene '${scene.id}' has combined fade-in (${fadeInDuration} frames) and fade-out (${fadeOutDuration} frames) exceeding scene duration (${scene.frameCount} frames). Both clamped to ${Math.floor(scene.frameCount / 2)} frames.`,
          });
          const half = Math.floor(scene.frameCount / 2);
          scene.fadeInEndFrame = scene.startFrame + half;
          scene.fadeOutStartFrame = scene.endFrame - half;
        }
      } else if (scene.hasFadeIn) {
        const fadeInDuration = scene.fadeInEndFrame - scene.fadeInStartFrame;
        if (fadeInDuration > scene.frameCount) {
          warnings.push({
            code: 'TRANSITION_EXCEEDS_SCENE',
            sceneId: scene.id,
            message: `Scene '${scene.id}' fade-in duration (${fadeInDuration} frames) exceeds scene duration (${scene.frameCount} frames). Clamped.`,
          });
          scene.fadeInEndFrame = scene.endFrame;
        }
      } else if (scene.hasFadeOut) {
        const fadeOutDuration = scene.fadeOutEndFrame - scene.fadeOutStartFrame;
        if (fadeOutDuration > scene.frameCount) {
          warnings.push({
            code: 'TRANSITION_EXCEEDS_SCENE',
            sceneId: scene.id,
            message: `Scene '${scene.id}' fade-out duration (${fadeOutDuration} frames) exceeds scene duration (${scene.frameCount} frames). Clamped.`,
          });
          scene.fadeOutStartFrame = scene.startFrame;
        }
      }
    }

    // Check concurrent scene count (D11)
    let overlapWarned = false;
    for (const scene of scenes) {
      if (overlapWarned) break;
      const frame = scene.startFrame;
      let count = 0;
      for (const other of scenes) {
        if (frame >= other.startFrame && frame < other.endFrame) {
          count++;
        }
      }
      if (count > 2) {
        warnings.push({
          code: 'OVERLAP_EXCEEDS_TWO',
          sceneId: scene.id,
          message: `More than 2 scenes overlap at frame ${frame} (${count} scenes). This may cause unexpected rendering behavior.`,
        });
        overlapWarned = true;
      }
    }

    this._scenes = scenes; // Not frozen since InternalScene is mutable during construction, but we're done mutating
    this.boundaries = Object.freeze(resolvedBoundaries.map(b => Object.freeze({ ...b })));
    this.edgeTransitions = Object.freeze(edgeTransitions);
    this.warnings = Object.freeze(warnings);

    // Freeze the instance to enforce immutability at runtime
    Object.freeze(this);
  }

  /**
   * Normalize a TransitionSpec: handle degenerate cases (D17) and validate easing (D18).
   */
  private static _normalizeTransitionSpec(
    spec: TransitionSpec,
    sceneId: string,
    warnings: SequencerWarning[]
  ): TransitionSpec {
    let result = { ...spec };

    // D17: fade types with duration <= 0 -> cut
    if (isFadeType(result.type) && result.duration <= 0) {
      warnings.push({
        code: 'ZERO_DURATION_FADE_FALLBACK',
        sceneId,
        message: `Scene '${sceneId}' has ${result.type} transition with duration ${result.duration}. Treated as cut.`,
      });
      result = { type: 'cut', duration: 0 };
    }

    // D18: Validate easing name
    if (result.easing !== undefined && !isEasingName(result.easing)) {
      const defaultEasing = isTransitionTypeName(result.type)
        ? getTransitionPreset(result.type).defaultEasing
        : 'linear';
      warnings.push({
        code: 'INVALID_EASING_FALLBACK',
        sceneId,
        message: `Scene '${sceneId}' has invalid easing '${result.easing}'. Falling back to '${defaultEasing}'.`,
      });
      result = { ...result, easing: defaultEasing };
    }

    return result;
  }

  /**
   * Resolve boundary between two consecutive scenes (D2).
   */
  private _resolveBoundary(
    outScene: InternalScene,
    inScene: InternalScene,
    warnings: SequencerWarning[]
  ): ResolvedBoundary {
    const outType = outScene.transitionOut?.type ?? 'cut';
    const inType = inScene.transitionIn?.type ?? 'cut';

    const hasOverlap = inScene.startFrame < outScene.endFrame;
    const overlapFrames = hasOverlap ? outScene.endFrame - inScene.startFrame : 0;

    // D2 resolution matrix
    // OBJ-214: descent, ascent, environment_morph are treated like crossfade (require overlap)
    if (isCrossfadeLikeType(outType)) {
      if (!hasOverlap) {
        // Crossfade-like types require overlap
        warnings.push({
          code: 'CROSSFADE_NO_OVERLAP',
          sceneId: outScene.id,
          message: `Scene '${outScene.id}' has ${outType} transition_out but scenes don't overlap in time. Falling back to cut.`,
        });
        return {
          outgoingSceneId: outScene.id,
          incomingSceneId: inScene.id,
          effectiveType: 'cut',
          effectiveEasing: 'linear',
          overlapStartFrame: -1,
          overlapEndFrame: -1,
        };
      }

      // Crossfade-like types take precedence
      if (inType === 'dip_to_black') {
        warnings.push({
          code: 'TRANSITION_CONFLICT',
          sceneId: outScene.id,
          message: `Transition conflict at boundary between '${outScene.id}' (${outType}) and '${inScene.id}' (dip_to_black). ${outType} takes precedence.`,
        });
      }

      // Check duration mismatch
      const specDuration = outScene.transitionOut?.duration ?? 0;
      const specFrames = Math.round(specDuration * this.fps);
      if (Math.abs(specFrames - overlapFrames) > 1) {
        warnings.push({
          code: 'TRANSITION_DURATION_MISMATCH',
          sceneId: outScene.id,
          message: `Scene '${outScene.id}' ${outType} spec duration (${specFrames} frames) differs from actual overlap (${overlapFrames} frames).`,
        });
      }

      // Easing resolution: A.transition_out.easing ?? B.transition_in.easing ?? 'linear'
      const easing: EasingName = outScene.transitionOut?.easing ?? inScene.transitionIn?.easing ?? 'linear';

      return {
        outgoingSceneId: outScene.id,
        incomingSceneId: inScene.id,
        effectiveType: 'crossfade',
        effectiveEasing: easing,
        overlapStartFrame: inScene.startFrame,
        overlapEndFrame: outScene.endFrame,
      };
    }

    if (outType === 'dip_to_black') {
      if (isCrossfadeLikeType(inType)) {
        warnings.push({
          code: 'TRANSITION_CONFLICT',
          sceneId: outScene.id,
          message: `Transition conflict at boundary between '${outScene.id}' (dip_to_black) and '${inScene.id}' (crossfade). Using independent fades.`,
        });
      }

      return this._buildIndependentFadesBoundary(outScene, inScene);
    }

    // outType === 'cut'
    if (isCrossfadeLikeType(inType)) {
      warnings.push({
        code: 'TRANSITION_CONFLICT',
        sceneId: outScene.id,
        message: `Transition conflict at boundary between '${outScene.id}' (cut) and '${inScene.id}' (${inType}). Using independent fades. Incoming scene treated as fade-in.`,
      });
      return this._buildIndependentFadesBoundary(outScene, inScene);
    }

    if (inType === 'dip_to_black') {
      return this._buildIndependentFadesBoundary(outScene, inScene);
    }

    // Both cut
    return {
      outgoingSceneId: outScene.id,
      incomingSceneId: inScene.id,
      effectiveType: 'cut',
      effectiveEasing: 'linear',
      overlapStartFrame: -1,
      overlapEndFrame: -1,
    };
  }

  private _buildIndependentFadesBoundary(
    outScene: InternalScene,
    inScene: InternalScene,
  ): ResolvedBoundary {
    const outSpec = outScene.transitionOut;
    const inSpec = inScene.transitionIn;

    // Compute the union of both fade windows
    let earliestFadeStart = Infinity;
    let latestFadeEnd = -Infinity;

    if (outSpec && isFadeType(outSpec.type)) {
      const durationFrames = Math.round(outSpec.duration * this.fps);
      if (durationFrames > 0) {
        const fadeStart = Math.max(outScene.endFrame - durationFrames, outScene.startFrame);
        earliestFadeStart = Math.min(earliestFadeStart, fadeStart);
        latestFadeEnd = Math.max(latestFadeEnd, outScene.endFrame);
      }
    }

    if (inSpec && isFadeType(inSpec.type)) {
      const durationFrames = Math.round(inSpec.duration * this.fps);
      if (durationFrames > 0) {
        const fadeEnd = Math.min(inScene.startFrame + durationFrames, inScene.endFrame);
        earliestFadeStart = Math.min(earliestFadeStart, inScene.startFrame);
        latestFadeEnd = Math.max(latestFadeEnd, fadeEnd);
      }
    }

    const easing: EasingName = outSpec?.easing ?? inSpec?.easing ?? 'ease_in_out';

    if (earliestFadeStart === Infinity) {
      return {
        outgoingSceneId: outScene.id,
        incomingSceneId: inScene.id,
        effectiveType: 'independent_fades',
        effectiveEasing: easing,
        overlapStartFrame: -1,
        overlapEndFrame: -1,
      };
    }

    return {
      outgoingSceneId: outScene.id,
      incomingSceneId: inScene.id,
      effectiveType: 'independent_fades',
      effectiveEasing: easing,
      overlapStartFrame: earliestFadeStart,
      overlapEndFrame: latestFadeEnd,
    };
  }

  /**
   * Returns the rendering plan for a specific frame.
   * Pure function: same frame number always returns the same FramePlan.
   */
  planFrame(frame: number): FramePlan {
    if (frame < 0 || frame >= this.totalFrames) {
      throw new SequencerError(
        'FRAME_OUT_OF_RANGE',
        `Frame ${frame} is out of range. Valid range: [0, ${this.totalFrames})`,
      );
    }

    const timestamp = frame / this.fps;
    const passes: RenderPassPlan[] = [];

    // Find all active scenes at this frame
    const activeScenes: InternalScene[] = [];
    for (const scene of this._scenes) {
      if (frame >= scene.startFrame && frame < scene.endFrame) {
        activeScenes.push(scene);
      }
    }

    if (activeScenes.length === 0) {
      return {
        frame,
        timestamp,
        passes: [],
        requiredSceneIds: [],
        activeSceneIds: [],
        isGap: true,
      };
    }

    // Check if any crossfade boundary is active at this frame
    for (const boundary of this.boundaries) {
      if (boundary.effectiveType === 'crossfade' &&
          frame >= boundary.overlapStartFrame &&
          frame < boundary.overlapEndFrame) {
        // Crossfade is active
        const outScene = this._scenes.find(s => s.id === boundary.outgoingSceneId)!;
        const inSceneObj = this._scenes.find(s => s.id === boundary.incomingSceneId)!;

        const result = computeTransitionOpacity(
          'crossfade',
          frame,
          boundary.overlapStartFrame,
          boundary.overlapEndFrame,
          boundary.effectiveEasing,
        );

        const outNT = this._normalizedTime(timestamp, outScene);
        const inNT = this._normalizedTime(timestamp, inSceneObj);

        // Handle any other scenes active at this frame (3+ overlap)
        const crossfadeIds = new Set([boundary.outgoingSceneId, boundary.incomingSceneId]);
        const otherScenes = activeScenes.filter(s => !crossfadeIds.has(s.id));

        // Add other scenes first
        for (const other of otherScenes) {
          passes.push({
            sceneId: other.id,
            normalizedTime: this._normalizedTime(timestamp, other),
            opacity: this._computeSceneOpacity(frame, other, boundary),
          });
        }

        // Outgoing scene first (per compositing order)
        passes.push({
          sceneId: outScene.id,
          normalizedTime: outNT,
          opacity: result.outgoingOpacity,
        });

        // Incoming scene second
        passes.push({
          sceneId: inSceneObj.id,
          normalizedTime: inNT,
          opacity: result.incomingOpacity,
        });

        const sceneIds = passes.map(p => p.sceneId);
        return {
          frame,
          timestamp,
          passes,
          requiredSceneIds: [...new Set(sceneIds)],
          activeSceneIds: [...new Set(sceneIds)],
          isGap: false,
        };
      }
    }

    // No crossfade active — build passes for all active scenes
    for (const scene of activeScenes) {
      const opacity = this._computeSceneOpacity(frame, scene, null);
      passes.push({
        sceneId: scene.id,
        normalizedTime: this._normalizedTime(timestamp, scene),
        opacity,
      });
    }

    const sceneIds = passes.map(p => p.sceneId);
    return {
      frame,
      timestamp,
      passes,
      requiredSceneIds: [...new Set(sceneIds)],
      activeSceneIds: [...new Set(sceneIds)],
      isGap: false,
    };
  }

  /**
   * Compute normalized time for a scene at a given timestamp.
   */
  private _normalizedTime(timestamp: number, scene: InternalScene): number {
    return Math.max(0, Math.min(1, (timestamp - scene.startTime) / scene.duration));
  }

  /**
   * Compute opacity for a scene at a given frame, considering independent fades.
   * activeCrossfade is non-null if a crossfade boundary is currently active (for D14 override).
   */
  private _computeSceneOpacity(
    frame: number,
    scene: InternalScene,
    activeCrossfade: ResolvedBoundary | null,
  ): number {
    let opacity = 1.0;

    // Check if this scene has a fade-in modifier
    if (scene.hasFadeIn && frame >= scene.fadeInStartFrame && frame < scene.fadeInEndFrame) {
      // D14: If this frame is also in a crossfade window involving this scene, crossfade takes precedence
      if (activeCrossfade &&
          activeCrossfade.effectiveType === 'crossfade' &&
          frame >= activeCrossfade.overlapStartFrame &&
          frame < activeCrossfade.overlapEndFrame &&
          (activeCrossfade.outgoingSceneId === scene.id || activeCrossfade.incomingSceneId === scene.id)) {
        // Crossfade handles this scene's opacity — do nothing
      } else {
        const fadeLength = scene.fadeInEndFrame - scene.fadeInStartFrame;
        if (fadeLength > 0) {
          const t = (frame - scene.fadeInStartFrame) / fadeLength;
          const easingFn = getEasing(scene.fadeInEasing);
          opacity = easingFn(t);
        }
      }
    }

    // Check if this scene has a fade-out modifier
    if (scene.hasFadeOut && frame >= scene.fadeOutStartFrame && frame < scene.fadeOutEndFrame) {
      // D14: crossfade takes precedence
      if (activeCrossfade &&
          activeCrossfade.effectiveType === 'crossfade' &&
          frame >= activeCrossfade.overlapStartFrame &&
          frame < activeCrossfade.overlapEndFrame &&
          (activeCrossfade.outgoingSceneId === scene.id || activeCrossfade.incomingSceneId === scene.id)) {
        // Crossfade handles this scene's opacity — do nothing
      } else {
        const fadeLength = scene.fadeOutEndFrame - scene.fadeOutStartFrame;
        if (fadeLength > 0) {
          const t = (frame - scene.fadeOutStartFrame) / fadeLength;
          const easingFn = getEasing(scene.fadeOutEasing);
          opacity = 1 - easingFn(t);
        }
      }
    }

    return opacity;
  }
}
