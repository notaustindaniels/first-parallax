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

const VALID_TRANSITION_TYPE_NAMES: readonly TransitionTypeName[] = [
  'cut',
  'crossfade',
  'dip_to_black',
  'descent',
  'ascent',
  'environment_morph',
] as const;

/**
 * Registry of all built-in transition presets.
 */
export const transitionPresets: Record<TransitionTypeName, TransitionPresetDefinition> = {
  cut: {
    description: 'Instantaneous switch. Scene A\'s last frame is immediately followed by Scene B\'s first frame. No opacity animation. Duration is ignored (treated as 0).',
    defaultEasing: 'linear',
    requiresOverlap: false,
    requiresDuration: false,
  },
  crossfade: {
    description: 'During the overlap window, Scene A\'s opacity interpolates from 1 to 0 and Scene B\'s from 0 to 1. Both scenes render simultaneously. The opacity values are complementary: outgoing + incoming = 1.0 at every frame.',
    defaultEasing: 'linear',
    requiresOverlap: true,
    requiresDuration: true,
  },
  dip_to_black: {
    description: 'Two-phase transition. Phase 1 (first half of duration): Scene A\'s opacity interpolates from 1 to 0; Scene B is not rendered. Phase 2 (second half of duration): Scene A is not rendered; Scene B\'s opacity interpolates from 0 to 1. At the midpoint, both opacities are 0 — the frame is fully black. Only one scene is ever active at a time.',
    defaultEasing: 'ease_in_out',
    requiresOverlap: false,
    requiresDuration: true,
  },
  descent: {
    description: 'Cross-environment descent transition. Camera physically descends through a vertical shaft geometry while fog, ambient lighting, and atmosphere transition from above-ground (bright, sky-blue) to underground (dark, cave-like). Outgoing scene fades out, incoming scene fades in over the transition duration. Uses shaft geometry and vertical_descent camera path.',
    defaultEasing: 'ease_in_out',
    requiresOverlap: true,
    requiresDuration: true,
  },
  ascent: {
    description: 'Cross-environment ascent transition. Reverse of descent — camera rises through shaft from underground to surface. Fog, ambient lighting, and atmosphere transition from dark to bright. Outgoing scene fades out, incoming scene fades in.',
    defaultEasing: 'ease_in_out',
    requiresOverlap: true,
    requiresDuration: true,
  },
  environment_morph: {
    description: 'Gradual atmospheric shift without a physical shaft. Fog color, lighting, and background opacity animate over a configurable duration. Scenes cross-fade while atmospheric properties transition. Used for dream-like transitions where the environment dissolves from one setting to another.',
    defaultEasing: 'ease_in_out',
    requiresOverlap: true,
    requiresDuration: true,
  },
};

/**
 * Type guard: returns true if the input is a valid TransitionTypeName.
 */
export function isTransitionTypeName(name: string): name is TransitionTypeName {
  return VALID_TRANSITION_TYPE_NAMES.includes(name as TransitionTypeName);
}

/**
 * Retrieves a preset definition by name.
 * @throws {Error} if name is not a valid TransitionTypeName.
 *   Error message must include the invalid name and list valid names.
 */
export function getTransitionPreset(name: string): TransitionPresetDefinition {
  if (!isTransitionTypeName(name)) {
    throw new Error(
      `Unknown transition type '${name}'. Valid types: ${VALID_TRANSITION_TYPE_NAMES.join(', ')}`
    );
  }
  return transitionPresets[name];
}
