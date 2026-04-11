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
import { validateManifestSemantics } from '../manifest/loader.js';
import { resolveAsset } from '../cache/semantic-cache.js';
import { getCacheCategory, resolvePromptGuidance } from '../prompts/slot-prompt-registry.js';
import { initRegistries } from '../registry.js';
// ─── Custom Error ──────────────────────────────────────────────────
/**
 * Custom error for pipeline failures with stage tracking.
 */
export class PipelineError extends Error {
    /** The pipeline stage where the error occurred. */
    stage;
    /** The original error that caused this failure. */
    cause;
    constructor(message, options) {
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
    limit;
    running = 0;
    queue = [];
    constructor(limit) {
        this.limit = limit;
    }
    async run(fn) {
        if (this.running >= this.limit) {
            await new Promise((resolve) => this.queue.push(resolve));
        }
        this.running++;
        try {
            return await fn();
        }
        finally {
            this.running--;
            const next = this.queue.shift();
            if (next)
                next();
        }
    }
}
// ─── Helper: Is prompt-based src ───────────────────────────────────
/**
 * Determines if a plane's src is a prompt (needs generation) or a file path.
 * Convention: prompt-based src starts with 'prompt:'.
 */
function isPromptSrc(src) {
    return src.startsWith('prompt:');
}
/**
 * Extracts the prompt text from a prompt-based src.
 */
function extractPrompt(src) {
    return src.slice('prompt:'.length).trim();
}
// ─── Helper: Slot requires alpha ───────────────────────────────────
/**
 * Checks if a slot in a geometry requires alpha transparency.
 * Uses the prompt guidance registry from OBJ-051.
 */
function slotRequiresAlpha(geometryName, slotName) {
    const guidance = resolvePromptGuidance(geometryName, slotName);
    if (guidance)
        return guidance.requiresAlpha;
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
function extractNarrationText(manifest) {
    const meta = manifest.metadata;
    if (!meta)
        return null;
    // Single full-script narration
    if (typeof meta.narration === 'string' && meta.narration.length > 0) {
        return meta.narration;
    }
    // Narration segments
    if (Array.isArray(meta.narration_segments)) {
        const segments = meta.narration_segments;
        const texts = segments
            .filter((s) => typeof s.text === 'string' && s.text.length > 0)
            .map((s) => s.text);
        if (texts.length > 0)
            return texts.join(' ');
    }
    // Per-scene narration_text
    const sceneTexts = [];
    for (const scene of manifest.scenes) {
        const anyScene = scene;
        if (typeof anyScene.narration_text === 'string' && anyScene.narration_text.length > 0) {
            sceneTexts.push(anyScene.narration_text);
        }
    }
    if (sceneTexts.length > 0)
        return sceneTexts.join(' ');
    return null;
}
// ─── Helper: Total manifest duration ───────────────────────────────
function computeManifestDuration(manifest) {
    let maxEnd = 0;
    for (const scene of manifest.scenes) {
        const end = scene.start_time + scene.duration;
        if (end > maxEnd)
            maxEnd = end;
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
    config;
    registries = null;
    constructor(config) {
        this.config = config;
    }
    getRegistries() {
        if (!this.registries) {
            this.registries = initRegistries();
        }
        return this.registries;
    }
    /**
     * Full orchestration pipeline: topic+duration -> render-ready directory.
     */
    async orchestrate(request) {
        // ── Input validation ──
        if (!request.topic || request.topic.trim().length === 0) {
            throw new PipelineError('Topic must be a non-empty string', { stage: 'manifest_generation' });
        }
        if (typeof request.duration !== 'number' || request.duration <= 0 || !isFinite(request.duration)) {
            throw new PipelineError('Duration must be a positive number', { stage: 'manifest_generation' });
        }
        if (request.aspectRatio !== undefined && request.aspectRatio !== 'landscape' && request.aspectRatio !== 'portrait') {
            throw new PipelineError("aspectRatio must be 'landscape' or 'portrait'", { stage: 'manifest_generation' });
        }
        const warnings = [];
        const outputDir = request.outputDir || path.join(process.cwd(), 'output', `depthkit-${Date.now()}`);
        // Create output directory structure
        await fs.mkdir(path.join(outputDir, 'images'), { recursive: true });
        await fs.mkdir(path.join(outputDir, 'audio'), { recursive: true });
        const reportProgress = request.onProgress || (() => { });
        try {
            // ── Stage 1: Manifest generation ──
            reportProgress({
                stage: 'manifest_generation',
                progress: 0,
                message: 'Generating manifest via Claude API...',
            });
            if (!this.config.claudeService) {
                throw new PipelineError('Claude service not configured but required for manifest generation', { stage: 'manifest_generation' });
            }
            const manifestResult = await this.config.claudeService.generateManifest(request.topic, request.duration, {
                style: request.style,
                aspectRatio: request.aspectRatio,
                fps: request.fps,
            }).catch((err) => {
                throw new PipelineError(`Manifest generation failed: ${err.message}`, { stage: 'manifest_generation', cause: err });
            });
            if (!manifestResult.success) {
                const errorMsgs = manifestResult.errors.map((e) => `${e.path}: ${e.message}`).join('; ');
                throw new PipelineError(`Manifest generation returned invalid manifest: ${errorMsgs}`, { stage: 'manifest_generation' });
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
            const ttsPromise = (async () => {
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
                    }
                    catch {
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
                            warnings.push(`[tts] Audio duration (${ttsResult.duration.toFixed(1)}s) exceeds video duration (${manifestDuration.toFixed(1)}s).`);
                        }
                        else {
                            warnings.push(`[tts] Audio duration (${ttsResult.duration.toFixed(1)}s) is shorter than video duration (${manifestDuration.toFixed(1)}s).`);
                        }
                    }
                    return {
                        audioFile: audioDestPath,
                        duration: ttsResult.duration,
                        wordTimestamps: ttsResult.wordTimestamps,
                    };
                }
                catch (err) {
                    const error = err instanceof Error ? err : new Error(String(err));
                    throw new PipelineError(`TTS generation failed: ${error.message}`, { stage: 'tts_generation', cause: error });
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
        }
        catch (err) {
            // Cleanup output directory on failure
            if (err instanceof PipelineError || err instanceof Error) {
                try {
                    await fs.rm(outputDir, { recursive: true, force: true });
                }
                catch {
                    // Ignore cleanup failures
                }
            }
            if (err instanceof PipelineError)
                throw err;
            throw err;
        }
    }
    /**
     * Resolve assets for an existing manifest (no manifest generation or TTS).
     */
    async resolveAssets(manifest, options) {
        return this.resolveAssetsInternal(manifest, {
            outputDir: options?.outputDir,
            onProgress: options?.onProgress,
        });
    }
    /**
     * Internal image resolution implementation.
     */
    async resolveAssetsInternal(manifest, options) {
        const reportProgress = options.onProgress || (() => { });
        const outputDir = options.outputDir || process.cwd();
        const imagesDir = path.join(outputDir, 'images');
        const warnings = [];
        await fs.mkdir(imagesDir, { recursive: true });
        if (manifest.scenes.length === 0) {
            warnings.push('[image_retrieval] Manifest has no scenes, nothing to resolve.');
            return { imageFiles: {}, warnings };
        }
        // Collect all planes that need resolution
        const planeTasks = [];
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
        const imageFiles = {};
        let completedCount = 0;
        const resolveOneImage = async (task) => {
            const { sceneId, slotName, src, geometryName } = task;
            if (!imageFiles[sceneId])
                imageFiles[sceneId] = {};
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
                throw new PipelineError('Image generation service not configured but prompt-based images found', { stage: 'image_retrieval' });
            }
            const cacheConfig = {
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
                let imageUrl;
                if (cacheCategory) {
                    // Use the full semantic cache pipeline
                    const cacheResult = await resolveAsset(prompt, geometryName, slotName, cacheConfig);
                    imageUrl = cacheResult.image_url;
                }
                else {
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
            }
            catch (err) {
                const error = err instanceof Error ? err : new Error(String(err));
                throw new PipelineError(`Image resolution failed for plane ${sceneId}.${slotName}: ${error.message}`, { stage: 'image_retrieval', cause: error });
            }
            completedCount++;
            reportProgress({
                stage: 'image_retrieval',
                progress: completedCount / planeTasks.length,
                message: `Resolved ${sceneId}.${slotName}.`,
            });
        };
        // Run all plane resolution tasks with concurrency limiting
        const promises = planeTasks.map((task) => limiter.run(() => resolveOneImage(task)));
        await Promise.all(promises);
        return { imageFiles, warnings };
    }
    /**
     * Update manifest plane src fields with resolved local paths.
     */
    updateManifestPaths(manifest, imageFiles, audioFile, outputDir) {
        // Deep clone to avoid mutation
        const updated = JSON.parse(JSON.stringify(manifest));
        // Update plane src paths
        for (const scene of updated.scenes) {
            const sceneImages = imageFiles[scene.id];
            if (!sceneImages)
                continue;
            for (const [slotName, planeRef] of Object.entries(scene.planes)) {
                const resolvedPath = sceneImages[slotName];
                if (resolvedPath) {
                    // Make path relative to outputDir
                    if (path.isAbsolute(resolvedPath)) {
                        planeRef.src = path.relative(outputDir, resolvedPath);
                    }
                    else {
                        planeRef.src = resolvedPath;
                    }
                }
            }
        }
        // Update audio src
        if (audioFile) {
            if (!updated.composition.audio) {
                updated.composition.audio = {
                    src: path.relative(outputDir, audioFile),
                    volume: 1.0,
                };
            }
            else {
                updated.composition.audio.src = path.relative(outputDir, audioFile);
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
export async function orchestrateAssets(request, config) {
    const orchestrator = new AssetOrchestrator(config);
    return orchestrator.orchestrate(request);
}
//# sourceMappingURL=asset-orchestrator.js.map