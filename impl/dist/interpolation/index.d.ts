/**
 * Interpolation, easing, and spring utilities for depthkit.
 *
 * Isomorphic module — runs identically in Node.js and headless Chromium.
 * Pure math, zero platform dependencies, zero runtime dependencies outside this module.
 *
 * @module
 */
export { interpolate } from './interpolate.js';
export type { InterpolateOptions } from './interpolate.js';
export { spring, DEFAULT_SPRING_CONFIG } from './spring.js';
export type { SpringConfig } from './spring.js';
export { easings, getEasing, isEasingName } from './easings.js';
export type { EasingFn, EasingName } from './easings.js';
export { interpolateOpacityKeyframes } from './opacity.js';
export type { OpacityKeyframeInput } from './opacity.js';
//# sourceMappingURL=index.d.ts.map