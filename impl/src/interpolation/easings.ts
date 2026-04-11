/**
 * Easing functions for depthkit animation interpolation.
 *
 * An easing function maps normalized time t in [0,1] to eased time t' in [0,1].
 * Behavior outside [0,1] is undefined.
 *
 * All six functions satisfy:
 *   f(0) === 0  (exact, boundary special-case)
 *   f(1) === 1  (exact, boundary special-case)
 *   Monotonically non-decreasing on [0, 1]
 *
 * @module
 */

/**
 * An easing function maps normalized time t in [0,1] to eased time t' in [0,1].
 * Behavior outside [0,1] is undefined (see design notes).
 */
export type EasingFn = (t: number) => number;

/** Named easing registry key. These names appear in manifests. */
export type EasingName =
  | 'linear'
  | 'ease_in'
  | 'ease_out'
  | 'ease_in_out'
  | 'ease_out_cubic'
  | 'ease_in_out_cubic';

const VALID_EASING_NAMES: readonly EasingName[] = [
  'linear',
  'ease_in',
  'ease_out',
  'ease_in_out',
  'ease_out_cubic',
  'ease_in_out_cubic',
] as const;

// --- Easing function implementations ---

/** Identity: t' = t */
const linear: EasingFn = (t: number): number => {
  if (t === 0) return 0;
  if (t === 1) return 1;
  return t;
};

/** Quadratic ease-in: t' = t^2 */
const ease_in: EasingFn = (t: number): number => {
  if (t === 0) return 0;
  if (t === 1) return 1;
  return t * t;
};

/** Quadratic ease-out: t' = 1 - (1-t)^2 */
const ease_out: EasingFn = (t: number): number => {
  if (t === 0) return 0;
  if (t === 1) return 1;
  const inv = 1 - t;
  return 1 - inv * inv;
};

/** Quadratic ease-in-out: t < 0.5 ? 2t^2 : 1 - (-2t+2)^2/2 */
const ease_in_out: EasingFn = (t: number): number => {
  if (t === 0) return 0;
  if (t === 1) return 1;
  if (t < 0.5) {
    return 2 * t * t;
  }
  const v = -2 * t + 2;
  return 1 - (v * v) / 2;
};

/** Cubic ease-out: t' = 1 - (1-t)^3 */
const ease_out_cubic: EasingFn = (t: number): number => {
  if (t === 0) return 0;
  if (t === 1) return 1;
  const inv = 1 - t;
  return 1 - inv * inv * inv;
};

/** Cubic ease-in-out: t < 0.5 ? 4t^3 : 1 - (-2t+2)^3/2 */
const ease_in_out_cubic: EasingFn = (t: number): number => {
  if (t === 0) return 0;
  if (t === 1) return 1;
  if (t < 0.5) {
    return 4 * t * t * t;
  }
  const v = -2 * t + 2;
  return 1 - (v * v * v) / 2;
};

/**
 * Registry mapping easing names to functions.
 * Keyed by EasingName. Used for manifest-driven lookups.
 */
export const easings: Record<EasingName, EasingFn> = {
  linear,
  ease_in,
  ease_out,
  ease_in_out,
  ease_out_cubic,
  ease_in_out_cubic,
};

/**
 * Retrieves an easing function by name.
 * @throws {Error} if name is not a valid EasingName. Error message must include
 *   the invalid name and the list of valid names.
 */
export function getEasing(name: string): EasingFn {
  if (!isEasingName(name)) {
    throw new Error(
      `Unknown easing name '${name}'. Valid names: ${VALID_EASING_NAMES.join(', ')}`
    );
  }
  return easings[name];
}

/**
 * Type guard: returns true if input is a valid EasingName.
 */
export function isEasingName(name: string): name is EasingName {
  return VALID_EASING_NAMES.includes(name as EasingName);
}
