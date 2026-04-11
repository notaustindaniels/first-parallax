/**
 * Transition type definitions for depthkit.
 *
 * Defines the named transition presets, manifest-level specs, resolved
 * frame-based timing, and opacity result types. Pure type definitions
 * with no runtime code.
 *
 * @module
 */
import type { EasingName } from '../interpolation/easings.js';
/**
 * Named transition type identifier.
 * These names appear in manifests under transition_in / transition_out.
 */
export type TransitionTypeName = 'cut' | 'crossfade' | 'dip_to_black' | 'descent' | 'ascent' | 'environment_morph';
/**
 * Transition specification as it appears in the manifest (per-scene).
 * This is the authored form — what the LLM writes.
 */
export interface TransitionSpec {
    /** The transition type name. */
    type: TransitionTypeName;
    /**
     * Duration of the transition in seconds.
     * Must be >= 0. A duration of 0 is valid and equivalent to 'cut'.
     * For 'cut', duration is ignored (always instantaneous).
     * For 'crossfade' and 'dip_to_black', must be > 0.
     */
    duration: number;
    /**
     * Easing applied to the opacity interpolation.
     * Defaults to 'linear' for crossfade, 'ease_in_out' for dip_to_black.
     * Ignored for 'cut'.
     */
    easing?: EasingName;
}
/**
 * Resolved transition metadata used internally by the scene sequencer
 * and transition renderer. Contains frame-level timing derived from
 * the manifest's second-based TransitionSpec.
 */
export interface ResolvedTransition {
    /** The transition type. */
    type: TransitionTypeName;
    /** Duration in frames (computed from seconds x fps). Always integer >= 0. */
    durationFrames: number;
    /** Easing function name for opacity interpolation. */
    easing: EasingName;
    /**
     * The absolute start frame of the transition window within the composition.
     * For a transition_out on scene A ending at frame 300 with durationFrames=30,
     * overlapStartFrame = 270.
     */
    overlapStartFrame: number;
    /**
     * The absolute end frame of the transition window (exclusive).
     * overlapEndFrame = overlapStartFrame + durationFrames.
     */
    overlapEndFrame: number;
}
/**
 * The opacity values for both scenes during a single frame of a transition.
 */
export interface TransitionOpacityResult {
    /** Opacity of the outgoing (previous) scene. Range [0, 1]. */
    outgoingOpacity: number;
    /** Opacity of the incoming (next) scene. Range [0, 1]. */
    incomingOpacity: number;
}
//# sourceMappingURL=types.d.ts.map