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

import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import type { Manifest, Scene } from '../manifest/schema.js';
import { parseManifest } from '../manifest/loader.js';
import { validateManifestSemantics } from '../manifest/loader.js';
import type { GenerateManifestOptions, GenerateManifestResult } from '../generation/index.js';
import type {
  EmbeddingService,
  ImageGenerationService,
  BackgroundRemovalService as CacheBackgroundRemovalService,
  R2UploadService,
  SupabaseAssetClient,
  SemanticCacheConfig,
  CacheResult,
} from '../cache/semantic-cache.js';
import { resolveAsset } from '../cache/semantic-cache.js';
import { getCacheCategory, resolvePromptGuidance } from '../prompts/slot-prompt-registry.js';
import type { SlotCacheCategory } from '../prompts/types.js';
import { initRegistries } from '../registry.js';
import type { RegistryBundle } from '../registry.js';

// Re-export service interfaces from OBJ-054 for convenience
export type {
  EmbeddingService,
  ImageGenerationService,
  R2UploadService,
  SupabaseAssetClient,
} from '../cache/semantic-cache.js';

export type {
  BackgroundRemovalService as CacheBackgroundRemovalService,
} from '../cache/semantic-cache.js';

// ─── Pipeline Stages ───────────────────────────────────────────────

/**
 * Named stages of the asset orchestration pipeline.
 */
export type PipelineStage =
  | 'manifest_generation'
  | 'tts_generation'
  | 'image_retrieval'
  | 'background_removal'
  | 'assembly';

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

// ─── TTS Service Interface ─────────────────────────────────────────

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
  wordTimestamps?: Array<{ word: string; start: number; end: number }>;
}

/**
 * TTS service interface for Chatterbox TTS integration.
 */
export interface TTSService {
  generateSpeech(request: TTSRequest): Promise<TTSResult>;
}

// ─── Claude Service Interface ──────────────────────────────────────

/**
 * Service interface for manifest generation via Claude API.
 * Compatible with OBJ-056's generateManifest function.
 */
export interface ClaudeService {
  generateManifest(
    topic: string,
    duration: number,
    options?: GenerateManifestOptions,
  ): Promise<GenerateManifestResult>;
}

// ─── Pipeline Configuration ────────────────────────────────────────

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
  r2Config?: { publicUrl: string; bucketName: string };
}

// ─── Request / Result Types ────────────────────────────────────────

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
  wordTimestamps?: Array<{ word: string; start: number; end: number }>;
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

// ─── Custom Error ──────────────────────────────────────────────────

/**
 * Custom error for pipeline failures with stage tracking.
 */
export class PipelineError extends Error {
  /** The pipeline stage where the error occurred. */
  readonly stage: PipelineStage;
  /** The original error that caused this failure. */
  readonly cause: Error | undefined;

  constructor(
    message: string,
    options: { stage: PipelineStage; cause?: Error },
  ) {
    super(message);
    this.name = 'PipelineError';
    this.stage = options.stage;
    this.cause = options.cause;
  }
}

// ─── Concurrency Limiter ───────────────────────────────────────────

/**
 * Simple concurrency limiter for parallel image resolution.
 */
class ConcurrencyLimiter {
  private running = 0;
  private queue: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.running >= this.limit) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.running++;
    try {
      return await fn();
    } finally {
      this.running--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

// ─── Helper: Is prompt-based src ───────────────────────────────────

/**
 * Determines if a plane's src is a prompt (needs generation) or a file path.
 * Convention: prompt-based src starts with 'prompt:'.
 */
function isPromptSrc(src: string): boolean {
  return src.startsWith('prompt:');
}

/**
 * Extracts the prompt text from a prompt-based src.
 */
function extractPrompt(src: string): string {
  return src.slice('prompt:'.length).trim();
}

// ─── Helper: Slot requires alpha ───────────────────────────────────

/**
 * Checks if a slot in a geometry requires alpha transparency.
 * Uses the prompt guidance registry from OBJ-051.
 */
function slotRequiresAlpha(geometryName: string, slotName: string): boolean {
  const guidance = resolvePromptGuidance(geometryName, slotName);
  if (guidance) return guidance.requiresAlpha;
  // Fallback: subject and near_fg typically need alpha
  return slotName === 'subject' || slotName === 'near_fg';
}

// ─── Helper: Get narration text from manifest ──────────────────────

/**
 * Extracts narration text from a manifest.
 * Priority:
 * 1. metadata.narration (single string)
 * 2. metadata.narration_segments (array of { sceneId, text })
 * 3. Per-scene narration_text fields
 * Returns null if no narration text found.
 */
function extractNarrationText(manifest: Manifest): string | null {
  const meta = manifest.metadata;
  if (!meta) return null;

  // Single full-script narration
  if (typeof meta.narration === 'string' && meta.narration.length > 0) {
    return meta.narration;
  }

  // Narration segments
  if (Array.isArray(meta.narration_segments)) {
    const segments = meta.narration_segments as Array<{ sceneId?: string; text?: string }>;
    const texts = segments
      .filter((s) => typeof s.text === 'string' && s.text.length > 0)
      .map((s) => s.text as string);
    if (texts.length > 0) return texts.join(' ');
  }

  // Per-scene narration_text
  const sceneTexts: string[] = [];
  for (const scene of manifest.scenes) {
    const anyScene = scene as Record<string, unknown>;
    if (typeof anyScene.narration_text === 'string' && (anyScene.narration_text as string).length > 0) {
      sceneTexts.push(anyScene.narration_text as string);
    }
  }
  if (sceneTexts.length > 0) return sceneTexts.join(' ');

  return null;
}

// ─── Helper: Total manifest duration ───────────────────────────────

function computeManifestDuration(manifest: Manifest): number {
  let maxEnd = 0;
  for (const scene of manifest.scenes) {
    const end = scene.start_time + scene.duration;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

// ─── AssetOrchestrator Class ───────────────────────────────────────

/**
 * Orchestrates the full asset pipeline: manifest generation, TTS,
 * image retrieval with semantic caching, background removal, and
 * assembly into depthkit-ready directory structure.
 */
export class AssetOrchestrator {
  private readonly config: AssetOrchestratorConfig;
  private registries: RegistryBundle | null = null;

  constructor(config: AssetOrchestratorConfig) {
    this.config = config;
  }

  private getRegistries(): RegistryBundle {
    if (!this.registries) {
      this.registries = initRegistries();
    }
    return this.registries;
  }

  /**
   * Full orchestration pipeline: topic+duration -> render-ready directory.
   */
  async orchestrate(request: OrchestrateRequest): Promise<AssetOrchestratorResult> {
    // ── Input validation ──
    if (!request.topic || request.topic.trim().length === 0) {
      throw new PipelineError('Topic must be a non-empty string', { stage: 'manifest_generation' });
    }
    if (typeof request.duration !== 'number' || request.duration <= 0 || !isFinite(request.duration)) {
      throw new PipelineError('Duration must be a positive number', { stage: 'manifest_generation' });
    }
    if (request.aspectRatio !== undefined && request.aspectRatio !== 'landscape' && request.aspectRatio !== 'portrait') {
      throw new PipelineError(
        "aspectRatio must be 'landscape' or 'portrait'",
        { stage: 'manifest_generation' },
      );
    }

    const warnings: string[] = [];
    const outputDir = request.outputDir || path.join(
      process.cwd(),
      'output',
      `depthkit-${Date.now()}`,
    );

    // Create output directory structure
    await fs.mkdir(path.join(outputDir, 'images'), { recursive: true });
    await fs.mkdir(path.join(outputDir, 'audio'), { recursive: true });

    const reportProgress = request.onProgress || (() => {});

    try {
      // ── Stage 1: Manifest generation ──
      reportProgress({
        stage: 'manifest_generation',
        progress: 0,
        message: 'Generating manifest via Claude API...',
      });

      if (!this.config.claudeService) {
        throw new PipelineError(
          'Claude service not configured but required for manifest generation',
          { stage: 'manifest_generation' },
        );
      }

      const manifestResult = await this.config.claudeService.generateManifest(
        request.topic,
        request.duration,
        {
          style: request.style,
          aspectRatio: request.aspectRatio,
          fps: request.fps,
        },
      ).catch((err: Error) => {
        throw new PipelineError(
          `Manifest generation failed: ${err.message}`,
          { stage: 'manifest_generation', cause: err },
        );
      });

      if (!manifestResult.success) {
        const errorMsgs = manifestResult.errors.map(
          (e: { path: string; message: string }) => `${e.path}: ${e.message}`,
        ).join('; ');
        throw new PipelineError(
          `Manifest generation returned invalid manifest: ${errorMsgs}`,
          { stage: 'manifest_generation' },
        );
      }

      let manifest = manifestResult.manifest;

      // Collect manifest generation warnings
      if (manifestResult.warnings && manifestResult.warnings.length > 0) {
        for (const w of manifestResult.warnings) {
          warnings.push(`[manifest] ${w.message}`);
        }
      }

      reportProgress({
        stage: 'manifest_generation',
        progress: 1.0,
        message: 'Manifest generated successfully.',
      });

      // ── Stage 2 & 3: TTS + Image Resolution (parallel) ──
      const narrationText = extractNarrationText(manifest);
      const hasExistingAudio = manifest.composition.audio?.src &&
        !manifest.composition.audio.src.startsWith('prompt:');

      // TTS task
      const ttsPromise = (async (): Promise<{ audioFile: string | null; duration: number | null; wordTimestamps?: TTSResult['wordTimestamps'] }> => {
        if (hasExistingAudio) {
          return { audioFile: null, duration: null };
        }

        if (!narrationText) {
          reportProgress({
            stage: 'tts_generation',
            progress: 1.0,
            message: 'No narration text found, skipping TTS.',
          });
          return { audioFile: null, duration: null };
        }

        if (!this.config.ttsService) {
          warnings.push('[tts] TTS service not configured but narration text found in manifest. Skipping TTS generation.');
          reportProgress({
            stage: 'tts_generation',
            progress: 1.0,
            message: 'TTS service not configured, skipping.',
          });
          return { audioFile: null, duration: null };
        }

        reportProgress({
          stage: 'tts_generation',
          progress: 0,
          message: 'Generating narration audio...',
        });

        try {
          const ttsResult = await this.config.ttsService.generateSpeech({
            text: narrationText,
            voiceReference: request.voiceReference,
            emotion: request.emotion,
            outputFormat: request.audioFormat || 'wav',
          });

          // Copy audio to output directory
          const audioExt = request.audioFormat || 'wav';
          const audioDestPath = path.join(outputDir, 'audio', `narration.${audioExt}`);

          // Copy the TTS output to our output dir
          try {
            await fs.copyFile(ttsResult.audioFile, audioDestPath);
          } catch {
            // If copy fails, just use the original path
          }

          reportProgress({
            stage: 'tts_generation',
            progress: 1.0,
            message: `Narration audio generated (${ttsResult.duration.toFixed(1)}s).`,
          });

          // Check duration mismatch
          const manifestDuration = computeManifestDuration(manifest);
          if (Math.abs(ttsResult.duration - manifestDuration) > 1.0) {
            if (ttsResult.duration > manifestDuration) {
              warnings.push(
                `[tts] Audio duration (${ttsResult.duration.toFixed(1)}s) exceeds video duration (${manifestDuration.toFixed(1)}s).`,
              );
            } else {
              warnings.push(
                `[tts] Audio duration (${ttsResult.duration.toFixed(1)}s) is shorter than video duration (${manifestDuration.toFixed(1)}s).`,
              );
            }
          }

          return {
            audioFile: audioDestPath,
            duration: ttsResult.duration,
            wordTimestamps: ttsResult.wordTimestamps,
          };
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          throw new PipelineError(
            `TTS generation failed: ${error.message}`,
            { stage: 'tts_generation', cause: error },
          );
        }
      })();

      // Image resolution task
      const imagePromise = this.resolveAssetsInternal(manifest, {
        outputDir,
        onProgress: reportProgress,
      });

      // Run TTS and image resolution in parallel
      const [ttsOutput, resolvedAssets] = await Promise.all([ttsPromise, imagePromise]);

      // Merge warnings from image resolution
      warnings.push(...resolvedAssets.warnings);

      // ── Stage 4: Assembly ──
      reportProgress({
        stage: 'assembly',
        progress: 0,
        message: 'Assembling final manifest...',
      });

      // Update manifest with resolved paths
      manifest = this.updateManifestPaths(manifest, resolvedAssets.imageFiles, ttsOutput.audioFile, outputDir);

      // Validate the final manifest
      const registries = this.getRegistries();
      const semanticErrors = validateManifestSemantics(manifest, registries.manifestRegistry);
      for (const err of semanticErrors) {
        if (err.severity === 'warning') {
          warnings.push(`[validation] ${err.message}`);
        }
      }

      // Write final manifest.json
      const manifestPath = path.join(outputDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

      reportProgress({
        stage: 'assembly',
        progress: 1.0,
        message: 'Assembly complete.',
      });

      return {
        manifest,
        audioFile: ttsOutput.audioFile,
        imageFiles: resolvedAssets.imageFiles,
        warnings,
        wordTimestamps: ttsOutput.wordTimestamps,
      };
    } catch (err) {
      // Cleanup output directory on failure
      if (err instanceof PipelineError || err instanceof Error) {
        try {
          await fs.rm(outputDir, { recursive: true, force: true });
        } catch {
          // Ignore cleanup failures
        }
      }
      if (err instanceof PipelineError) throw err;
      throw err;
    }
  }

  /**
   * Resolve assets for an existing manifest (no manifest generation or TTS).
   */
  async resolveAssets(
    manifest: Manifest,
    options?: ResolveAssetsOptions,
  ): Promise<ResolvedAssets> {
    return this.resolveAssetsInternal(manifest, {
      outputDir: options?.outputDir,
      onProgress: options?.onProgress,
    });
  }

  /**
   * Internal image resolution implementation.
   */
  private async resolveAssetsInternal(
    manifest: Manifest,
    options: { outputDir?: string; onProgress?: (progress: PipelineProgress) => void },
  ): Promise<ResolvedAssets> {
    const reportProgress = options.onProgress || (() => {});
    const outputDir = options.outputDir || process.cwd();
    const imagesDir = path.join(outputDir, 'images');
    const warnings: string[] = [];

    await fs.mkdir(imagesDir, { recursive: true });

    if (manifest.scenes.length === 0) {
      warnings.push('[image_retrieval] Manifest has no scenes, nothing to resolve.');
      return { imageFiles: {}, warnings };
    }

    // Collect all planes that need resolution
    const planeTasks: Array<{
      sceneId: string;
      slotName: string;
      src: string;
      geometryName: string;
    }> = [];

    for (const scene of manifest.scenes) {
      if (!scene.planes || Object.keys(scene.planes).length === 0) {
        warnings.push(`[image_retrieval] Scene '${scene.id}' has no planes.`);
        continue;
      }
      for (const [slotName, planeRef] of Object.entries(scene.planes)) {
        planeTasks.push({
          sceneId: scene.id,
          slotName,
          src: planeRef.src,
          geometryName: scene.geometry,
        });
      }
    }

    if (planeTasks.length === 0) {
      return { imageFiles: {}, warnings };
    }

    reportProgress({
      stage: 'image_retrieval',
      progress: 0,
      message: `Resolving ${planeTasks.length} plane images...`,
    });

    const maxConcurrent = this.config.maxConcurrentImages ?? 5;
    const limiter = new ConcurrencyLimiter(maxConcurrent);
    const imageFiles: Record<string, Record<string, string>> = {};
    let completedCount = 0;

    const resolveOneImage = async (task: typeof planeTasks[0]): Promise<void> => {
      const { sceneId, slotName, src, geometryName } = task;

      if (!imageFiles[sceneId]) imageFiles[sceneId] = {};

      if (!isPromptSrc(src)) {
        // File path — leave as-is
        imageFiles[sceneId][slotName] = src;
        completedCount++;
        reportProgress({
          stage: 'image_retrieval',
          progress: completedCount / planeTasks.length,
          message: `Resolved ${sceneId}.${slotName} (existing file).`,
        });
        return;
      }

      // Prompt-based: use semantic cache
      const prompt = extractPrompt(src);

      // Check if services are configured
      if (!this.config.embeddingService || !this.config.imageService ||
          !this.config.r2UploadService || !this.config.supabaseClient) {
        throw new PipelineError(
          'Image generation service not configured but prompt-based images found',
          { stage: 'image_retrieval' },
        );
      }

      const cacheConfig: SemanticCacheConfig = {
        embeddingService: this.config.embeddingService,
        imageGenerationService: this.config.imageService,
        r2UploadService: this.config.r2UploadService,
        supabaseClient: this.config.supabaseClient,
        backgroundRemovalService: slotRequiresAlpha(geometryName, slotName)
          ? this.config.backgroundRemovalService
          : undefined,
        r2: this.config.r2Config || { publicUrl: '', bucketName: 'depthkit-assets' },
      };

      try {
        // Check if a cache category exists for this geometry/slot combination.
        // If it does, use the semantic cache. If not, fall back to direct
        // image generation (the slot may be a custom/unknown slot).
        const cacheCategory = getCacheCategory(geometryName, slotName);

        let imageUrl: string;

        if (cacheCategory) {
          // Use the full semantic cache pipeline
          const cacheResult = await resolveAsset(prompt, geometryName, slotName, cacheConfig);
          imageUrl = cacheResult.image_url;
        } else {
          // No cache category — generate directly without caching
          const genResult = await this.config.imageService.generate(prompt);

          // Apply background removal if needed
          let imageData = genResult.data;
          if (slotRequiresAlpha(geometryName, slotName) && this.config.backgroundRemovalService) {
            imageData = await this.config.backgroundRemovalService.removeBackground(imageData);
          }

          // Upload to R2
          const key = `${geometryName}/${sceneId}/${slotName}-${Date.now()}.png`;
          imageUrl = await this.config.r2UploadService.upload(key, imageData);
        }

        imageFiles[sceneId][slotName] = imageUrl;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        throw new PipelineError(
          `Image resolution failed for plane ${sceneId}.${slotName}: ${error.message}`,
          { stage: 'image_retrieval', cause: error },
        );
      }

      completedCount++;
      reportProgress({
        stage: 'image_retrieval',
        progress: completedCount / planeTasks.length,
        message: `Resolved ${sceneId}.${slotName}.`,
      });
    };

    // Run all plane resolution tasks with concurrency limiting
    const promises = planeTasks.map((task) =>
      limiter.run(() => resolveOneImage(task)),
    );

    await Promise.all(promises);

    return { imageFiles, warnings };
  }

  /**
   * Update manifest plane src fields with resolved local paths.
   */
  private updateManifestPaths(
    manifest: Manifest,
    imageFiles: Record<string, Record<string, string>>,
    audioFile: string | null,
    outputDir: string,
  ): Manifest {
    // Deep clone to avoid mutation
    const updated = JSON.parse(JSON.stringify(manifest)) as Manifest;

    // Update plane src paths
    for (const scene of updated.scenes) {
      const sceneImages = imageFiles[scene.id];
      if (!sceneImages) continue;
      for (const [slotName, planeRef] of Object.entries(scene.planes)) {
        const resolvedPath = sceneImages[slotName];
        if (resolvedPath) {
          // Make path relative to outputDir
          if (path.isAbsolute(resolvedPath)) {
            (planeRef as { src: string }).src = path.relative(outputDir, resolvedPath);
          } else {
            (planeRef as { src: string }).src = resolvedPath;
          }
        }
      }
    }

    // Update audio src
    if (audioFile) {
      if (!updated.composition.audio) {
        (updated.composition as Record<string, unknown>).audio = {
          src: path.relative(outputDir, audioFile),
          volume: 1.0,
        };
      } else {
        (updated.composition.audio as { src: string }).src = path.relative(outputDir, audioFile);
      }
    }

    return updated;
  }
}

// ─── Convenience Function ──────────────────────────────────────────

/**
 * Standalone convenience entry point for the orchestration pipeline.
 * Creates an AssetOrchestrator internally and delegates to orchestrate().
 */
export async function orchestrateAssets(
  request: OrchestrateRequest,
  config: AssetOrchestratorConfig,
): Promise<AssetOrchestratorResult> {
  const orchestrator = new AssetOrchestrator(config);
  return orchestrator.orchestrate(request);
}
