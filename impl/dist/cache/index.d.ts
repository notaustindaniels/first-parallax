/**
 * OBJ-053 + OBJ-054: Semantic Caching — Barrel Export
 *
 * Re-exports database schema types (OBJ-053) and
 * middleware logic (OBJ-054).
 */
export type { AssetLibraryRow, AssetLibraryInsert, AssetSimilarityResult, } from './asset-library.types.js';
export { resolveAsset, getCacheStats, DEFAULT_SIMILARITY_THRESHOLD, DEFAULT_EMBEDDING_MODEL, DEFAULT_EMBEDDING_DIMENSION, } from './semantic-cache.js';
export type { SemanticCacheConfig, CacheResult, SlotCacheStats, EmbeddingService, ImageGenerationService, ImageGenerationResult, BackgroundRemovalService, R2UploadService, SupabaseAssetClient, SupabaseRpcClient, R2Config, } from './semantic-cache.js';
export { runThresholdTuning, runCrossSlotContaminationTest, runCacheHitRateMeasurement, runLatencyBenchmark, runFullValidation, findOptimalThreshold, cosineSimilarity, DEFAULT_PROMPT_PAIRS, DEFAULT_CONFUSABLE_PROMPTS, generateSampleManifests, } from './validation/index.js';
export type { ThresholdTuningConfig, ThresholdTuningResult, CrossSlotContaminationResult, CacheHitRateResult, LatencyBenchmarkResult, ValidationReport, PromptPair, ConfusablePrompt, ManifestForValidation, } from './validation/index.js';
//# sourceMappingURL=index.d.ts.map