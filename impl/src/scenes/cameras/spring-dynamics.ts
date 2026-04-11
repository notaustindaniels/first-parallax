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
export function autoDamping(mode: SpringConfig['mode'], stiffness: number, mass: number): number {
  const criticalDamping = 2 * Math.sqrt(stiffness * mass);
  switch (mode) {
    case 'critical':
      return criticalDamping; // ζ = 1.0
    case 'underdamped':
      return 0.4 * criticalDamping; // ζ ≈ 0.4
    case 'overdamped':
      return 2.0 * criticalDamping; // ζ ≈ 2.0
    case 'custom':
      return criticalDamping; // sensible default for custom mode
  }
}

const DEFAULT_CONFIG: SpringConfig = {
  stiffness: 150,
  damping: 0, // will be auto-calculated
  mass: 1.0,
  mode: 'critical',
};

export class SpringDynamics {
  private config: SpringConfig;

  constructor(config: Partial<SpringConfig>) {
    // Fill defaults
    const merged: SpringConfig = { ...DEFAULT_CONFIG, ...config };

    // Auto-calculate damping for non-custom modes (or if damping wasn't explicitly provided)
    if (merged.mode !== 'custom' || !('damping' in config) || config.damping === undefined) {
      if (merged.mode !== 'custom') {
        merged.damping = autoDamping(merged.mode, merged.stiffness, merged.mass);
      } else if (merged.damping === 0 || merged.damping === undefined) {
        // custom mode without explicit damping: use critical as sensible default
        merged.damping = autoDamping('critical', merged.stiffness, merged.mass);
      }
    }

    this.config = merged;
  }

  /** Get the resolved config (for testing) */
  getConfig(): SpringConfig {
    return { ...this.config };
  }

  /** Compute damping ratio ζ = c / (2·√(k·m)) */
  getDampingRatio(): number {
    const { damping, stiffness, mass } = this.config;
    const criticalDamping = 2 * Math.sqrt(stiffness * mass);
    if (criticalDamping === 0) return 0;
    return damping / criticalDamping;
  }

  /**
   * Step the spring simulation forward by dt using semi-implicit Euler integration.
   * @param currentValue - Current position (scalar)
   * @param currentVelocity - Current velocity (scalar)
   * @param target - Target position (scalar)
   * @param dt - Time step in seconds
   * @returns { value: number, velocity: number }
   */
  step(
    currentValue: number,
    currentVelocity: number,
    target: number,
    dt: number,
  ): { value: number; velocity: number } {
    if (dt === 0) {
      return { value: currentValue, velocity: currentVelocity };
    }

    const { stiffness, damping, mass } = this.config;

    // For numerical stability with large dt, subdivide into smaller steps.
    // Semi-implicit Euler is energy-stable when ω₀·dt is small.
    // Use a conservative limit of ω₀·dt_sub < 0.25 for good energy conservation.
    const omega0 = Math.sqrt(Math.abs(stiffness) / mass);
    const maxDt = omega0 > 0 ? Math.min(0.1 / omega0, 1 / 240) : 1 / 240;
    const steps = Math.max(1, Math.ceil(Math.abs(dt) / maxDt));
    const subDt = dt / steps;

    let value = currentValue;
    let velocity = currentVelocity;

    for (let i = 0; i < steps; i++) {
      // Spring force: F = -k * (x - target) = k * (target - x)
      const springForce = stiffness * (target - value);
      // Damping force: F = -c * velocity
      const dampingForce = -damping * velocity;
      // Total acceleration: a = (F_spring + F_damping) / mass
      const acceleration = (springForce + dampingForce) / mass;

      // Semi-implicit Euler: update velocity first, then position
      velocity = velocity + acceleration * subDt;
      value = value + velocity * subDt;
    }

    return { value, velocity };
  }

  /**
   * Step for 3D vectors. Applies spring independently to each axis.
   */
  step3D(
    current: Vec3,
    velocity: Vec3,
    target: Vec3,
    dt: number,
  ): { value: Vec3; velocity: Vec3 } {
    const x = this.step(current[0], velocity[0], target[0], dt);
    const y = this.step(current[1], velocity[1], target[1], dt);
    const z = this.step(current[2], velocity[2], target[2], dt);

    return {
      value: [x.value, y.value, z.value],
      velocity: [x.velocity, y.velocity, z.velocity],
    };
  }

  /** Has the spring settled within epsilon of the target? */
  isSettled(
    value: number,
    target: number,
    velocity: number,
    epsilon: number = 0.01,
  ): boolean {
    return Math.abs(value - target) < epsilon && Math.abs(velocity) < epsilon;
  }
}
