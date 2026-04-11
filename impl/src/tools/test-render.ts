// src/tools/test-render.ts
// OBJ-058 — Test render utility for Director Agent visual tuning workflow.
// Wraps OBJ-035's Orchestrator to render short test clips optimized for
// Director Agent review (reduced resolution, short duration, fast turnaround).

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type {
  Manifest,
  ManifestRegistry,
  ManifestError,
  Scene,
} from '../manifest/schema.js';

import {
  Orchestrator,
  OrchestratorError,
} from '../engine/orchestrator.js';
import type {
  OrchestratorConfig,
  OrchestratorResult,
} from '../engine/orchestrator.js';

import { resolveFFmpegPath } from '../engine/ffmpeg-encoder.js';

import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';

const execFileAsync = promisify(execFile);

// ────────────────────────────────────────────
// Quality Presets
// ────────────────────────────────────────────

/**
 * Landscape base resolution presets. For portrait manifests
 * (aspect ratio < 1.0), use resolveQualityDimensions() which
 * swaps width and height.
 */
export const QUALITY_PRESETS: Readonly<
  Record<
    'draft' | 'review' | 'proof',
    Readonly<{ width: number; height: number; crf: number; fps: number }>
  >
> = Object.freeze({
  draft: Object.freeze({ width: 640, height: 360, crf: 28, fps: 24 }),
  review: Object.freeze({ width: 1280, height: 720, crf: 23, fps: 30 }),
  proof: Object.freeze({ width: 1920, height: 1080, crf: 20, fps: 30 }),
});

// ────────────────────────────────────────────
// Types
// ────────────────────────────────────────────

/**
 * Configuration for a test render — optimized for fast
 * Director Agent review, not production quality.
 */
export interface TestRenderConfig {
  /**
   * The manifest to render. Can be a full Manifest object
   * or a path to a JSON file.
   */
  manifest: unknown | string;

  /** ManifestRegistry for validation. */
  registry: ManifestRegistry;

  /** GeometryRegistry for spatial data. */
  geometryRegistry: GeometryRegistry;

  /** CameraPathRegistry for camera presets. */
  cameraRegistry: CameraPathRegistry;

  /** Output path for the rendered MP4. */
  outputPath: string;

  /**
   * Base directory for resolving relative image paths.
   * Default: process.cwd()
   */
  assetsDir?: string;

  /**
   * Render quality preset. Controls resolution and encoding settings.
   *
   * - 'draft': 640x360 (landscape base), crf 28, 24fps. Fastest.
   * - 'review': 1280x720 (landscape base), crf 23, 30fps. For Director Agent review.
   * - 'proof': 1920x1080 (landscape base), crf 20, 30fps. Near-production.
   *
   * For portrait manifests (aspect ratio < 1.0), width and height are
   * swapped automatically via resolveQualityDimensions().
   *
   * Default: 'review'
   */
  quality?: 'draft' | 'review' | 'proof';

  /**
   * Maximum duration in seconds to render. If the manifest
   * is longer, only the first `maxDuration` seconds are rendered.
   *
   * Must be positive. Throws Error if <= 0.
   *
   * Default: 30
   */
  maxDuration?: number;

  /**
   * Scene ID to isolate. If provided, only this scene is rendered.
   * Transitions are stripped since there are no adjacent scenes.
   *
   * Throws OrchestratorError with MANIFEST_INVALID if the scene ID
   * does not exist in the manifest.
   *
   * Default: undefined (render all scenes).
   */
  isolateScene?: string;

  /**
   * Whether to extract keyframe thumbnails alongside the MP4.
   * When true, produces PNG files at 25%, 50%, 75% of duration
   * via FFmpeg post-processing.
   *
   * Default: true
   */
  extractKeyframes?: boolean;

  /**
   * Enable GPU acceleration. Default: false (software WebGL per C-11).
   */
  gpu?: boolean;

  /**
   * Forward browser console to stdout. Default: true
   * (test renders are debug-oriented).
   */
  debug?: boolean;
}

/**
 * Result from a test render, extending OrchestratorResult
 * with review-specific metadata.
 */
export interface TestRenderResult {
  /** The underlying orchestrator result. */
  orchestratorResult: OrchestratorResult;

  /** Quality preset used. */
  quality: 'draft' | 'review' | 'proof';

  /** Resolution rendered at (may differ from manifest). */
  renderedResolution: { width: number; height: number };

  /**
   * Paths to extracted keyframe PNGs. Empty array if
   * extractKeyframes was false.
   */
  keyframePaths: string[];

  /**
   * Duration actually rendered (may be less than manifest
   * total duration if maxDuration was applied).
   */
  renderedDurationSeconds: number;

  /**
   * Scene IDs that were rendered (all scenes, or just the
   * isolated scene).
   */
  renderedSceneIds: string[];
}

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
export function resolveQualityDimensions(
  quality: 'draft' | 'review' | 'proof',
  manifestWidth: number,
  manifestHeight: number,
): { width: number; height: number; crf: number; fps: number } {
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

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

// ────────────────────────────────────────────
// Manifest Preparation
// ────────────────────────────────────────────

/**
 * Load manifest from file if it's a string path, otherwise use as-is.
 */
async function resolveManifest(manifest: unknown | string): Promise<unknown> {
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
function applySceneIsolation(
  manifestObj: Record<string, unknown>,
  sceneId: string,
): void {
  const scenes = manifestObj['scenes'] as Array<Record<string, unknown>>;
  const target = scenes.find((s) => s['id'] === sceneId);
  if (!target) {
    throw new OrchestratorError(
      'MANIFEST_INVALID',
      `Scene '${sceneId}' not found in manifest. Available scenes: ${scenes.map((s) => s['id']).join(', ')}`,
    );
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
function applyMaxDurationTruncation(
  manifestObj: Record<string, unknown>,
  maxDuration: number,
): void {
  const scenes = manifestObj['scenes'] as Array<Record<string, unknown>>;

  // Step 2: Include all scenes where start_time < maxDuration
  const included: Array<Record<string, unknown>> = [];
  for (const scene of scenes) {
    const startTime = scene['start_time'] as number;
    if (startTime < maxDuration) {
      const cloned = deepClone(scene);
      const duration = cloned['duration'] as number;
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
  const transitionIn = firstScene['transition_in'] as
    | Record<string, unknown>
    | undefined;
  if (transitionIn && transitionIn['type'] === 'crossfade') {
    delete firstScene['transition_in'];
  }

  manifestObj['scenes'] = included;
}

/**
 * Compute total duration from scenes array.
 */
function computeManifestDuration(
  scenes: Array<Record<string, unknown>>,
): number {
  let maxEnd = 0;
  for (const scene of scenes) {
    const startTime = (scene['start_time'] as number) ?? 0;
    const duration = (scene['duration'] as number) ?? 0;
    const end = startTime + duration;
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

// ────────────────────────────────────────────
// Keyframe Extraction
// ────────────────────────────────────────────

async function extractKeyframes(
  mp4Path: string,
  durationSeconds: number,
  ffmpegPath?: string,
): Promise<string[]> {
  const ffmpeg = ffmpegPath ?? (await resolveFFmpegPath());
  const ext = path.extname(mp4Path);
  const basename = mp4Path.slice(0, -ext.length);
  const keyframePaths: string[] = [];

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
    } catch {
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
    } catch {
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
    } catch {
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
export async function renderTestClip(
  config: TestRenderConfig,
): Promise<TestRenderResult> {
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
  const manifestObj = deepClone(rawManifest) as Record<string, unknown>;

  // Step 5: Optionally isolate a single scene (D8: isolation before truncation)
  if (config.isolateScene) {
    applySceneIsolation(manifestObj, config.isolateScene);
  }

  // Step 4: Apply maxDuration truncation (D9)
  applyMaxDurationTruncation(manifestObj, maxDuration);

  // Step 2: Override composition with quality preset
  const composition = manifestObj['composition'] as Record<string, unknown>;
  const origWidth = (composition['width'] as number) ?? 1920;
  const origHeight = (composition['height'] as number) ?? 1080;

  const resolved = resolveQualityDimensions(quality, origWidth, origHeight);
  composition['width'] = resolved.width;
  composition['height'] = resolved.height;
  composition['fps'] = resolved.fps;

  // Step 3: Strip audio (D11)
  delete composition['audio'];

  // Compute the actual duration that will be rendered
  const scenes = manifestObj['scenes'] as Array<Record<string, unknown>>;
  const renderedDuration = computeManifestDuration(scenes);
  const renderedSceneIds = scenes.map((s) => s['id'] as string);

  // Step 6: Create Orchestrator and render
  const orchestratorConfig: OrchestratorConfig = {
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
  let keyframePaths: string[] = [];
  if (shouldExtractKeyframes) {
    keyframePaths = await extractKeyframes(
      orchestratorResult.outputPath,
      orchestratorResult.videoDurationSeconds,
    );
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
