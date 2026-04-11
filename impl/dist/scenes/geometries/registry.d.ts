import type { SceneGeometry, GeometryRegistry } from './types.js';
/**
 * Returns the complete registry of all registered scene geometries.
 * On first call, the registry is locked — no further registrations accepted.
 */
export declare function getGeometryRegistry(): Readonly<GeometryRegistry>;
/**
 * Retrieves a single geometry by name.
 * Implicitly locks the registry on first call.
 */
export declare function getGeometry(name: string): SceneGeometry | undefined;
/**
 * Registers a scene geometry in the global registry.
 *
 * @throws Error if the registry has been locked by a prior read.
 * @throws Error if a geometry with the same name is already registered.
 * @throws Error if the geometry fails structural validation.
 */
export declare function registerGeometry(geometry: SceneGeometry): void;
/**
 * Returns an array of all registered geometry names.
 * Implicitly locks the registry on first call.
 */
export declare function getGeometryNames(): readonly string[];
/**
 * Resets the registry for testing purposes.
 * Not part of the public API — prefixed with underscore.
 */
export declare function _resetRegistry(): void;
//# sourceMappingURL=registry.d.ts.map