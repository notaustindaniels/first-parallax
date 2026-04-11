/**
 * Transition resolution for depthkit.
 *
 * Converts manifest-level TransitionSpec (seconds-based) into
 * ResolvedTransition (frame-based) for use by the scene sequencer.
 *
 * @module
 */

import { isEasingName } from '../interpolation/easings.js';
import type { EasingName } from '../interpolation/easings.js';
import type { TransitionSpec, ResolvedTransition } from './types.js';
import { isTransitionTypeName, transitionPresets } from './presets.js';

/**
 * Converts a manifest-level TransitionSpec (seconds-based) into a
 * ResolvedTransition (frame-based) for use by the scene sequencer.
 *
 * @param spec - The transition specification from the manifest.
 * @param fps - Composition frames per second. Must be > 0.
 * @param sceneEndFrame - The absolute frame number where the outgoing scene ends
 *   (for transition_out) or the incoming scene starts (for transition_in).
 * @param direction - Whether this is an outgoing or incoming transition.
 *   'out': the overlap window ends at sceneEndFrame.
 *   'in': the overlap window starts at sceneEndFrame.
 *
 * @returns The resolved transition with frame-based timing.
 *
 * @throws {Error} if spec.type is not a valid TransitionTypeName.
 * @throws {Error} if spec.duration < 0.
 * @throws {Error} if spec.type requires a duration > 0 and spec.duration <= 0.
 * @throws {Error} if fps <= 0.
 * @throws {Error} if spec.easing is provided and is not a valid EasingName.
 */
export function resolveTransition(
  spec: TransitionSpec,
  fps: number,
  sceneEndFrame: number,
  direction: 'in' | 'out'
): ResolvedTransition {
  // Validate type
  if (!isTransitionTypeName(spec.type)) {
    throw new Error(
      `Unknown transition type '${spec.type}'. Valid types: cut, crossfade, dip_to_black`
    );
  }

  // Validate fps
  if (fps <= 0) {
    throw new Error(`fps must be > 0, got ${fps}`);
  }

  // Validate duration (for non-cut types)
  // For cut, we skip duration validation since duration is ignored
  if (spec.type !== 'cut') {
    if (spec.duration < 0) {
      throw new Error(`Transition duration must be >= 0, got ${spec.duration}`);
    }

    const preset = transitionPresets[spec.type];
    if (preset.requiresDuration && spec.duration <= 0) {
      throw new Error(
        `Transition type '${spec.type}' requires duration > 0, got ${spec.duration}`
      );
    }
  }

  // Validate easing if provided
  if (spec.easing !== undefined && !isEasingName(spec.easing)) {
    throw new Error(
      `Invalid easing name '${spec.easing}'`
    );
  }

  // Resolve easing: manifest override > preset default
  const preset = transitionPresets[spec.type];
  const easing: EasingName = spec.easing ?? preset.defaultEasing;

  // Compute durationFrames
  let durationFrames: number;
  if (spec.type === 'cut') {
    durationFrames = 0;
  } else {
    durationFrames = Math.round(spec.duration * fps);
  }

  // Compute overlap window
  let overlapStartFrame: number;
  let overlapEndFrame: number;

  if (direction === 'out') {
    overlapEndFrame = sceneEndFrame;
    overlapStartFrame = sceneEndFrame - durationFrames;
  } else {
    overlapStartFrame = sceneEndFrame;
    overlapEndFrame = sceneEndFrame + durationFrames;
  }

  return {
    type: spec.type,
    durationFrames,
    easing,
    overlapStartFrame,
    overlapEndFrame,
  };
}
