/** 3-component vector: [x, y, z] */
export type Vec3 = readonly [number, number, number];
/** Euler rotation in radians: [rx, ry, rz] */
export type EulerRotation = readonly [number, number, number];
/** 2-component size: [width, height] in world units */
export type Size2D = readonly [number, number];
/** Camera frustum dimensions at a given distance */
export interface FrustumRect {
    /** Visible height in world units */
    visibleHeight: number;
    /** Visible width in world units */
    visibleWidth: number;
    /** Distance from camera used for this calculation */
    distance: number;
    /** FOV used for this calculation (degrees) */
    fov: number;
    /** Aspect ratio used for this calculation */
    aspectRatio: number;
}
/** Describes a plane's complete spatial state */
export interface PlaneTransform {
    position: Vec3;
    rotation: EulerRotation;
    size: Size2D;
}
/** Input for plane sizing calculations. */
export interface PlaneSizingInput {
    /** Distance from camera to plane along the view axis (positive number) */
    distanceFromCamera: number;
    /** Camera vertical FOV in degrees */
    fov: number;
    /** Composition aspect ratio (width / height) */
    aspectRatio: number;
    /**
     * Scalar multiplier to oversize the plane beyond the visible area.
     * 1.0 = exact fit, 1.2 = 20% larger in both dimensions.
     * Must be >= 1.0. Defaults to 1.0.
     */
    oversizeFactor?: number;
}
/** Result of computing required plane dimensions */
export interface PlaneSizingResult {
    /** Recommended plane size in world units [width, height] */
    size: Size2D;
    /** The visible area at this distance (before oversizing) */
    frustum: FrustumRect;
    /** The oversize factor applied */
    oversizeFactor: number;
}
/** Describes the camera's projection parameters at a moment in time. */
export interface CameraState {
    position: Vec3;
    lookAt: Vec3;
    fov: number;
    aspectRatio: number;
    near: number;
    far: number;
}
//# sourceMappingURL=types.d.ts.map