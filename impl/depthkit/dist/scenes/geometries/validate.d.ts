import type { SceneGeometry, GeometryValidationError } from './types.js';
/**
 * Validates a SceneGeometry definition for structural self-consistency.
 * This is NOT manifest validation (that's OBJ-017). This validates
 * the geometry definition itself — that it is internally coherent
 * before being registered.
 *
 * @param geometry - The geometry definition to validate.
 * @returns An array of validation errors. Empty array = valid.
 */
export declare function validateGeometryDefinition(geometry: SceneGeometry): GeometryValidationError[];
//# sourceMappingURL=validate.d.ts.map