/**
 * OBJ-057: Asset Orchestration Pipeline
 *
 * Coordinates TTS (Chatterbox TTS for narration audio), image retrieval
 * with semantic caching (OBJ-054), background removal routing (OBJ-052),
 * and assembly of all manifest inputs (images, audio, manifest JSON) into
 * the directory structure depthkit expects.
 *
 * This is the glue between manifest generation, asset generation, and rendering.
 * Per Appendix A steps 2-4.
 *
 * Separation of concerns (AP-04): This module produces render-ready inputs.
 * It does NOT call the rendering engine.
 *
 * Vocabulary: Uses "plane" consistently, "scene geometry" terminology
 * per seed Section 2.
 *
 * @module
 */
import type { Manifest } from '../manifest/schema.js';
import type { GenerateManifestOptions, GenerateManifestResult } from '../generation/index.js';
import type { EmbeddingService, ImageGenerationService, BackgroundRemovalService as CacheBackgroundRemovalService, R2UploadService, SupabaseAssetClient } from '../cache/semantic-cache.js';
export type { EmbeddingService, ImageGenerationService, R2UploadService, SupabaseAssetClient, } from '../cache/semantic-cache.js';
export type { BackgroundRemovalService as CacheBackgroundRemovalService, } from '../cache/semantic-cache.js';
/**
 * Named stages of the asset orchestration pipeline.
 */
export type PipelineStage = 'manifest_generation' | 'tts_generation' | 'image_retrieval' | 'background_removal' | 'assembly';
/**
 * Progress report emitted during pipeline execution.
 */
export interface PipelineProgress {
    /** Current pipeline stage. */
    stage: PipelineStage;
    /** Progress within the current stage (0 to 1). */
    progress: number;
    /** Human-readable status message. */
    message: string;
}
/**
 * Request to generate speech from text.
 */
export interface TTSRequest {
    /** The narration text to synthesize. */
    text: string;
    /** Optional path to a voice reference audio file. */
    voiceReference?: string;
    /** Optional emotion descriptor (e.g., 'enthusiastic', 'calm'). */
    emotion?: string;
    /** Output audio format. Default: 'wav'. */
    outputFormat?: 'wav' | 'mp3';
}
/**
 * Result of TTS generation.
 */
export interface TTSResult {
    /** Path to the generated audio file. */
    audioFile: string;
    /** Duration of the generated audio in seconds. */
    duration: number;
    /** Optional word-level timestamps for future caption support. */
    wordTimestamps?: Array<{
        word: string;
        start: number;
        end: number;
    }>;
}
/**
 * TTS service interface for Chatterbox TTS integration.
 */
export interface TTSService {
    generateSpeech(request: TTSRequest): Promise<TTSResult>;
}
/**
 * Service interface for manifest generation via Claude API.
 * Compatible with OBJ-056's generateManifest function.
 */
export interface ClaudeService {
    generateManifest(topic: string, duration: number, options?: GenerateManifestOptions): Promise<GenerateManifestResult>;
}
/**
 * Configuration for the AssetOrchestrator.
 * All service dependencies are optional (dependency injection).
 */
export interface AssetOrchestratorConfig {
    /** TTS service for narration generation. */
    ttsService?: TTSService;
    /** Image generation service (e.g., Flux.1 Schnell). */
    imageService?: ImageGenerationService;
    /** Embedding service for semantic cache queries. */
    embeddingService?: EmbeddingService;
    /** Background removal service. */
    backgroundRemovalService?: CacheBackgroundRemovalService;
    /** R2/S3 upload service for caching generated images. */
    r2UploadService?: R2UploadService;
    /** Supabase client for asset library queries. */
    supabaseClient?: SupabaseAssetClient;
    /** Claude API service for manifest generation. */
    claudeService?: ClaudeService;
    /**
     * Maximum number of concurrent image resolution operations.
     * Default: 5.
     */
    maxConcurrentImages?: number;
    /**
     * R2 public URL and bucket name for semantic cache config.
     */
    r2Config?: {
        publicUrl: string;
        bucketName: string;
    };
}
/**
 * Request to the full orchestration pipeline.
 */
export interface OrchestrateRequest {
    /** The video topic. */
    topic: string;
    /** Desired video duration in seconds. */
    duration: number;
    /** Optional style hint (e.g., 'cinematic documentary'). */
    style?: string;
    /** Aspect ratio: 'landscape' (16:9) or 'portrait' (9:16). */
    aspectRatio?: 'landscape' | 'portrait';
    /** Frames per second. */
    fps?: number;
    /** Path to a voice reference audio file for TTS. */
    voiceReference?: string;
    /** Emotion descriptor for TTS. */
    emotion?: string;
    /** Audio output format preference. */
    audioFormat?: 'wav' | 'mp3';
    /** Output directory for all generated assets. */
    outputDir?: string;
    /** Progress callback. */
    onProgress?: (progress: PipelineProgress) => void;
}
/**
 * Result of the full orchestration pipeline.
 */
export interface AssetOrchestratorResult {
    /** The validated manifest with resolved asset paths. */
    manifest: Manifest;
    /** Path to the generated audio file, or null if no narration. */
    audioFile: string | null;
    /** Image files organized by scene ID and slot name. */
    imageFiles: Record<string, Record<string, string>>;
    /** Non-fatal warnings from all pipeline stages. */
    warnings: string[];
    /** Word timestamps from TTS, if available. */
    wordTimestamps?: Array<{
        word: string;
        start: number;
        end: number;
    }>;
}
/**
 * Options for resolve-assets-only mode.
 */
export interface ResolveAssetsOptions {
    /** Output directory for downloaded images. */
    outputDir?: string;
    /** Progress callback. */
    onProgress?: (progress: PipelineProgress) => void;
}
/**
 * Result of resolve-assets-only mode.
 */
export interface ResolvedAssets {
    /** Image files organized by scene ID and slot name (local paths). */
    imageFiles: Record<string, Record<string, string>>;
    /** Non-fatal warnings from image resolution. */
    warnings: string[];
}
/**
 * Custom error for pipeline failures with stage tracking.
 */
export declare class PipelineError extends Error {
    /** The pipeline stage where the error occurred. */
    readonly stage: PipelineStage;
    /** The original error that caused this failure. */
    readonly cause: Error | undefined;
    constructor(message: string, options: {
        stage: PipelineStage;
        cause?: Error;
    });
}
/**
 * Orchestrates the full asset pipeline: manifest generation, TTS,
 * image retrieval with semantic caching, background removal, and
 * assembly into depthkit-ready directory structure.
 */
export declare class AssetOrchestrator {
    private readonly config;
    private registries;
    constructor(config: AssetOrchestratorConfig);
    private getRegistries;
    /**
     * Full orchestration pipeline: topic+duration -> render-ready directory.
     */
    orchestrate(request: OrchestrateRequest): Promise<AssetOrchestratorResult>;
    /**
     * Resolve assets for an existing manifest (no manifest generation or TTS).
     */
    resolveAssets(manifest: Manifest, options?: ResolveAssetsOptions): Promise<ResolvedAssets>;
    /**
     * Internal image resolution implementation.
     */
    private resolveAssetsInternal;
    /**
     * Update manifest plane src fields with resolved local paths.
     */
    private updateManifestPaths;
}
/**
 * Standalone convenience entry point for the orchestration pipeline.
 * Creates an AssetOrchestrator internally and delegates to orchestrate().
 */
export declare function orchestrateAssets(request: OrchestrateRequest, config: AssetOrchestratorConfig): Promise<AssetOrchestratorResult>;
//# sourceMappingURL=asset-orchestrator.d.ts.map