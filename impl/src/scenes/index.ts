/**
 * Scene management for depthkit.
 *
 * @module
 */

export {
  SceneSequencer,
  SequencerError,
} from './scene-sequencer.js';

export type {
  SequencerSceneInput,
  SequencerConfig,
  RenderPassPlan,
  FramePlan,
  SequencerWarning,
  SequencerWarningCode,
  TimelineEntry,
  ResolvedBoundary,
  ResolvedEdgeTransition,
  SequencerErrorCode,
} from './scene-sequencer.js';

// OBJ-206: Per-plane keyframe animation
export { PlaneAnimator } from './plane-animator.js';
export type {
  PlaneAnimation,
  PlaneKeyframe,
  PositionKeyframe,
  RotationKeyframe,
  OpacityKeyframe,
  ScaleKeyframe,
  PlaneAnimationState,
} from './plane-animator.js';

// OBJ-205: Object pool and scene plane recycling
export {
  ObjectPool,
  ObjectPoolConfigSchema,
  PooledObjectDefSchema,
} from './object-pool.js';

export type {
  PooledObject,
  PooledObjectDef,
  ObjectPoolConfig,
  ObjectPoolManifestConfig,
} from './object-pool.js';

// OBJ-218: Dynamic Plane Spawning and Despawning
export { SpawnManager } from './spawn-manager.js';
export type { SpawnTrigger, SpawnableObject } from './spawn-manager.js';
export {
  SpawnTriggerSchema,
  SpawnableObjectSchema,
  SpawnPlaneAnimationSchema,
} from './spawn-manager.js';

// OBJ-214: Cross-environment scene transitions
export {
  EnvironmentTransition,
} from './transitions/environment-transition.js';

export type {
  EnvironmentTransitionConfig,
  EnvironmentTransitionState,
} from './transitions/environment-transition.js';

// OBJ-215: Oner / Long Take mode
export { OnerManager } from './oner-mode.js';

export type {
  OnerRegion,
  OnerConfig,
  FogConfig as OnerFogConfig,
  BackdropState,
  FloorState,
  PoolConfigState,
  AmbientState,
  OnerFrameState,
  TransitionZone,
  OnerDebugState,
} from './oner-mode.js';
