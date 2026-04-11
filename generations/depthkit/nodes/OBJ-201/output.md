# OBJ-201: Spring-Damper Camera Dynamics

## Summary

Extend the PhysicsCamera (OBJ-200) with proper spring-damper math for three distinct response modes: critically-damped (fastest settling, no overshoot), under-damped (oscillates then settles — the FPV whip), and over-damped (slow, heavy settling — crane cameras). Each axis of camera motion can use a different spring mode.

## Design

### Spring Math

The second-order spring ODE: `m·x'' + c·x' + k·(x - target) = 0`

Where `m` = mass, `c` = damping coefficient, `k` = stiffness, `x` = position, `target` = attractor position.

The damping ratio `ζ = c / (2·√(k·m))` determines behavior:
- `ζ < 1`: under-damped (oscillates)
- `ζ = 1`: critically-damped (fastest convergence, no oscillation)
- `ζ > 1`: over-damped (slow convergence, no oscillation)

### Interface

```typescript
// src/scenes/cameras/spring-dynamics.ts

export interface SpringConfig {
  stiffness: number;   // k — Spring constant. Higher = snappier. Default: 150
  damping: number;     // c — Damping coefficient. Default: auto-calculated for critical damping
  mass: number;        // m — From PhysicsCameraConfig. Default: 1.0
  mode: 'critical' | 'underdamped' | 'overdamped' | 'custom';
}

export class SpringDynamics {
  constructor(config: Partial<SpringConfig>);

  /** Compute damping ratio ζ */
  getDampingRatio(): number;

  /**
   * Step the spring simulation forward by dt.
   * @param currentValue - Current position (scalar)
   * @param currentVelocity - Current velocity (scalar)
   * @param target - Target position (scalar)
   * @param dt - Time step
   * @returns { value: number, velocity: number }
   */
  step(currentValue: number, currentVelocity: number, target: number, dt: number): { value: number; velocity: number };

  /**
   * Step for 3D vectors.
   */
  step3D(
    current: [number, number, number],
    velocity: [number, number, number],
    target: [number, number, number],
    dt: number,
  ): { value: [number, number, number]; velocity: [number, number, number] };

  /** Has the spring settled within epsilon of the target? */
  isSettled(value: number, target: number, velocity: number, epsilon?: number): boolean;
}

/** Convenience: auto-calculate damping for a given mode */
export function autoDamping(mode: SpringConfig['mode'], stiffness: number, mass: number): number;
```

### Integration with PhysicsCamera

The PhysicsCamera from OBJ-200 gains a `springMode` option:

```json
{
  "physics": {
    "enabled": true,
    "springMode": "underdamped",
    "stiffness": 180,
    "mass": 1.5
  }
}
```

When `springMode` is set, the PhysicsCamera uses SpringDynamics instead of the basic force/drag model for computing camera position. The lookAt always uses a separate spring (typically critically-damped for smooth orientation).

## Acceptance Criteria

1. `SpringDynamics` class exports from `src/scenes/cameras/spring-dynamics.ts`
2. `mode: 'critical'` auto-calculates damping for ζ=1.0
3. `mode: 'underdamped'` auto-calculates damping for ζ≈0.4 (visibly oscillates then settles)
4. `mode: 'overdamped'` auto-calculates damping for ζ≈2.0 (no oscillation, slow convergence)
5. `step()` with critical damping converges to target within 1% in under 60 frames at 30fps for stiffness=150
6. `step()` with under-damping overshoots the target at least once before settling
7. `step()` with over-damping never overshoots the target
8. `step3D()` applies the spring independently to x, y, z axes
9. `isSettled()` returns true when value is within epsilon of target AND velocity is near zero
10. Deterministic: identical inputs produce identical outputs
11. `autoDamping()` is a pure function that returns the correct damping coefficient for each mode
12. PhysicsCamera integrates SpringDynamics when springMode is specified in config

## Edge Cases

- Target changes every frame (moving attractor): spring never fully settles, which is correct
- Stiffness=0: no spring force, camera drifts on existing velocity
- Very high stiffness (10000): spring is very snappy, may need small dt to remain stable — document the stability boundary
- Negative stiffness: camera repelled from target (should not crash, behavior is valid physics)

## Test Strategy

- Analytical validation: for critically-damped spring with known parameters, verify position at t=0.5s matches the analytical solution within 1%
- Overshoot test: under-damped spring, target suddenly jumps from 0 to 10, verify position exceeds 10 at some point before settling
- No-overshoot test: over-damped spring, same test, verify position never exceeds 10
- Settling time test: measure frames to convergence for each mode, verify critical is fastest
- 3D independence test: apply spring to [1,0,0] target, verify Y and Z stay at zero
