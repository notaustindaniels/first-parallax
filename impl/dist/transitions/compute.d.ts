/**
 * Transition opacity computation for depthkit.
 *
 * Computes per-frame opacity values for outgoing and incoming scenes
 * during a transition window. Pure function, no state, isomorphic.
 *
 * @module
 */
import type { EasingName } from '../interpolation/easings.js';
import type { TransitionTypeName, TransitionOpacityResult } from './types.js';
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
export declare function computeTransitionOpacity(type: TransitionTypeName, frame: number, overlapStartFrame: number, overlapEndFrame: number, easing: EasingName): TransitionOpacityResult;
//# sourceMappingURL=compute.d.ts.map