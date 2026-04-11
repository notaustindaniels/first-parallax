/**
 * Debug observer camera preset — positions the camera off to the side
 * and above, looking at the center of the scene. Used to visualize
 * the spatial arrangement of planes from a third-person perspective.
 *
 * NOT for production use. This is a debugging/tuning tool.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

/**
 * Observer orbits slowly around the scene, showing the plane arrangement
 * from different angles. Starts at the side, drifts around to reveal depth.
 */
export const debugObserver: CameraPathPreset = {
  name: 'debug_observer',

  description:
    'Third-person camera orbiting the scene from above and to the side. Shows the flat planes floating in 3D space. For debugging and tuning only.',

  evaluate(t: number, params?: CameraParams): CameraFrameState {
    resolveCameraParams(params, 'linear');

    // Support custom orbit center for vertical/non-standard geometries
    const anyParams = params as Record<string, unknown> | undefined;
    const center = (anyParams?.orbitCenter as [number, number, number]) ?? [0, 0, -15];
    const lookTarget = (anyParams?.lookAtTarget as [number, number, number]) ?? center;

    // Half-speed orbit — 135 degrees, from front-right partway around
    const angle = -Math.PI / 4 + t * Math.PI * 0.75; // -45deg to +90deg
    const radius = (anyParams?.orbitRadius as number) ?? 30;
    const elevationOffset = (anyParams?.elevationOffset as number) ?? 12;
    const x = Math.sin(angle) * radius + center[0];
    const z = Math.cos(angle) * radius + center[2];
    const y = center[1] + elevationOffset;

    return {
      position: [x, y, z],
      lookAt: lookTarget,
      fov: 60,
    };
  },

  defaultStartState: {
    position: [17.7, 10, 7.7],
    lookAt: [0, 0, -15],
    fov: 60,
  },

  defaultEndState: {
    position: [30, 12, -15],
    lookAt: [0, 0, -15],
    fov: 60,
  },

  defaultEasing: 'linear',

  compatibleGeometries: [
    'stage', 'tunnel', 'canyon', 'flyover',
    'diorama', 'portal', 'panorama', 'close_up',
    'cylindrical_backdrop',
  ],

  oversizeRequirements: {
    maxDisplacementX: 0,
    maxDisplacementY: 0,
    maxDisplacementZ: 0,
    fovRange: [60, 60] as const,
    recommendedOversizeFactor: 1.0,
  },

  tags: ['debug', 'observer', 'third_person'],
};
