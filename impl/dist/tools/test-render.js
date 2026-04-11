// src/tools/test-render.ts
// OBJ-058 — Test render utility for Director Agent visual tuning workflow.
// Wraps OBJ-035's Orchestrator to render short test clips optimized for
// Director Agent review (reduced resolution, short duration, fast turnaround).
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Orchestrator, OrchestratorError, } from '../engine/orchestrator.js';
import { resolveFFmpegPath } from '../engine/ffmpeg-encoder.js';
const execFileAsync = promisify(execFile);
// ────────────────────────────────────────────
// Quality Presets
// ────────────────────────────────────────────
/**
 * Landscape base resolution presets. For portrait manifests
 * (aspect ratio < 1.0), use resolveQualityDimensions() which
 * swaps width and height.
 */
export const QUALITY_PRESETS = Object.freeze({
    draft: Object.freeze({ width: 640, height: 360, crf: 28, fps: 24 }),
    review: Object.freeze({ width: 1280, height: 720, crf: 23, fps: 30 }),
    proof: Object.freeze({ width: 1920, height: 1080, crf: 20, fps: 30 }),
});
// ────────────────────────────────────────────
// resolveQualityDimensions
// ────────────────────────────────────────────
/**
 * Resolves quality preset dimensions for a given manifest aspect ratio.
 * If the manifest's aspect ratio is < 1.0 (portrait), width and height
 * from the base preset are swapped.
 *
 * @param quality - The quality tier.
 * @param manifestWidth - The manifest's composition width.
 * @param manifestHeight - The manifest's composition height.
 * @returns Resolved dimensions, crf, and fps.
 */
export function resolveQualityDimensions(quality, manifestWidth, manifestHeight) {
    const preset = QUALITY_PRESETS[quality];
    const aspectRatio = manifestWidth / manifestHeight;
    if (aspectRatio < 1.0) {
        // Portrait: swap width and height
        return {
            width: preset.height,
            height: preset.width,
            crf: preset.crf,
            fps: preset.fps,
        };
    }
    // Landscape or square: use base dimensions
    return {
        width: preset.width,
        height: preset.height,
        crf: preset.crf,
        fps: preset.fps,
    };
}
// ────────────────────────────────────────────
// Deep Clone Utility
// ────────────────────────────────────────────
function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}
// ────────────────────────────────────────────
// Manifest Preparation
// ────────────────────────────────────────────
/**
 * Load manifest from file if it's a string path, otherwise use as-is.
 */
async function resolveManifest(manifest) {
    if (typeof manifest === 'string') {
        const raw = await fs.readFile(manifest, 'utf-8');
        return JSON.parse(raw);
    }
    return manifest;
}
/**
 * Apply isolateScene: filter to a single scene, reset start_time,
 * strip transitions.
 */
function applySceneIsolation(manifestObj, sceneId) {
    const scenes = manifestObj['scenes'];
    const target = scenes.find((s) => s['id'] === sceneId);
    if (!target) {
        throw new OrchestratorError('MANIFEST_INVALID', `Scene '${sceneId}' not found in manifest. Available scenes: ${scenes.map((s) => s['id']).join(', ')}`);
    }
    // Reset to only this scene, start at 0, strip transitions
    const isolated = deepClone(target);
    isolated['start_time'] = 0;
    delete isolated['transition_in'];
    delete isolated['transition_out'];
    manifestObj['scenes'] = [isolated];
}
/**
 * Apply maxDuration truncation per D9 algorithm.
 */
function applyMaxDurationTruncation(manifestObj, maxDuration) {
    const scenes = manifestObj['scenes'];
    // Step 2: Include all scenes where start_time < maxDuration
    const included = [];
    for (const scene of scenes) {
        const startTime = scene['start_time'];
        if (startTime < maxDuration) {
            const cloned = deepClone(scene);
            const duration = cloned['duration'];
            const endTime = startTime + duration;
            // Step 3: Truncate last scene if it extends beyond maxDuration
            if (endTime > maxDuration) {
                cloned['duration'] = maxDuration - startTime;
            }
            included.push(cloned);
        }
    }
    if (included.length === 0) {
        // Should not happen with positive maxDuration and valid scenes
        manifestObj['scenes'] = scenes.slice(0, 1);
        return;
    }
    // Step 4: Strip transition_out from the last included scene
    const lastScene = included[included.length - 1];
    delete lastScene['transition_out'];
    // Step 5: If the first included scene's transition_in is crossfade, strip it
    const firstScene = included[0];
    const transitionIn = firstScene['transition_in'];
    if (transitionIn && transitionIn['type'] === 'crossfade') {
        delete firstScene['transition_in'];
    }
    manifestObj['scenes'] = included;
}
/**
 * Compute total duration from scenes array.
 */
function computeManifestDuration(scenes) {
    let maxEnd = 0;
    for (const scene of scenes) {
        const startTime = scene['start_time'] ?? 0;
        const duration = scene['duration'] ?? 0;
        const end = startTime + duration;
        if (end > maxEnd)
            maxEnd = end;
    }
    return maxEnd;
}
// ────────────────────────────────────────────
// Keyframe Extraction
// ────────────────────────────────────────────
async function extractKeyframes(mp4Path, durationSeconds, ffmpegPath) {
    const ffmpeg = ffmpegPath ?? (await resolveFFmpegPath());
    const ext = path.extname(mp4Path);
    const basename = mp4Path.slice(0, -ext.length);
    const keyframePaths = [];
    // For very short renders (1 frame or near-zero duration), extract single frame at 0
    if (durationSeconds <= 0 || durationSeconds < 0.01) {
        const outPath = `${basename}_000.png`;
        try {
            await execFileAsync(ffmpeg, [
                '-y',
                '-i', mp4Path,
                '-vframes', '1',
                '-update', '1',
                outPath,
            ]);
        }
        catch {
            // Ignore extraction failure — keyframes are best-effort
        }
        keyframePaths.push(outPath);
        return keyframePaths;
    }
    // Calculate keyframe timestamps at 25%, 50%, 75%
    const percentages = [0.25, 0.50, 0.75];
    const timestamps = percentages.map((p) => p * durationSeconds);
    const labels = ['025', '050', '075'];
    // Check if only 1 frame worth of content
    // If so, extract single keyframe
    const totalFrames = Math.ceil(durationSeconds * 30); // approximate
    if (totalFrames <= 1) {
        const outPath = `${basename}_000.png`;
        try {
            await execFileAsync(ffmpeg, [
                '-y',
                '-i', mp4Path,
                '-vframes', '1',
                '-update', '1',
                outPath,
            ]);
        }
        catch {
            // Ignore extraction failure
        }
        keyframePaths.push(outPath);
        return keyframePaths;
    }
    for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        const label = labels[i];
        const outPath = `${basename}_${label}.png`;
        try {
            await execFileAsync(ffmpeg, [
                '-y',
                '-ss', ts.toFixed(3),
                '-i', mp4Path,
                '-vframes', '1',
                '-update', '1',
                outPath,
            ]);
        }
        catch {
            // Ignore extraction failure — keyframes are best-effort
        }
        keyframePaths.push(outPath);
    }
    return keyframePaths;
}
// ────────────────────────────────────────────
// renderTestClip
// ────────────────────────────────────────────
/**
 * Render a test clip for Director Agent review.
 *
 * This is a thin wrapper around OBJ-035's Orchestrator that:
 * 1. Clones the manifest (original is never mutated).
 * 2. Overrides composition resolution/fps with the quality preset.
 * 3. Strips composition.audio (test renders are visual-only).
 * 4. Truncates scenes to maxDuration (per D9 algorithm).
 * 5. Optionally isolates a single scene (per D8).
 * 6. Renders via OBJ-035's Orchestrator.
 * 7. Extracts keyframe thumbnails via FFmpeg post-processing (per D10).
 *
 * @throws OrchestratorError — all errors from the underlying
 *   Orchestrator are propagated without wrapping.
 * @throws Error — if maxDuration <= 0.
 */
export async function renderTestClip(config) {
    // Validate maxDuration
    const maxDuration = config.maxDuration ?? 30;
    if (maxDuration <= 0) {
        throw new Error('maxDuration must be positive');
    }
    const quality = config.quality ?? 'review';
    const shouldExtractKeyframes = config.extractKeyframes ?? true;
    const gpu = config.gpu ?? false;
    const debug = config.debug ?? true;
    const assetsDir = config.assetsDir ?? process.cwd();
    // Step 1: Resolve manifest (load from file if string path)
    const rawManifest = await resolveManifest(config.manifest);
    // Deep clone to avoid mutating the original
    const manifestObj = deepClone(rawManifest);
    // Step 5: Optionally isolate a single scene (D8: isolation before truncation)
    if (config.isolateScene) {
        applySceneIsolation(manifestObj, config.isolateScene);
    }
    // Step 4: Apply maxDuration truncation (D9)
    applyMaxDurationTruncation(manifestObj, maxDuration);
    // Step 2: Override composition with quality preset
    const composition = manifestObj['composition'];
    const origWidth = composition['width'] ?? 1920;
    const origHeight = composition['height'] ?? 1080;
    const resolved = resolveQualityDimensions(quality, origWidth, origHeight);
    composition['width'] = resolved.width;
    composition['height'] = resolved.height;
    composition['fps'] = resolved.fps;
    // Step 3: Strip audio (D11)
    delete composition['audio'];
    // Compute the actual duration that will be rendered
    const scenes = manifestObj['scenes'];
    const renderedDuration = computeManifestDuration(scenes);
    const renderedSceneIds = scenes.map((s) => s['id']);
    // Step 6: Create Orchestrator and render
    const orchestratorConfig = {
        manifest: manifestObj,
        registry: config.registry,
        geometryRegistry: config.geometryRegistry,
        cameraRegistry: config.cameraRegistry,
        outputPath: config.outputPath,
        assetsDir,
        crf: resolved.crf,
        gpu,
        debug,
    };
    const orchestrator = new Orchestrator(orchestratorConfig);
    // Propagate OrchestratorError without wrapping (AC-18)
    const orchestratorResult = await orchestrator.render();
    // Step 7: Extract keyframes (D10)
    let keyframePaths = [];
    if (shouldExtractKeyframes) {
        keyframePaths = await extractKeyframes(orchestratorResult.outputPath, orchestratorResult.videoDurationSeconds);
    }
    return {
        orchestratorResult,
        quality,
        renderedResolution: {
            width: resolved.width,
            height: resolved.height,
        },
        keyframePaths,
        renderedDurationSeconds: orchestratorResult.videoDurationSeconds,
        renderedSceneIds,
    };
}
//# sourceMappingURL=test-render.js.map