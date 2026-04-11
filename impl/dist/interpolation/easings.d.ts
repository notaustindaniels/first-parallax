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
export type EasingName = 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out' | 'ease_out_cubic' | 'ease_in_out_cubic';
/**
 * Registry mapping easing names to functions.
 * Keyed by EasingName. Used for manifest-driven lookups.
 */
export declare const easings: Record<EasingName, EasingFn>;
/**
 * Retrieves an easing function by name.
 * @throws {Error} if name is not a valid EasingName. Error message must include
 *   the invalid name and the list of valid names.
 */
export declare function getEasing(name: string): EasingFn;
/**
 * Type guard: returns true if input is a valid EasingName.
 */
export declare function isEasingName(name: string): name is EasingName;
//# sourceMappingURL=easings.d.ts.map