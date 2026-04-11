/** Three.js right-handed coordinate system conventions */
export const AXIS = {
    RIGHT: [1, 0, 0],
    LEFT: [-1, 0, 0],
    UP: [0, 1, 0],
    DOWN: [0, -1, 0],
    TOWARD_VIEWER: [0, 0, 1],
    INTO_SCENE: [0, 0, -1],
};
/** Default camera configuration (seed Section 8.2) */
export const DEFAULT_CAMERA = {
    fov: 50,
    near: 0.1,
    far: 100,
    position: [0, 0, 5],
    lookAt: [0, 0, 0],
};
/** Supported composition presets (seed C-04) */
export const COMPOSITION_PRESETS = {
    LANDSCAPE_1080P: { width: 1920, height: 1080, aspectRatio: 16 / 9 },
    PORTRAIT_1080P: { width: 1080, height: 1920, aspectRatio: 9 / 16 },
};
/** Standard frame rates (seed C-04) */
export const FRAME_RATES = [24, 30];
/**
 * Standard plane rotations for common orientations (seed Section 8.4).
 * All values in radians.
 */
export const PLANE_ROTATIONS = {
    /** Faces camera (normal along +Z). Default orientation. */
    FACING_CAMERA: [0, 0, 0],
    /** Lies flat, faces up. For floor planes. */
    FLOOR: [-Math.PI / 2, 0, 0],
    /** Lies flat, faces down. For ceiling planes. */
    CEILING: [Math.PI / 2, 0, 0],
    /** Faces right. For left-side wall planes. */
    LEFT_WALL: [0, Math.PI / 2, 0],
    /** Faces left. For right-side wall planes. */
    RIGHT_WALL: [0, -Math.PI / 2, 0],
};
//# sourceMappingURL=constants.js.map