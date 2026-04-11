/**
 * OBJ-212: Composite/Chained Camera Paths for depthkit.
 *
 * Chains multiple camera path segments into a single continuous path with
 * configurable blend transitions between segments. Enables complex camera
 * choreography like "push forward → orbit right → crane up → whip pan →
 * push into cavern" as one seamless path. This is the backbone of long takes —
 * without composite paths, camera work is limited to single movements per scene.
 *
 * Each segment references a named camera path preset and defines a time range
 * [startT, endT] within the composite's normalized timeline. At segment
 * boundaries where time ranges overlap, positions and lookAt targets are
 * blended using configurable easing for smooth transitions.
 *
 * Blending logic:
 *   blendFactor = ease(overlap_progress)  // 0 at blend start, 1 at blend end
 *   position = lerp(outgoing.position, incoming.position, blendFactor)
 *   lookAt = lerp(outgoing.lookAt, incoming.lookAt, blendFactor)
 *   fov = lerp(outgoing.fov, incoming.fov, blendFactor)
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset, OversizeRequirements } from '../../camera/types.js';
/**
 * A single segment within a composite camera path.
 *
 * Each segment references a camera path preset by name and defines
 * a time range within the composite's normalized [0, 1] timeline.
 * Segments can overlap in time to produce blend transitions.
 */
export interface PathSegment {
    /** Camera path preset name (e.g., 'slow_push_forward', 'orbit'). */
    path: string;
    /** Override config for this segment's path (e.g., OrbitPathConfig fields). */
    pathConfig?: Record<string, any>;
    /** Start time in normalized [0, 1] of the composite. */
    startT: number;
    /** End time in normalized [0, 1] of the composite. */
    endT: number;
    /** Blend duration at segment start (seconds). Default: 0.5 */
    blendIn: number;
    /** Blend duration at segment end (seconds). Default: 0.5 */
    blendOut: number;
    /** Weight for blending. Default: 1.0 */
    weight: number;
}
/**
 * Configuration for a composite camera path.
 */
export interface CompositePathConfig {
    /** Ordered array of path segments. Must cover [0, 1]. */
    segments: PathSegment[];
    /** Easing for segment transitions. Default: 'ease_in_out' */
    blendEasing: string;
}
/**
 * Chains multiple camera path segments into a single continuous path.
 *
 * Handles segment selection, per-segment time remapping, and blending
 * at segment boundaries. At overlapping time ranges, positions and
 * lookAt targets are interpolated using the configured blend easing.
 */
export declare class CompositePath {
    private readonly resolvedSegments;
    private readonly blendEasingFn;
    private readonly config;
    /**
     * Constructs a CompositePath from a config and a registry of camera presets.
     *
     * @param config - The composite path configuration.
     * @param pathRegistry - Map of preset names to CameraPathPreset objects.
     * @throws {Error} if segments array is empty.
     * @throws {Error} if first segment's startT is not 0.
     * @throws {Error} if last segment's endT is not 1.
     * @throws {Error} if a segment references a path not in the registry.
     * @throws {Error} if blendEasing is not a valid easing name.
     */
    constructor(config: CompositePathConfig, pathRegistry: Map<string, CameraPathPreset>);
    /**
     * Get camera position at normalized time t.
     *
     * Handles segment selection, per-segment time remapping, and blending
     * at segment boundaries.
     *
     * @param t - Normalized time in [0, 1]. Clamped to [0, 1].
     * @returns Camera position as [x, y, z].
     */
    getPosition(t: number): [number, number, number];
    /**
     * Get camera lookAt target at normalized time t.
     *
     * @param t - Normalized time in [0, 1]. Clamped to [0, 1].
     * @returns LookAt target as [x, y, z].
     */
    getLookAt(t: number): [number, number, number];
    /**
     * Get camera FOV at normalized time t.
     *
     * @param t - Normalized time in [0, 1]. Clamped to [0, 1].
     * @returns FOV in degrees.
     */
    getFov(t: number): number;
    /**
     * Get which segment is active at time t.
     *
     * In overlap regions, returns the later segment (higher index)
     * as it represents the incoming/dominant path.
     *
     * @param t - Normalized time in [0, 1].
     * @returns The active PathSegment.
     */
    getActiveSegment(t: number): PathSegment;
    /**
     * Total number of segments.
     */
    getSegmentCount(): number;
    /**
     * Evaluates the complete camera state at normalized time t.
     * This is the core blending engine.
     */
    private evaluate;
    /**
     * Remap composite time t to segment-local time [0, 1].
     */
    private remapTime;
    /**
     * Evaluate camera state during a gap between segments.
     * Interpolates between the end of the previous segment and the
     * start of the next segment.
     */
    private evaluateGap;
    /**
     * Blend multiple overlapping segments at time t.
     * Uses the blendEasing function for the transition curve.
     */
    private blendSegments;
    /**
     * Blend exactly two overlapping segments.
     * The overlap region is determined by the intersection of their time ranges.
     */
    private blendTwoSegments;
    /**
     * Blend 3+ overlapping segments using weighted average.
     */
    private blendMultipleSegments;
    /**
     * Find the nearest segment to a gap time t.
     */
    private findNearestSegment;
}
/**
 * Registers a factory function for a named preset.
 * Called by preset modules to enable pathConfig-based customization.
 */
export declare function registerPresetFactory(name: string, factory: (config: Record<string, any>, name?: string) => CameraPathPreset): void;
/**
 * Creates a CameraPathPreset that delegates to a CompositePath.
 *
 * This is how the 'composite' preset is registered in the camera registry.
 * It creates a CompositePath from the camera_params.composite_path segments
 * at evaluation time.
 *
 * @param pathRegistry - Map of preset names to CameraPathPreset objects.
 * @returns A CameraPathPreset named 'composite'.
 */
export declare function createCompositePreset(pathRegistry: Map<string, CameraPathPreset>): CameraPathPreset;
/**
 * Computes the aggregate oversize requirements across all segments
 * in a composite path.
 *
 * @param presets - Array of CameraPathPreset objects for each segment.
 * @returns Aggregated OversizeRequirements (max of each field).
 */
export declare function aggregateOversizeRequirements(presets: CameraPathPreset[]): OversizeRequirements;
/**
 * Computes the intersection of compatible geometries across all segments.
 *
 * @param presets - Array of CameraPathPreset objects for each segment.
 * @returns Array of geometry names that all segments support.
 */
export declare function intersectCompatibleGeometries(presets: CameraPathPreset[]): string[];
//# sourceMappingURL=composite-path.d.ts.map