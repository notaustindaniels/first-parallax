/**
 * OBJ-215: Long Take / Oner Mode for depthkit.
 *
 * Implements a scene mode where the camera follows a composite path continuously
 * without scene cuts. The cylindrical backdrop (OBJ-203) provides seamless 360-degree
 * backgrounds. The object pool (OBJ-205) recycles foreground/midground planes ahead
 * of the camera. The scene sequencer treats the entire oner as a single scene with
 * internally managed sub-environments (regions) defined along the camera path.
 *
 * This is the "Volume stage" mode. The camera never cuts. The world rebuilds itself
 * around the camera as it moves. Sub-environments (forest -> clearing -> cave entrance)
 * are defined as regions along the composite camera path.
 *
 * Uses seed vocabulary consistently: "plane" not "layer", "region" for sub-environments,
 * "backdrop" for cylindrical panorama, "fog" for depth atmosphere, "composite camera path"
 * for chained camera segments, "pool" for object recycling.
 *
 * @module
 */
import type { PooledObjectDef } from './object-pool.js';
import type { CompositePathConfig } from './cameras/composite-path.js';
/**
 * Fog configuration for a region. Matches Three.js Fog parameters.
 */
export interface FogConfig {
    /** Fog color as a 6-digit hex string (#RRGGBB). */
    color: string;
    /** Near distance for fog start. */
    near: number;
    /** Far distance for fog end. */
    far: number;
}
/**
 * A sub-environment region within a oner. Defines the visual characteristics
 * (backdrop, fog, pool objects, floor, ambient color) that are active during
 * a portion of the oner's normalized time range.
 *
 * Regions can overlap in time. The overlap zone defines the transition
 * where the environment cross-fades between regions.
 */
export interface OnerRegion {
    /** Unique identifier for this region. */
    id: string;
    /** Normalized start time along the composite path [0, 1]. */
    startT: number;
    /** Normalized end time along the composite path [0, 1]. */
    endT: number;
    /** Panoramic backdrop image path for this region. */
    panoramaTexture: string;
    /** Fog configuration for this region. */
    fogConfig: FogConfig;
    /** Pool objects active in this region. */
    poolObjects: PooledObjectDef[];
    /** Ground texture path for this region. Optional. */
    floorTexture?: string;
    /** Ambient light color for this region. Optional. */
    ambientColor?: string;
}
/**
 * Configuration for an oner (long take / single continuous shot).
 *
 * Defines the cylindrical backdrop radius, the regions (sub-environments)
 * along the camera path, the composite camera choreography, and optional
 * physics camera profile.
 */
export interface OnerConfig {
    /** Cylindrical backdrop radius in world units. Default: 25. */
    backdropRadius: number;
    /** Array of sub-environment regions. Must have at least 1 region. */
    regions: OnerRegion[];
    /** Composite camera path configuration driving all camera motion. */
    compositeCamera: CompositePathConfig;
    /** Named physics camera profile applied to the entire oner. Optional. */
    physicsProfile?: string;
    /** Duration (in seconds) for cross-fading between regions. Default: 2.0. */
    transitionDuration: number;
}
/**
 * Describes the current state of the backdrop at a given time.
 * During transitions, two textures are active with a blend factor.
 */
export interface BackdropState {
    /** Primary texture path (outgoing during transition, or sole texture). */
    primaryTexture: string;
    /** Secondary texture path (incoming during transition). Undefined when no transition. */
    secondaryTexture?: string;
    /** Blend factor [0, 1] for cross-fading. 0 = fully primary, 1 = fully secondary. */
    blendFactor: number;
}
/**
 * Describes the current state of the floor at a given time.
 */
export interface FloorState {
    /** Primary floor texture path. Undefined if no floor texture in active region. */
    primaryTexture?: string;
    /** Secondary floor texture path (during transition). */
    secondaryTexture?: string;
    /** Blend factor [0, 1] for cross-fading. 0 = fully primary, 1 = fully secondary. */
    blendFactor: number;
}
/**
 * Describes the pool objects that should be active at a given time.
 * During transitions, both outgoing and incoming pool objects may be present.
 */
export interface PoolConfigState {
    /** Pool objects from the primary (outgoing) region. */
    primaryObjects: PooledObjectDef[];
    /** Pool objects from the secondary (incoming) region during transition. */
    secondaryObjects: PooledObjectDef[];
    /** Blend factor [0, 1]. 0 = fully primary region, 1 = fully secondary. */
    blendFactor: number;
}
/**
 * Describes the ambient light state at a given time.
 */
export interface AmbientState {
    /** Current ambient color as hex string. */
    color?: string;
}
/**
 * Complete oner frame state at a given normalized time t.
 * Aggregates all sub-states into a single object for the renderer.
 */
export interface OnerFrameState {
    /** Current normalized time. */
    t: number;
    /** Active regions at this time. */
    activeRegions: OnerRegion[];
    /** Backdrop cross-fade state. */
    backdropState: BackdropState;
    /** Fog interpolation state. */
    fogState: FogConfig;
    /** Floor texture state. */
    floorState: FloorState;
    /** Pool object configuration. */
    poolState: PoolConfigState;
    /** Ambient light state. */
    ambientState: AmbientState;
}
/**
 * Describes a computed transition zone between two adjacent regions.
 */
export interface TransitionZone {
    /** Region transitioning out. */
    outgoingRegionId: string;
    /** Region transitioning in. */
    incomingRegionId: string;
    /** Start of the overlap zone (normalized time). */
    startT: number;
    /** End of the overlap zone (normalized time). */
    endT: number;
    /** Duration of the zone in normalized time units. */
    duration: number;
}
/**
 * JSON-serializable debug snapshot of the oner's state at a given time.
 */
export interface OnerDebugState {
    t: number;
    activeRegionIds: string[];
    backdropBlendFactor: number;
    fogColor: string;
    fogNear: number;
    fogFar: number;
    poolObjectCount: number;
    regionCount: number;
    physicsProfile?: string;
}
/**
 * Manages the oner (long take) mode. Given an OnerConfig, provides methods
 * to query the visual state of the oner at any normalized time t in [0, 1].
 *
 * The OnerManager is stateless per query: each method takes a normalized time
 * and returns the state at that instant. It does not maintain a frame counter
 * or internal clock. The orchestrator passes the current frame's normalized time.
 */
export declare class OnerManager {
    private readonly config;
    private readonly regions;
    private readonly transitionZones;
    private readonly warnings;
    private readonly easingFn;
    private disposed;
    /**
     * Construct an OnerManager from a validated OnerConfig.
     *
     * @param config - The oner configuration. Validated on construction.
     * @throws Error if the config is invalid (empty regions, endT <= startT, etc.)
     */
    constructor(config: Partial<OnerConfig> & {
        regions: OnerRegion[];
        compositeCamera: CompositePathConfig;
    });
    /** Total number of regions in the oner. */
    get regionCount(): number;
    /** The physics camera profile name, or undefined. */
    get physicsProfile(): string | undefined;
    /** The backdrop radius. */
    get backdropRadius(): number;
    /** The transition duration in seconds. */
    get transitionDuration(): number;
    /** The composite camera configuration. */
    get compositeCamera(): CompositePathConfig;
    /** Any warnings generated during construction. */
    get constructionWarnings(): readonly string[];
    /** Computed transition zones between adjacent regions. */
    get transitions(): readonly TransitionZone[];
    /**
     * Get the regions that are active at normalized time t.
     * A region is active if t falls within [startT, endT].
     *
     * During overlap zones, multiple regions may be active simultaneously.
     * If t falls in a gap between regions, returns the nearest region.
     */
    getActiveRegions(t: number): OnerRegion[];
    /**
     * Get the interpolated fog configuration at normalized time t.
     *
     * Within a single region, returns that region's fog. During an overlap
     * zone, interpolates fog color, near, and far between the two regions
     * using the configured easing function.
     */
    getInterpolatedFog(t: number): FogConfig;
    /**
     * Get the backdrop cross-fade state at normalized time t.
     *
     * Returns the panorama texture(s) and blend factor. During transitions,
     * two textures are active with a cross-fade blend factor.
     */
    getBackdropState(t: number): BackdropState;
    /**
     * Get the floor texture state at normalized time t.
     *
     * Uses the same blending mechanism as the backdrop.
     */
    getFloorState(t: number): FloorState;
    /**
     * Get the pool object configuration at normalized time t.
     *
     * Returns the pool objects that should be active, plus any secondary
     * pool objects from a transitioning region with a blend factor.
     */
    getPoolConfig(t: number): PoolConfigState;
    /**
     * Get the ambient light state at normalized time t.
     */
    getAmbientState(t: number): AmbientState;
    /**
     * Get the complete frame state at normalized time t.
     * Aggregates all sub-states into a single OnerFrameState.
     */
    getFrameState(t: number): OnerFrameState;
    /**
     * Get a region by its unique ID.
     *
     * @returns The region with the given ID, or undefined if not found.
     */
    getRegionById(id: string): OnerRegion | undefined;
    /**
     * Get a JSON-serializable debug snapshot of the oner's state at time t.
     */
    toDebugState(t: number): OnerDebugState;
    /**
     * Dispose of the OnerManager, releasing references.
     */
    dispose(): void;
    /**
     * Resolve the primary and secondary regions (plus blend factor) at time t.
     *
     * This is the core algorithm:
     * 1. Find all regions active at time t.
     * 2. If only one is active, return it as primary with no secondary.
     * 3. If two are active (overlap zone), compute the blend factor based
     *    on t's position within the overlap.
     * 4. If t is in a gap, return the nearest region.
     */
    private resolveRegionPair;
    /**
     * Compute the transition zones between adjacent sorted regions.
     */
    private computeTransitionZones;
    private assertNotDisposed;
}
//# sourceMappingURL=oner-mode.d.ts.map