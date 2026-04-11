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
export function getCameraPath(
  registry: CameraPathRegistry,
  name: string
): CameraPathPreset {
  const preset = registry[name];
  if (!preset) {
    const available = Object.keys(registry).sort();
    throw new Error(
      `Unknown camera path '${name}'. Available presets: ${available.length > 0 ? available.join(', ') : '(none)'}`
    );
  }
  return preset;
}

/**
 * Type guard: checks if a name exists in the given registry.
 */
export function isCameraPathName(
  registry: CameraPathRegistry,
  name: string
): boolean {
  return Object.prototype.hasOwnProperty.call(registry, name);
}

/**
 * Returns all preset names in the registry, sorted alphabetically.
 */
export function listCameraPathNames(
  registry: CameraPathRegistry
): readonly string[] {
  return Object.keys(registry).sort();
}

/**
 * Returns all presets compatible with a given geometry name.
 */
export function getCameraPathsForGeometry(
  registry: CameraPathRegistry,
  geometryName: string
): readonly CameraPathPreset[] {
  return Object.values(registry).filter((preset) =>
    preset.compatibleGeometries.includes(geometryName)
  );
}
