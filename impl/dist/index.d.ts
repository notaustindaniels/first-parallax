/**
 * depthkit — Library entry point.
 *
 * Re-exports the public API surface for programmatic consumers.
 *
 * @module
 */
export { Orchestrator, OrchestratorError } from './engine/orchestrator.js';
export type { OrchestratorConfig, OrchestratorResult, OrchestratorErrorCode, RenderProgress, } from './engine/orchestrator.js';
export type { H264Preset } from './engine/ffmpeg-encoder.js';
export type { CaptureStrategy } from './engine/frame-capture.js';
export { render, renderFile } from './api.js';
export type { RenderOptions, RenderHooks, RenderOverrides, SceneEvent, FrameEvent, RenderResult, } from './api.js';
export { initRegistries } from './registry.js';
export type { RegistryBundle } from './registry.js';
export type { Manifest, ManifestError } from './manifest/schema.js';
//# sourceMappingURL=index.d.ts.map