/**
 * Flyover glide camera path preset for depthkit.
 *
 * Bird's-eye aerial glide — camera moves forward along the Z-axis
 * at elevated Y (Y_CAMERA = 8), looking slightly downward at the
 * ground plane (Y_LOOK = -2). The lookAt target co-moves with the
 * camera on Z, maintaining a constant LOOK_AHEAD offset of 15 units,
 * producing a steady ~33.7 degree downward viewing angle throughout.
 *
 * FOV is static at 50 degrees — the aerial feel comes from elevation
 * and forward motion, not lens distortion.
 *
 * Compatible only with the 'flyover' geometry.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Elevated camera Y position — above the ground plane.
 * Flyover geometry places ground at approximately Y=-2;
 * this gives ~10 units of clearance for an aerial feel.
 */
const Y_CAMERA = 8;

/**
 * Camera start Z position — slightly in front of origin,
 * consistent with Three.js default camera convention.
 */
const Z_START = 5;

/**
 * Camera end Z position at speed=1.0.
 * 30 world-units of forward travel from Z_START.
 */
const Z_END = -25;

/**
 * lookAt Y target — at ground plane level.
 * Creates the downward gaze angle.
 */
const Y_LOOK = -2;

/**
 * How far ahead of the camera (on Z) the lookAt target sits.
 * lookAt Z tracks camera Z minus this offset, keeping the camera
 * looking forward-and-down rather than straight down.
 */
const LOOK_AHEAD = 15;

/**
 * Static FOV — no FOV animation.
 */
const FOV = 50;

/**
 * Total Z displacement at speed=1.0.
 */
const Z_DISPLACEMENT = Z_END - Z_START; // -30

/**
 * flyover_glide — Bird's-eye aerial glide. Camera moves forward
 * at elevated Y, looking down at the ground plane. Smooth, expansive
 * feel suited to landscapes, cityscapes, and environmental establishing shots.
 *
 * The camera maintains a constant viewing angle of approximately
 * 33.7 degrees below horizontal (atan2(10, 15)) throughout the flight.
 * Speed scales Z displacement only — elevation and viewing angle
 * are fixed properties of the vantage point.
 *
 * Default easing is ease_in_out for a natural "takeoff cruise landing"
 * rhythm.
 */
export const flyoverGlide: CameraPathPreset = {
  name: 'flyover_glide',

  description:
    "Bird's-eye aerial glide. Camera moves forward at elevated Y, looking down at the ground plane. Smooth, expansive feel suited to landscapes, cityscapes, and environmental establishing shots.",

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, 'ease_in_out');
    const easedT = resolved.easing(t);

    // Z interpolation: Z_START + Z_DISPLACEMENT * speed * easedT
    const camZ = Z_START + Z_DISPLACEMENT * resolved.speed * easedT;

    // lookAt Z tracks camera Z with constant LOOK_AHEAD offset
    const lookAtZ = camZ - LOOK_AHEAD;

    return {
      position: [0, Y_CAMERA, camZ],
      lookAt: [0, Y_LOOK, lookAtZ],
      fov: FOV,
    };
  },

  defaultStartState: {
    position: [0, 8, 5],
    lookAt: [0, -2, -10], // Z_START - LOOK_AHEAD = 5 - 15 = -10
    fov: 50,
  },

  defaultEndState: {
    position: [0, 8, -25],
    lookAt: [0, -2, -40], // Z_END - LOOK_AHEAD = -25 - 15 = -40
    fov: 50,
  },

  defaultEasing: 'ease_in_out',

  compatibleGeometries: ['flyover'],

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: 30,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.4,
  },

  tags: ['aerial', 'flyover', 'forward', 'birds_eye', 'glide', 'landscape'],
};
