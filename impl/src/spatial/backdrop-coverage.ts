/**
 * Backdrop coverage validation — ensures outermost geometry slots
 * (cylinders, sky domes, flat backdrops) cover the camera's full FOV
 * at every point along every compatible camera path.
 *
 * Backdrop dimensions must be DERIVED from camera frustum math,
 * not hardcoded. This module computes minimum required sizes and
 * validates existing geometries against them.
 *
 * @module
 */

import type { CameraPathPreset } from '../camera/types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';

// ──────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────

export interface CylinderExtents {
  /** Minimum Y the cylinder must reach (world space). */
  requiredTop: number;
  /** Maximum Y (lowest point) the cylinder must reach. */
  requiredBottom: number;
  /** Required height (top - bottom). */
  requiredHeight: number;
  /** Which camera preset drives the worst case. */
  worstCaseCamera: string;
  /** Time value (0-1) of the worst-case camera position. */
  worstCaseT: number;
}

export interface BackdropCoverageError {
  /** Slot name that fails coverage. */
  slot: string;
  /** Human-readable error message with specifics. */
  message: string;
  /** Required dimensions to pass validation. */
  required: { top: number; bottom: number; height: number };
  /** Actual dimensions from the geometry definition. */
  actual: { top: number; bottom: number; height: number };
}

// ──────────────────────────────────────────────────────────────
// Compute minimum cylinder extents
// ──────────────────────────────────────────────────────────────

/**
 * Computes the minimum vertical extents a cylinder must have to fully
 * cover the camera's FOV at every sampled point along every provided
 * camera path.
 *
 * The cylinder axis is assumed to be vertical (Y-axis) centered at
 * x=0, z=0 in world space.
 *
 * @param cylinderRadius - Radius of the cylinder.
 * @param cameraPresets - Camera presets to validate against.
 * @param safetyFactor - Multiplier on the required extents (default 1.3 = 30% margin).
 * @param samples - Number of evenly-spaced time samples per preset (default 50).
 */
export function computeMinCylinderExtents(
  cylinderRadius: number,
  cameraPresets: CameraPathPreset[],
  safetyFactor: number = 1.3,
  samples: number = 50,
): CylinderExtents {
  let globalMaxY = -Infinity;
  let globalMinY = Infinity;
  let worstCamera = '';
  let worstT = 0;

  for (const preset of cameraPresets) {
    if (preset.name === 'debug_observer') continue;

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const state = preset.evaluate(t);

      const [camX, camY, camZ] = state.position;
      const [lookX, lookY, lookZ] = state.lookAt;

      // Horizontal distance from camera to cylinder axis (assumed at origin)
      const horizontalDist = Math.sqrt(camX * camX + camZ * camZ);

      // Maximum distance to any point on the cylinder wall
      // (opposite side of the cylinder from the camera)
      const maxDistToWall = cylinderRadius + horizontalDist;

      // Vertical FOV in radians
      const halfVfov = ((state.fov * Math.PI) / 180) / 2;

      // Camera tilt angle (positive = looking up)
      const lookDy = lookY - camY;
      const lookDx = lookX - camX;
      const lookDz = lookZ - camZ;
      const lookHorizDist = Math.sqrt(lookDx * lookDx + lookDz * lookDz);
      const tiltAngle = Math.atan2(lookDy, lookHorizDist);

      // Visible Y range at the farthest cylinder wall point
      const visTop = camY + maxDistToWall * Math.tan(tiltAngle + halfVfov);
      const visBottom = camY + maxDistToWall * Math.tan(tiltAngle - halfVfov);

      if (visTop > globalMaxY) {
        globalMaxY = visTop;
        worstCamera = preset.name;
        worstT = t;
      }
      if (visBottom < globalMinY) {
        globalMinY = visBottom;
      }
    }
  }

  // Apply safety factor around the center
  const centerY = (globalMaxY + globalMinY) / 2;
  const halfHeight = ((globalMaxY - globalMinY) / 2) * safetyFactor;

  return {
    requiredTop: centerY + halfHeight,
    requiredBottom: centerY - halfHeight,
    requiredHeight: halfHeight * 2,
    worstCaseCamera: worstCamera,
    worstCaseT: worstT,
  };
}

// ──────────────────────────────────────────────────────────────
// Validate backdrop coverage
// ──────────────────────────────────────────────────────────────

/**
 * Validates that all backdrop-type slots in a geometry definition
 * fully cover the camera's FOV across all compatible camera paths.
 *
 * Currently handles:
 * - Cylindrical backdrops (meshType === 'cylinder')
 *
 * Returns an empty array if all backdrops pass coverage checks.
 *
 * @param geometry - The geometry definition to validate.
 * @param allCameraPresets - All available camera presets (filtered to compatible ones internally).
 */
export function validateBackdropCoverage(
  geometry: SceneGeometry,
  allCameraPresets: CameraPathPreset[],
): BackdropCoverageError[] {
  const errors: BackdropCoverageError[] = [];

  // Filter to compatible presets only
  const compatible = allCameraPresets.filter(
    (p) => geometry.compatible_cameras.includes(p.name) && p.name !== 'debug_observer',
  );

  if (compatible.length === 0) return errors;

  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    // Cylindrical backdrop validation
    if (slot.meshType === 'cylinder' && slot.cylinderConfig) {
      const { radius, height } = slot.cylinderConfig;
      const centerY = slot.position[1];
      const actualTop = centerY + height / 2;
      const actualBottom = centerY - height / 2;

      const required = computeMinCylinderExtents(radius, compatible);

      if (actualTop < required.requiredTop || actualBottom > required.requiredBottom) {
        errors.push({
          slot: slotName,
          message:
            `Cylinder '${slotName}' height ${height.toFixed(1)} is too short. ` +
            `Camera '${required.worstCaseCamera}' at t=${required.worstCaseT.toFixed(2)} ` +
            `can see past the edge. ` +
            `Required: height=${required.requiredHeight.toFixed(1)} ` +
            `(top=${required.requiredTop.toFixed(1)}, bottom=${required.requiredBottom.toFixed(1)}). ` +
            `Actual: height=${height.toFixed(1)} ` +
            `(top=${actualTop.toFixed(1)}, bottom=${actualBottom.toFixed(1)}).`,
          required: {
            top: required.requiredTop,
            bottom: required.requiredBottom,
            height: required.requiredHeight,
          },
          actual: { top: actualTop, bottom: actualBottom, height },
        });
      }
    }
  }

  return errors;
}
