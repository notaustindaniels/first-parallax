/**
 * depthkit — Library entry point.
 *
 * Re-exports the public API surface for programmatic consumers.
 *
 * @module
 */

// -- Re-exports from OBJ-035 (Orchestrator) --------------------------------

export { Orchestrator, OrchestratorError } from './engine/orchestrator.js';
export type {
  OrchestratorConfig,
  OrchestratorResult,
  OrchestratorErrorCode,
  RenderProgress,
} from './engine/orchestrator.js';

// -- Re-exports from OBJ-013 (FFmpeg Encoder) --------------------------------

export type { H264Preset } from './engine/ffmpeg-encoder.js';

// -- Re-exports from OBJ-012 (Frame Capture) --------------------------------

export type { CaptureStrategy } from './engine/frame-capture.js';

// -- Re-exports from Library API (OBJ-047) --------------------------------

export { render, renderFile } from './api.js';
export type {
  RenderOptions,
  RenderHooks,
  RenderOverrides,
  SceneEvent,
  FrameEvent,
  RenderResult,
} from './api.js';

// -- Re-exports from shared registry --------------------------------

export { initRegistries } from './registry.js';
export type { RegistryBundle } from './registry.js';

// -- Re-exports from Manifest Schema (OBJ-004) --------------------------------

export type { Manifest, ManifestError } from './manifest/schema.js';
