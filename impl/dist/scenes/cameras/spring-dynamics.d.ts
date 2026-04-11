/**
 * OBJ-201: Spring-Damper Camera Dynamics
 *
 * Extends the PhysicsCamera (OBJ-200) with proper spring-damper math for three
 * distinct response modes:
 * - Critically-damped (ζ=1.0): fastest settling, no overshoot — good for lookAt
 * - Under-damped (ζ≈0.4): oscillates then settles — the FPV whip effect
 * - Over-damped (ζ≈2.0): slow, heavy settling — crane cameras
 *
 * Each axis of camera motion can use a different spring mode.
 *
 * The second-order spring ODE: m·x'' + c·x' + k·(x - target) = 0
 * Where m = mass, c = damping coefficient, k = stiffness, x = position.
 * Damping ratio: ζ = c / (2·√(k·m))
 *
 * Pure math module — no Three.js runtime dependency. Works with plain [x, y, z]
 * number arrays. Uses "plane" terminology per seed vocabulary.
 */
export interface SpringConfig {
    /** Spring constant k. Higher = snappier. Default: 150 */
    stiffness: number;
    /** Damping coefficient c. Default: auto-calculated for critical damping */
    damping: number;
    /** Camera body mass. Default: 1.0 */
    mass: number;
    /** Spring response mode. Default: 'critical' */
    mode: 'critical' | 'underdamped' | 'overdamped' | 'custom';
}
type Vec3 = [number, number, number];
/**
 * Convenience: auto-calculate damping coefficient for a given mode.
 *
 * For 'critical': ζ=1.0, c = 2·√(k·m)
 * For 'underdamped': ζ=0.4, c = 0.8·√(k·m)
 * For 'overdamped': ζ=2.0, c = 4·√(k·m)
 * For 'custom': returns critical damping as a sensible default
 */
export declare function autoDamping(mode: SpringConfig['mode'], stiffness: number, mass: number): number;
export declare class SpringDynamics {
    private config;
    constructor(config: Partial<SpringConfig>);
    /** Get the resolved config (for testing) */
    getConfig(): SpringConfig;
    /** Compute damping ratio ζ = c / (2·√(k·m)) */
    getDampingRatio(): number;
    /**
     * Step the spring simulation forward by dt using semi-implicit Euler integration.
     * @param currentValue - Current position (scalar)
     * @param currentVelocity - Current velocity (scalar)
     * @param target - Target position (scalar)
     * @param dt - Time step in seconds
     * @returns { value: number, velocity: number }
     */
    step(currentValue: number, currentVelocity: number, target: number, dt: number): {
        value: number;
        velocity: number;
    };
    /**
     * Step for 3D vectors. Applies spring independently to each axis.
     */
    step3D(current: Vec3, velocity: Vec3, target: Vec3, dt: number): {
        value: Vec3;
        velocity: Vec3;
    };
    /** Has the spring settled within epsilon of the target? */
    isSettled(value: number, target: number, velocity: number, epsilon?: number): boolean;
}
export {};
//# sourceMappingURL=spring-dynamics.d.ts.map