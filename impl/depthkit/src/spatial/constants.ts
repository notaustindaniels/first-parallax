import type { Vec3 } from './types.js';

/** Three.js right-handed coordinate system conventions */
export const AXIS = {
  RIGHT: [1, 0, 0] as const,
  LEFT: [-1, 0, 0] as const,
  UP: [0, 1, 0] as const,
  DOWN: [0, -1, 0] as const,
  TOWARD_VIEWER: [0, 0, 1] as const,
  INTO_SCENE: [0, 0, -1] as const,
} as const;

/** Default camera configuration (seed Section 8.2) */
export const DEFAULT_CAMERA = {
  fov: 50,
  near: 0.1,
  far: 100,
  position: [0, 0, 5] as Vec3,
  lookAt: [0, 0, 0] as Vec3,
} as const;

/** Supported composition presets (seed C-04) */
export const COMPOSITION_PRESETS = {
  LANDSCAPE_1080P: { width: 1920, height: 1080, aspectRatio: 16 / 9 },
  PORTRAIT_1080P: { width: 1080, height: 1920, aspectRatio: 9 / 16 },
} as const;

/** Standard frame rates (seed C-04) */
export const FRAME_RATES = [24, 30] as const;

/**
 * Standard plane rotations for common orientations (seed Section 8.4).
 * All values in radians.
 */
export const PLANE_ROTATIONS = {
  /** Faces camera (normal along +Z). Default orientation. */
  FACING_CAMERA: [0, 0, 0] as Vec3,
  /** Lies flat, faces up. For floor planes. */
  FLOOR: [-Math.PI / 2, 0, 0] as Vec3,
  /** Lies flat, faces down. For ceiling planes. */
  CEILING: [Math.PI / 2, 0, 0] as Vec3,
  /** Faces right. For left-side wall planes. */
  LEFT_WALL: [0, Math.PI / 2, 0] as Vec3,
  /** Faces left. For right-side wall planes. */
  RIGHT_WALL: [0, -Math.PI / 2, 0] as Vec3,
} as const;
