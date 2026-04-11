/**
 * OBJ-057: Pipeline barrel export.
 *
 * Re-exports all public types, interfaces, and the AssetOrchestrator class
 * from the asset orchestration module.
 *
 * @module
 */
export { AssetOrchestrator, PipelineError, orchestrateAssets, } from './asset-orchestrator.js';
export type { AssetOrchestratorConfig, AssetOrchestratorResult, ResolvedAssets, ResolveAssetsOptions, OrchestrateRequest, PipelineStage, PipelineProgress, TTSService, TTSRequest, TTSResult, ClaudeService, EmbeddingService, ImageGenerationService, CacheBackgroundRemovalService, R2UploadService, SupabaseAssetClient, } from './asset-orchestrator.js';
//# sourceMappingURL=index.d.ts.map