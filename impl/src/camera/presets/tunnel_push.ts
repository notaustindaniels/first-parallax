/**
 * Tunnel push forward camera path preset for depthkit.
 *
 * Deep Z-axis push through a tunnel corridor, from z=5 to z=-20
 * (25 world units at speed=1.0). The camera pushes deep into the
 * tunnel where walls, floor, and ceiling undergo dramatic perspective
 * distortion — converging toward the end wall at z=-45.
 *
 * Includes a subtle Y-axis rise (from y=-0.3 to y=0) to simulate
 * a slightly grounded starting perspective that levels out.
 *
 * Default easing is ease_in_out_cubic for a heavier, cinematic feel.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Base Z position — camera start position.
 * Matches DEFAULT_CAMERA.position[2] = 5.
 */
const BASE_Z = 5;

/**
 * Total Z displacement at speed=1.0 (25 world units).
 * Camera travels from z=5 to z=-20.
 * Calibrated to tunnel geometry corridor depth of 50 units.
 */
const Z_DISPLACEMENT = 25;

/**
 * Y-axis drift amplitude at speed=1.0.
 * Camera starts at y=-0.3 (slightly below center) and rises to y=0.
 * Scales with speed to maintain proportional motion.
 */
const Y_DRIFT_AMPLITUDE = 0.3;

/**
 * Fixed lookAt target — anchored to the tunnel end wall at z=-45.
 */
const LOOK_AT_TARGET: readonly [number, number, number] = [0, 0, -45];

/** Static FOV — no animation (seed Section 8.2 default). */
const FOV = 50;

/**
 * tunnel_push_forward — Camera pushes deep into Z-space along
 * the tunnel corridor, from z=5 to z=-20 (25 world units at speed=1.0).
 * lookAt is fixed at [0, 0, -45], anchored to the end wall.
 * FOV is static at 50°.
 *
 * Includes a subtle Y-axis rise from y=-0.3 to y=0, simulating a
 * camera that starts with a slightly low, grounded perspective and
 * levels out as it moves through the tunnel. This prevents the
 * motion from feeling perfectly robotic while remaining subtle
 * enough to not draw attention away from the forward push.
 *
 * Default easing is ease_in_out_cubic, producing a heavier
 * cinematic feel — the camera accelerates smoothly, sustains
 * through the middle of the tunnel, and decelerates to a halt
 * before the end wall. The cubic curve has a longer sustained
 * middle section than ease_in_out, which suits longer spatial
 * traversals.
 *
 * This is the tunnel geometry's default camera and the preset
 * that produces the defining "traveling through a space" effect
 * described in seed Section 4.2 and tested by TC-05.
 */
export const tunnelPushForward: CameraPathPreset = {
  name: 'tunnel_push_forward',

  description:
    'Deep Z-axis push through a tunnel corridor. Walls, floor, and ceiling converge to a vanishing point as the camera travels forward. The defining motion for enclosed-space scenes.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, 'ease_in_out_cubic');
    const easedT = resolved.easing(t);

    // Z interpolation: camera pushes forward (more negative Z)
    // Z = BASE_Z - Z_DISPLACEMENT * speed * easedT
    const camZ = BASE_Z - Z_DISPLACEMENT * resolved.speed * easedT;

    // Y interpolation: subtle rise from -(Y_DRIFT_AMPLITUDE * speed) to 0
    // Y = -Y_DRIFT_AMPLITUDE * speed * (1 - easedT)
    const camY = -Y_DRIFT_AMPLITUDE * resolved.speed * (1 - easedT);

    return {
      position: [0, camY, camZ],
      lookAt: [LOOK_AT_TARGET[0], LOOK_AT_TARGET[1], LOOK_AT_TARGET[2]],
      fov: FOV,
    };
  },

  defaultStartState: {
    position: [0, -0.3, 5],
    lookAt: [0, 0, -45],
    fov: 50,
  },

  defaultEndState: {
    position: [0, 0, -20],
    lookAt: [0, 0, -45],
    fov: 50,
  },

  defaultEasing: 'ease_in_out_cubic',

  compatibleGeometries: ['tunnel'],

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0.3,
    maxDisplacementZ: 25,
    fovRange: [50, 50] as const,
    recommendedOversizeFactor: 1.0,
  },

  tags: ['push', 'forward', 'tunnel', 'z_axis', 'deep', 'corridor', 'vanishing_point', 'dramatic'],
};
