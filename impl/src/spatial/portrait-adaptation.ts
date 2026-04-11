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

import type { Size2D, Vec3 } from './types.js';
import type { SceneGeometry, PlaneSlot } from '../scenes/geometries/types.js';
import { computeFrustumRect } from './math.js';
import { PLANE_ROTATIONS } from './constants.js';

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
export function computeAspectRatioContext(width: number, height: number): AspectRatioContext {
  if (width <= 0) {
    throw new RangeError(`width must be positive, got ${width}`);
  }
  if (height <= 0) {
    throw new RangeError(`height must be positive, got ${height}`);
  }

  const aspectRatio = width / height;

  let orientation: 'landscape' | 'portrait' | 'square';
  if (Math.abs(aspectRatio - 1.0) < 1e-9) {
    orientation = 'square';
  } else if (aspectRatio > 1.0) {
    orientation = 'landscape';
  } else {
    orientation = 'portrait';
  }

  return { aspectRatio, orientation, width, height };
}

/**
 * Reference landscape aspect ratio (16:9) used as the baseline for
 * FOV adaptation calculations.
 */
const REFERENCE_LANDSCAPE_AR = 16 / 9;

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
export function adaptFovForAspect(baseFov: number, aspectRatio: number): number {
  if (!isFinite(aspectRatio) || aspectRatio <= 0) {
    throw new RangeError(`aspectRatio must be a positive finite number, got ${aspectRatio}`);
  }

  // If aspect ratio is >= the reference landscape, no adaptation needed
  if (aspectRatio >= REFERENCE_LANDSCAPE_AR) {
    return Math.max(10, Math.min(120, baseFov));
  }

  // Compute the horizontal FOV at the reference landscape aspect ratio
  const halfBaseFovRad = (baseFov * Math.PI) / 360; // baseFov/2 in radians
  const tanHalfBase = Math.tan(halfBaseFovRad);
  const hFovHalf = Math.atan(tanHalfBase * REFERENCE_LANDSCAPE_AR);

  // Compute the vertical FOV that produces the same horizontal FOV at the target aspect ratio
  const adaptedHalfFov = Math.atan(Math.tan(hFovHalf) / aspectRatio);
  const adaptedFov = (adaptedHalfFov * 360) / Math.PI; // 2 * adaptedHalfFov in degrees

  // Clamp to valid range
  return Math.max(10, Math.min(120, adaptedFov));
}

/**
 * Determines if a rotation matches a target rotation within tolerance.
 */
function rotationMatches(
  rotation: readonly [number, number, number],
  target: readonly [number, number, number],
  tolerance: number = 0.01
): boolean {
  return (
    Math.abs(rotation[0] - target[0]) < tolerance &&
    Math.abs(rotation[1] - target[1]) < tolerance &&
    Math.abs(rotation[2] - target[2]) < tolerance
  );
}

/**
 * Determines if a rotation represents a facing-camera orientation.
 */
function isFacingCamera(rotation: readonly [number, number, number]): boolean {
  return rotationMatches(rotation, PLANE_ROTATIONS.FACING_CAMERA);
}

/**
 * Determines if a rotation represents a floor orientation.
 */
function isFloor(rotation: readonly [number, number, number]): boolean {
  return rotationMatches(rotation, PLANE_ROTATIONS.FLOOR);
}

/**
 * Determines if a rotation represents a ceiling orientation.
 */
function isCeiling(rotation: readonly [number, number, number]): boolean {
  return rotationMatches(rotation, PLANE_ROTATIONS.CEILING);
}

/**
 * Determines if a rotation represents a left or right wall orientation.
 */
function isWall(rotation: readonly [number, number, number]): boolean {
  return (
    rotationMatches(rotation, PLANE_ROTATIONS.LEFT_WALL) ||
    rotationMatches(rotation, PLANE_ROTATIONS.RIGHT_WALL)
  );
}

/**
 * Computes the minimum size needed for a facing-camera plane to cover
 * the camera's worst-case frustum across a range of camera positions.
 *
 * Samples multiple camera Z positions from 5 (start) to -3 (typical
 * push end point), computing the frustum at each and finding the maximum
 * required size. Adds a safety margin to prevent edge reveals.
 *
 * @param planePosition - The plane's position in world space.
 * @param fov - The vertical FOV in degrees.
 * @param aspectRatio - The viewport aspect ratio (width / height).
 * @param safetyMargin - Extra margin multiplier. Default: 1.15 (15%).
 * @returns The minimum [width, height] to cover all sampled frustums.
 */
function computeMinimumFacingSize(
  planePosition: Vec3,
  fov: number,
  aspectRatio: number,
  safetyMargin: number = 1.15
): Size2D {
  const planeZ = planePosition[2];
  let maxW = 0;
  let maxH = 0;

  // Sample camera positions from z=5 to z=-3 (typical push range)
  // plus some additional positions for safety
  const cameraZPositions = [5, 3, 1, 0, -1, -2, -3];

  for (const camZ of cameraZPositions) {
    const dist = Math.abs(camZ - planeZ);
    if (dist <= 0.1) continue; // Skip when camera is at or behind the plane

    const frustum = computeFrustumRect(dist, fov, aspectRatio);
    if (frustum.visibleWidth > maxW) maxW = frustum.visibleWidth;
    if (frustum.visibleHeight > maxH) maxH = frustum.visibleHeight;
  }

  return [maxW * safetyMargin, maxH * safetyMargin];
}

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
export function adaptSlotSizeForAspect(
  slot: PlaneSlot,
  targetAspectRatio: number,
  adaptedFov: number,
  baseFov: number = 50,
  baseAspectRatio: number = REFERENCE_LANDSCAPE_AR
): Size2D {
  if (!isFinite(targetAspectRatio) || targetAspectRatio <= 0) {
    throw new RangeError(`targetAspectRatio must be a positive finite number, got ${targetAspectRatio}`);
  }

  const originalSize = slot.size;

  // Compute frustum dimensions at the plane's distance for both aspect ratios
  // Use a reference camera position of z=5 (DEFAULT_CAMERA.position)
  const cameraZ = 5;
  const planeZ = slot.position[2];
  const distance = Math.abs(cameraZ - planeZ);

  if (distance <= 0) {
    return originalSize;
  }

  // Compute frustum at the original (landscape) configuration
  const baseFrustum = computeFrustumRect(distance, baseFov, baseAspectRatio);

  // Compute frustum at the target configuration
  const targetFrustum = computeFrustumRect(distance, adaptedFov, targetAspectRatio);

  if (isFacingCamera(slot.rotation)) {
    // Also compute ratio-based scaling (preserves original oversize design intent)
    const widthScale = targetFrustum.visibleWidth / baseFrustum.visibleWidth;
    const heightScale = targetFrustum.visibleHeight / baseFrustum.visibleHeight;
    const scaledWidth = originalSize[0] * widthScale;
    const scaledHeight = originalSize[1] * heightScale;

    // For non-landscape aspects, also compute minimum size needed to cover
    // the worst-case frustum across the camera's travel range.
    // In landscape, the original sizes were designed to be sufficient, so
    // we only apply ratio scaling (which is ~1.0 for landscape AR).
    if (targetAspectRatio < baseAspectRatio) {
      const minSize = computeMinimumFacingSize(
        slot.position,
        adaptedFov,
        targetAspectRatio,
        1.15 // 15% safety margin
      );

      // Take the maximum of: scaled original, minimum frustum coverage, and original
      return [
        Math.max(scaledWidth, minSize[0], originalSize[0]),
        Math.max(scaledHeight, minSize[1], originalSize[1]),
      ];
    }

    // Landscape: just ratio-scale, keeping at least original
    return [
      Math.max(scaledWidth, originalSize[0]),
      Math.max(scaledHeight, originalSize[1]),
    ];
  }

  if (isFloor(slot.rotation) || isCeiling(slot.rotation)) {
    // Floor/ceiling: size[0] = X width, size[1] = Z depth
    // Width adapts to horizontal frustum coverage
    // Depth stays at least the original to cover camera travel

    const widthScale = targetFrustum.visibleWidth / baseFrustum.visibleWidth;
    const newWidth = Math.max(originalSize[0] * widthScale, originalSize[0]);
    // Depth: keep at least original
    const newDepth = Math.max(originalSize[1], originalSize[1]);

    return [newWidth, newDepth];
  }

  if (isWall(slot.rotation)) {
    // Wall: size[0] = Z depth (along corridor), size[1] = Y height
    // Depth stays at least the original to cover camera travel
    // Height adapts to vertical frustum coverage

    const heightScale = targetFrustum.visibleHeight / baseFrustum.visibleHeight;
    const newHeight = Math.max(originalSize[1] * heightScale, originalSize[1]);
    // Depth: keep at least original
    const newDepth = Math.max(originalSize[0], originalSize[0]);

    return [newDepth, newHeight];
  }

  // Unknown rotation — return original
  return originalSize;
}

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
export function adaptGeometryForAspect(
  geometry: SceneGeometry,
  targetAspectRatio: number,
  baseFov: number = 50
): SceneGeometry {
  if (!isFinite(targetAspectRatio) || targetAspectRatio <= 0) {
    throw new RangeError(`targetAspectRatio must be a positive finite number, got ${targetAspectRatio}`);
  }

  const adaptedFov = adaptFovForAspect(baseFov, targetAspectRatio);

  const adaptedSlots: Record<string, PlaneSlot> = {};

  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    const adaptedSize = adaptSlotSizeForAspect(
      slot,
      targetAspectRatio,
      adaptedFov,
      baseFov,
      REFERENCE_LANDSCAPE_AR
    );

    adaptedSlots[slotName] = {
      position: slot.position,
      rotation: slot.rotation,
      size: adaptedSize,
      required: slot.required,
      description: slot.description,
      ...(slot.renderOrder !== undefined ? { renderOrder: slot.renderOrder } : {}),
      ...(slot.transparent !== undefined ? { transparent: slot.transparent } : {}),
      ...(slot.fogImmune !== undefined ? { fogImmune: slot.fogImmune } : {}),
    };
  }

  return {
    name: geometry.name,
    description: geometry.description,
    default_camera: geometry.default_camera,
    compatible_cameras: geometry.compatible_cameras,
    slots: adaptedSlots,
    ...(geometry.fog ? { fog: { ...geometry.fog } } : {}),
    ...(geometry.preferred_aspect !== undefined ? { preferred_aspect: geometry.preferred_aspect } : {}),
  };
}
