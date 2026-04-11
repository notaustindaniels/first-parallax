/**
 * OBJ-040: Edge-reveal prevention system for depthkit.
 *
 * Provides sampling-based validation for facing-camera planes,
 * analytical oversize factor computation from OversizeRequirements,
 * and margin computation. Rotated planes are explicitly skipped
 * in V1 with documented skipReason.
 *
 * Pure math module — isomorphic, no Three.js or platform-specific APIs.
 *
 * @module
 */
import type { Vec3, Size2D } from './types.js';
import type { CameraPathPreset, CameraParams, OversizeRequirements } from '../camera/types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';
/**
 * Margin on each side of a facing-camera plane.
 * Positive values indicate safe coverage beyond the visible area.
 * Negative values indicate the visible area extends past the plane edge.
 */
export interface PlaneMargins {
    left: number;
    right: number;
    top: number;
    bottom: number;
}
/**
 * Result of checking edge reveal for a single plane at a single moment.
 */
export interface EdgeRevealCheck {
    safe: boolean;
    margins: PlaneMargins;
    worstMargin: number;
    t: number;
    cameraPosition: Vec3;
    fov: number;
    distanceToPlane: number;
}
/**
 * Result of validating edge reveal for a single plane across a camera path.
 */
export interface PlaneEdgeRevealResult {
    slotName: string;
    safe: boolean;
    worstCheck: EdgeRevealCheck | null;
    skipped: boolean;
    skipReason: string | null;
}
/**
 * Result of validating edge reveal for an entire geometry against a camera path.
 */
export interface GeometryEdgeRevealReport {
    safe: boolean;
    geometryName: string;
    cameraPathName: string;
    speed: number;
    offset: Vec3;
    aspectRatio: number;
    planes: PlaneEdgeRevealResult[];
    sampleCount: number;
}
/**
 * Determines whether a plane's rotation represents a facing-camera
 * orientation (normal approximately along +Z).
 *
 * @param rotation - Euler rotation [rx, ry, rz] in radians.
 * @param tolerance - Max deviation per component in radians. Default: 0.01.
 * @returns true if the plane faces the camera.
 */
export declare function isFacingCameraRotation(rotation: readonly [number, number, number], tolerance?: number): boolean;
/**
 * Computes where the camera's view center falls on a facing-camera
 * plane at a given Z depth.
 *
 * @param cameraPosition - Camera position in world space.
 * @param cameraLookAt - Camera lookAt target in world space.
 * @param planeZ - The Z coordinate of the facing-camera plane.
 * @returns [x, y] — the point on the plane where the view center falls.
 */
export declare function computeFrustumCenterAtDepth(cameraPosition: Vec3, cameraLookAt: Vec3, planeZ: number): readonly [number, number];
/**
 * Computes the per-side margins for a facing-camera plane at a single camera state.
 *
 * @param planePosition - Plane center position [x, y, z].
 * @param planeSize - Plane dimensions [width, height] in world units.
 * @param cameraPosition - Camera position [x, y, z].
 * @param cameraLookAt - Camera lookAt target [x, y, z].
 * @param fov - Vertical FOV in degrees. Must be in (0, 180).
 * @param aspectRatio - Viewport width / height. Must be > 0.
 * @returns PlaneMargins with per-side margin values.
 * @throws RangeError if distance from camera to plane along view axis is <= 0.
 */
export declare function computeFacingPlaneMargins(planePosition: Vec3, planeSize: Size2D, cameraPosition: Vec3, cameraLookAt: Vec3, fov: number, aspectRatio: number): PlaneMargins;
/**
 * Validates whether a facing-camera plane is free of edge reveals
 * across an entire camera path.
 *
 * @param slotName - Name of the slot (for the result report).
 * @param planePosition - Plane center position [x, y, z].
 * @param planeSize - Plane dimensions [width, height] in world units.
 * @param cameraPath - The camera path preset to evaluate.
 * @param params - Optional camera params (speed, easing, offset).
 * @param aspectRatio - Viewport width / height.
 * @param sampleCount - Number of evenly-spaced samples. Default: 100. Must be >= 1.
 * @returns PlaneEdgeRevealResult with safe status and worst check.
 * @throws RangeError if sampleCount < 1.
 */
export declare function validateFacingPlaneEdgeReveal(slotName: string, planePosition: Vec3, planeSize: Size2D, cameraPath: CameraPathPreset, params: CameraParams | undefined, aspectRatio: number, sampleCount?: number): PlaneEdgeRevealResult;
/**
 * Validates all facing-camera planes in a geometry against a camera path.
 *
 * @param geometry - The scene geometry definition.
 * @param cameraPath - The camera path preset.
 * @param params - Optional camera params.
 * @param aspectRatio - Viewport width / height.
 * @param sampleCount - Samples per plane. Default: 100.
 * @param textureSizeOverrides - Optional map from slot name to actual rendered plane size.
 * @returns GeometryEdgeRevealReport with per-plane results.
 */
export declare function validateGeometryEdgeReveal(geometry: SceneGeometry, cameraPath: CameraPathPreset, params: CameraParams | undefined, aspectRatio: number, sampleCount?: number, textureSizeOverrides?: Record<string, Size2D>): GeometryEdgeRevealReport;
/**
 * Computes the minimum plane size for a facing-camera plane that
 * prevents edge reveals across an entire camera path.
 *
 * @param planePosition - Plane center position [x, y, z].
 * @param cameraPath - The camera path preset.
 * @param params - Optional camera params.
 * @param aspectRatio - Viewport width / height.
 * @param sampleCount - Samples. Default: 100.
 * @returns Size2D — the minimum [width, height] in world units.
 * @throws RangeError if camera is behind the plane at all sample points.
 */
export declare function computeMinimumFacingPlaneSize(planePosition: Vec3, cameraPath: CameraPathPreset, params: CameraParams | undefined, aspectRatio: number, sampleCount?: number): Size2D;
/**
 * Computes a per-plane oversize factor for a facing-camera plane,
 * given the camera path's OversizeRequirements.
 *
 * @param planePosition - Plane center position [x, y, z].
 * @param cameraStartPosition - Camera position at t=0.
 * @param oversizeReqs - The camera path's OversizeRequirements.
 * @param speed - The speed parameter. Default: 1.0.
 * @param offset - The offset parameter [x, y, z]. Default: [0, 0, 0].
 * @param fov - Base FOV in degrees. Default: 50.
 * @param aspectRatio - Viewport width / height. Default: 16/9.
 * @returns A scalar >= 1.0.
 */
export declare function computeOversizeFactor(planePosition: Vec3, cameraStartPosition: Vec3, oversizeReqs: OversizeRequirements, speed?: number, offset?: Vec3, fov?: number, aspectRatio?: number): number;
//# sourceMappingURL=edge-reveal.d.ts.map