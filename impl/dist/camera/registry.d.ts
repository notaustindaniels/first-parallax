/**
 * Camera path preset registry for depthkit.
 *
 * Type-safe registry of all camera path presets with lookup functions.
 * Registry is parameterized (passed as argument) for testability.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from './types.js';
/**
 * Type-safe registry of all camera path presets.
 * Keys are preset names (lowercase snake_case). Values are CameraPathPreset objects.
 */
export type CameraPathRegistry = Readonly<Record<string, CameraPathPreset>>;
/**
 * Retrieves a camera path preset by name.
 * @throws {Error} if name is not found. Error message includes the
 *   invalid name and lists all available preset names.
 */
export declare function getCameraPath(registry: CameraPathRegistry, name: string): CameraPathPreset;
/**
 * Type guard: checks if a name exists in the given registry.
 */
export declare function isCameraPathName(registry: CameraPathRegistry, name: string): boolean;
/**
 * Returns all preset names in the registry, sorted alphabetically.
 */
export declare function listCameraPathNames(registry: CameraPathRegistry): readonly string[];
/**
 * Returns all presets compatible with a given geometry name.
 */
export declare function getCameraPathsForGeometry(registry: CameraPathRegistry, geometryName: string): readonly CameraPathPreset[];
//# sourceMappingURL=registry.d.ts.map