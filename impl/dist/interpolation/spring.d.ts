/**
 * Damped spring physics for depthkit animation.
 *
 * Computes the response of a damped spring system at a given frame.
 * Used for organic/physics-based camera motion.
 *
 * @module
 */
export interface SpringConfig {
    /** Damping coefficient. Default: 200. Must be > 0. */
    damping: number;
    /** Mass. Default: 0.5. Must be > 0. */
    mass: number;
    /** Stiffness. Default: 10. Must be > 0. */
    stiffness: number;
}
export declare const DEFAULT_SPRING_CONFIG: Readonly<SpringConfig>;
/**
 * Computes the response of a damped spring system at a given frame.
 * Returns a value representing progress from rest (0) to target (1).
 *
 * The spring always starts at 0 and settles toward 1.
 * For critically/over-damped springs (zeta >= 1), the response is monotonic.
 * For under-damped springs (zeta < 1), the response may overshoot 1 before settling.
 * Output is NOT clamped — callers are responsible for handling overshoot if needed.
 *
 * @param frame - Current frame number (0-based). Must be >= 0.
 * @param fps - Frames per second. Must be > 0.
 * @param config - Spring parameters. All values must be > 0. Merged with DEFAULT_SPRING_CONFIG.
 * @returns Spring response value (unclamped).
 * @throws {Error} if frame < 0, fps <= 0, or any config value <= 0.
 * @throws {Error} if intermediate physics computation produces NaN or +/-Infinity
 *   (degenerate config). Message describes which config values caused the issue.
 */
export declare function spring(frame: number, fps: number, config?: Partial<SpringConfig>): number;
//# sourceMappingURL=spring.d.ts.map