import { SpringDynamics } from './spring-dynamics.js';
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
/**
 * Reduced drag scale for spring mode. The spring's own damping coefficient
 * handles the primary response character (underdamped oscillation, critical
 * settling, overdamped convergence). Post-spring drag adds a secondary
 * air-resistance effect that differentiates profiles with different drag
 * values without overwhelming the spring's designed behavior.
 */
const SPRING_DRAG_SCALE = 12;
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
    config;
    position = [0, 0, 0];
    velocity = [0, 0, 0];
    currentLookAt = [0, 0, 0];
    currentAttractor = [0, 0, 0];
    frameCount = 0;
    positionSpring = null;
    lookAtSpring = null;
    lookAtVelocity = [0, 0, 0];
    constructor(config) {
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
            }
            else {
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
        this.lookAtVelocity = [0, 0, 0];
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
        if (this.positionSpring && this.lookAtSpring) {
            // Spring-based dynamics mode (OBJ-201)
            // For underdamped mode, drag is incorporated into the spring damping
            // coefficient (see constructor). For other modes, the spring's auto-damping
            // handles the response character.
            const posResult = this.positionSpring.step3D(this.position, this.velocity, attractorTarget, dt);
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
            const lookResult = this.lookAtSpring.step3D(this.currentLookAt, this.lookAtVelocity, lookAtTarget, dt);
            this.currentLookAt = lookResult.value;
            this.lookAtVelocity = lookResult.velocity;
        }
        else {
            // Original force/drag attractor model (OBJ-200)
            // Compute direction and distance from camera to attractor
            const toAttractor = vecSub(attractorTarget, this.position);
            const distance = vecLength(toAttractor);
            // 1. Compute attractor force (piecewise model)
            let force = [0, 0, 0];
            if (distance > 1e-10) {
                let forceMag;
                if (distance >= MIN_DIST_CLAMP) {
                    forceMag = this.config.attractorStrength / distance;
                }
                else {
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
                effectiveSmoothing = 1 - Math.pow(1 - smoothing, dt * 30);
            }
            this.currentLookAt = vecLerp(this.currentLookAt, lookAtTarget, effectiveSmoothing);
        }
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
//# sourceMappingURL=physics-camera.js.map