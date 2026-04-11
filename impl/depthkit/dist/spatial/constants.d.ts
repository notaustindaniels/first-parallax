import type { Vec3 } from './types.js';
/** Three.js right-handed coordinate system conventions */
export declare const AXIS: {
    readonly RIGHT: readonly [1, 0, 0];
    readonly LEFT: readonly [-1, 0, 0];
    readonly UP: readonly [0, 1, 0];
    readonly DOWN: readonly [0, -1, 0];
    readonly TOWARD_VIEWER: readonly [0, 0, 1];
    readonly INTO_SCENE: readonly [0, 0, -1];
};
/** Default camera configuration (seed Section 8.2) */
export declare const DEFAULT_CAMERA: {
    readonly fov: 50;
    readonly near: 0.1;
    readonly far: 100;
    readonly position: Vec3;
    readonly lookAt: Vec3;
};
/** Supported composition presets (seed C-04) */
export declare const COMPOSITION_PRESETS: {
    readonly LANDSCAPE_1080P: {
        readonly width: 1920;
        readonly height: 1080;
        readonly aspectRatio: number;
    };
    readonly PORTRAIT_1080P: {
        readonly width: 1080;
        readonly height: 1920;
        readonly aspectRatio: number;
    };
};
/** Standard frame rates (seed C-04) */
export declare const FRAME_RATES: readonly [24, 30];
/**
 * Standard plane rotations for common orientations (seed Section 8.4).
 * All values in radians.
 */
export declare const PLANE_ROTATIONS: {
    /** Faces camera (normal along +Z). Default orientation. */
    readonly FACING_CAMERA: Vec3;
    /** Lies flat, faces up. For floor planes. */
    readonly FLOOR: Vec3;
    /** Lies flat, faces down. For ceiling planes. */
    readonly CEILING: Vec3;
    /** Faces right. For left-side wall planes. */
    readonly LEFT_WALL: Vec3;
    /** Faces left. For right-side wall planes. */
    readonly RIGHT_WALL: Vec3;
};
//# sourceMappingURL=constants.d.ts.map