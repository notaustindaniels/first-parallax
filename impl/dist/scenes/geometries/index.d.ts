export type { PlaneSlot, SceneGeometry, FogConfig, LightConfig, AmbientLightConfig, DirectionalLightConfig, GeometryRegistry, GeometryValidationError, DynamicSlotDefinition, CylinderMeshConfig, SphereMeshConfig, DisplacementConfig, } from './types.js';
export { getGeometryRegistry, getGeometry, registerGeometry, getGeometryNames, _resetRegistry, } from './registry.js';
export { validateGeometryDefinition } from './validate.js';
export { getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, isCameraCompatible, expandDynamicSlots, getMergedSlots, getDynamicSlotGroups, isDynamicGeometry, } from './slot-utils.js';
export { stageGeometry } from './stage.js';
export { tunnelGeometry, tunnelSlotGuidance } from './tunnel.js';
export { canyonGeometry, canyonSlotGuidance } from './canyon.js';
export { flyoverGeometry, flyoverSlotGuidance } from './flyover.js';
export { dioramaGeometry } from './diorama.js';
export { portalGeometry, portalSlotGuidance } from './portal.js';
export { panoramaGeometry, panoramaSlotGuidance } from './panorama.js';
export { closeUpGeometry } from './close_up.js';
export { cylindricalBackdropGeometry, cylindricalBackdropSlotGuidance } from './cylindrical_backdrop.js';
export { skyDomeGeometry, skyDomeSlotGuidance } from './sky_dome.js';
export { cavernGeometry, cavernSlotGuidance } from './cavern.js';
export { verticalShaftGeometry, verticalShaftSlotGuidance } from './vertical_shaft.js';
//# sourceMappingURL=index.d.ts.map