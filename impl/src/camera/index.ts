/**
 * Camera path type contract for depthkit.
 *
 * Barrel export for all camera path types, registry functions,
 * and validation utilities.
 *
 * @module
 */

export type {
  CameraFrameState,
  CameraParams,
  ResolvedCameraParams,
  OversizeRequirements,
  CameraPathEvaluator,
  CameraPathPreset,
} from './types.js';

export {
  toCameraState,
  resolveCameraParams,
} from './types.js';

export type { CameraPathRegistry } from './registry.js';

export {
  getCameraPath,
  isCameraPathName,
  listCameraPathNames,
  getCameraPathsForGeometry,
} from './registry.js';

export {
  validateCameraPathPreset,
  validateCameraParams,
} from './validate.js';

export type {
  ComposedSegment,
  ComposeOptions,
} from './compose.js';

export {
  composeCameraPath,
} from './compose.js';
