/**
 * Camera path presets barrel export for depthkit.
 *
 * Re-exports all camera path preset implementations.
 *
 * @module
 */
export { staticPreset } from './static.js';
export { gentleFloat } from './gentle_float.js';
export { slowPushForward, slowPullBack, createPushForwardPreset } from './push_pull.js';
export type { PushForwardConfig } from './push_pull.js';
export { tunnelPushForward } from './tunnel_push.js';
export { flyoverGlide } from './flyover-glide.js';
export { lateralTrackLeft, lateralTrackRight } from './lateral_track.js';
export { dramaticPush } from './dramatic_push.js';
export { craneUp } from './crane_up.js';
export { dollyZoom } from './dolly_zoom.js';
export { debugObserver } from './debug_observer.js';
export { verticalDescent, spiralDescent, verticalAscent } from './vertical_motion.js';
export { orbit, createOrbitPreset } from './orbit.js';
export type { OrbitPathConfig } from './orbit.js';
export { whipPanRight, whipPanLeft, whipPanReveal, createWhipPanPreset } from './whip_pan.js';
export type { WhipPanConfig } from './whip_pan.js';
export { CompositePath, createCompositePreset, aggregateOversizeRequirements, intersectCompatibleGeometries, } from '../../scenes/cameras/composite-path.js';
export type { PathSegment, CompositePathConfig } from '../../scenes/cameras/composite-path.js';
//# sourceMappingURL=index.d.ts.map