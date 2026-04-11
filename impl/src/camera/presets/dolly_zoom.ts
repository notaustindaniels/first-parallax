/**
 * Dolly zoom camera path preset for depthkit.
 *
 * Implements the Hitchcock/Spielberg vertigo effect: simultaneous
 * Z push forward + FOV widen. As the camera moves closer to the
 * subject, the field of view widens to compensate, keeping the
 * subject roughly the same apparent size while dramatically
 * distorting the background perspective. This creates the
 * characteristic "background rushing in/away" feel.
 *
 * At speed=1.0 the camera pushes from z=5 to z=-3 (8 world units)
 * while FOV widens from 35 to 80 degrees. The Z motion and FOV
 * animation share the same eased time parameter, maintaining the
 * dolly zoom ratio regardless of easing or speed settings.
 *
 * The lookAt target is fixed at [0, 0, -15], deep enough that the
 * camera-to-lookAt distance ratio produces the classic dolly zoom
 * effect: background perspective distortion exceeds foreground
 * distortion.
 *
 * FOV is clamped to (1, 179) for safety at extreme speed values.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Base Z position (camera start).
 * Matches the Three.js default camera position per seed Section 8.1.
 */
const BASE_Z = 5;

/**
 * Total Z displacement at speed=1.0 (8 world units).
 * Camera travels from z=5 to z=-3.
 */
const Z_DISPLACEMENT = 8;

/**
 * Start FOV in degrees (narrower/telephoto end).
 * 35 degrees — slightly telephoto for compressed initial perspective.
 */
const FOV_START = 35;

/**
 * End FOV in degrees (wider end).
 * 80 degrees — wide angle for exaggerated final perspective.
 * FOV delta = 45 degrees at speed=1.0.
 */
const FOV_END = 80;

/** FOV delta at speed=1.0. */
const FOV_DELTA = FOV_END - FOV_START;

/**
 * Fixed lookAt target — dolly zoom requires a fixed focal point.
 * Placed at z=-15, deep enough that the camera-to-target distance
 * ratio (20:12 from start to end) produces the classic vertigo
 * effect where background distortion exceeds foreground distortion.
 */
const LOOK_AT_TARGET: readonly [number, number, number] = [0, 0, -15];

/** Default easing — ease_in_out for smooth cinematic feel. */
const DEFAULT_EASING = 'ease_in_out' as const;

/** Compatible geometries — Z-push based, NOT panorama (panning-only). */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'stage',
  'tunnel',
  'canyon',
  'flyover',
  'diorama',
  'portal',
  'close_up',
];

/** Minimum FOV clamp for safety at extreme speed values. */
const FOV_MIN_CLAMP = 1;
/** Maximum FOV clamp for safety at extreme speed values. */
const FOV_MAX_CLAMP = 179;

/**
 * dolly_zoom — Simultaneous Z push forward + FOV widen (Hitchcock vertigo effect).
 *
 * Camera pushes from z=5 to z=-3 (8 world units at speed=1.0)
 * while FOV widens from 35 to 80 degrees. The Z motion and FOV
 * animation are driven by the same eased time parameter, maintaining
 * the dolly zoom character at any speed or easing setting.
 *
 * The effect keeps the subject at the lookAt distance roughly the
 * same apparent size while dramatically warping background perspective.
 * Use sparingly for maximum dramatic impact.
 *
 * Use for: dramatic reveals, psychological tension, disorientation.
 * Avoid for: ambient scenes, panoramas, subtle moods.
 */
export const dollyZoom: CameraPathPreset = {
  name: 'dolly_zoom',

  description:
    'Dolly zoom (vertigo effect) — simultaneous Z push forward with FOV widen. ' +
    'Keeps the subject roughly constant size while dramatically distorting background perspective. ' +
    'The Hitchcock/Spielberg vertigo effect for dramatic emphasis.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, DEFAULT_EASING);
    const easedT = resolved.easing(t);

    const z = BASE_Z - Z_DISPLACEMENT * resolved.speed * easedT;
    const rawFov = FOV_START + FOV_DELTA * resolved.speed * easedT;
    // Clamp FOV to safe range for extreme speed values
    const fov = Math.max(FOV_MIN_CLAMP, Math.min(FOV_MAX_CLAMP, rawFov));

    return {
      position: [0, 0, z],
      lookAt: [LOOK_AT_TARGET[0], LOOK_AT_TARGET[1], LOOK_AT_TARGET[2]],
      fov,
    };
  },

  defaultStartState: {
    position: [0, 0, 5],
    lookAt: [0, 0, -15],
    fov: 35,
  },

  defaultEndState: {
    position: [0, 0, -3],
    lookAt: [0, 0, -15],
    fov: 80,
  },

  defaultEasing: DEFAULT_EASING,

  compatibleGeometries: COMPATIBLE_GEOMETRIES,

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: Z_DISPLACEMENT,
    fovRange: [FOV_START, FOV_END] as const,
    recommendedOversizeFactor: 2.1,
  },

  tags: ['dolly_zoom', 'vertigo', 'fov', 'dramatic', 'hitchcock', 'z_axis'],
};
