/**
 * Transition Renderer for depthkit.
 *
 * Converts FramePlan passes (from OBJ-036 SceneSequencer) into
 * RenderFrameCommand objects (from OBJ-011 protocol-types) suitable
 * for the page-side renderComposite() method.
 *
 * Pure, stateless, isomorphic module — no Node.js or browser APIs.
 * All functions are deterministic with no side effects.
 *
 * @module
 */

import type { TransitionTypeName } from './types.js';
import type { FramePlan, RenderPassPlan } from '../scenes/scene-sequencer.js';
import type {
  RenderFrameCommand,
  RenderPass,
  RequiredCameraState,
} from '../engine/protocol-types.js';

// ────────────────────────────────────────────
// Camera State Resolver
// ────────────────────────────────────────────

/**
 * A function that resolves the camera state for a given scene
 * at a given normalized time.
 *
 * The orchestrator provides this by combining the camera path
 * registry (OBJ-006) with the manifest's camera params.
 */
export type CameraStateResolver = (
  sceneId: string,
  normalizedTime: number,
) => RequiredCameraState;

// ────────────────────────────────────────────
// Options
// ────────────────────────────────────────────

/**
 * Optional configuration for buildRenderCommand.
 */
export interface BuildRenderCommandOptions {
  /**
   * Optional debug metadata to include in the command.
   * Passed through without modification.
   */
  debug?: {
    frame?: number;
    fps?: number;
    totalFrames?: number;
  };
}

// ────────────────────────────────────────────
// Core Function
// ────────────────────────────────────────────

/**
 * Clamps a value to [0, 1], treating NaN as 0.
 */
function clampOpacity(value: number): number {
  if (typeof value !== 'number' || isNaN(value)) {
    return 0.0;
  }
  return Math.max(0.0, Math.min(1.0, value));
}

/**
 * Converts a FramePlan (from the SceneSequencer) into a RenderFrameCommand
 * (for the page-side renderComposite protocol).
 *
 * For gap frames (plan.isGap === true or plan.passes is empty), returns
 * a RenderFrameCommand with an empty passes array to signal a clear-to-black
 * operation.
 *
 * For normal frames, maps each RenderPassPlan to a RenderPass by:
 * 1. Preserving the pass order (outgoing scene first for crossfades).
 * 2. Passing through the opacity from the sequencer (clamped to [0,1]).
 * 3. Resolving the camera state via the provided resolver function.
 *
 * Pure function: no side effects, deterministic output for identical inputs.
 *
 * @param plan - The FramePlan from SceneSequencer.planFrame().
 * @param cameraResolver - Function to resolve camera state per scene per time.
 * @param options - Optional debug metadata and configuration.
 * @returns A RenderFrameCommand ready for page-side renderComposite().
 */
export function buildRenderCommand(
  plan: FramePlan,
  cameraResolver: CameraStateResolver,
  options?: BuildRenderCommandOptions,
): RenderFrameCommand {
  // Handle gap frames
  if (plan.isGap || plan.passes.length === 0) {
    const command: RenderFrameCommand = {
      passes: [],
    };
    if (options?.debug) {
      command.debug = options.debug;
    }
    return command;
  }

  // Map each RenderPassPlan to a RenderPass
  const passes: RenderPass[] = plan.passes.map((passPlan: RenderPassPlan): RenderPass => {
    const camera = cameraResolver(passPlan.sceneId, passPlan.normalizedTime);

    return {
      sceneId: passPlan.sceneId,
      opacity: clampOpacity(passPlan.opacity),
      camera: {
        position: camera.position,
        lookAt: camera.lookAt,
        fov: camera.fov,
      },
    };
  });

  const command: RenderFrameCommand = {
    passes,
  };

  if (options?.debug) {
    command.debug = options.debug;
  }

  return command;
}
