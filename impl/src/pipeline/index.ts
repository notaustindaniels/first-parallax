/**
 * OBJ-057: Pipeline barrel export.
 *
 * Re-exports all public types, interfaces, and the AssetOrchestrator class
 * from the asset orchestration module.
 *
 * @module
 */

export {
  // Class
  AssetOrchestrator,
  // Error class
  PipelineError,
  // Convenience function
  orchestrateAssets,
} from './asset-orchestrator.js';

export type {
  // Config
  AssetOrchestratorConfig,
  // Result types
  AssetOrchestratorResult,
  ResolvedAssets,
  ResolveAssetsOptions,
  // Request type
  OrchestrateRequest,
  // Pipeline progress
  PipelineStage,
  PipelineProgress,
  // Service interfaces
  TTSService,
  TTSRequest,
  TTSResult,
  ClaudeService,
  // Re-exported from OBJ-054
  EmbeddingService,
  ImageGenerationService,
  CacheBackgroundRemovalService,
  R2UploadService,
  SupabaseAssetClient,
} from './asset-orchestrator.js';
