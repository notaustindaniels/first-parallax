/**
 * OBJ-045: Portrait/vertical adaptation for depthkit scene geometries.
 *
 * Provides functions to adapt scene geometries designed for landscape (16:9)
 * to portrait (9:16) and other aspect ratios. The adaptation strategy:
 *
 * 1. **FOV Adaptation**: Widen the vertical FOV in portrait mode to ensure
 *    sufficient horizontal coverage. In landscape, the wide viewport naturally
 *    sees enough of the scene horizontally. In portrait, the narrow viewport
 *    would clip scene elements (e.g., tunnel walls) without FOV compensation.
 *
 * 2. **Plane Size Adaptation**: Resize planes so they fill the viewport at
 *    the adapted FOV and aspect ratio. Facing-camera planes become taller-than-wide
 *    in portrait. Rotated planes (walls, floors, ceilings) adjust to cover the
 *    increased vertical visible area from the wider FOV.
 *
 * 3. **No Parallel Variants**: A single geometry definition serves all aspect
 *    ratios. The adaptation function produces a new geometry with adjusted sizes
 *    at runtime — the original geometry is never mutated (OBJ-005 D9/D10).
 *
 * Key design principle: positions and rotations never change with aspect ratio.
 * Only plane sizes adapt. The 3D spatial structure (where planes are in space)
 * is fixed; only how large they are changes to fill the different viewport shape.
 *
 * Pure math module — isomorphic across Node.js and browser environments.
 * No Three.js, Puppeteer, or platform-specific APIs.
 *
 * @module
 */
import type { Size2D } from './types.js';
import type { SceneGeometry, PlaneSlot } from '../scenes/geometries/types.js';
/**
 * Describes the aspect ratio context derived from composition dimensions.
 */
export interface AspectRatioContext {
    /** The aspect ratio (width / height). */
    aspectRatio: number;
    /** Classification of the orientation. */
    orientation: 'landscape' | 'portrait' | 'square';
    /** Original width in pixels. */
    width: number;
    /** Original height in pixels. */
    height: number;
}
/**
 * Computes the aspect ratio context from composition dimensions.
 *
 * @param width - Composition width in pixels. Must be > 0.
 * @param height - Composition height in pixels. Must be > 0.
 * @returns An AspectRatioContext describing the orientation.
 * @throws {RangeError} if width or height is <= 0.
 */
export declare function computeAspectRatioContext(width: number, height: number): AspectRatioContext;
/**
 * Adapts the vertical FOV for a non-landscape aspect ratio.
 *
 * The goal: ensure that the horizontal visible width at a reference distance
 * is "sufficient" for the scene geometry. In landscape mode, the default FOV
 * produces adequate horizontal coverage. In portrait mode, the narrow viewport
 * would clip scene elements without compensation.
 *
 * The formula preserves the horizontal field of view from the reference
 * landscape configuration:
 *
 *   hFov_landscape = 2 * atan(tan(baseFov/2) * referenceAR)
 *   adaptedFov = 2 * atan(tan(hFov_landscape/2) / targetAR)
 *
 * This ensures the same horizontal angular coverage regardless of aspect ratio.
 * The result is clamped to [10, 120] degrees per the manifest schema bounds.
 *
 * For landscape aspect ratios (>= reference), the FOV is returned unchanged
 * since horizontal coverage is already sufficient.
 *
 * @param baseFov - The base vertical FOV in degrees (typically 50).
 * @param aspectRatio - The target aspect ratio (width / height).
 * @returns The adapted vertical FOV in degrees, clamped to [10, 120].
 */
export declare function adaptFovForAspect(baseFov: number, aspectRatio: number): number;
/**
 * Adapts a single slot's size for a target aspect ratio and FOV.
 *
 * The adaptation strategy depends on the plane's orientation:
 *
 * - **Facing-camera planes** (backdrop, end_wall, subject, sky, etc.):
 *   Sized to cover the worst-case frustum across the camera's typical
 *   movement range. In portrait mode, these become taller-than-wide.
 *   Includes a safety margin for edge reveal prevention.
 *
 * - **Floor/ceiling planes**: The width (X extent) adapts to the horizontal
 *   frustum coverage. The depth (Z extent, mapped to size[1]) remains at
 *   least the original value to ensure camera travel coverage.
 *
 * - **Wall planes**: The depth (size[0], Z extent) remains sufficient for
 *   camera travel. The height (size[1], Y extent) adapts to the vertical
 *   frustum coverage to prevent top/bottom visibility of wall edges.
 *
 * @param slot - The original PlaneSlot definition.
 * @param targetAspectRatio - The target aspect ratio (width / height).
 * @param adaptedFov - The FOV adapted for the target aspect ratio.
 * @param baseFov - The base FOV (landscape default, typically 50).
 * @param baseAspectRatio - The reference landscape aspect ratio (typically 16/9).
 * @returns The adapted [width, height] size.
 */
export declare function adaptSlotSizeForAspect(slot: PlaneSlot, targetAspectRatio: number, adaptedFov: number, baseFov?: number, baseAspectRatio?: number): Size2D;
/**
 * Adapts an entire scene geometry for a target aspect ratio.
 *
 * Creates a new SceneGeometry-compatible object with adapted slot sizes.
 * The original geometry is never mutated (per OBJ-005 D9/D10 immutability).
 *
 * Adaptation rules:
 * - `name`, `description`, `compatible_cameras`, `default_camera`, `fog`,
 *   and `preferred_aspect` are preserved unchanged.
 * - Slot `position` and `rotation` are preserved unchanged.
 * - Slot `size` is adapted via `adaptSlotSizeForAspect`.
 * - Slot metadata (`required`, `description`, `renderOrder`, `transparent`,
 *   `fogImmune`) is preserved unchanged.
 *
 * @param geometry - The original scene geometry.
 * @param targetAspectRatio - The target aspect ratio (width / height).
 * @param baseFov - The base vertical FOV in degrees. Default: 50.
 * @returns A new SceneGeometry with adapted slot sizes.
 */
export declare function adaptGeometryForAspect(geometry: SceneGeometry, targetAspectRatio: number, baseFov?: number): SceneGeometry;
//# sourceMappingURL=portrait-adaptation.d.ts.map