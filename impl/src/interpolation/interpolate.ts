/**
 * Interpolation function for depthkit animation.
 *
 * Maps a value from an input range to an output range, applying an easing function.
 * Used by camera path presets and scene transitions.
 *
 * @module
 */

import { type EasingFn, type EasingName, getEasing, isEasingName } from './easings.js';

export interface InterpolateOptions {
  /**
   * Easing function or name. Defaults to 'linear'.
   * Accepts either an EasingFn or an EasingName string.
   */
  easing?: EasingFn | EasingName;

  /**
   * Clamp behavior for input values outside inputRange.
   * 'clamp' (default): clamp t to [0, 1] before easing.
   * 'extend': allow linear extrapolation beyond outputRange (easing NOT applied outside [0,1]).
   */
  extrapolate?: 'clamp' | 'extend';
}

/**
 * Maps a value from an input range to an output range, applying an easing function.
 *
 * @param value - The current value (e.g., frame number). Must not be NaN.
 * @param inputRange - [start, end]. Both must be finite. start < end.
 * @param outputRange - [start, end]. Both must be finite. start may equal or exceed end.
 * @param options - Easing and extrapolation behavior.
 * @returns The interpolated output value.
 * @throws {Error} if value is NaN.
 * @throws {Error} if any element of inputRange or outputRange is NaN or +/-Infinity.
 * @throws {Error} if inputRange[0] >= inputRange[1].
 * @throws {Error} if inputRange or outputRange does not have exactly 2 elements.
 * @throws {Error} if easing is a string that is not a valid EasingName.
 */
export function interpolate(
  value: number,
  inputRange: [number, number],
  outputRange: [number, number],
  options?: InterpolateOptions
): number {
  // --- Validate inputs ---
  if (Number.isNaN(value)) {
    throw new Error('interpolate: value must not be NaN');
  }

  if (
    !Number.isFinite(inputRange[0]) ||
    !Number.isFinite(inputRange[1])
  ) {
    throw new Error('interpolate: inputRange elements must be finite numbers');
  }

  if (
    !Number.isFinite(outputRange[0]) ||
    !Number.isFinite(outputRange[1])
  ) {
    throw new Error('interpolate: outputRange elements must be finite numbers');
  }

  if (inputRange[0] >= inputRange[1]) {
    throw new Error('interpolate: inputRange start must be less than end');
  }

  // --- Resolve easing ---
  const easingOption = options?.easing;
  let easingFn: EasingFn;

  if (easingOption === undefined) {
    easingFn = (t: number) => t; // linear
  } else if (typeof easingOption === 'string') {
    if (!isEasingName(easingOption)) {
      throw new Error(
        `Unknown easing name '${easingOption}'. Valid names: linear, ease_in, ease_out, ease_in_out, ease_out_cubic, ease_in_out_cubic`
      );
    }
    easingFn = getEasing(easingOption);
  } else {
    easingFn = easingOption;
  }

  const extrapolate = options?.extrapolate ?? 'clamp';
  const rangeSize = outputRange[1] - outputRange[0];

  // --- Compute raw t ---
  const t = (value - inputRange[0]) / (inputRange[1] - inputRange[0]);

  // --- Branch on extrapolation mode ---
  if (extrapolate === 'clamp') {
    const clamped = Math.max(0, Math.min(1, t));
    const eased = easingFn(clamped);
    return outputRange[0] + eased * rangeSize;
  }

  // extend mode
  if (t < 0) {
    // Linear extrapolation from start (easing NOT applied)
    return outputRange[0] + t * rangeSize;
  }
  if (t > 1) {
    // Linear extrapolation from eased endpoint (easing NOT applied)
    return outputRange[1] + (t - 1) * rangeSize;
  }

  // Within [0, 1]: apply easing normally
  const eased = easingFn(t);
  return outputRange[0] + eased * rangeSize;
}
