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
export declare class PhysicsCamera {
    private config;
    private position;
    private velocity;
    private currentLookAt;
    private currentAttractor;
    private frameCount;
    private positionSpring;
    private lookAtSpring;
    private lookAtVelocity;
    constructor(config: Partial<PhysicsCameraConfig>);
    /** Get the resolved config (for testing) */
    getConfig(): PhysicsCameraConfig;
    /** Reset to initial state (call before rendering begins) */
    reset(startPosition: Vec3, startLookAt: Vec3): void;
    /**
     * Advance the simulation by one frame.
     * @param attractorTarget - Where the attractor is right now on the path
     * @param lookAtTarget - Where the camera should eventually look
     * @param dt - Time step in seconds (1/fps)
     * @returns Updated camera state
     */
    step(attractorTarget: Vec3, lookAtTarget: Vec3, dt: number): PhysicsCameraState;
    /** Get current state without advancing */
    getState(): PhysicsCameraState;
}
export {};
//# sourceMappingURL=physics-camera.d.ts.map