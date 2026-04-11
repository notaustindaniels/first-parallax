/**
 * Geometry-camera spatial compatibility validation for depthkit.
 *
 * Three tiers of validation:
 * 1. Scene-level compatibility (camera path compatible with geometry)
 * 2. Registry-level consistency (bidirectional cross-references)
 * 3. Oversizing sufficiency (planes large enough for camera motion)
 *
 * Imports only from OBJ-005 (geometries), OBJ-006 (camera), OBJ-003 (spatial).
 *
 * @module
 */

import type { SceneGeometry, GeometryRegistry } from '../scenes/geometries/types.js';
import type {
  CameraPathPreset,
  OversizeRequirements,
  CameraParams,
} from '../camera/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
import type { Vec3 } from '../spatial/types.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * A single spatial validation error. Structured for programmatic
 * error handling and actionable LLM feedback (seed C-06, C-10).
 */
export interface SpatialValidationError {
  /** Error category for filtering/grouping */
  category: 'compatibility' | 'registry_consistency' | 'oversizing';

  /** Identifier of the scene in the manifest, or null for registry-level errors */
  sceneId: string | null;

  /** Human-readable error message, actionable for an LLM author */
  message: string;

  /**
   * Suggested fix, phrased as an instruction the LLM can act on.
   */
  suggestion: string;
}

/**
 * Result of an oversizing check for a single plane slot.
 */
export interface OversizingCheckResult {
  /** Slot name (e.g., 'floor', 'left_wall') */
  slotName: string;

  /** Whether the plane is large enough to prevent edge reveals */
  sufficient: boolean;

  /**
   * Required plane size [width, height] in the plane's local coordinate system.
   */
  requiredSize: readonly [number, number];

  /** Actual plane size from the geometry definition */
  actualSize: readonly [number, number];

  /**
   * Effective oversize factor: min(actualSize[i]/requiredSize[i]).
   * Values >= 1.0 indicate the plane is sufficiently sized.
   */
  effectiveOversizeFactor: number;

  /**
   * If the camera's movement range includes the plane's perpendicular
   * coordinate, this is true. sufficient is always false when true.
   */
  cameraPassesThrough: boolean;

  /**
   * Set to true when the plane has a non-axis-aligned rotation that
   * the oversizing check cannot validate. sufficient is set to true.
   */
  skippedNonAxisAligned: boolean;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ROTATION_TOLERANCE = 0.01; // radians
const EPSILON = 0.001; // minimum distance to avoid division by zero
const HALF_PI = Math.PI / 2;

// ---------------------------------------------------------------------------
// Rotation classification
// ---------------------------------------------------------------------------

type PlaneOrientation =
  | 'FACING_CAMERA'
  | 'FLOOR'
  | 'CEILING'
  | 'LEFT_WALL'
  | 'RIGHT_WALL'
  | 'NON_AXIS_ALIGNED';

function classifyRotation(rotation: readonly [number, number, number]): PlaneOrientation {
  const [rx, ry, rz] = rotation;

  const closeToZero = (v: number) => Math.abs(v) <= ROTATION_TOLERANCE;
  const closeTo = (v: number, target: number) => Math.abs(v - target) <= ROTATION_TOLERANCE;

  // FACING_CAMERA: [0, 0, 0]
  if (closeToZero(rx) && closeToZero(ry) && closeToZero(rz)) {
    return 'FACING_CAMERA';
  }
  // FLOOR: [-pi/2, 0, 0]
  if (closeTo(rx, -HALF_PI) && closeToZero(ry) && closeToZero(rz)) {
    return 'FLOOR';
  }
  // CEILING: [pi/2, 0, 0]
  if (closeTo(rx, HALF_PI) && closeToZero(ry) && closeToZero(rz)) {
    return 'CEILING';
  }
  // LEFT_WALL: [0, pi/2, 0]
  if (closeToZero(rx) && closeTo(ry, HALF_PI) && closeToZero(rz)) {
    return 'LEFT_WALL';
  }
  // RIGHT_WALL: [0, -pi/2, 0]
  if (closeToZero(rx) && closeTo(ry, -HALF_PI) && closeToZero(rz)) {
    return 'RIGHT_WALL';
  }

  return 'NON_AXIS_ALIGNED';
}

// ---------------------------------------------------------------------------
// Oversizing sufficiency
// ---------------------------------------------------------------------------

/**
 * Checks whether all planes in a geometry are large enough to prevent
 * edge reveals for a given camera path preset.
 */
export function checkOversizingSufficiency(
  geometry: SceneGeometry,
  cameraPreset: CameraPathPreset,
  speed: number,
  offset: Vec3,
  aspectRatio: number
): OversizingCheckResult[] {
  // Defensive: treat speed=0 as speed=1.0 per spec edge case
  const effectiveSpeed = speed <= 0 ? 1.0 : speed;

  const oversize = cameraPreset.oversizeRequirements;
  const camStart = cameraPreset.defaultStartState.position;

  // Effective displacement in each axis (scaled by speed + offset)
  const dispX = oversize.maxDisplacementX * effectiveSpeed + Math.abs(offset[0]);
  const dispY = oversize.maxDisplacementY * effectiveSpeed + Math.abs(offset[1]);
  const dispZ = oversize.maxDisplacementZ * effectiveSpeed + Math.abs(offset[2]);

  // Camera position envelope (symmetric from start position)
  const minCamX = camStart[0] - dispX;
  const maxCamX = camStart[0] + dispX;
  const minCamY = camStart[1] - dispY;
  const maxCamY = camStart[1] + dispY;
  const minCamZ = camStart[2] - dispZ;
  const maxCamZ = camStart[2] + dispZ;

  // Camera displacement ranges (total span)
  const camRangeX = dispX * 2;
  const camRangeY = dispY * 2;
  const camRangeZ = dispZ * 2;

  // Max FOV for worst-case visible area
  const maxFov = oversize.fovRange[1];
  const maxFovRad = (maxFov * Math.PI) / 180;

  const results: OversizingCheckResult[] = [];

  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    const orientation = classifyRotation(slot.rotation);

    // Non-axis-aligned: skip with benefit of the doubt
    if (orientation === 'NON_AXIS_ALIGNED') {
      results.push({
        slotName,
        sufficient: true,
        requiredSize: [0, 0] as const,
        actualSize: slot.size,
        effectiveOversizeFactor: Infinity,
        cameraPassesThrough: false,
        skippedNonAxisAligned: true,
      });
      continue;
    }

    // Determine perpendicular axis and check camera-passes-through
    let passesThrough = false;
    let worstCaseDistance: number;

    if (orientation === 'FACING_CAMERA') {
      const planeZ = slot.position[2];
      if (planeZ >= minCamZ && planeZ <= maxCamZ) {
        passesThrough = true;
        worstCaseDistance = EPSILON;
      } else {
        // For facing-camera planes, worst case is FARTHEST distance
        // (visible area on the plane is largest when camera is farthest)
        worstCaseDistance = Math.max(
          Math.abs(planeZ - minCamZ),
          Math.abs(planeZ - maxCamZ)
        );
        if (worstCaseDistance < EPSILON) worstCaseDistance = EPSILON;
      }
    } else if (orientation === 'FLOOR' || orientation === 'CEILING') {
      const planeY = slot.position[1];
      if (planeY >= minCamY && planeY <= maxCamY) {
        passesThrough = true;
        worstCaseDistance = EPSILON;
      } else {
        // For floor/ceiling, worst case is closest distance
        // (oblique viewing at closer range covers more plane surface)
        worstCaseDistance = Math.min(
          Math.abs(planeY - minCamY),
          Math.abs(planeY - maxCamY)
        );
        if (worstCaseDistance < EPSILON) worstCaseDistance = EPSILON;
      }
    } else {
      // LEFT_WALL or RIGHT_WALL
      const planeX = slot.position[0];
      if (planeX >= minCamX && planeX <= maxCamX) {
        passesThrough = true;
        worstCaseDistance = EPSILON;
      } else {
        // For walls, worst case is closest distance
        worstCaseDistance = Math.min(
          Math.abs(planeX - minCamX),
          Math.abs(planeX - maxCamX)
        );
        if (worstCaseDistance < EPSILON) worstCaseDistance = EPSILON;
      }
    }

    // Visible area at worst-case distance
    const visibleHeight = 2 * worstCaseDistance * Math.tan(maxFovRad / 2);
    const visibleWidth = visibleHeight * aspectRatio;

    // Required size depends on orientation
    let reqWidth: number;
    let reqHeight: number;

    if (orientation === 'FACING_CAMERA') {
      // size[0] covers world X, size[1] covers world Y
      reqWidth = visibleWidth + camRangeX;
      reqHeight = visibleHeight + camRangeY;
    } else if (orientation === 'FLOOR' || orientation === 'CEILING') {
      // size[0] covers world X, size[1] covers world Z
      reqWidth = visibleWidth + camRangeX;
      reqHeight = visibleHeight + camRangeZ;
    } else {
      // LEFT_WALL or RIGHT_WALL
      // size[0] covers world Z, size[1] covers world Y
      reqWidth = visibleHeight + camRangeZ;
      reqHeight = visibleHeight + camRangeY;
    }

    const requiredSize: readonly [number, number] = [reqWidth, reqHeight];
    const actualSize = slot.size;

    if (passesThrough) {
      results.push({
        slotName,
        sufficient: false,
        requiredSize,
        actualSize,
        effectiveOversizeFactor: 0,
        cameraPassesThrough: true,
        skippedNonAxisAligned: false,
      });
      continue;
    }

    // Effective oversize factor
    const factorW = reqWidth > 0 ? actualSize[0] / reqWidth : Infinity;
    const factorH = reqHeight > 0 ? actualSize[1] / reqHeight : Infinity;
    const effectiveOversizeFactor = Math.min(factorW, factorH);
    const sufficient = effectiveOversizeFactor >= 1.0;

    results.push({
      slotName,
      sufficient,
      requiredSize,
      actualSize,
      effectiveOversizeFactor,
      cameraPassesThrough: false,
      skippedNonAxisAligned: false,
    });
  }

  return results;
}

/**
 * Convenience wrapper that converts OversizingCheckResult entries into
 * SpatialValidationError entries for slots that fail.
 */
export function validateOversizing(
  sceneId: string,
  geometry: SceneGeometry,
  cameraPreset: CameraPathPreset,
  speed: number,
  offset: Vec3,
  aspectRatio: number
): SpatialValidationError[] {
  const results = checkOversizingSufficiency(geometry, cameraPreset, speed, offset, aspectRatio);
  const errors: SpatialValidationError[] = [];

  for (const r of results) {
    if (r.sufficient) continue;

    if (r.cameraPassesThrough) {
      // Determine which axis
      const orientation = classifyRotation(geometry.slots[r.slotName].rotation);
      const slot = geometry.slots[r.slotName];
      let axisName: string;
      let axisValue: number;
      let rangeMin: number;
      let rangeMax: number;

      const camStart = cameraPreset.defaultStartState.position;
      const effectiveSpeed = speed <= 0 ? 1.0 : speed;
      const oversize = cameraPreset.oversizeRequirements;

      if (orientation === 'FACING_CAMERA') {
        axisName = 'Z';
        axisValue = slot.position[2];
        const disp = oversize.maxDisplacementZ * effectiveSpeed + Math.abs(offset[2]);
        rangeMin = camStart[2] - disp;
        rangeMax = camStart[2] + disp;
      } else if (orientation === 'FLOOR' || orientation === 'CEILING') {
        axisName = 'Y';
        axisValue = slot.position[1];
        const disp = oversize.maxDisplacementY * effectiveSpeed + Math.abs(offset[1]);
        rangeMin = camStart[1] - disp;
        rangeMax = camStart[1] + disp;
      } else {
        axisName = 'X';
        axisValue = slot.position[0];
        const disp = oversize.maxDisplacementX * effectiveSpeed + Math.abs(offset[0]);
        rangeMin = camStart[0] - disp;
        rangeMax = camStart[0] + disp;
      }

      errors.push({
        category: 'oversizing',
        sceneId,
        message: `Plane '${r.slotName}' at ${axisName}=${axisValue} is within the camera's movement range [${rangeMin.toFixed(2)}, ${rangeMax.toFixed(2)}]. The camera would pass through this plane.`,
        suggestion: 'Move the plane further from the camera path, or choose a camera preset with less displacement.',
      });
    } else {
      errors.push({
        category: 'oversizing',
        sceneId,
        message: `Plane '${r.slotName}' is undersized: required [${r.requiredSize[0].toFixed(2)}, ${r.requiredSize[1].toFixed(2)}] but actual size is [${r.actualSize[0].toFixed(2)}, ${r.actualSize[1].toFixed(2)}] (oversize factor: ${r.effectiveOversizeFactor.toFixed(2)}).`,
        suggestion: 'Increase the plane size in the geometry definition, reduce camera speed, or choose a less aggressive camera preset.',
      });
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Scene-level compatibility validation
// ---------------------------------------------------------------------------

/**
 * Validates that a single manifest scene's camera path is spatially
 * compatible with its chosen geometry.
 */
export function validateSceneSpatialCompatibility(
  sceneId: string,
  geometryName: string,
  cameraName: string,
  cameraParams: CameraParams | undefined,
  aspectRatio: number,
  geometryRegistry: Readonly<GeometryRegistry>,
  cameraRegistry: Readonly<CameraPathRegistry>
): SpatialValidationError[] {
  const errors: SpatialValidationError[] = [];

  // If geometry not in registry, skip all spatial checks (D3)
  const geometry = geometryRegistry[geometryName];
  if (!geometry) {
    return [];
  }

  // Check camera exists in camera registry
  const cameraPreset = cameraRegistry[cameraName];
  if (!cameraPreset) {
    const available = Object.keys(cameraRegistry).sort();
    errors.push({
      category: 'compatibility',
      sceneId,
      message: `Camera path '${cameraName}' does not exist in the camera registry.`,
      suggestion: `Use one of the available camera presets: ${available.length > 0 ? available.join(', ') : '(none)'}`,
    });
    return errors;
  }

  // Check camera is in geometry's compatible_cameras
  if (!geometry.compatible_cameras.includes(cameraName)) {
    const compatibleCameras = [...geometry.compatible_cameras].sort();
    errors.push({
      category: 'compatibility',
      sceneId,
      message: `Camera path '${cameraName}' is not compatible with geometry '${geometryName}'.`,
      suggestion: `Use one of the geometry's compatible camera presets: ${compatibleCameras.join(', ')}`,
    });
  }

  // Check geometry is in camera's compatibleGeometries
  if (!cameraPreset.compatibleGeometries.includes(geometryName)) {
    const compatibleGeos = [...cameraPreset.compatibleGeometries].sort();
    errors.push({
      category: 'compatibility',
      sceneId,
      message: `Geometry '${geometryName}' is not listed in camera path '${cameraName}' compatible geometries.`,
      suggestion: `Camera '${cameraName}' is designed for: ${compatibleGeos.join(', ')}`,
    });
  }

  // Run oversizing checks
  const speed = cameraParams?.speed ?? 1.0;
  const offset: Vec3 = cameraParams?.offset ?? [0, 0, 0];
  const oversizingErrors = validateOversizing(sceneId, geometry, cameraPreset, speed, offset, aspectRatio);
  errors.push(...oversizingErrors);

  return errors;
}

// ---------------------------------------------------------------------------
// Registry-level consistency validation
// ---------------------------------------------------------------------------

/**
 * Validates bidirectional consistency between the geometry and camera registries.
 */
export function validateRegistryConsistency(
  geometryRegistry: Readonly<GeometryRegistry>,
  cameraRegistry: Readonly<CameraPathRegistry>
): SpatialValidationError[] {
  const errors: SpatialValidationError[] = [];

  // Deduplicate compatible_cameras per geometry
  const geometryNames = new Set(Object.keys(geometryRegistry));
  const cameraNames = new Set(Object.keys(cameraRegistry));

  // Check each geometry's compatible_cameras
  for (const [geoName, geometry] of Object.entries(geometryRegistry)) {
    const uniqueCameras = new Set(geometry.compatible_cameras);
    for (const camName of uniqueCameras) {
      // Check camera exists in registry
      if (!cameraNames.has(camName)) {
        errors.push({
          category: 'registry_consistency',
          sceneId: null,
          message: `Geometry '${geoName}' lists camera '${camName}' in compatible_cameras, but '${camName}' does not exist in the camera registry.`,
          suggestion: `Add '${camName}' to the camera registry, or remove '${camName}' from '${geoName}' compatible_cameras.`,
        });
        continue;
      }

      // Check bidirectional: camera should list this geometry
      const cameraPreset = cameraRegistry[camName];
      if (!cameraPreset.compatibleGeometries.includes(geoName)) {
        errors.push({
          category: 'registry_consistency',
          sceneId: null,
          message: `Camera '${camName}' is listed as compatible by geometry '${geoName}', but '${camName}' does not list '${geoName}' in its compatibleGeometries.`,
          suggestion: `Add '${geoName}' to ${camName}'s compatibleGeometries, or remove '${camName}' from ${geoName}'s compatible_cameras.`,
        });
      }
    }
  }

  // Check each camera's compatibleGeometries
  for (const [camName, cameraPreset] of Object.entries(cameraRegistry)) {
    for (const geoName of cameraPreset.compatibleGeometries) {
      // Check geometry exists in registry
      if (!geometryNames.has(geoName)) {
        errors.push({
          category: 'registry_consistency',
          sceneId: null,
          message: `Camera '${camName}' lists geometry '${geoName}' in compatibleGeometries, but '${geoName}' does not exist in the geometry registry.`,
          suggestion: `Add '${geoName}' to the geometry registry, or remove '${geoName}' from ${camName}'s compatibleGeometries.`,
        });
        continue;
      }

      // Check bidirectional: geometry should list this camera
      const geometry = geometryRegistry[geoName];
      if (!geometry.compatible_cameras.includes(camName)) {
        errors.push({
          category: 'registry_consistency',
          sceneId: null,
          message: `Camera '${camName}' lists geometry '${geoName}' in compatibleGeometries, but '${geoName}' does not list '${camName}' in its compatible_cameras.`,
          suggestion: `Add '${camName}' to ${geoName}'s compatible_cameras, or remove '${geoName}' from ${camName}'s compatibleGeometries.`,
        });
      }
    }
  }

  return errors;
}
