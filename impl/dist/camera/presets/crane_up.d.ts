/**
 * Crane up camera path preset for depthkit.
 *
 * Camera rises on the Y-axis while keeping the lookAt target steady,
 * creating a vertical reveal effect. As the camera ascends, it
 * naturally tilts downward (because it continues looking at the same
 * target), progressively revealing more of the scene below.
 *
 * The primary motion is purely vertical (Y-axis rise). X and Z
 * positions remain constant throughout. This makes crane_up ideal
 * for canyon and stage geometries where vertical space is meaningful
 * -- tall canyon walls are revealed as the camera rises, or a stage
 * scene gains a more elevated, establishing perspective.
 *
 * Not compatible with tunnel geometry (rising through a tunnel
 * ceiling makes no spatial sense) or panorama (which uses rotation
 * rather than translation).
 *
 * Isomorphic module -- no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * crane_up -- Camera rises on Y-axis while keeping the lookAt target steady.
 *
 * Camera ascends from y=0 to y=5 (5 world units at speed=1.0).
 * X and Z positions remain constant at [0, 5].
 * lookAt is fixed at [0, 0, -15], centered in the scene.
 * FOV is static at 50 degrees.
 *
 * The ease_out_cubic default easing creates smooth deceleration
 * as the camera reaches its apex -- mimicking the physical feel
 * of a real crane slowing to a stop at its highest point.
 *
 * As the camera rises while looking at the fixed target, the
 * viewing angle tilts progressively downward, creating a
 * "reveal" effect where more ground/floor area becomes visible.
 *
 * Use for: establishing shots, vertical reveals, canyon/wall reveals.
 * Avoid for: enclosed spaces (tunnel), rotation-based scenes (panorama).
 */
export declare const craneUp: CameraPathPreset;
//# sourceMappingURL=crane_up.d.ts.map