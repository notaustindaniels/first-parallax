// OBJ-005: Scene geometry type contract — barrel export

export type {
  PlaneSlot,
  SceneGeometry,
  FogConfig,
  GeometryRegistry,
  GeometryValidationError,
} from './types.js';

export {
  getGeometryRegistry,
  getGeometry,
  registerGeometry,
  getGeometryNames,
  _resetRegistry,
} from './registry.js';

export { validateGeometryDefinition } from './validate.js';

export {
  getRequiredSlotNames,
  getOptionalSlotNames,
  getAllSlotNames,
  isCameraCompatible,
} from './slot-utils.js';
