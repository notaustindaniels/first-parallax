/**
 * Transition preset definitions for depthkit.
 *
 * Registry of built-in transition types with their default behavior,
 * type guards, and lookup functions.
 *
 * @module
 */
import type { EasingName } from '../interpolation/easings.js';
import type { TransitionTypeName } from './types.js';
/**
 * Definition of a transition preset's default behavior.
 */
export interface TransitionPresetDefinition {
    /** Human-readable description for SKILL.md / documentation. */
    description: string;
    /** Default easing if not overridden in the manifest. */
    defaultEasing: EasingName;
    /**
     * Whether this transition type creates an overlap window
     * where both scenes must render simultaneously.
     * - 'cut': false (no overlap, instantaneous switch)
     * - 'crossfade': true (both scenes render with complementary opacity)
     * - 'dip_to_black': false (scenes never render simultaneously)
     */
    requiresOverlap: boolean;
    /**
     * Whether this transition type requires a duration > 0.
     * 'cut' does not; 'crossfade' and 'dip_to_black' do.
     */
    requiresDuration: boolean;
}
/**
 * Registry of all built-in transition presets.
 */
export declare const transitionPresets: Record<TransitionTypeName, TransitionPresetDefinition>;
/**
 * Type guard: returns true if the input is a valid TransitionTypeName.
 */
export declare function isTransitionTypeName(name: string): name is TransitionTypeName;
/**
 * Retrieves a preset definition by name.
 * @throws {Error} if name is not a valid TransitionTypeName.
 *   Error message must include the invalid name and list valid names.
 */
export declare function getTransitionPreset(name: string): TransitionPresetDefinition;
//# sourceMappingURL=presets.d.ts.map