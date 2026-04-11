// OBJ-005: Scene geometry type contract — barrel export

export type {
  PlaneSlot,
  SceneGeometry,
  FogConfig,
  LightConfig,
  AmbientLightConfig,
  DirectionalLightConfig,
  GeometryRegistry,
  GeometryValidationError,
  DynamicSlotDefinition,
  CylinderMeshConfig,
  SphereMeshConfig,
  DisplacementConfig,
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
  expandDynamicSlots,
  getMergedSlots,
  getDynamicSlotGroups,
  isDynamicGeometry,
} from './slot-utils.js';

// OBJ-018: Stage scene geometry (triggers self-registration on import)
export { stageGeometry } from './stage.js';

// OBJ-019: Tunnel scene geometry (triggers self-registration on import)
export { tunnelGeometry, tunnelSlotGuidance } from './tunnel.js';

// OBJ-020: Canyon scene geometry (triggers self-registration on import)
export { canyonGeometry, canyonSlotGuidance } from './canyon.js';

// OBJ-021: Flyover scene geometry (triggers self-registration on import)
export { flyoverGeometry, flyoverSlotGuidance } from './flyover.js';

// OBJ-022: Diorama scene geometry (triggers self-registration on import)
export { dioramaGeometry } from './diorama.js';

// OBJ-023: Portal scene geometry (triggers self-registration on import)
export { portalGeometry, portalSlotGuidance } from './portal.js';

// OBJ-024: Panorama scene geometry (triggers self-registration on import)
export { panoramaGeometry, panoramaSlotGuidance } from './panorama.js';

// OBJ-025: Close-up scene geometry (triggers self-registration on import)
export { closeUpGeometry } from './close_up.js';

// OBJ-203: Cylindrical backdrop scene geometry (triggers self-registration on import)
export { cylindricalBackdropGeometry, cylindricalBackdropSlotGuidance } from './cylindrical_backdrop.js';

// OBJ-204: Spherical sky dome scene geometry (triggers self-registration on import)
export { skyDomeGeometry, skyDomeSlotGuidance } from './sky_dome.js';

// OBJ-207: Cavern (underground) scene geometry (triggers self-registration on import)
export { cavernGeometry, cavernSlotGuidance } from './cavern.js';

// OBJ-208: Vertical shaft transition geometry (triggers self-registration on import)
export { verticalShaftGeometry, verticalShaftSlotGuidance } from './vertical_shaft.js';
