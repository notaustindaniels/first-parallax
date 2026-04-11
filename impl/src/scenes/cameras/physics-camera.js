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
const DEFAULT_CONFIG = {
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
function vecSub(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vecAdd(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function vecScale(v, s) {
    return [v[0] * s, v[1] * s, v[2] * s];
}
function vecLength(v) {
    return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}
function vecClampLength(v, maxLen) {
    const len = vecLength(v);
    if (len <= maxLen || len === 0)
        return v;
    const scale = maxLen / len;
    return [v[0] * scale, v[1] * scale, v[2] * scale];
}
function vecLerp(a, b, t) {
    return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    ];
}
export class PhysicsCamera {
    constructor(config) {
        this.position = [0, 0, 0];
        this.velocity = [0, 0, 0];
        this.currentLookAt = [0, 0, 0];
        this.currentAttractor = [0, 0, 0];
        this.frameCount = 0;
        this.config = { ...DEFAULT_CONFIG, ...config };
    }
    /** Get the resolved config (for testing) */
    getConfig() {
        return { ...this.config };
    }
    /** Reset to initial state (call before rendering begins) */
    reset(startPosition, startLookAt) {
        this.position = [...startPosition];
        this.velocity = [0, 0, 0];
        this.currentLookAt = [...startLookAt];
        this.currentAttractor = [...startPosition];
        this.frameCount = 0;
    }
    /**
     * Advance the simulation by one frame.
     * @param attractorTarget - Where the attractor is right now on the path
     * @param lookAtTarget - Where the camera should eventually look
     * @param dt - Time step in seconds (1/fps)
     * @returns Updated camera state
     */
    step(attractorTarget, lookAtTarget, dt) {
        // Store attractor position
        this.currentAttractor = [...attractorTarget];
        // Compute direction and distance from camera to attractor
        const toAttractor = vecSub(attractorTarget, this.position);
        const distance = vecLength(toAttractor);
        // 1. Compute attractor force (piecewise model)
        // For d >= MIN_DIST_CLAMP: F = strength / d (inverse-distance, closer = stronger)
        // For d < MIN_DIST_CLAMP:  F = strength * d (linear spring, goes to 0 at d=0)
        // Continuous at d = MIN_DIST_CLAMP, smooth zero at d=0 (no singularity)
        let force = [0, 0, 0];
        if (distance > 1e-10) {
            let forceMag;
            if (distance >= MIN_DIST_CLAMP) {
                // Inverse-distance zone: closer = stronger pull
                forceMag = this.config.attractorStrength / distance;
            }
            else {
                // Linear spring zone: force decreases to zero at attractor
                // F = strength * (d / MIN_DIST_CLAMP²) gives continuity at d=MIN_DIST_CLAMP
                forceMag = this.config.attractorStrength * distance / (MIN_DIST_CLAMP * MIN_DIST_CLAMP);
            }
            const direction = [
                toAttractor[0] / distance,
                toAttractor[1] / distance,
                toAttractor[2] / distance,
            ];
            force = vecScale(direction, forceMag);
        }
        // 2. Apply velocity damping (mass-dependent)
        // damping = drag × DRAG_SCALE × dt / mass, clamped for stability
        // Heavier cameras damp slower → more momentum → more overshoot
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
        let effectiveSmoothing;
        if (smoothing >= 1.0) {
            effectiveSmoothing = 1.0;
        }
        else if (smoothing <= 0.0) {
            effectiveSmoothing = 0.0;
        }
        else {
            // Frame-rate aware smoothing using exponential interpolation
            effectiveSmoothing = 1 - Math.pow(1 - smoothing, dt * 30);
        }
        this.currentLookAt = vecLerp(this.currentLookAt, lookAtTarget, effectiveSmoothing);
        this.frameCount++;
        return this.getState();
    }
    /** Get current state without advancing */
    getState() {
        return {
            position: [...this.position],
            velocity: [...this.velocity],
            lookAt: [...this.currentLookAt],
            attractorPosition: [...this.currentAttractor],
            frame: this.frameCount,
        };
    }
}
