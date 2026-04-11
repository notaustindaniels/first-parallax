import { SpringDynamics } from './spring-dynamics.js';

/**
 * OBJ-200: Physics-Based Camera Attractor System
 *
 * A force-driven camera physics simulation. The camera is a rigid body with mass,
 * pulled toward a moving attractor point along the camera path by a distance-based
 * force. This produces natural momentum, overshoot on corners, and
 * fast-on-straights/slow-on-turns behavior like real FPV drone footage.
 *
 * The attractor target moves along the predefined camera path; the camera body
 * chases it with configurable force, mass, and damping — the "heavy drone chasing
 * a point" effect.
 *
 * Force model: F = strength × direction / max(distance, MIN_DIST_CLAMP)
 * - Closer to attractor = stronger pull (snapping to target)
 * - Further from attractor = weaker pull (coasting)
 * - Capped at minimum distance to prevent singularity
 *
 * Drag model: per-step velocity damping, mass-dependent
 * - velocity *= (1 - min(drag × DRAG_SCALE × dt / mass, MAX_DAMP))
 * - Then force impulse is added
 * - Heavier cameras damp slower (more momentum/overshoot)
 * - Clamped for numerical stability at extreme parameters
 *
 * Pure math module — no Three.js runtime dependency. Works with plain [x, y, z]
 * number arrays. Uses "plane" terminology per seed vocabulary.
 */

export interface PhysicsCameraConfig {
  /** Camera body mass. Higher = more sluggish. Default: 1.0 */
  mass: number;
  /** Force magnitude for attractor. Default: 300 */
  attractorStrength: number;
  /** Velocity damping. 0 = frictionless, 1 = heavy. Default: 0.15 */
  drag: number;
  /** How quickly camera orientation follows target. 0-1, lower = laggier. Default: 0.08 */
  lookAtSmoothing: number;
  /** Speed cap to prevent blowup (world units/sec). Default: 50 */
  maxSpeed: number;
  /** How far ahead on the path the attractor sits (0-1 normalized). Default: 0.05 */
  attractorLeadTime: number;
  /** Spring mode for position dynamics. When set, uses SpringDynamics instead of force/drag model. */
  springMode?: 'critical' | 'underdamped' | 'overdamped' | 'custom';
  /** Spring stiffness. Only used when springMode is set. Default: 150 */
  stiffness?: number;
}

export interface PhysicsCameraState {
  position: [number, number, number];
  velocity: [number, number, number];
  lookAt: [number, number, number];
  attractorPosition: [number, number, number];
  frame: number;
}

type Vec3 = [number, number, number];

const DEFAULT_CONFIG: PhysicsCameraConfig = {
  mass: 1.0,
  attractorStrength: 300,
  drag: 0.15,
  lookAtSmoothing: 0.08,
  maxSpeed: 50,
  attractorLeadTime: 0.05,
};

/**
 * Minimum distance clamp for force calculation.
 * Prevents force singularity near the attractor while preserving
 * inverse-distance behavior at moderate to large distances.
 */
const MIN_DIST_CLAMP = 1.0;

/**
 * Drag scaling factor. Converts the user-facing drag coefficient (0-1 range)
 * into physically meaningful damping. With drag=0.15, mass=1, dt=1/30:
 * damping per step = 0.15 × 20 / 30 = 0.1 (10% velocity reduction per step).
 */
const DRAG_SCALE = 20;

/**
 * Maximum damping fraction per step. Prevents numerical instability when
 * mass is very small or drag is very high. Camera always retains at least
 * (1 - MAX_DAMP) fraction of its velocity.
 */
const MAX_DAMP_PER_STEP = 0.95;

/**
 * Reduced drag scale for spring mode. The spring's own damping coefficient
 * handles the primary response character (underdamped oscillation, critical
 * settling, overdamped convergence). Post-spring drag adds a secondary
 * air-resistance effect that differentiates profiles with different drag
 * values without overwhelming the spring's designed behavior.
 */
const SPRING_DRAG_SCALE = 12;

function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vecScale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function vecLength(v: Vec3): number {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

function vecClampLength(v: Vec3, maxLen: number): Vec3 {
  const len = vecLength(v);
  if (len <= maxLen || len === 0) return v;
  const scale = maxLen / len;
  return [v[0] * scale, v[1] * scale, v[2] * scale];
}

function vecLerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export class PhysicsCamera {
  private config: PhysicsCameraConfig;
  private position: Vec3 = [0, 0, 0];
  private velocity: Vec3 = [0, 0, 0];
  private currentLookAt: Vec3 = [0, 0, 0];
  private currentAttractor: Vec3 = [0, 0, 0];
  private frameCount: number = 0;
  private positionSpring: SpringDynamics | null = null;
  private lookAtSpring: SpringDynamics | null = null;
  private lookAtVelocity: Vec3 = [0, 0, 0];

  constructor(config: Partial<PhysicsCameraConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    // If springMode is set, create SpringDynamics for position and lookAt
    if (this.config.springMode) {
      const stiffness = this.config.stiffness ?? 150;

      if (this.config.springMode === 'underdamped') {
        // For underdamped mode, use drag to modulate the damping ratio.
        // Lower drag → lower ζ → more overshoot (more dramatic whip/FPV behavior).
        // Base ζ = 0.15, drag scales it: ζ = 0.15 + drag × 2.5
        // - drone_whip (drag=0.03): ζ ≈ 0.225 → dramatic overshoot (~48%)
        // - fpv_aggressive (drag=0.08): ζ ≈ 0.35 → moderate overshoot (~31%)
        const dampingRatio = 0.15 + this.config.drag * 2.5;
        const criticalDamping = 2 * Math.sqrt(stiffness * this.config.mass);
        this.positionSpring = new SpringDynamics({
          mode: 'custom',
          stiffness,
          mass: this.config.mass,
          damping: dampingRatio * criticalDamping,
        });
      } else {
        this.positionSpring = new SpringDynamics({
          mode: this.config.springMode,
          stiffness,
          mass: this.config.mass,
        });
      }

      // LookAt always uses critically-damped spring for smooth orientation
      this.lookAtSpring = new SpringDynamics({
        mode: 'critical',
        stiffness,
        mass: this.config.mass,
      });
    }
  }

  /** Get the resolved config (for testing) */
  getConfig(): PhysicsCameraConfig {
    return { ...this.config };
  }

  /** Reset to initial state (call before rendering begins) */
  reset(startPosition: Vec3, startLookAt: Vec3): void {
    this.position = [...startPosition] as Vec3;
    this.velocity = [0, 0, 0];
    this.currentLookAt = [...startLookAt] as Vec3;
    this.currentAttractor = [...startPosition] as Vec3;
    this.frameCount = 0;
    this.lookAtVelocity = [0, 0, 0];
  }

  /**
   * Advance the simulation by one frame.
   * @param attractorTarget - Where the attractor is right now on the path
   * @param lookAtTarget - Where the camera should eventually look
   * @param dt - Time step in seconds (1/fps)
   * @returns Updated camera state
   */
  step(
    attractorTarget: Vec3,
    lookAtTarget: Vec3,
    dt: number,
  ): PhysicsCameraState {
    // Store attractor position
    this.currentAttractor = [...attractorTarget] as Vec3;

    if (this.positionSpring && this.lookAtSpring) {
      // Spring-based dynamics mode (OBJ-201)
      // For underdamped mode, drag is incorporated into the spring damping
      // coefficient (see constructor). For other modes, the spring's auto-damping
      // handles the response character.
      const posResult = this.positionSpring.step3D(
        this.position,
        this.velocity,
        attractorTarget,
        dt,
      );
      this.position = posResult.value;
      this.velocity = posResult.velocity;

      // Apply light air-resistance drag post-spring. Uses a reduced scale
      // (SPRING_DRAG_SCALE) so the spring's response character dominates,
      // but profiles with different drag values produce distinguishable
      // trajectories. This is secondary to the spring's own damping.
      if (this.config.drag > 0) {
        const rawDamping = this.config.drag * SPRING_DRAG_SCALE * dt / this.config.mass;
        const damping = Math.min(rawDamping, MAX_DAMP_PER_STEP);
        this.velocity = vecScale(this.velocity, 1 - damping);
      }

      // Clamp velocity to maxSpeed (prevents blowup with extreme forces)
      this.velocity = vecClampLength(this.velocity, this.config.maxSpeed);

      // LookAt uses critically-damped spring for smooth orientation
      const lookResult = this.lookAtSpring.step3D(
        this.currentLookAt,
        this.lookAtVelocity,
        lookAtTarget,
        dt,
      );
      this.currentLookAt = lookResult.value;
      this.lookAtVelocity = lookResult.velocity;
    } else {
      // Original force/drag attractor model (OBJ-200)
      // Compute direction and distance from camera to attractor
      const toAttractor = vecSub(attractorTarget, this.position);
      const distance = vecLength(toAttractor);

      // 1. Compute attractor force (piecewise model)
      let force: Vec3 = [0, 0, 0];
      if (distance > 1e-10) {
        let forceMag: number;
        if (distance >= MIN_DIST_CLAMP) {
          forceMag = this.config.attractorStrength / distance;
        } else {
          forceMag = this.config.attractorStrength * distance / (MIN_DIST_CLAMP * MIN_DIST_CLAMP);
        }
        const direction: Vec3 = [
          toAttractor[0] / distance,
          toAttractor[1] / distance,
          toAttractor[2] / distance,
        ];
        force = vecScale(direction, forceMag);
      }

      // 2. Apply velocity damping (mass-dependent)
      if (this.config.drag > 0) {
        const rawDamping = this.config.drag * DRAG_SCALE * dt / this.config.mass;
        const damping = Math.min(rawDamping, MAX_DAMP_PER_STEP);
        this.velocity = vecScale(this.velocity, 1 - damping);
      }

      // 3. Apply force impulse (semi-implicit Euler)
      const acceleration = vecScale(force, 1 / this.config.mass);
      this.velocity = vecAdd(this.velocity, vecScale(acceleration, dt));

      // 4. Clamp velocity to maxSpeed
      this.velocity = vecClampLength(this.velocity, this.config.maxSpeed);

      // 5. Update position
      this.position = vecAdd(this.position, vecScale(this.velocity, dt));

      // 6. Smooth lookAt interpolation
      const smoothing = Math.min(1, Math.max(0, this.config.lookAtSmoothing));
      let effectiveSmoothing: number;
      if (smoothing >= 1.0) {
        effectiveSmoothing = 1.0;
      } else if (smoothing <= 0.0) {
        effectiveSmoothing = 0.0;
      } else {
        effectiveSmoothing = 1 - Math.pow(1 - smoothing, dt * 30);
      }
      this.currentLookAt = vecLerp(this.currentLookAt, lookAtTarget, effectiveSmoothing);
    }

    this.frameCount++;

    return this.getState();
  }

  /** Get current state without advancing */
  getState(): PhysicsCameraState {
    return {
      position: [...this.position] as Vec3,
      velocity: [...this.velocity] as Vec3,
      lookAt: [...this.currentLookAt] as Vec3,
      attractorPosition: [...this.currentAttractor] as Vec3,
      frame: this.frameCount,
    };
  }
}
