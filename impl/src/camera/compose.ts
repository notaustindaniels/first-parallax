/**
 * Camera path composition/chaining for depthkit.
 *
 * Enables multi-segment camera paths within a single scene — e.g.,
 * slow_push_forward for the first half, then lateral_track for the
 * second half. Segments are chained sequentially (not blended),
 * with each segment receiving its own local t in [0, 1].
 *
 * Addresses OQ-06 from the seed spec.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type {
  CameraPathPreset,
  CameraFrameState,
  CameraParams,
  OversizeRequirements,
} from './types.js';
import type { EasingName } from '../interpolation/easings.js';
import { isEasingName } from '../interpolation/easings.js';

/**
 * A single segment in a composed camera path.
 */
export interface ComposedSegment {
  /** The camera path preset for this segment. */
  preset: CameraPathPreset;

  /**
   * Relative weight determining what fraction of the total time
   * this segment occupies. Must be > 0 and finite.
   * Default: 1.0.
   */
  weight?: number;

  /**
   * Per-segment CameraParams. These take precedence over global
   * params passed to the composed path's evaluate().
   * Offset is passed through but per OBJ-006 contract, offset
   * is applied externally by the renderer, not inside evaluate().
   */
  params?: CameraParams;
}

/**
 * Options for composing camera paths.
 */
export interface ComposeOptions {
  /** Override the composed preset's name. Must be snake_case. */
  name?: string;

  /** Override the composed preset's description. */
  description?: string;

  /**
   * Override compatible geometries. By default, the intersection
   * of all segments' compatible geometries is used.
   */
  compatibleGeometries?: readonly string[];

  /** Override tags. By default, the union of all segment tags + 'composed'. */
  tags?: readonly string[];
}

/**
 * Composes multiple camera path presets into a single CameraPathPreset
 * that chains them sequentially. Each segment gets a proportional slice
 * of the normalized time range [0, 1] based on its weight.
 *
 * @param segments - Array of segments to compose. Must be non-empty.
 * @param options - Optional overrides for the composed preset's metadata.
 * @returns A new CameraPathPreset that chains all segments.
 * @throws {Error} if segments array is empty.
 * @throws {Error} if any segment has invalid weight (<= 0, NaN, Infinity).
 * @throws {Error} if any segment has a missing or invalid preset.
 */
export function composeCameraPath(
  segments: ComposedSegment[],
  options?: ComposeOptions,
): CameraPathPreset {
  // Validate: at least one segment
  if (!segments || segments.length === 0) {
    throw new Error('composeCameraPath: at least one segment is required');
  }

  // Validate each segment
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];

    if (!seg.preset) {
      throw new Error(
        `composeCameraPath: segment ${i} has invalid or missing preset`,
      );
    }

    if (typeof seg.preset.evaluate !== 'function') {
      throw new Error(
        `composeCameraPath: segment ${i} preset is invalid or missing evaluate function`,
      );
    }

    const w = seg.weight;
    if (w !== undefined) {
      if (!Number.isFinite(w)) {
        throw new Error(
          `composeCameraPath: segment ${i} has invalid weight: ${w} (must be a finite number > 0)`,
        );
      }
      if (w <= 0) {
        throw new Error(
          `composeCameraPath: segment ${i} weight must be > 0, got ${w}`,
        );
      }
    }
  }

  // Compute normalized boundaries
  const weights = segments.map((s) => s.weight ?? 1.0);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  // Precompute cumulative boundaries [0, b1, b2, ..., 1.0]
  const boundaries: number[] = [0];
  let cumulative = 0;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i] / totalWeight;
    boundaries.push(cumulative);
  }
  // Ensure last boundary is exactly 1.0
  boundaries[boundaries.length - 1] = 1.0;

  /**
   * Given global t in [0, 1], find which segment it falls in
   * and compute the local t within that segment.
   */
  function resolveSegment(
    globalT: number,
  ): { segmentIndex: number; localT: number } {
    // Clamp to [0, 1] for safety
    const t = Math.max(0, Math.min(1, globalT));

    // Find the segment. At exact boundaries, we pick the NEXT segment
    // (except at t=1 where we stay in the last segment).
    let idx = 0;
    for (let i = 0; i < segments.length - 1; i++) {
      if (t >= boundaries[i + 1]) {
        idx = i + 1;
      } else {
        break;
      }
    }

    const segStart = boundaries[idx];
    const segEnd = boundaries[idx + 1];
    const segDuration = segEnd - segStart;

    let localT: number;
    if (segDuration <= 0) {
      localT = 0;
    } else {
      localT = (t - segStart) / segDuration;
      // Clamp local t to [0, 1] for numerical safety
      localT = Math.max(0, Math.min(1, localT));
    }

    return { segmentIndex: idx, localT };
  }

  /**
   * Merge per-segment params with global params.
   * Per-segment params take precedence.
   */
  function mergeParams(
    segmentParams: CameraParams | undefined,
    globalParams: CameraParams | undefined,
  ): CameraParams | undefined {
    if (!segmentParams && !globalParams) return undefined;
    if (!segmentParams) return globalParams;
    if (!globalParams) return segmentParams;

    // Per-segment takes precedence over global
    return {
      speed: segmentParams.speed ?? globalParams.speed,
      easing: segmentParams.easing ?? globalParams.easing,
      // Offset is applied externally by renderer; pass through but
      // per-segment overrides global
      offset: segmentParams.offset ?? globalParams.offset,
    };
  }

  // Evaluate function for the composed path
  function evaluate(t: number, params?: CameraParams): CameraFrameState {
    const { segmentIndex, localT } = resolveSegment(t);
    const seg = segments[segmentIndex];
    const merged = mergeParams(seg.params, params);
    return seg.preset.evaluate(localT, merged);
  }

  // Compute defaultStartState from first segment
  const firstPreset = segments[0].preset;
  const lastPreset = segments[segments.length - 1].preset;

  const defaultStartState: CameraFrameState = {
    position: [...firstPreset.defaultStartState.position] as [number, number, number],
    lookAt: [...firstPreset.defaultStartState.lookAt] as [number, number, number],
    fov: firstPreset.defaultStartState.fov,
  };

  const defaultEndState: CameraFrameState = {
    position: [...lastPreset.defaultEndState.position] as [number, number, number],
    lookAt: [...lastPreset.defaultEndState.lookAt] as [number, number, number],
    fov: lastPreset.defaultEndState.fov,
  };

  // Compute compatible geometries: intersection by default
  let compatibleGeometries: readonly string[];
  if (options?.compatibleGeometries) {
    compatibleGeometries = options.compatibleGeometries;
  } else {
    // Intersection of all segments' compatible geometries
    let geoSet = new Set<string>(segments[0].preset.compatibleGeometries);
    for (let i = 1; i < segments.length; i++) {
      const segGeos = new Set<string>(segments[i].preset.compatibleGeometries);
      geoSet = new Set([...geoSet].filter((g) => segGeos.has(g)));
    }
    compatibleGeometries = [...geoSet].sort();
  }

  // Compute oversize requirements: aggregate across all segments
  const oversizeRequirements: OversizeRequirements = aggregateOversizeRequirements(
    segments.map((s) => s.preset.oversizeRequirements),
  );

  // Default easing: first segment's default
  const defaultEasing: EasingName = firstPreset.defaultEasing;

  // Compute tags: union of all + 'composed'
  let tags: readonly string[];
  if (options?.tags) {
    tags = options.tags;
  } else {
    const tagSet = new Set<string>(['composed']);
    for (const seg of segments) {
      for (const tag of seg.preset.tags) {
        tagSet.add(tag);
      }
    }
    tags = [...tagSet].sort();
  }

  // Compute name
  let name: string;
  if (options?.name) {
    name = options.name;
  } else {
    // Generate a default name from segment names
    const segNames = segments.map((s) => s.preset.name);
    const joined = segNames.join('_then_');
    // Ensure it passes snake_case regex, truncate if too long
    name = sanitizeSnakeCase(joined) || 'composed_path';
  }

  // Compute description
  let description: string;
  if (options?.description) {
    description = options.description;
  } else {
    const segDescs = segments.map(
      (s, i) => `Segment ${i + 1}: ${s.preset.name}`,
    );
    description = `Composed camera path: ${segDescs.join(', ')}.`;
  }

  return {
    name,
    description,
    evaluate,
    defaultStartState,
    defaultEndState,
    defaultEasing,
    compatibleGeometries,
    oversizeRequirements,
    tags,
  };
}

/**
 * Aggregate oversize requirements across multiple segments.
 * Takes the maximum displacement per axis and the union FOV range.
 */
function aggregateOversizeRequirements(
  reqs: OversizeRequirements[],
): OversizeRequirements {
  let maxX = 0;
  let maxY = 0;
  let maxZ = 0;
  let fovMin = Infinity;
  let fovMax = -Infinity;
  let maxFactor = 1.0;

  for (const req of reqs) {
    maxX = Math.max(maxX, req.maxDisplacementX);
    maxY = Math.max(maxY, req.maxDisplacementY);
    maxZ = Math.max(maxZ, req.maxDisplacementZ);
    fovMin = Math.min(fovMin, req.fovRange[0]);
    fovMax = Math.max(fovMax, req.fovRange[1]);
    maxFactor = Math.max(maxFactor, req.recommendedOversizeFactor);
  }

  return {
    maxDisplacementX: maxX,
    maxDisplacementY: maxY,
    maxDisplacementZ: maxZ,
    fovRange: [fovMin, fovMax] as const,
    recommendedOversizeFactor: maxFactor,
  };
}

/**
 * Sanitize a string to valid snake_case.
 * Removes invalid characters, collapses multiple underscores.
 */
function sanitizeSnakeCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}
