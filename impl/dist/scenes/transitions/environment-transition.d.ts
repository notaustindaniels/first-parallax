/**
 * Cross-environment scene transitions for depthkit (OBJ-214).
 *
 * Implements smooth visual transitions between fundamentally different environments
 * (above-ground ↔ underground, outdoor ↔ indoor, surface ↔ underwater).
 * Uses the vertical shaft geometry (OBJ-208) and vertical camera paths (OBJ-210)
 * for physical transitions, plus atmospheric property blending for environment changes.
 *
 * Three transition types:
 * - `descent`: Above-ground scene transitions to underground via shaft geometry.
 *   Fog color interpolates from sky-blue to cave-dark over transition duration.
 *   The shaft geometry's textured plane surfaces are visible during the descent.
 * - `ascent`: Reverse of descent. Camera rises through shaft from underground to surface.
 * - `environment_morph`: Gradual atmospheric shift without a physical shaft.
 *   Fog, lighting color, and plane opacity animate over a configurable duration.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 * Pure math/data, no Three.js or platform dependencies.
 *
 * @module
 */
/**
 * Configuration for a cross-environment scene transition.
 *
 * Defines the transition type, duration, atmospheric start/end states,
 * and optional shaft geometry and camera path references for physical transitions.
 */
export interface EnvironmentTransitionConfig {
    /** The type of environment transition. */
    type: 'descent' | 'ascent' | 'environment_morph';
    /** Duration of the transition in seconds. Must be > 0. */
    duration: number;
    /** Fog configuration at the start of the transition (t=0). */
    fogFrom: {
        color: string;
        near: number;
        far: number;
    };
    /** Fog configuration at the end of the transition (t=1). */
    fogTo: {
        color: string;
        near: number;
        far: number;
    };
    /** Shaft geometry name for descent/ascent transitions (e.g., 'vertical_shaft'). */
    shaftGeometry?: string;
    /** Camera path to use during the transition (e.g., 'vertical_descent', 'spiral_descent'). */
    cameraPath?: string;
    /** Ambient light hex color at the start of the transition. */
    ambientLightFrom?: string;
    /** Ambient light hex color at the end of the transition. */
    ambientLightTo?: string;
}
/**
 * Result of evaluating an environment transition at a given normalized time.
 * Contains interpolated fog, lighting, and opacity values for that instant.
 */
export interface EnvironmentTransitionState {
    /** Interpolated fog color as a 6-digit hex string (#RRGGBB). */
    fogColor: string;
    /** Interpolated fog near distance. */
    fogNear: number;
    /** Interpolated fog far distance. */
    fogFar: number;
    /** Interpolated ambient light color as a 6-digit hex string (#RRGGBB). */
    ambientLight: string;
    /** Opacity of the outgoing (previous) scene. Range [0, 1]. */
    outgoingSceneOpacity: number;
    /** Opacity of the incoming (next) scene. Range [0, 1]. */
    incomingSceneOpacity: number;
}
/**
 * Implements cross-environment scene transitions with smooth atmospheric blending.
 *
 * Evaluates interpolated fog, ambient lighting, and scene opacity at any
 * normalized time t ∈ [0, 1]. Pure function — same t always produces same result.
 * Works with the virtualized clock model (C-03 deterministic rendering).
 *
 * Usage:
 * ```typescript
 * const transition = new EnvironmentTransition({
 *   type: 'descent',
 *   duration: 4,
 *   fogFrom: { color: '#87CEEB', near: 20, far: 60 },
 *   fogTo: { color: '#0a0a0f', near: 3, far: 20 },
 *   shaftGeometry: 'vertical_shaft',
 *   cameraPath: 'spiral_descent',
 *   ambientLightFrom: '#FFFFFF',
 *   ambientLightTo: '#1a1a2e',
 * });
 *
 * // At any frame during the transition:
 * const state = transition.evaluate(0.5); // midpoint
 * // state.fogColor, state.fogNear, state.fogFar,
 * // state.ambientLight, state.outgoingSceneOpacity, state.incomingSceneOpacity
 * ```
 */
export declare class EnvironmentTransition {
    /** The transition configuration (immutable after construction). */
    readonly config: Readonly<EnvironmentTransitionConfig>;
    /** The transition type. */
    readonly type: EnvironmentTransitionConfig['type'];
    /** Duration of the transition in seconds. */
    readonly duration: number;
    /** Shaft geometry name, if applicable. */
    readonly shaftGeometry: string | undefined;
    /** Camera path name, if applicable. */
    readonly cameraPath: string | undefined;
    private readonly _fogFromRGB;
    private readonly _fogToRGB;
    private readonly _ambientFromRGB;
    private readonly _ambientToRGB;
    private readonly _ambientFromHex;
    private readonly _ambientToHex;
    /**
     * Constructs a new EnvironmentTransition.
     *
     * @param config - The transition configuration.
     * @throws Error if the configuration is invalid (bad type, non-positive duration,
     *   invalid hex colors).
     */
    constructor(config: EnvironmentTransitionConfig);
    /**
     * Evaluates the transition state at normalized time t.
     *
     * @param t - Normalized time in [0, 1]. 0 = start of transition, 1 = end.
     *   Values outside [0, 1] are clamped. NaN and Infinity are clamped to boundaries.
     * @returns The interpolated atmospheric state at time t.
     */
    evaluate(t: number): EnvironmentTransitionState;
}
//# sourceMappingURL=environment-transition.d.ts.map