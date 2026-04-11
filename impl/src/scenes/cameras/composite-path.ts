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

import type { CameraPathPreset, CameraFrameState, CameraParams, OversizeRequirements } from '../../camera/types.js';
import type { EasingName, EasingFn } from '../../interpolation/easings.js';
import { getEasing, isEasingName } from '../../interpolation/easings.js';

// ─── Interfaces ──────────────────────────────────────────────────────────────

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

// ─── Default Constants ───────────────────────────────────────────────────────

/** Default blend-in duration when not specified. */
const DEFAULT_BLEND_IN = 0.5;

/** Default blend-out duration when not specified. */
const DEFAULT_BLEND_OUT = 0.5;

/** Default segment weight. */
const DEFAULT_WEIGHT = 1.0;

/** Default blend easing name. */
const DEFAULT_BLEND_EASING: EasingName = 'ease_in_out';

// ─── Internal Types ──────────────────────────────────────────────────────────

/** A resolved segment with its preset and factory-created preset if pathConfig is provided. */
interface ResolvedSegment {
  segment: PathSegment;
  preset: CameraPathPreset;
}

// ─── CompositePath Class ─────────────────────────────────────────────────────

/**
 * Chains multiple camera path segments into a single continuous path.
 *
 * Handles segment selection, per-segment time remapping, and blending
 * at segment boundaries. At overlapping time ranges, positions and
 * lookAt targets are interpolated using the configured blend easing.
 */
export class CompositePath {
  private readonly resolvedSegments: ResolvedSegment[];
  private readonly blendEasingFn: EasingFn;
  private readonly config: CompositePathConfig;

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
  constructor(
    config: CompositePathConfig,
    pathRegistry: Map<string, CameraPathPreset>,
  ) {
    // Validate segments array is non-empty
    if (!config.segments || config.segments.length === 0) {
      throw new Error('CompositePath requires at least one segment (segments array is empty)');
    }

    // Apply defaults to segments
    const segments = config.segments.map(s => ({
      ...s,
      blendIn: s.blendIn ?? DEFAULT_BLEND_IN,
      blendOut: s.blendOut ?? DEFAULT_BLEND_OUT,
      weight: s.weight ?? DEFAULT_WEIGHT,
    }));

    // Sort segments by startT for deterministic processing
    const sorted = [...segments].sort((a, b) => a.startT - b.startT || a.endT - b.endT);

    // Validate first segment starts at 0
    if (Math.abs(sorted[0].startT) > 1e-9) {
      throw new Error(
        `First segment must start at 0, but startT is ${sorted[0].startT}`,
      );
    }

    // Validate last segment ends at 1
    const lastSeg = sorted[sorted.length - 1];
    if (Math.abs(lastSeg.endT - 1.0) > 1e-9) {
      throw new Error(
        `Last segment must end at 1, but endT is ${lastSeg.endT}`,
      );
    }

    // Validate blend easing
    const blendEasingName = config.blendEasing ?? DEFAULT_BLEND_EASING;
    if (!isEasingName(blendEasingName)) {
      // getEasing will throw with descriptive error
      getEasing(blendEasingName);
    }
    this.blendEasingFn = getEasing(blendEasingName);

    // Resolve segments: look up presets in registry
    this.resolvedSegments = sorted.map(seg => {
      // Look up the base preset from the registry
      const basePreset = pathRegistry.get(seg.path);
      if (!basePreset) {
        const available = Array.from(pathRegistry.keys()).sort();
        throw new Error(
          `Unknown camera path '${seg.path}' in composite segment. ` +
          `Available presets: ${available.length > 0 ? available.join(', ') : '(none)'}`,
        );
      }

      // If pathConfig is provided and the preset has a factory, create a custom variant
      let preset = basePreset;
      if (seg.pathConfig && Object.keys(seg.pathConfig).length > 0) {
        // Try to create a custom preset using the pathConfig.
        // We create a wrapper evaluate that merges the pathConfig into params.
        preset = createConfiguredPreset(basePreset, seg.pathConfig);
      }

      return { segment: seg, preset };
    });

    this.config = {
      segments: sorted,
      blendEasing: blendEasingName,
    };
  }

  /**
   * Get camera position at normalized time t.
   *
   * Handles segment selection, per-segment time remapping, and blending
   * at segment boundaries.
   *
   * @param t - Normalized time in [0, 1]. Clamped to [0, 1].
   * @returns Camera position as [x, y, z].
   */
  getPosition(t: number): [number, number, number] {
    const state = this.evaluate(t);
    return state.position as [number, number, number];
  }

  /**
   * Get camera lookAt target at normalized time t.
   *
   * @param t - Normalized time in [0, 1]. Clamped to [0, 1].
   * @returns LookAt target as [x, y, z].
   */
  getLookAt(t: number): [number, number, number] {
    const state = this.evaluate(t);
    return state.lookAt as [number, number, number];
  }

  /**
   * Get camera FOV at normalized time t.
   *
   * @param t - Normalized time in [0, 1]. Clamped to [0, 1].
   * @returns FOV in degrees.
   */
  getFov(t: number): number {
    const state = this.evaluate(t);
    return state.fov;
  }

  /**
   * Get which segment is active at time t.
   *
   * In overlap regions, returns the later segment (higher index)
   * as it represents the incoming/dominant path.
   *
   * @param t - Normalized time in [0, 1].
   * @returns The active PathSegment.
   */
  getActiveSegment(t: number): PathSegment {
    const clamped = Math.max(0, Math.min(1, t));

    // Find the last segment that contains this t value
    let active: PathSegment | undefined;
    for (const rs of this.resolvedSegments) {
      const seg = rs.segment;
      if (clamped >= seg.startT && clamped <= seg.endT) {
        active = seg;
      }
    }

    // If t is in a gap, find the nearest segment
    if (!active) {
      active = this.findNearestSegment(clamped);
    }

    return active;
  }

  /**
   * Total number of segments.
   */
  getSegmentCount(): number {
    return this.resolvedSegments.length;
  }

  /**
   * Evaluates the complete camera state at normalized time t.
   * This is the core blending engine.
   */
  private evaluate(t: number): CameraFrameState {
    const clamped = Math.max(0, Math.min(1, t));

    // Find all segments that cover this t
    const activeSegments = this.resolvedSegments.filter(rs => {
      return clamped >= rs.segment.startT && clamped <= rs.segment.endT;
    });

    // If no segment covers t (gap region), interpolate between surrounding segments
    if (activeSegments.length === 0) {
      return this.evaluateGap(clamped);
    }

    // If exactly one segment covers t, evaluate it directly
    if (activeSegments.length === 1) {
      const rs = activeSegments[0];
      const localT = this.remapTime(clamped, rs.segment);
      return rs.preset.evaluate(localT);
    }

    // Multiple segments cover t — check if this is a shared boundary point
    // (adjacent non-overlapping segments sharing a single point) vs. a true overlap region.
    // At a shared boundary, prefer the later segment (incoming path).
    const isSharedBoundary = activeSegments.length === 2 &&
      Math.abs(activeSegments[0].segment.endT - activeSegments[1].segment.startT) < 1e-9 &&
      Math.abs(clamped - activeSegments[0].segment.endT) < 1e-9;

    if (isSharedBoundary) {
      // Use the later segment at the boundary point
      const rs = activeSegments[1];
      const localT = this.remapTime(clamped, rs.segment);
      return rs.preset.evaluate(localT);
    }

    // True overlap — blend segments
    return this.blendSegments(clamped, activeSegments);
  }

  /**
   * Remap composite time t to segment-local time [0, 1].
   */
  private remapTime(t: number, seg: PathSegment): number {
    const range = seg.endT - seg.startT;
    if (range < 1e-12) return 0.5; // Degenerate segment — return midpoint
    return Math.max(0, Math.min(1, (t - seg.startT) / range));
  }

  /**
   * Evaluate camera state during a gap between segments.
   * Interpolates between the end of the previous segment and the
   * start of the next segment.
   */
  private evaluateGap(t: number): CameraFrameState {
    // Find the segment that ends before t and the one that starts after t
    let before: ResolvedSegment | undefined;
    let after: ResolvedSegment | undefined;

    for (const rs of this.resolvedSegments) {
      if (rs.segment.endT <= t) {
        if (!before || rs.segment.endT > before.segment.endT) {
          before = rs;
        }
      }
      if (rs.segment.startT >= t) {
        if (!after || rs.segment.startT < after.segment.startT) {
          after = rs;
        }
      }
    }

    // If only one side exists, hold that position
    if (before && !after) {
      return before.preset.evaluate(1.0);
    }
    if (!before && after) {
      return after.preset.evaluate(0.0);
    }
    if (before && after) {
      // Interpolate between end of before and start of after
      const gapStart = before.segment.endT;
      const gapEnd = after.segment.startT;
      const gapRange = gapEnd - gapStart;
      const gapProgress = gapRange > 1e-12 ? (t - gapStart) / gapRange : 0.5;
      const easedProgress = this.blendEasingFn(Math.max(0, Math.min(1, gapProgress)));

      const stateA = before.preset.evaluate(1.0);
      const stateB = after.preset.evaluate(0.0);

      return lerpFrameState(stateA, stateB, easedProgress);
    }

    // Fallback: shouldn't happen if segments cover [0, 1]
    return this.resolvedSegments[0].preset.evaluate(0);
  }

  /**
   * Blend multiple overlapping segments at time t.
   * Uses the blendEasing function for the transition curve.
   */
  private blendSegments(
    t: number,
    activeSegments: ResolvedSegment[],
  ): CameraFrameState {
    if (activeSegments.length === 2) {
      return this.blendTwoSegments(t, activeSegments[0], activeSegments[1]);
    }

    // For 3+ overlapping segments, use weighted average
    return this.blendMultipleSegments(t, activeSegments);
  }

  /**
   * Blend exactly two overlapping segments.
   * The overlap region is determined by the intersection of their time ranges.
   */
  private blendTwoSegments(
    t: number,
    segA: ResolvedSegment,
    segB: ResolvedSegment,
  ): CameraFrameState {
    // Determine the overlap region
    const overlapStart = Math.max(segA.segment.startT, segB.segment.startT);
    const overlapEnd = Math.min(segA.segment.endT, segB.segment.endT);
    const overlapRange = overlapEnd - overlapStart;

    // Compute blend factor: 0 = all A, 1 = all B
    let blendFactor: number;
    if (overlapRange < 1e-12) {
      blendFactor = 0.5;
    } else {
      const rawProgress = (t - overlapStart) / overlapRange;
      blendFactor = this.blendEasingFn(Math.max(0, Math.min(1, rawProgress)));
    }

    // Evaluate both segments at their local t
    const localTA = this.remapTime(t, segA.segment);
    const localTB = this.remapTime(t, segB.segment);

    const stateA = segA.preset.evaluate(localTA);
    const stateB = segB.preset.evaluate(localTB);

    return lerpFrameState(stateA, stateB, blendFactor);
  }

  /**
   * Blend 3+ overlapping segments using weighted average.
   */
  private blendMultipleSegments(
    t: number,
    activeSegments: ResolvedSegment[],
  ): CameraFrameState {
    // Compute weight for each segment based on how "centered" t is within it
    const weights: number[] = [];
    const states: CameraFrameState[] = [];

    for (const rs of activeSegments) {
      const localT = this.remapTime(t, rs.segment);
      const state = rs.preset.evaluate(localT);
      states.push(state);

      // Weight is based on how far from the edges of the segment t is
      // Segments where t is near the center get more weight
      const range = rs.segment.endT - rs.segment.startT;
      const centeredness = range > 1e-12
        ? 1 - Math.abs(2 * ((t - rs.segment.startT) / range) - 1)
        : 1;
      weights.push(centeredness * rs.segment.weight);
    }

    // Normalize weights
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    if (totalWeight < 1e-12) {
      return states[0]; // Fallback
    }

    // Weighted average of all states
    let px = 0, py = 0, pz = 0;
    let lx = 0, ly = 0, lz = 0;
    let fov = 0;

    for (let i = 0; i < states.length; i++) {
      const w = weights[i] / totalWeight;
      px += states[i].position[0] * w;
      py += states[i].position[1] * w;
      pz += states[i].position[2] * w;
      lx += states[i].lookAt[0] * w;
      ly += states[i].lookAt[1] * w;
      lz += states[i].lookAt[2] * w;
      fov += states[i].fov * w;
    }

    return {
      position: [px, py, pz],
      lookAt: [lx, ly, lz],
      fov,
    };
  }

  /**
   * Find the nearest segment to a gap time t.
   */
  private findNearestSegment(t: number): PathSegment {
    let nearest = this.resolvedSegments[0].segment;
    let minDist = Infinity;

    for (const rs of this.resolvedSegments) {
      const distToStart = Math.abs(t - rs.segment.startT);
      const distToEnd = Math.abs(t - rs.segment.endT);
      const dist = Math.min(distToStart, distToEnd);
      if (dist < minDist) {
        minDist = dist;
        nearest = rs.segment;
      }
    }

    return nearest;
  }
}

// ─── Helper Functions ────────────────────────────────────────────────────────

/**
 * Linear interpolation between two CameraFrameState objects.
 */
function lerpFrameState(
  a: CameraFrameState,
  b: CameraFrameState,
  t: number,
): CameraFrameState {
  return {
    position: [
      a.position[0] + (b.position[0] - a.position[0]) * t,
      a.position[1] + (b.position[1] - a.position[1]) * t,
      a.position[2] + (b.position[2] - a.position[2]) * t,
    ],
    lookAt: [
      a.lookAt[0] + (b.lookAt[0] - a.lookAt[0]) * t,
      a.lookAt[1] + (b.lookAt[1] - a.lookAt[1]) * t,
      a.lookAt[2] + (b.lookAt[2] - a.lookAt[2]) * t,
    ],
    fov: a.fov + (b.fov - a.fov) * t,
  };
}

/**
 * Known preset factory functions, keyed by preset name.
 * Used to create custom variants when pathConfig is provided.
 * This avoids importing concrete preset modules directly — factories
 * are registered at module init time.
 */
const presetFactories = new Map<string, (config: Record<string, any>, name?: string) => CameraPathPreset>();

/**
 * Registers a factory function for a named preset.
 * Called by preset modules to enable pathConfig-based customization.
 */
export function registerPresetFactory(
  name: string,
  factory: (config: Record<string, any>, name?: string) => CameraPathPreset,
): void {
  presetFactories.set(name, factory);
}

/**
 * Creates a configured preset by either:
 * 1. Using a registered factory function (e.g., orbit, whip_pan) to create
 *    a new preset with the pathConfig baked in, or
 * 2. Wrapping the base preset's evaluate to merge pathConfig into CameraParams
 *    for presets without factories.
 *
 * This handles segment-specific overrides like { endAngle: Math.PI }
 * for orbit segments.
 */
function createConfiguredPreset(
  basePreset: CameraPathPreset,
  pathConfig: Record<string, any>,
): CameraPathPreset {
  // Check if there's a registered factory for this preset
  const factory = presetFactories.get(basePreset.name);
  if (factory) {
    return factory(pathConfig, basePreset.name);
  }

  // Fallback: wrap evaluate to merge pathConfig into params
  return {
    ...basePreset,
    evaluate(t: number, params?: CameraParams): CameraFrameState {
      const mergedParams = {
        ...pathConfig,
        ...params,
      } as CameraParams;
      return basePreset.evaluate(t, mergedParams);
    },
  };
}

// ─── Composite Preset Factory ────────────────────────────────────────────────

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
export function createCompositePreset(
  pathRegistry: Map<string, CameraPathPreset>,
): CameraPathPreset {
  return {
    name: 'composite',

    description:
      'Composite camera path that chains multiple path segments into a single ' +
      'continuous trajectory with configurable blend transitions between segments. ' +
      'Enables complex camera choreography for long takes.',

    evaluate(t: number, params?: CameraParams): CameraFrameState {
      // Extract composite_path from params
      const compositeParams = params as any;
      const segmentDefs = compositeParams?.composite_path;

      if (!segmentDefs || !Array.isArray(segmentDefs) || segmentDefs.length === 0) {
        // Fallback: static camera if no segments provided
        return {
          position: [0, 0, 5],
          lookAt: [0, 0, 0],
          fov: 50,
        };
      }

      // Apply defaults to segment definitions
      const segments: PathSegment[] = segmentDefs.map((s: any) => ({
        path: s.path,
        pathConfig: s.pathConfig,
        startT: s.startT,
        endT: s.endT,
        blendIn: s.blendIn ?? DEFAULT_BLEND_IN,
        blendOut: s.blendOut ?? DEFAULT_BLEND_OUT,
        weight: s.weight ?? DEFAULT_WEIGHT,
      }));

      const blendEasing = compositeParams?.blendEasing ?? DEFAULT_BLEND_EASING;

      const config: CompositePathConfig = {
        segments,
        blendEasing,
      };

      const composite = new CompositePath(config, pathRegistry);
      return {
        position: [...composite.getPosition(t)] as [number, number, number],
        lookAt: [...composite.getLookAt(t)] as [number, number, number],
        fov: composite.getFov(t),
      };
    },

    defaultStartState: {
      position: [0, 0, 5],
      lookAt: [0, 0, 0],
      fov: 50,
    },

    defaultEndState: {
      position: [0, 0, -3],
      lookAt: [0, 0, -30],
      fov: 50,
    },

    defaultEasing: 'ease_in_out',

    // Composite paths can work with any geometry — compatibility
    // is determined by the individual segments' presets
    compatibleGeometries: [
      'stage',
      'tunnel',
      'canyon',
      'flyover',
      'diorama',
      'portal',
      'panorama',
      'close_up',
      'cylindrical_backdrop',
      'sky_dome',
      'cavern',
      'vertical_shaft',
    ],

    oversizeRequirements: {
      maxDisplacementX: 15,
      maxDisplacementY: 17,
      maxDisplacementZ: 15,
      fovRange: [35, 70] as const,
      recommendedOversizeFactor: 2.0,
    },

    tags: ['composite', 'chain', 'sequence', 'long_take', 'oner', 'complex'],
  };
}

/**
 * Computes the aggregate oversize requirements across all segments
 * in a composite path.
 *
 * @param presets - Array of CameraPathPreset objects for each segment.
 * @returns Aggregated OversizeRequirements (max of each field).
 */
export function aggregateOversizeRequirements(
  presets: CameraPathPreset[],
): OversizeRequirements {
  if (presets.length === 0) {
    return {
      maxDisplacementX: 0,
      maxDisplacementY: 0,
      maxDisplacementZ: 0,
      fovRange: [50, 50] as const,
      recommendedOversizeFactor: 1.0,
    };
  }

  let maxX = 0;
  let maxY = 0;
  let maxZ = 0;
  let minFov = Infinity;
  let maxFov = -Infinity;
  let maxFactor = 1.0;

  for (const p of presets) {
    const os = p.oversizeRequirements;
    maxX = Math.max(maxX, os.maxDisplacementX);
    maxY = Math.max(maxY, os.maxDisplacementY);
    maxZ = Math.max(maxZ, os.maxDisplacementZ);
    minFov = Math.min(minFov, os.fovRange[0]);
    maxFov = Math.max(maxFov, os.fovRange[1]);
    maxFactor = Math.max(maxFactor, os.recommendedOversizeFactor);
  }

  return {
    maxDisplacementX: maxX,
    maxDisplacementY: maxY,
    maxDisplacementZ: maxZ,
    fovRange: [minFov, maxFov] as readonly [number, number],
    recommendedOversizeFactor: maxFactor,
  };
}

/**
 * Computes the intersection of compatible geometries across all segments.
 *
 * @param presets - Array of CameraPathPreset objects for each segment.
 * @returns Array of geometry names that all segments support.
 */
export function intersectCompatibleGeometries(
  presets: CameraPathPreset[],
): string[] {
  if (presets.length === 0) return [];

  let result = new Set(presets[0].compatibleGeometries);
  for (let i = 1; i < presets.length; i++) {
    const geos = new Set(presets[i].compatibleGeometries);
    result = new Set([...result].filter(g => geos.has(g)));
  }

  return Array.from(result).sort();
}
