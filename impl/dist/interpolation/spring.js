/**
 * Damped spring physics for depthkit animation.
 *
 * Computes the response of a damped spring system at a given frame.
 * Used for organic/physics-based camera motion.
 *
 * @module
 */
export const DEFAULT_SPRING_CONFIG = Object.freeze({
    damping: 200,
    mass: 0.5,
    stiffness: 10,
});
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
export function spring(frame, fps, config) {
    // --- Validate inputs ---
    if (frame < 0) {
        throw new Error('spring: frame must be >= 0');
    }
    if (fps <= 0) {
        throw new Error('spring: fps must be > 0');
    }
    const merged = {
        damping: config?.damping ?? DEFAULT_SPRING_CONFIG.damping,
        mass: config?.mass ?? DEFAULT_SPRING_CONFIG.mass,
        stiffness: config?.stiffness ?? DEFAULT_SPRING_CONFIG.stiffness,
    };
    if (merged.damping <= 0) {
        throw new Error('spring: damping must be > 0');
    }
    if (merged.mass <= 0) {
        throw new Error('spring: mass must be > 0');
    }
    if (merged.stiffness <= 0) {
        throw new Error('spring: stiffness must be > 0');
    }
    // Frame 0 is always 0
    if (frame === 0) {
        return 0;
    }
    const t = frame / fps;
    const { damping, mass, stiffness } = merged;
    const omega = Math.sqrt(stiffness / mass);
    const zeta = damping / (2 * Math.sqrt(stiffness * mass));
    let response;
    if (zeta >= 1) {
        // Critically or over-damped
        response = 1 - Math.exp(-omega * t) * (1 + omega * t);
    }
    else {
        // Under-damped
        const omegaD = omega * Math.sqrt(1 - zeta * zeta);
        response = 1 - Math.exp(-zeta * omega * t) * Math.cos(omegaD * t);
    }
    // Non-finite guard
    if (!Number.isFinite(response)) {
        throw new Error(`spring: computation produced non-finite result with config damping=${damping}, mass=${mass}, stiffness=${stiffness}`);
    }
    return response;
}
//# sourceMappingURL=spring.js.map