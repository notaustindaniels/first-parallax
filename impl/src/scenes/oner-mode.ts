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
import type { CompositePathConfig, PathSegment } from './cameras/composite-path.js';
import { getEasing, isEasingName } from '../interpolation/easings.js';
import type { EasingFn } from '../interpolation/easings.js';

// ────────────────────────────────────────────
// Fog Config
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// OnerRegion Interface
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// OnerConfig Interface
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Backdrop State
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Floor State
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Pool Config State
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Ambient State
// ────────────────────────────────────────────

/**
 * Describes the ambient light state at a given time.
 */
export interface AmbientState {
  /** Current ambient color as hex string. */
  color?: string;
}

// ────────────────────────────────────────────
// Frame State (aggregate)
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Transition Zone (computed)
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Debug State
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Color Interpolation Utilities
// ────────────────────────────────────────────

/**
 * Parse a hex color string (#RRGGBB) into [r, g, b] components (0-255).
 */
function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return [r, g, b];
}

/**
 * Convert [r, g, b] components (0-255) to a hex color string (#RRGGBB).
 */
function toHexColor(r: number, g: number, b: number): string {
  const rr = Math.round(Math.max(0, Math.min(255, r))).toString(16).padStart(2, '0');
  const gg = Math.round(Math.max(0, Math.min(255, g))).toString(16).padStart(2, '0');
  const bb = Math.round(Math.max(0, Math.min(255, b))).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`;
}

/**
 * Normalize a hex color string to lowercase (#rrggbb).
 */
function normalizeHexColor(hex: string): string {
  return hex.toLowerCase();
}

/**
 * Linearly interpolate between two hex colors.
 * factor=0 returns colorA, factor=1 returns colorB.
 */
function lerpColor(colorA: string, colorB: string, factor: number): string {
  const [rA, gA, bA] = parseHexColor(colorA);
  const [rB, gB, bB] = parseHexColor(colorB);
  const r = rA + (rB - rA) * factor;
  const g = gA + (gB - gA) * factor;
  const b = bA + (bB - bA) * factor;
  return toHexColor(r, g, b);
}

/**
 * Linearly interpolate between two numbers.
 */
function lerp(a: number, b: number, factor: number): number {
  return a + (b - a) * factor;
}

// ────────────────────────────────────────────
// Validation Helpers
// ────────────────────────────────────────────

/** Minimum acceptable backdrop radius. */
const MIN_BACKDROP_RADIUS = 5;

/** Default backdrop radius. */
const DEFAULT_BACKDROP_RADIUS = 25;

/** Default transition duration in seconds. */
const DEFAULT_TRANSITION_DURATION = 2.0;

/** Warning threshold for short transitions. */
const SHORT_TRANSITION_THRESHOLD = 0.5;

// ────────────────────────────────────────────
// OnerManager Class
// ────────────────────────────────────────────

/**
 * Manages the oner (long take) mode. Given an OnerConfig, provides methods
 * to query the visual state of the oner at any normalized time t in [0, 1].
 *
 * The OnerManager is stateless per query: each method takes a normalized time
 * and returns the state at that instant. It does not maintain a frame counter
 * or internal clock. The orchestrator passes the current frame's normalized time.
 */
export class OnerManager {
  private readonly config: OnerConfig;
  private readonly regions: OnerRegion[];
  private readonly transitionZones: TransitionZone[];
  private readonly warnings: string[];
  private readonly easingFn: EasingFn;
  private disposed = false;

  /**
   * Construct an OnerManager from a validated OnerConfig.
   *
   * @param config - The oner configuration. Validated on construction.
   * @throws Error if the config is invalid (empty regions, endT <= startT, etc.)
   */
  constructor(config: Partial<OnerConfig> & { regions: OnerRegion[]; compositeCamera: CompositePathConfig }) {
    this.warnings = [];

    // Apply defaults
    const fullConfig: OnerConfig = {
      backdropRadius: config.backdropRadius ?? DEFAULT_BACKDROP_RADIUS,
      regions: config.regions,
      compositeCamera: config.compositeCamera,
      physicsProfile: config.physicsProfile,
      transitionDuration: config.transitionDuration ?? DEFAULT_TRANSITION_DURATION,
    };

    // ── Validate ──

    // Backdrop radius
    if (fullConfig.backdropRadius <= 0) {
      throw new Error('OnerConfig validation error: backdropRadius must be positive');
    }
    if (fullConfig.backdropRadius < MIN_BACKDROP_RADIUS) {
      this.warnings.push(
        `Warning: backdropRadius=${fullConfig.backdropRadius} is below minimum ${MIN_BACKDROP_RADIUS}. ` +
        'Severe curvature distortion will be visible at small radius with FOV=50 degrees.'
      );
    }

    // Regions non-empty
    if (!fullConfig.regions || fullConfig.regions.length === 0) {
      throw new Error('OnerConfig validation error: at least one region is required');
    }

    // Validate each region
    const regionIds = new Set<string>();
    for (const region of fullConfig.regions) {
      // Unique IDs
      if (regionIds.has(region.id)) {
        throw new Error(
          `OnerConfig validation error: duplicate region ID '${region.id}'. Each region must have a unique ID.`
        );
      }
      regionIds.add(region.id);

      // endT > startT
      if (region.endT <= region.startT) {
        throw new Error(
          `OnerConfig validation error: region '${region.id}' has endT (${region.endT}) <= startT (${region.startT}). ` +
          'endT must be greater than startT.'
        );
      }

      // Time range [0, 1]
      if (region.startT < 0) {
        throw new Error(
          `OnerConfig validation error: region '${region.id}' has startT (${region.startT}) < 0. ` +
          'startT must be in [0, 1].'
        );
      }
      if (region.endT > 1) {
        throw new Error(
          `OnerConfig validation error: region '${region.id}' has endT (${region.endT}) > 1. ` +
          'endT must be in [0, 1].'
        );
      }
    }

    // Sort regions by startT
    const sortedRegions = [...fullConfig.regions].sort((a, b) => a.startT - b.startT);

    // Validate coverage: first region should start at or near 0, last should end at or near 1
    const firstRegion = sortedRegions[0];
    const lastRegion = sortedRegions[sortedRegions.length - 1];
    if (firstRegion.startT > 0.01) {
      this.warnings.push(
        `Warning: first region '${firstRegion.id}' starts at t=${firstRegion.startT}, ` +
        'leaving a gap at the beginning. The first region should start at or near 0.'
      );
    }
    if (lastRegion.endT < 0.99) {
      this.warnings.push(
        `Warning: last region '${lastRegion.id}' ends at t=${lastRegion.endT}, ` +
        'leaving a gap at the end. The last region should end at or near 1.'
      );
    }

    // Check for gaps between consecutive regions
    for (let i = 0; i < sortedRegions.length - 1; i++) {
      const current = sortedRegions[i];
      const next = sortedRegions[i + 1];
      if (next.startT > current.endT + 0.001) {
        this.warnings.push(
          `Warning: uncovered time gap between region '${current.id}' (ends at t=${current.endT}) ` +
          `and region '${next.id}' (starts at t=${next.startT}). ` +
          `The gap from t=${current.endT} to t=${next.startT} has no region coverage.`
        );
      }
    }

    // Composite camera validation: segments must cover [0, 1]
    if (fullConfig.compositeCamera && fullConfig.compositeCamera.segments) {
      const segments = fullConfig.compositeCamera.segments;
      if (segments.length > 0) {
        const sortedSegs = [...segments].sort((a, b) => a.startT - b.startT);
        const firstSeg = sortedSegs[0];
        const lastSeg = sortedSegs[sortedSegs.length - 1];
        if (firstSeg.startT > 0.01 || lastSeg.endT < 0.99) {
          throw new Error(
            'OnerConfig validation error: compositeCamera segments must cover the full [0, 1] time range. ' +
            `Current coverage: [${firstSeg.startT}, ${lastSeg.endT}].`
          );
        }
      }
    }

    // Transition duration warning
    if (fullConfig.transitionDuration < SHORT_TRANSITION_THRESHOLD) {
      this.warnings.push(
        `Warning: transitionDuration=${fullConfig.transitionDuration}s is very short (< ${SHORT_TRANSITION_THRESHOLD}s) ` +
        'and may look like a cut rather than a smooth transition.'
      );
    }

    this.config = fullConfig;
    this.regions = sortedRegions;

    // Compute transition zones (overlaps between consecutive regions)
    this.transitionZones = this.computeTransitionZones();

    // Resolve easing function for transitions
    const blendEasingName = fullConfig.compositeCamera.blendEasing || 'ease_in_out';
    this.easingFn = isEasingName(blendEasingName)
      ? getEasing(blendEasingName)
      : getEasing('ease_in_out');
  }

  // ────────────────────────────────────────────
  // Computed Properties
  // ────────────────────────────────────────────

  /** Total number of regions in the oner. */
  get regionCount(): number {
    return this.regions.length;
  }

  /** The physics camera profile name, or undefined. */
  get physicsProfile(): string | undefined {
    return this.config.physicsProfile;
  }

  /** The backdrop radius. */
  get backdropRadius(): number {
    return this.config.backdropRadius;
  }

  /** The transition duration in seconds. */
  get transitionDuration(): number {
    return this.config.transitionDuration;
  }

  /** The composite camera configuration. */
  get compositeCamera(): CompositePathConfig {
    return this.config.compositeCamera;
  }

  /** Any warnings generated during construction. */
  get constructionWarnings(): readonly string[] {
    return this.warnings;
  }

  /** Computed transition zones between adjacent regions. */
  get transitions(): readonly TransitionZone[] {
    return this.transitionZones;
  }

  // ────────────────────────────────────────────
  // Core Query Methods
  // ────────────────────────────────────────────

  /**
   * Get the regions that are active at normalized time t.
   * A region is active if t falls within [startT, endT].
   *
   * During overlap zones, multiple regions may be active simultaneously.
   * If t falls in a gap between regions, returns the nearest region.
   */
  getActiveRegions(t: number): OnerRegion[] {
    this.assertNotDisposed();
    const clamped = Math.max(0, Math.min(1, t));
    const active = this.regions.filter(r => clamped >= r.startT && clamped <= r.endT);

    if (active.length > 0) {
      return active;
    }

    // Gap handling: find the nearest region
    let nearest = this.regions[0];
    let minDist = Infinity;
    for (const r of this.regions) {
      const dist = clamped < r.startT ? r.startT - clamped : clamped - r.endT;
      if (dist < minDist) {
        minDist = dist;
        nearest = r;
      }
    }
    return [nearest];
  }

  /**
   * Get the interpolated fog configuration at normalized time t.
   *
   * Within a single region, returns that region's fog. During an overlap
   * zone, interpolates fog color, near, and far between the two regions
   * using the configured easing function.
   */
  getInterpolatedFog(t: number): FogConfig {
    this.assertNotDisposed();
    const clamped = Math.max(0, Math.min(1, t));
    const { primary, secondary, blendFactor } = this.resolveRegionPair(clamped);

    if (!secondary || blendFactor <= 0) {
      return {
        color: normalizeHexColor(primary.fogConfig.color),
        near: primary.fogConfig.near,
        far: primary.fogConfig.far,
      };
    }
    if (blendFactor >= 1) {
      return {
        color: normalizeHexColor(secondary.fogConfig.color),
        near: secondary.fogConfig.near,
        far: secondary.fogConfig.far,
      };
    }

    const easedFactor = this.easingFn(blendFactor);

    return {
      color: lerpColor(primary.fogConfig.color, secondary.fogConfig.color, easedFactor),
      near: lerp(primary.fogConfig.near, secondary.fogConfig.near, easedFactor),
      far: lerp(primary.fogConfig.far, secondary.fogConfig.far, easedFactor),
    };
  }

  /**
   * Get the backdrop cross-fade state at normalized time t.
   *
   * Returns the panorama texture(s) and blend factor. During transitions,
   * two textures are active with a cross-fade blend factor.
   */
  getBackdropState(t: number): BackdropState {
    this.assertNotDisposed();
    const clamped = Math.max(0, Math.min(1, t));
    const { primary, secondary, blendFactor } = this.resolveRegionPair(clamped);

    if (!secondary || blendFactor <= 0) {
      return {
        primaryTexture: primary.panoramaTexture,
        blendFactor: 0,
      };
    }
    if (blendFactor >= 1) {
      return {
        primaryTexture: secondary.panoramaTexture,
        blendFactor: 0,
      };
    }

    const easedFactor = this.easingFn(blendFactor);

    return {
      primaryTexture: primary.panoramaTexture,
      secondaryTexture: secondary.panoramaTexture,
      blendFactor: easedFactor,
    };
  }

  /**
   * Get the floor texture state at normalized time t.
   *
   * Uses the same blending mechanism as the backdrop.
   */
  getFloorState(t: number): FloorState {
    this.assertNotDisposed();
    const clamped = Math.max(0, Math.min(1, t));
    const { primary, secondary, blendFactor } = this.resolveRegionPair(clamped);

    if (!secondary || blendFactor <= 0) {
      return {
        primaryTexture: primary.floorTexture,
        blendFactor: 0,
      };
    }
    if (blendFactor >= 1) {
      return {
        primaryTexture: secondary.floorTexture,
        blendFactor: 0,
      };
    }

    const easedFactor = this.easingFn(blendFactor);

    return {
      primaryTexture: primary.floorTexture,
      secondaryTexture: secondary.floorTexture,
      blendFactor: easedFactor,
    };
  }

  /**
   * Get the pool object configuration at normalized time t.
   *
   * Returns the pool objects that should be active, plus any secondary
   * pool objects from a transitioning region with a blend factor.
   */
  getPoolConfig(t: number): PoolConfigState {
    this.assertNotDisposed();
    const clamped = Math.max(0, Math.min(1, t));
    const { primary, secondary, blendFactor } = this.resolveRegionPair(clamped);

    if (!secondary || blendFactor <= 0) {
      return {
        primaryObjects: primary.poolObjects,
        secondaryObjects: [],
        blendFactor: 0,
      };
    }
    if (blendFactor >= 1) {
      return {
        primaryObjects: secondary.poolObjects,
        secondaryObjects: [],
        blendFactor: 0,
      };
    }

    const easedFactor = this.easingFn(blendFactor);

    return {
      primaryObjects: primary.poolObjects,
      secondaryObjects: secondary.poolObjects,
      blendFactor: easedFactor,
    };
  }

  /**
   * Get the ambient light state at normalized time t.
   */
  getAmbientState(t: number): AmbientState {
    this.assertNotDisposed();
    const clamped = Math.max(0, Math.min(1, t));
    const { primary, secondary, blendFactor } = this.resolveRegionPair(clamped);

    if (!secondary || blendFactor <= 0) {
      return { color: primary.ambientColor };
    }
    if (blendFactor >= 1) {
      return { color: secondary.ambientColor };
    }

    // Interpolate ambient color if both regions have one
    if (primary.ambientColor && secondary.ambientColor) {
      const easedFactor = this.easingFn(blendFactor);
      return {
        color: lerpColor(primary.ambientColor, secondary.ambientColor, easedFactor),
      };
    }

    // If only one has ambient color, use that one based on blend
    return {
      color: blendFactor < 0.5 ? primary.ambientColor : secondary.ambientColor,
    };
  }

  /**
   * Get the complete frame state at normalized time t.
   * Aggregates all sub-states into a single OnerFrameState.
   */
  getFrameState(t: number): OnerFrameState {
    this.assertNotDisposed();
    return {
      t,
      activeRegions: this.getActiveRegions(t),
      backdropState: this.getBackdropState(t),
      fogState: this.getInterpolatedFog(t),
      floorState: this.getFloorState(t),
      poolState: this.getPoolConfig(t),
      ambientState: this.getAmbientState(t),
    };
  }

  // ────────────────────────────────────────────
  // Lookup Methods
  // ────────────────────────────────────────────

  /**
   * Get a region by its unique ID.
   *
   * @returns The region with the given ID, or undefined if not found.
   */
  getRegionById(id: string): OnerRegion | undefined {
    this.assertNotDisposed();
    return this.regions.find(r => r.id === id);
  }

  // ────────────────────────────────────────────
  // Debug / Serialization
  // ────────────────────────────────────────────

  /**
   * Get a JSON-serializable debug snapshot of the oner's state at time t.
   */
  toDebugState(t: number): OnerDebugState {
    this.assertNotDisposed();
    const activeRegions = this.getActiveRegions(t);
    const fog = this.getInterpolatedFog(t);
    const backdrop = this.getBackdropState(t);
    const pool = this.getPoolConfig(t);

    const totalPoolObjects = pool.primaryObjects.reduce((sum, o) => sum + o.count, 0)
      + pool.secondaryObjects.reduce((sum, o) => sum + o.count, 0);

    return {
      t,
      activeRegionIds: activeRegions.map(r => r.id),
      backdropBlendFactor: backdrop.blendFactor,
      fogColor: fog.color,
      fogNear: fog.near,
      fogFar: fog.far,
      poolObjectCount: totalPoolObjects,
      regionCount: this.regions.length,
      physicsProfile: this.config.physicsProfile,
    };
  }

  // ────────────────────────────────────────────
  // Lifecycle
  // ────────────────────────────────────────────

  /**
   * Dispose of the OnerManager, releasing references.
   */
  dispose(): void {
    this.disposed = true;
  }

  // ────────────────────────────────────────────
  // Internal Methods
  // ────────────────────────────────────────────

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
  private resolveRegionPair(t: number): {
    primary: OnerRegion;
    secondary?: OnerRegion;
    blendFactor: number;
  } {
    const active = this.regions.filter(r => t >= r.startT && t <= r.endT);

    if (active.length === 0) {
      // Gap handling: return nearest region
      let nearest = this.regions[0];
      let minDist = Infinity;
      for (const r of this.regions) {
        const dist = t < r.startT ? r.startT - t : t - r.endT;
        if (dist < minDist) {
          minDist = dist;
          nearest = r;
        }
      }
      return { primary: nearest, blendFactor: 0 };
    }

    if (active.length === 1) {
      return { primary: active[0], blendFactor: 0 };
    }

    // Two or more regions overlap. Use the first two (sorted by startT).
    const sorted = active.sort((a, b) => a.startT - b.startT);
    const outgoing = sorted[0]; // Started earlier = outgoing
    const incoming = sorted[1]; // Started later = incoming

    // Compute the overlap zone
    const overlapStart = Math.max(outgoing.startT, incoming.startT);
    const overlapEnd = Math.min(outgoing.endT, incoming.endT);
    const overlapDuration = overlapEnd - overlapStart;

    if (overlapDuration <= 0) {
      return { primary: outgoing, blendFactor: 0 };
    }

    // Raw linear progress through the overlap zone
    const rawBlend = (t - overlapStart) / overlapDuration;
    const clampedBlend = Math.max(0, Math.min(1, rawBlend));

    return {
      primary: outgoing,
      secondary: incoming,
      blendFactor: clampedBlend,
    };
  }

  /**
   * Compute the transition zones between adjacent sorted regions.
   */
  private computeTransitionZones(): TransitionZone[] {
    const zones: TransitionZone[] = [];

    for (let i = 0; i < this.regions.length - 1; i++) {
      const current = this.regions[i];
      const next = this.regions[i + 1];

      // Overlap exists when next starts before current ends
      if (next.startT < current.endT) {
        const overlapStart = next.startT;
        const overlapEnd = Math.min(current.endT, next.endT);
        zones.push({
          outgoingRegionId: current.id,
          incomingRegionId: next.id,
          startT: overlapStart,
          endT: overlapEnd,
          duration: overlapEnd - overlapStart,
        });
      }
    }

    return zones;
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new Error('OnerManager has been disposed. Cannot query state after disposal.');
    }
  }
}
