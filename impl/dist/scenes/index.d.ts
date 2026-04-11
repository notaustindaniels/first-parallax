/**
 * Scene management for depthkit.
 *
 * @module
 */
export { SceneSequencer, SequencerError, } from './scene-sequencer.js';
export type { SequencerSceneInput, SequencerConfig, RenderPassPlan, FramePlan, SequencerWarning, SequencerWarningCode, TimelineEntry, ResolvedBoundary, ResolvedEdgeTransition, SequencerErrorCode, } from './scene-sequencer.js';
export { PlaneAnimator } from './plane-animator.js';
export type { PlaneAnimation, PlaneKeyframe, PositionKeyframe, RotationKeyframe, OpacityKeyframe, ScaleKeyframe, PlaneAnimationState, } from './plane-animator.js';
export { ObjectPool, ObjectPoolConfigSchema, PooledObjectDefSchema, } from './object-pool.js';
export type { PooledObject, PooledObjectDef, ObjectPoolConfig, ObjectPoolManifestConfig, } from './object-pool.js';
export { SpawnManager } from './spawn-manager.js';
export type { SpawnTrigger, SpawnableObject } from './spawn-manager.js';
export { SpawnTriggerSchema, SpawnableObjectSchema, SpawnPlaneAnimationSchema, } from './spawn-manager.js';
export { EnvironmentTransition, } from './transitions/environment-transition.js';
export type { EnvironmentTransitionConfig, EnvironmentTransitionState, } from './transitions/environment-transition.js';
export { OnerManager } from './oner-mode.js';
export type { OnerRegion, OnerConfig, FogConfig as OnerFogConfig, BackdropState, FloorState, PoolConfigState, AmbientState, OnerFrameState, TransitionZone, OnerDebugState, } from './oner-mode.js';
//# sourceMappingURL=index.d.ts.map