/**
 * Scene management for depthkit.
 *
 * @module
 */
export { SceneSequencer, SequencerError, } from './scene-sequencer.js';
// OBJ-206: Per-plane keyframe animation
export { PlaneAnimator } from './plane-animator.js';
// OBJ-205: Object pool and scene plane recycling
export { ObjectPool, ObjectPoolConfigSchema, PooledObjectDefSchema, } from './object-pool.js';
// OBJ-218: Dynamic Plane Spawning and Despawning
export { SpawnManager } from './spawn-manager.js';
export { SpawnTriggerSchema, SpawnableObjectSchema, SpawnPlaneAnimationSchema, } from './spawn-manager.js';
// OBJ-214: Cross-environment scene transitions
export { EnvironmentTransition, } from './transitions/environment-transition.js';
// OBJ-215: Oner / Long Take mode
export { OnerManager } from './oner-mode.js';
//# sourceMappingURL=index.js.map