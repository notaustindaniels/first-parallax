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
import type { CameraPathPreset, CameraParams } from './types.js';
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
export declare function composeCameraPath(segments: ComposedSegment[], options?: ComposeOptions): CameraPathPreset;
//# sourceMappingURL=compose.d.ts.map