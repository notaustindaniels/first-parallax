/**
 * Shared registry initialization for depthkit.
 *
 * Relocated from src/cli/registry-init.ts (OBJ-046) to a shared location
 * so both the CLI and Library API can consume the same registry
 * initialization without cross-layer imports.
 *
 * All geometry and camera modules are imported statically at the top.
 * Their registerGeometry() side effects execute at module load time.
 *
 * @module
 */

import type { ManifestRegistry } from './manifest/schema.js';
import type { GeometryRegistration, CameraRegistration, PlaneSlotDef } from './manifest/schema.js';
import { createRegistry } from './manifest/schema.js';

import type { GeometryRegistry, SceneGeometry } from './scenes/geometries/types.js';
import { getGeometryRegistry } from './scenes/geometries/registry.js';

import type { CameraPathRegistry } from './camera/registry.js';
import type { CameraPathPreset } from './camera/types.js';

// Static imports for side-effect registration of geometries
import './scenes/geometries/stage.js';
import './scenes/geometries/tunnel.js';
import './scenes/geometries/canyon.js';
import './scenes/geometries/flyover.js';
import './scenes/geometries/diorama.js';
import './scenes/geometries/portal.js';
import './scenes/geometries/panorama.js';
import './scenes/geometries/close_up.js';
import './scenes/geometries/cylindrical_backdrop.js';
import './scenes/geometries/sky_dome.js';
import './scenes/geometries/cavern.js';
import './scenes/geometries/vertical_shaft.js';

// Static imports of camera presets
import {
  staticPreset,
  gentleFloat,
  slowPushForward,
  slowPullBack,
  tunnelPushForward,
  flyoverGlide,
  lateralTrackLeft,
  lateralTrackRight,
  dramaticPush,
  craneUp,
  dollyZoom,
  debugObserver,
  verticalDescent,
  spiralDescent,
  verticalAscent,
  orbit,
  createOrbitPreset,
  createPushForwardPreset,
  whipPanRight,
  whipPanLeft,
  whipPanReveal,
  createCompositePreset,
} from './camera/presets/index.js';

import { registerPresetFactory } from './scenes/cameras/composite-path.js';

/**
 * Registry bundle containing all three registries needed by the
 * orchestrator. Identical to the type defined in OBJ-046's D3.
 */
export interface RegistryBundle {
  manifestRegistry: ManifestRegistry;
  geometryRegistry: GeometryRegistry;
  cameraRegistry: CameraPathRegistry;
}

/**
 * Converts a SceneGeometry to a GeometryRegistration for the ManifestRegistry.
 * Extracts only validation metadata (slot names, required, description, compatible cameras).
 * Filters compatibleCameras to only include cameras that are actually registered,
 * ensuring cross-registry consistency.
 */
function toGeometryRegistration(
  geo: SceneGeometry,
  registeredCameraNames: Set<string>,
): GeometryRegistration {
  const slots: Record<string, PlaneSlotDef> = {};
  for (const [key, slot] of Object.entries(geo.slots)) {
    slots[key] = {
      required: slot.required,
      description: slot.description,
    };
  }
  return {
    name: geo.name,
    slots,
    compatibleCameras: geo.compatible_cameras.filter(
      (cam) => registeredCameraNames.has(cam),
    ),
    defaultCamera: geo.default_camera,
  };
}

/**
 * Converts a CameraPathPreset to a CameraRegistration for the ManifestRegistry.
 * Filters compatibleGeometries to only include geometries that are actually registered,
 * ensuring cross-registry consistency.
 */
function toCameraRegistration(
  preset: CameraPathPreset,
  registeredGeometryNames: Set<string>,
): CameraRegistration {
  const [fovMin, fovMax] = preset.oversizeRequirements.fovRange;
  return {
    name: preset.name,
    compatibleGeometries: preset.compatibleGeometries.filter(
      (geo) => registeredGeometryNames.has(geo),
    ),
    supportsFovAnimation: fovMin !== fovMax,
  };
}

/**
 * Builds the CameraPathRegistry from all known camera presets.
 */
function buildCameraRegistry(): CameraPathRegistry {
  const presets: CameraPathPreset[] = [
    staticPreset,
    gentleFloat,
    slowPushForward,
    slowPullBack,
    tunnelPushForward,
    flyoverGlide,
    lateralTrackLeft,
    lateralTrackRight,
    dramaticPush,
    craneUp,
    dollyZoom,
    debugObserver,
    verticalDescent,
    spiralDescent,
    verticalAscent,
    orbit,
    whipPanRight,
    whipPanLeft,
    whipPanReveal,
  ];

  // Build the base registry first so the composite preset can reference it
  const registry: Record<string, CameraPathPreset> = {};
  for (const preset of presets) {
    registry[preset.name] = preset;
  }

  // Create the composite preset with access to the registry
  const registryMap = new Map(Object.entries(registry));
  const compositePreset = createCompositePreset(registryMap);
  registry[compositePreset.name] = compositePreset;

  return Object.freeze(registry);
}

/**
 * Populates and returns all three registries needed by the orchestrator.
 *
 * Synchronous. All geometry and camera modules are statically imported
 * at the top of this module -- their registerGeometry() side effects
 * execute at module load time. This function:
 *
 * 1. Calls getGeometryRegistry() to retrieve the frozen geometry registry.
 * 2. Constructs CameraPathRegistry from camera preset barrel imports.
 * 3. Creates ManifestRegistry via createRegistry() and populates it
 *    by converting each SceneGeometry -> GeometryRegistration and
 *    CameraPathPreset -> CameraRegistration.
 * 4. Returns the RegistryBundle.
 *
 * Idempotent -- subsequent calls return equivalent registries.
 */
export function initRegistries(): RegistryBundle {
  // Register preset factories for pathConfig support in composite paths
  registerPresetFactory('orbit', (config, name) => createOrbitPreset(config, name));
  registerPresetFactory('slow_push_forward', (config, name) => createPushForwardPreset(config, name));

  // 1. Get the geometry registry (frozen on first read)
  const geometryRegistry = getGeometryRegistry();

  // 2. Build camera path registry from barrel imports
  const cameraRegistry = buildCameraRegistry();

  // 3. Create ManifestRegistry and populate from both
  const manifestRegistry = createRegistry();

  // Build name sets for cross-registry filtering
  const geometryNames = new Set(Object.keys(geometryRegistry));
  const cameraNames = new Set(Object.keys(cameraRegistry));

  // Register geometries (filtered to only reference existing cameras)
  for (const geo of Object.values(geometryRegistry)) {
    manifestRegistry.registerGeometry(toGeometryRegistration(geo, cameraNames));
  }

  // Register cameras (filtered to only reference existing geometries)
  for (const preset of Object.values(cameraRegistry)) {
    manifestRegistry.registerCamera(toCameraRegistration(preset, geometryNames));
  }

  return {
    manifestRegistry,
    geometryRegistry,
    cameraRegistry,
  };
}
