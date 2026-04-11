/**
 * Transition system for depthkit.
 *
 * Defines named transition presets (cut, crossfade, dip_to_black),
 * per-frame opacity computation, and seconds-to-frames resolution.
 *
 * Isomorphic module — runs identically in Node.js and headless Chromium.
 * Pure math, zero platform dependencies.
 *
 * @module
 */
export type { TransitionTypeName, TransitionSpec, ResolvedTransition, TransitionOpacityResult, } from './types.js';
export type { TransitionPresetDefinition } from './presets.js';
export { transitionPresets, isTransitionTypeName, getTransitionPreset, } from './presets.js';
export { computeTransitionOpacity } from './compute.js';
export { resolveTransition } from './resolve.js';
export { buildRenderCommand } from './renderer.js';
export type { CameraStateResolver, BuildRenderCommandOptions } from './renderer.js';
//# sourceMappingURL=index.d.ts.map