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
import type { GeometryRegistry } from './scenes/geometries/types.js';
import type { CameraPathRegistry } from './camera/registry.js';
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
export declare function initRegistries(): RegistryBundle;
//# sourceMappingURL=registry.d.ts.map