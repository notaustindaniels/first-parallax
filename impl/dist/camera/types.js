/**
 * Camera path type contract for depthkit.
 *
 * Defines the type system for camera path presets: CameraFrameState,
 * CameraParams, ResolvedCameraParams, OversizeRequirements,
 * CameraPathEvaluator, CameraPathPreset, and utility functions
 * toCameraState() and resolveCameraParams().
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import { getEasing, isEasingName } from '../interpolation/easings.js';
import { DEFAULT_CAMERA } from '../spatial/constants.js';
/**
 * Combines path-controlled camera state with composition-level constants
 * to produce a complete CameraState (as defined by OBJ-003).
 */
export function toCameraState(frame, aspectRatio, near, far) {
    return {
        position: frame.position,
        lookAt: frame.lookAt,
        fov: frame.fov,
        aspectRatio,
        near: near ?? DEFAULT_CAMERA.near,
        far: far ?? DEFAULT_CAMERA.far,
    };
}
/**
 * Resolves raw CameraParams into validated, defaulted values.
 *
 * @param params - Raw params from manifest (may be undefined).
 * @param defaultEasing - The preset's own default easing name.
 * @returns Resolved params with defaults applied.
 * @throws {Error} if speed <= 0 or easing is not a valid EasingName.
 */
export function resolveCameraParams(params, defaultEasing) {
    const speed = params?.speed ?? 1.0;
    const easingName = params?.easing ?? defaultEasing;
    if (speed <= 0) {
        throw new Error(`speed must be greater than 0, got ${speed}`);
    }
    if (!isEasingName(easingName)) {
        // getEasing will throw with the proper message including valid names
        getEasing(easingName);
    }
    return {
        speed,
        easing: getEasing(easingName),
    };
}
//# sourceMappingURL=types.js.map