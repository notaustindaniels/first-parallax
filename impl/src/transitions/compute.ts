/**
 * Transition opacity computation for depthkit.
 *
 * Computes per-frame opacity values for outgoing and incoming scenes
 * during a transition window. Pure function, no state, isomorphic.
 *
 * @module
 */

import { getEasing } from '../interpolation/easings.js';
import type { EasingName } from '../interpolation/easings.js';
import type { TransitionTypeName, TransitionOpacityResult } from './types.js';
import { isTransitionTypeName } from './presets.js';

/**
 * Computes the opacity of the outgoing and incoming scenes for a single frame
 * within a transition window.
 *
 * @param type - The transition type.
 * @param frame - The current absolute frame number within the composition.
 * @param overlapStartFrame - The first frame of the transition window.
 * @param overlapEndFrame - The frame after the last frame of the transition window (exclusive).
 * @param easing - The easing function name to apply to opacity interpolation.
 * @returns The opacity pair for this frame.
 *
 * @throws {Error} if type is not a valid TransitionTypeName.
 * @throws {Error} if easing is not a valid EasingName (for crossfade/dip_to_black only).
 *
 * For type === 'cut':
 *   All parameter validation is skipped. Returns { outgoingOpacity: 0, incomingOpacity: 1 }
 *   immediately regardless of frame, overlapStartFrame, overlapEndFrame, or easing values.
 *
 * For type === 'crossfade' or 'dip_to_black':
 * @throws {Error} if overlapStartFrame >= overlapEndFrame.
 * @throws {Error} if frame < overlapStartFrame or frame >= overlapEndFrame.
 */
export function computeTransitionOpacity(
  type: TransitionTypeName,
  frame: number,
  overlapStartFrame: number,
  overlapEndFrame: number,
  easing: EasingName
): TransitionOpacityResult {
  // Cut bypasses all validation (D3)
  if (type === 'cut') {
    return { outgoingOpacity: 0, incomingOpacity: 1 };
  }

  // Validate type
  if (!isTransitionTypeName(type)) {
    throw new Error(
      `Unknown transition type '${type}'. Valid types: cut, crossfade, dip_to_black`
    );
  }

  // Validate overlap range
  if (overlapStartFrame >= overlapEndFrame) {
    throw new Error(
      `Overlap range is invalid: overlapStartFrame (${overlapStartFrame}) must be less than overlapEndFrame (${overlapEndFrame})`
    );
  }

  // Validate frame is within window
  if (frame < overlapStartFrame || frame >= overlapEndFrame) {
    throw new Error(
      `Frame ${frame} is outside the overlap window [${overlapStartFrame}, ${overlapEndFrame})`
    );
  }

  // Validate easing (will throw via getEasing if invalid)
  const easingFn = getEasing(easing);

  const durationFrames = overlapEndFrame - overlapStartFrame;

  if (type === 'crossfade' || type === 'descent' || type === 'ascent' || type === 'environment_morph') {
    const t = (frame - overlapStartFrame) / durationFrames;
    const tPrime = easingFn(t);
    return {
      outgoingOpacity: 1 - tPrime,
      incomingOpacity: tPrime,
    };
  }

  // dip_to_black
  const midpoint = Math.floor(durationFrames / 2);
  const relativeFrame = frame - overlapStartFrame;

  if (relativeFrame < midpoint) {
    // Phase 1: outgoing fades out
    const t = relativeFrame / midpoint;
    const tPrime = easingFn(t);
    return {
      outgoingOpacity: 1 - tPrime,
      incomingOpacity: 0,
    };
  } else {
    // Phase 2: incoming fades in
    const phase2Length = durationFrames - midpoint;
    const t = (relativeFrame - midpoint) / phase2Length;
    const tPrime = easingFn(t);
    return {
      outgoingOpacity: 0,
      incomingOpacity: tPrime,
    };
  }
}
