/**
 * Interpolation function for depthkit animation.
 *
 * Maps a value from an input range to an output range, applying an easing function.
 * Used by camera path presets and scene transitions.
 *
 * @module
 */
import { type EasingFn, type EasingName } from './easings.js';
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
export declare function interpolate(value: number, inputRange: [number, number], outputRange: [number, number], options?: InterpolateOptions): number;
//# sourceMappingURL=interpolate.d.ts.map