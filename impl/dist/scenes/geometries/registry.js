import { validateGeometryDefinition } from './validate.js';
/** Internal mutable store for registrations before lock */
const _store = new Map();
/** Whether the registry has been locked by a read operation */
let _locked = false;
/** Cached frozen registry snapshot, created on first read */
let _frozenRegistry = null;
/** Cached frozen names array */
let _frozenNames = null;
/**
 * Recursively deep-freezes an object and all nested objects/arrays.
 */
function deepFreeze(obj) {
    if (obj === null || obj === undefined || typeof obj !== 'object') {
        return obj;
    }
    Object.freeze(obj);
    const propNames = Object.getOwnPropertyNames(obj);
    for (const name of propNames) {
        const value = obj[name];
        if (value !== null && value !== undefined && typeof value === 'object' && !Object.isFrozen(value)) {
            deepFreeze(value);
        }
    }
    return obj;
}
/**
 * Locks the registry and builds the frozen snapshot if not already done.
 */
function ensureLocked() {
    if (!_locked) {
        _locked = true;
        // Build and deep-freeze the registry snapshot
        const registry = {};
        for (const [name, geo] of _store) {
            registry[name] = geo;
        }
        deepFreeze(registry);
        _frozenRegistry = registry;
        // Build and freeze the names array
        const names = Array.from(_store.keys());
        Object.freeze(names);
        _frozenNames = names;
    }
}
/**
 * Returns the complete registry of all registered scene geometries.
 * On first call, the registry is locked — no further registrations accepted.
 */
export function getGeometryRegistry() {
    ensureLocked();
    return _frozenRegistry;
}
/**
 * Retrieves a single geometry by name.
 * Implicitly locks the registry on first call.
 */
export function getGeometry(name) {
    ensureLocked();
    return _frozenRegistry[name];
}
/**
 * Registers a scene geometry in the global registry.
 *
 * @throws Error if the registry has been locked by a prior read.
 * @throws Error if a geometry with the same name is already registered.
 * @throws Error if the geometry fails structural validation.
 */
export function registerGeometry(geometry) {
    if (_locked) {
        throw new Error(`Cannot register geometry '${geometry.name}': registry is locked. All registrations must occur before the first read.`);
    }
    // Validate the geometry definition
    const errors = validateGeometryDefinition(geometry);
    if (errors.length > 0) {
        const errorMessages = errors.map((e) => e.message).join('; ');
        throw new Error(`Cannot register geometry '${geometry.name}': ${errorMessages}`);
    }
    // Check for duplicate
    if (_store.has(geometry.name)) {
        throw new Error(`Geometry '${geometry.name}' is already registered`);
    }
    _store.set(geometry.name, geometry);
}
/**
 * Returns an array of all registered geometry names.
 * Implicitly locks the registry on first call.
 */
export function getGeometryNames() {
    ensureLocked();
    return _frozenNames;
}
/**
 * Resets the registry for testing purposes.
 * Not part of the public API — prefixed with underscore.
 */
export function _resetRegistry() {
    _store.clear();
    _locked = false;
    _frozenRegistry = null;
    _frozenNames = null;
}
//# sourceMappingURL=registry.js.map