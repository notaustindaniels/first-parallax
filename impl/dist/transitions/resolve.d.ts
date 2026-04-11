/**
 * Transition resolution for depthkit.
 *
 * Converts manifest-level TransitionSpec (seconds-based) into
 * ResolvedTransition (frame-based) for use by the scene sequencer.
 *
 * @module
 */
import type { TransitionSpec, ResolvedTransition } from './types.js';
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
export declare function resolveTransition(spec: TransitionSpec, fps: number, sceneEndFrame: number, direction: 'in' | 'out'): ResolvedTransition;
//# sourceMappingURL=resolve.d.ts.map