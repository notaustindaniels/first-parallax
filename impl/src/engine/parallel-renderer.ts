/**
 * OBJ-083 — Parallel Rendering: Multi-instance frame splitting
 *
 * Splits a render across multiple Puppeteer+FFmpeg worker instances,
 * each rendering a chunk of frames to a separate MP4, then concatenates
 * the chunks into the final output. Addresses OQ-10.
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { performance } from 'node:perf_hooks';
import { spawn } from 'node:child_process';

import type {
  Manifest,
  ManifestRegistry,
  ManifestError,
} from '../manifest/schema.js';
import { loadManifest, computeTotalDuration } from '../manifest/loader.js';
import { FrameClock } from './frame-clock.js';
import {
  Orchestrator,
  OrchestratorError,
} from './orchestrator.js';
import type {
  OrchestratorConfig,
  OrchestratorResult,
  AudioMuxerResult,
  RenderProgress,
} from './orchestrator.js';
import type { CaptureStrategy } from './frame-capture.js';
import type { H264Preset } from './ffmpeg-encoder.js';
import { resolveFFmpegPath } from './ffmpeg-encoder.js';
import { muxAudio } from './audio-muxer.js';
import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';

// ────────────────────────────────────────────
// Types
// ────────────────────────────────────────────

/** Frame range for a single worker. */
export interface FrameRange {
  startFrame: number;
  endFrame: number;
  frameCount: number;
}

/** Per-worker progress info. */
export interface WorkerProgress {
  workerId: number;
  startFrame: number;
  endFrame: number;
  completedFrames: number;
  status: 'pending' | 'rendering' | 'done' | 'failed';
}

/** Aggregate progress across all workers. */
export interface ParallelRenderProgress {
  totalFrames: number;
  completedFrames: number;
  ratio: number;
  elapsedMs: number;
  estimatedRemainingMs: number;
  throughputFps: number;
  workerProgress: WorkerProgress[];
}

/** Result of a parallel render. */
export interface ParallelRendererResult {
  outputPath: string;
  totalFrames: number;
  totalDurationMs: number;
  renderDurationMs: number;
  concatenationDurationMs: number;
  videoDurationSeconds: number;
  workersUsed: number;
  chunkResults: OrchestratorResult[];
  audioResult: AudioMuxerResult | null;
  speedup: number;
}

/** Error codes specific to parallel rendering. */
export type ParallelRendererErrorCode =
  | 'MANIFEST_INVALID'
  | 'SPLIT_FAILED'
  | 'WORKER_FAILED'
  | 'CONCATENATION_FAILED'
  | 'AUDIO_MUX_FAILED'
  | 'CANCELLED'
  | 'INSUFFICIENT_FRAMES';

/** Error class for parallel rendering failures. */
export class ParallelRendererError extends Error {
  readonly code: ParallelRendererErrorCode;
  readonly cause?: Error;
  readonly workerId?: number;

  constructor(
    code: ParallelRendererErrorCode,
    message: string,
    options?: { cause?: Error; workerId?: number },
  ) {
    super(message);
    this.name = 'ParallelRendererError';
    this.code = code;
    this.cause = options?.cause;
    this.workerId = options?.workerId;
  }
}

/** Configuration for the parallel renderer. */
export interface ParallelRendererConfig {
  manifest: unknown;
  registry: ManifestRegistry;
  geometryRegistry: GeometryRegistry;
  cameraRegistry: CameraPathRegistry;
  outputPath: string;
  assetsDir?: string;
  captureStrategy?: CaptureStrategy;
  encodingPreset?: H264Preset;
  crf?: number;
  gpu?: boolean;
  ffmpegPath?: string;
  chromiumPath?: string;
  skipValidation?: boolean;
  debug?: boolean;

  /** Number of parallel worker instances. Default: Math.min(os.cpus().length, 4). */
  workers?: number;

  /** Directory for temporary chunk files. Default: os.tmpdir(). */
  tempDir?: string;

  /** Aggregate progress callback. Return false to cancel. */
  onProgress?: (progress: ParallelRenderProgress) => boolean | void;

  /** Whether to delete temp chunks on failure. Default: true. */
  cleanupOnFailure?: boolean;
}

// ────────────────────────────────────────────
// splitFrameRanges
// ────────────────────────────────────────────

/**
 * Splits a total frame count evenly across a number of workers.
 * Remainder frames are distributed to the first N workers (one extra each).
 */
export function splitFrameRanges(totalFrames: number, workers: number): FrameRange[] {
  if (typeof totalFrames !== 'number' || totalFrames <= 0 || !Number.isInteger(totalFrames)) {
    throw new ParallelRendererError(
      'INSUFFICIENT_FRAMES',
      `totalFrames must be a positive integer, got ${totalFrames}`,
    );
  }
  if (typeof workers !== 'number' || workers <= 0 || !Number.isInteger(workers)) {
    throw new ParallelRendererError(
      'SPLIT_FAILED',
      `workers must be a positive integer, got ${workers}`,
    );
  }

  // Clamp workers to totalFrames
  const actualWorkers = Math.min(workers, totalFrames);

  const baseCount = Math.floor(totalFrames / actualWorkers);
  const remainder = totalFrames % actualWorkers;

  const ranges: FrameRange[] = [];
  let currentFrame = 0;

  for (let i = 0; i < actualWorkers; i++) {
    const count = baseCount + (i < remainder ? 1 : 0);
    ranges.push({
      startFrame: currentFrame,
      endFrame: currentFrame + count - 1,
      frameCount: count,
    });
    currentFrame += count;
  }

  return ranges;
}

// ────────────────────────────────────────────
// concatenateChunks
// ────────────────────────────────────────────

/**
 * Concatenates multiple MP4 chunk files into a single MP4 using FFmpeg's concat demuxer.
 * Uses stream copy (no re-encoding) for speed.
 */
export async function concatenateChunks(
  chunkPaths: string[],
  outputPath: string,
  options?: { ffmpegPath?: string },
): Promise<{ durationMs: number; ffmpegLog: string }> {
  if (chunkPaths.length === 0) {
    throw new ParallelRendererError(
      'CONCATENATION_FAILED',
      'No chunk files provided for concatenation',
    );
  }

  // Verify all chunk files exist
  for (const chunkPath of chunkPaths) {
    try {
      await fs.access(chunkPath, fs.constants.R_OK);
    } catch {
      throw new ParallelRendererError(
        'CONCATENATION_FAILED',
        `Chunk file does not exist: ${chunkPath}`,
      );
    }
  }

  const ffmpegPath = options?.ffmpegPath ?? await resolveFFmpegPath();

  // Single chunk: just copy it
  if (chunkPaths.length === 1) {
    const start = performance.now();
    await fs.copyFile(chunkPaths[0], outputPath);
    return { durationMs: performance.now() - start, ffmpegLog: 'Single chunk copied directly' };
  }

  // Create concat list file
  const tmpDir = path.dirname(outputPath);
  const concatListPath = path.join(tmpDir, `concat-list-${Date.now()}.txt`);
  const concatContent = chunkPaths.map(p => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') + '\n';
  await fs.writeFile(concatListPath, concatContent, 'utf-8');

  const startTime = performance.now();

  try {
    const args = [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', concatListPath,
      '-c', 'copy',
      '-movflags', '+faststart',
      outputPath,
    ];

    const ffmpegLog = await new Promise<string>((resolve, reject) => {
      const proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stderr = '';

      proc.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
        // Cap at 1MB
        if (stderr.length > 1024 * 1024) {
          stderr = stderr.slice(-1024 * 1024);
        }
      });

      proc.on('error', (err) => {
        reject(new ParallelRendererError(
          'CONCATENATION_FAILED',
          `FFmpeg concat failed to spawn: ${err.message}`,
          { cause: err },
        ));
      });

      proc.on('close', (code) => {
        if (code === 0) {
          resolve(stderr);
        } else {
          reject(new ParallelRendererError(
            'CONCATENATION_FAILED',
            `FFmpeg concat exited with code ${code}: ${stderr.slice(-500)}`,
          ));
        }
      });
    });

    const durationMs = performance.now() - startTime;
    return { durationMs, ffmpegLog };
  } finally {
    // Clean up concat list file
    try { await fs.unlink(concatListPath); } catch { /* ignore */ }
  }
}

// ────────────────────────────────────────────
// ParallelRenderer
// ────────────────────────────────────────────

export class ParallelRenderer {
  private config: ParallelRendererConfig;
  private used = false;
  private cancelled = false;

  constructor(config: ParallelRendererConfig) {
    this.config = config;
  }

  async render(): Promise<ParallelRendererResult> {
    if (this.used) {
      throw new ParallelRendererError(
        'WORKER_FAILED',
        'ParallelRenderer has already been used. Create a new instance.',
      );
    }
    this.used = true;

    const totalStart = performance.now();
    const config = this.config;
    const cleanupOnFailure = config.cleanupOnFailure !== false;

    // ── Phase 1: Validate manifest ──
    let manifest: Manifest;
    if (config.skipValidation) {
      manifest = config.manifest as Manifest;
    } else {
      const result = loadManifest(config.manifest, config.registry);
      if (!result.success) {
        throw new ParallelRendererError(
          'MANIFEST_INVALID',
          `Manifest validation failed with ${result.errors.filter(e => e.severity === 'error').length} error(s)`,
          { cause: new OrchestratorError('MANIFEST_INVALID', 'Manifest invalid', { validationErrors: result.errors }) },
        );
      }
      manifest = result.manifest;
    }

    // ── Phase 1b: Resolve FFmpeg path once ──
    let resolvedFfmpegPath: string;
    try {
      resolvedFfmpegPath = await resolveFFmpegPath(config.ffmpegPath);
    } catch (err: any) {
      throw new ParallelRendererError(
        'WORKER_FAILED',
        `FFmpeg resolution failed: ${err.message}`,
        { cause: err },
      );
    }

    // ── Phase 2: Pre-flight image check ──
    const assetsDir = config.assetsDir ?? process.cwd();
    const missingFiles: string[] = [];
    for (const scene of manifest.scenes) {
      for (const [slotName, planeRef] of Object.entries(scene.planes)) {
        const src = planeRef.src;
        if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) continue;
        const resolvedPath = path.isAbsolute(src) ? src : path.resolve(assetsDir, src);
        try {
          await fs.access(resolvedPath, fs.constants.R_OK);
        } catch {
          missingFiles.push(`Scene '${scene.id}', slot '${slotName}': ${resolvedPath}`);
        }
      }
    }
    if (missingFiles.length > 0) {
      throw new ParallelRendererError(
        'MANIFEST_INVALID',
        `Missing image files:\n  ${missingFiles.join('\n  ')}`,
      );
    }

    // ── Phase 3: Compute frame count and split ──
    const totalDuration = computeTotalDuration(manifest);
    const clock = FrameClock.fromDuration(manifest.composition.fps, totalDuration);
    const totalFrames = clock.totalFrames;

    const defaultWorkers = Math.min(os.cpus().length, 4);
    const requestedWorkers = config.workers ?? defaultWorkers;
    const actualWorkers = Math.min(Math.max(1, requestedWorkers), totalFrames);

    const ranges = splitFrameRanges(totalFrames, actualWorkers);
    const workersUsed = ranges.length;

    // ── Phase 4: Set up temp directory ──
    const tempDir = config.tempDir ?? os.tmpdir();
    try {
      await fs.mkdir(tempDir, { recursive: true });
    } catch {
      // directory may already exist
    }

    // Create a unique subdirectory for this render's chunks
    const renderTag = `depthkit-parallel-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const chunkDir = path.join(tempDir, renderTag);
    await fs.mkdir(chunkDir, { recursive: true });

    const chunkPaths: string[] = ranges.map((_, i) =>
      path.join(chunkDir, `chunk-${String(i).padStart(3, '0')}.mp4`)
    );

    // Progress tracking
    const workerFrames: number[] = new Array(workersUsed).fill(0);
    const workerStatuses: WorkerProgress['status'][] = new Array(workersUsed).fill('pending');
    this.cancelled = false;

    const emitProgress = (): boolean => {
      if (!config.onProgress) return true;

      const elapsedMs = performance.now() - totalStart;
      const completedFrames = workerFrames.reduce((a, b) => a + b, 0);
      const ratio = totalFrames > 0 ? completedFrames / totalFrames : 0;
      const throughputFps = elapsedMs > 0 ? completedFrames / (elapsedMs / 1000) : 0;
      const estimatedRemainingMs = completedFrames > 0 && completedFrames < totalFrames
        ? (totalFrames - completedFrames) * (elapsedMs / completedFrames)
        : 0;

      const workerProgress: WorkerProgress[] = ranges.map((range, i) => ({
        workerId: i,
        startFrame: range.startFrame,
        endFrame: range.endFrame,
        completedFrames: workerFrames[i],
        status: workerStatuses[i],
      }));

      const progress: ParallelRenderProgress = {
        totalFrames,
        completedFrames,
        ratio,
        elapsedMs,
        estimatedRemainingMs,
        throughputFps,
        workerProgress,
      };

      try {
        const result = config.onProgress(progress);
        if (result === false) {
          this.cancelled = true;
          return false;
        }
        return true;
      } catch (err: any) {
        this.cancelled = true;
        return false;
      }
    };

    // ── Phase 5: Spawn workers ──
    const renderStart = performance.now();

    // Track running orchestrators for cleanup
    const runningOrchestrators: Array<{ orchestrator: Orchestrator; promise: Promise<OrchestratorResult> }> = [];

    const cleanup = async () => {
      if (cleanupOnFailure) {
        // Delete chunk directory
        try { await fs.rm(chunkDir, { recursive: true, force: true }); } catch { /* ignore */ }
      }
    };

    try {
      const chunkResults: OrchestratorResult[] = [];

      // Create a modified manifest for each worker with a frameRange
      // We accomplish this by creating sub-Orchestrators that only render their frame range
      // The trick: we give each worker the full manifest but use onProgress to skip frames outside their range
      // Actually, we need a different approach: create sub-manifests or use the Orchestrator's frame loop

      // The approach: Each worker creates its own Orchestrator with the full manifest
      // but we'll modify the FrameClock behavior by wrapping the Orchestrator
      // Since Orchestrator doesn't support frameRange directly, we use a workaround:
      // Each worker renders using a modified Orchestrator that only processes its assigned frames

      // Best approach: Each worker uses a full Orchestrator with skipValidation: true
      // and we capture the frame range by providing a custom onProgress that also tracks
      // which frames to actually render. But the Orchestrator always renders ALL frames.

      // For truly parallel rendering, we need each worker to render only its chunk.
      // We can achieve this by creating a FrameClock-like mechanism.
      // The cleanest way: patch the orchestrator to support frameRange, OR
      // simply have each worker render all frames but only pipe the ones in its range.
      // That defeats the purpose.

      // The correct approach: Each worker gets the full manifest and creates its own
      // browser + FFmpeg pipeline, but iterates only over its frame range.
      // Since Orchestrator.render() always iterates all frames, we need to create
      // a lightweight worker that does what Orchestrator does but for a frame subset.

      // Implementation: We'll create worker functions that create their own infrastructure
      // and iterate only their frame range.

      const workerPromises = ranges.map((range, workerId) => {
        return this.renderChunk(
          manifest,
          range,
          workerId,
          chunkPaths[workerId],
          totalFrames,
          assetsDir,
          resolvedFfmpegPath,
          (frame: number) => {
            workerFrames[workerId] = frame + 1;
            workerStatuses[workerId] = 'rendering';
            return emitProgress();
          },
        ).then((result) => {
          workerStatuses[workerId] = 'done';
          return result;
        }).catch((err) => {
          workerStatuses[workerId] = 'failed';
          throw err;
        });
      });

      // Wait for all workers — if any fails, abort all
      const results = await Promise.allSettled(workerPromises);

      // Check for cancellation
      if (this.cancelled) {
        await cleanup();
        throw new ParallelRendererError('CANCELLED', 'Render cancelled via onProgress callback');
      }

      // Check for failures
      const failures = results
        .map((r, i) => ({ result: r, index: i }))
        .filter(x => x.result.status === 'rejected');

      if (failures.length > 0) {
        const first = failures[0];
        const err = (first.result as PromiseRejectedResult).reason;
        await cleanup();

        if (err instanceof ParallelRendererError) throw err;

        throw new ParallelRendererError(
          'WORKER_FAILED',
          `Worker ${first.index} failed: ${err?.message || String(err)}`,
          { workerId: first.index, cause: err instanceof Error ? err : new Error(String(err)) },
        );
      }

      // Collect results
      for (const r of results) {
        chunkResults.push((r as PromiseFulfilledResult<OrchestratorResult>).value);
      }

      const renderDurationMs = performance.now() - renderStart;

      // ── Phase 6: Concatenate chunks ──
      const hasAudio = !!manifest.composition.audio;
      const videoOutputPath = hasAudio
        ? `${config.outputPath}.tmp.video.mp4`
        : config.outputPath;

      let concatResult: { durationMs: number; ffmpegLog: string };
      try {
        concatResult = await concatenateChunks(chunkPaths, videoOutputPath, { ffmpegPath: resolvedFfmpegPath });
      } catch (err: any) {
        await cleanup();
        if (err instanceof ParallelRendererError) throw err;
        throw new ParallelRendererError(
          'CONCATENATION_FAILED',
          `Concatenation failed: ${err.message}`,
          { cause: err },
        );
      }

      // ── Phase 7: Audio muxing (if needed) ──
      let audioResult: AudioMuxerResult | null = null;
      if (hasAudio) {
        const audioSrc = manifest.composition.audio!.src;
        const resolvedAudioPath = path.isAbsolute(audioSrc)
          ? audioSrc
          : path.resolve(assetsDir, audioSrc);

        try {
          audioResult = await muxAudio({
            videoPath: videoOutputPath,
            audioPath: resolvedAudioPath,
            outputPath: config.outputPath,
            ffmpegPath: resolvedFfmpegPath,
          });
          // Delete temp video file
          try { await fs.unlink(videoOutputPath); } catch { /* ignore */ }
        } catch (err: any) {
          try { await fs.unlink(videoOutputPath); } catch { /* ignore */ }
          await cleanup();
          throw new ParallelRendererError(
            'AUDIO_MUX_FAILED',
            `Audio muxing failed: ${err.message}`,
            { cause: err },
          );
        }
      }

      // ── Phase 8: Cleanup temp chunks ──
      try { await fs.rm(chunkDir, { recursive: true, force: true }); } catch { /* ignore */ }

      const totalDurationMs = performance.now() - totalStart;

      // Estimate single-instance time from average per-frame times
      const totalRenderMs = chunkResults.reduce((sum, r) => sum + r.renderDurationMs, 0);
      const estimatedSingleInstanceMs = totalRenderMs; // sum of all worker render times ≈ sequential time
      const speedup = estimatedSingleInstanceMs > 0 ? estimatedSingleInstanceMs / renderDurationMs : 1;

      // Final progress
      emitProgress();

      return {
        outputPath: path.resolve(config.outputPath),
        totalFrames,
        totalDurationMs,
        renderDurationMs,
        concatenationDurationMs: concatResult.durationMs,
        videoDurationSeconds: totalFrames / manifest.composition.fps,
        workersUsed,
        chunkResults,
        audioResult,
        speedup,
      };
    } catch (err: any) {
      if (err instanceof ParallelRendererError) throw err;
      await cleanup();
      throw new ParallelRendererError(
        'WORKER_FAILED',
        `Parallel render failed: ${err.message}`,
        { cause: err },
      );
    }
  }

  /**
   * Renders a chunk of frames using a dedicated Orchestrator instance.
   * Each chunk gets its own browser, FFmpeg process, and output file.
   */
  private async renderChunk(
    manifest: Manifest,
    range: FrameRange,
    workerId: number,
    outputPath: string,
    globalTotalFrames: number,
    assetsDir: string,
    resolvedFfmpegPath: string,
    onFrameProgress: (localFrame: number) => boolean,
  ): Promise<OrchestratorResult> {
    const config = this.config;

    // Create an orchestrator for this chunk
    // The orchestrator renders all frames, but we use a frame-range-aware approach
    // by creating a modified manifest or by using the internal frame loop.

    // Since Orchestrator doesn't support frameRange, we create a wrapper that:
    // 1. Creates its own Puppeteer + FFmpeg infrastructure
    // 2. Iterates only over the assigned frame range
    // 3. Uses the correct global timestamps for camera/scene state

    // We accomplish this by creating a standard Orchestrator with an onProgress
    // callback that enables frame-range-based rendering.
    //
    // Actually, we need to extend Orchestrator to support frame ranges.
    // The simplest approach that works: Use the Orchestrator as-is, but
    // create a version that only renders a subset of frames.
    //
    // Implementation: We'll create an Orchestrator for each chunk and modify
    // the FrameClock to only iterate over our range. We can do this by
    // using a custom approach where we create the orchestrator with the
    // full manifest but add a frameRange to the config.
    //
    // Since we can't modify OrchestratorConfig, we'll directly use the
    // lower-level components (PuppeteerBridge, FFmpegEncoder, etc.) to
    // build a mini-orchestrator for each chunk.

    // Use the Orchestrator but intercept at the frame level
    // The approach: we create a modified FrameClock that only iterates our range
    // and pass global timestamps so scene/camera state is computed correctly.

    // Actually the cleanest approach: create an Orchestrator with a special config
    // and use the existing render() path. We patch by using a private sub-orchestrator
    // approach. Let's use the OrchestratorConfig directly but with a frameRange hint.

    // For now, the pragmatic approach: each worker creates an Orchestrator that
    // renders ALL frames, and the onProgress callback handles the tracking.
    // This is NOT truly parallel in terms of rendering fewer frames per worker.
    //
    // CORRECT APPROACH: We need each worker to render only its frame range.
    // Since the Orchestrator doesn't support this directly, we'll create
    // a ChunkOrchestrator that reuses the same logic but with frame range support.
    //
    // Let's use the Orchestrator infrastructure directly by reimplementing the
    // core render loop for a frame range.

    const { PuppeteerBridge } = await import('./puppeteer-bridge.js');
    const { PageProtocol } = await import('./page-protocol.js');
    const { FrameCapture } = await import('./frame-capture.js');
    const { FFmpegEncoder } = await import('./ffmpeg-encoder.js');
    const { getCameraPath } = await import('../camera/registry.js');

    const { width, height, fps } = manifest.composition;

    // Use the pre-resolved FFmpeg path
    const ffmpegPath = resolvedFfmpegPath;

    // Resolve scenes
    const sortedScenes = [...manifest.scenes].sort((a, b) => a.start_time - b.start_time);

    interface ResolvedScene {
      scene: (typeof manifest.scenes)[0];
      geometry: any;
      cameraPreset: any;
      startTime: number;
      endTime: number;
    }

    const resolvedScenes: ResolvedScene[] = [];
    for (const scene of sortedScenes) {
      const geometry = config.geometryRegistry[scene.geometry];
      if (!geometry) {
        throw new ParallelRendererError(
          'WORKER_FAILED',
          `Worker ${workerId}: geometry '${scene.geometry}' not found`,
          { workerId },
        );
      }
      let cameraPreset;
      try {
        cameraPreset = getCameraPath(config.cameraRegistry, scene.camera);
      } catch {
        throw new ParallelRendererError(
          'WORKER_FAILED',
          `Worker ${workerId}: camera '${scene.camera}' not found`,
          { workerId },
        );
      }
      resolvedScenes.push({
        scene,
        geometry,
        cameraPreset,
        startTime: scene.start_time,
        endTime: scene.start_time + scene.duration,
      });
    }

    // Create infrastructure
    const bridgeConfig: any = {
      width,
      height,
      gpu: config.gpu ?? false,
      debug: config.debug ?? false,
      extraArgs: [],
    };
    if (config.chromiumPath) {
      bridgeConfig.executablePath = config.chromiumPath;
    }

    const bridge = new PuppeteerBridge(bridgeConfig);
    let protocol: InstanceType<typeof PageProtocol> | null = null;
    let capture: InstanceType<typeof FrameCapture> | null = null;
    let encoder: InstanceType<typeof FFmpegEncoder> | null = null;

    try {
      await bridge.launch();

      protocol = new PageProtocol(bridge);
      const rendererInfo = await protocol.initialize({ width, height, fov: 50 });

      capture = new FrameCapture(bridge, {
        strategy: config.captureStrategy ?? 'viewport-png',
      });

      encoder = new FFmpegEncoder({
        outputPath,
        width,
        height,
        fps,
        preset: config.encodingPreset ?? 'medium',
        crf: config.crf ?? 23,
        ffmpegPath,
      });
      await encoder.start();

      // Render only frames in our range
      const activeSceneIds = new Set<string>();
      const renderStart = performance.now();
      let framesWritten = 0;

      for (let frame = range.startFrame; frame <= range.endFrame; frame++) {
        if (this.cancelled) break;

        const timestamp = frame / fps;
        const isLast = frame === globalTotalFrames - 1;
        const tick = { frame, timestamp, isFirst: frame === 0, isLast };

        // Determine active scenes for this timestamp
        const frameScenes = this.getActiveScenesForTimestamp(resolvedScenes, timestamp, tick);
        const activeSceneIdsForFrame = frameScenes.map(s => s.resolved.scene.id);

        // Lazy setup
        for (const fs of frameScenes) {
          const sceneId = fs.resolved.scene.id;
          if (!activeSceneIds.has(sceneId)) {
            const setupConfig = this.buildSceneSetupConfig(fs.resolved, assetsDir);
            const result = await protocol!.setupScene(setupConfig);
            if (!result.success) {
              const failedSlots = Object.entries(result.slots)
                .filter(([, s]: [string, any]) => s.status === 'error')
                .map(([name, s]: [string, any]) => `${name}: ${s.error}`)
                .join(', ');
              throw new Error(`Scene '${sceneId}' setup failed. Failed slots: ${failedSlots}`);
            }
            activeSceneIds.add(sceneId);
          }
        }

        // Render or clear
        if (frameScenes.length === 0) {
          await bridge.evaluate(() => {
            const dk = (window as any).depthkit;
            if (dk && dk.renderer) dk.renderer.clear();
          });
        } else {
          const passes = frameScenes.map(fs => ({
            sceneId: fs.resolved.scene.id,
            opacity: fs.opacity,
            camera: fs.camera,
            ...(fs.helperCamera ? { helperCamera: fs.helperCamera } : {}),
          }));

          await protocol!.renderFrame({
            passes,
            debug: { frame, fps, totalFrames: globalTotalFrames },
          });
        }

        // Capture + write
        const captureResult = await capture!.capture();
        await encoder!.writeFrame(captureResult.data);
        framesWritten++;

        // Eager teardown
        const neededNow = new Set(activeSceneIdsForFrame);
        for (const sceneId of [...activeSceneIds]) {
          if (!neededNow.has(sceneId)) {
            const resolved = resolvedScenes.find(r => r.scene.id === sceneId);
            if (resolved && timestamp >= resolved.endTime) {
              try { await protocol!.teardownScene(sceneId); } catch { /* ignore */ }
              activeSceneIds.delete(sceneId);
            }
          }
        }

        // Progress
        const shouldContinue = onFrameProgress(frame - range.startFrame);
        if (!shouldContinue) {
          this.cancelled = true;
          break;
        }
      }

      if (this.cancelled) {
        encoder.abort();
        throw new ParallelRendererError('CANCELLED', 'Render cancelled');
      }

      const renderDurationMs = performance.now() - renderStart;
      const encoderResult = await encoder.finalize();
      encoder = null;

      // Cleanup browser
      try { await protocol!.dispose(); } catch { /* ignore */ }
      protocol = null;
      try { await bridge.close(); } catch { /* ignore */ }

      const captureStats = capture!.getStats();

      return {
        outputPath: path.resolve(outputPath),
        totalFrames: framesWritten,
        renderDurationMs,
        totalDurationMs: performance.now() - renderStart,
        averageFrameMs: framesWritten > 0 ? renderDurationMs / framesWritten : 0,
        videoDurationSeconds: framesWritten / fps,
        captureStats,
        encoderResult,
        audioResult: null,
        rendererInfo,
        warnings: [],
      };
    } catch (err: any) {
      if (encoder) try { encoder.abort(); } catch { /* ignore */ }
      if (protocol) try { await protocol.dispose(); } catch { /* ignore */ }
      try { await bridge.close(); } catch { /* ignore */ }

      if (err instanceof ParallelRendererError) throw err;

      throw new ParallelRendererError(
        'WORKER_FAILED',
        `Worker ${workerId} failed: ${err.message}`,
        { workerId, cause: err },
      );
    }
  }

  // ── Scene resolution helpers (adapted from Orchestrator) ──

  private getActiveScenesForTimestamp(
    resolvedScenes: any[],
    timestamp: number,
    tick: { frame: number; isLast: boolean },
  ): Array<{ resolved: any; opacity: number; camera: any; helperCamera?: any }> {
    const result: Array<{ resolved: any; opacity: number; camera: any; helperCamera?: any }> = [];

    for (const resolved of resolvedScenes) {
      const { scene, startTime, endTime } = resolved;

      // Check if scene is active at this timestamp
      const isInRange = tick.isLast
        ? (timestamp >= startTime && timestamp <= endTime + 0.0001)
        : (timestamp >= startTime && timestamp < endTime);

      if (!isInRange) continue;

      // Compute per-scene normalized time
      const sceneDuration = scene.duration;
      const t = sceneDuration > 0
        ? Math.max(0, Math.min(1, (timestamp - startTime) / sceneDuration))
        : 0;

      // Compute camera state
      const camera = this.computeCameraState(resolved, t);

      // Compute opacity (handle transitions)
      let opacity = 1.0;

      // Transition out
      if (scene.transition_out && scene.transition_out.type !== 'cut') {
        const transOutDuration = scene.transition_out.duration || 0;
        if (transOutDuration > 0) {
          const fadeOutStart = endTime - transOutDuration;
          if (timestamp >= fadeOutStart && timestamp <= endTime) {
            const progress = (timestamp - fadeOutStart) / transOutDuration;
            if (scene.transition_out.type === 'dip_to_black') {
              opacity = 1 - Math.max(0, Math.min(1, progress));
            }
          }
        }
      }

      // Transition in
      if (scene.transition_in && scene.transition_in.type !== 'cut') {
        const transInDuration = scene.transition_in.duration || 0;
        if (transInDuration > 0 && timestamp < startTime + transInDuration) {
          const progress = (timestamp - startTime) / transInDuration;
          if (scene.transition_in.type === 'dip_to_black') {
            opacity = Math.max(0, Math.min(1, progress));
          } else if (scene.transition_in.type === 'crossfade') {
            opacity = Math.max(0, Math.min(1, progress));
          }
        }
      }

      result.push({ resolved, opacity, camera });
    }

    return result;
  }

  private computeCameraState(resolved: any, t: number): any {
    const { cameraPreset, scene } = resolved;
    const params = scene.camera_params || {};

    try {
      const state = cameraPreset.evaluate(t, params);
      const position = [...state.position] as [number, number, number];
      const lookAt = [...state.lookAt] as [number, number, number];

      // Apply offset
      if (params.offset) {
        position[0] += params.offset[0] || 0;
        position[1] += params.offset[1] || 0;
        position[2] += params.offset[2] || 0;
      }

      return {
        position,
        lookAt,
        fov: state.fov ?? 50,
      };
    } catch {
      return {
        position: [0, 0, 5] as [number, number, number],
        lookAt: [0, 0, 0] as [number, number, number],
        fov: 50,
      };
    }
  }

  private buildSceneSetupConfig(resolved: any, assetsDir: string): any {
    const { scene, geometry } = resolved;
    const slots: Record<string, any> = {};

    for (const [slotName, planeRef] of Object.entries(scene.planes) as Array<[string, any]>) {
      const geoSlot = geometry.slots?.[slotName];
      if (!geoSlot) continue;

      const src = planeRef.src;
      let resolvedSrc: string;
      if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
        resolvedSrc = src;
      } else if (path.isAbsolute(src)) {
        resolvedSrc = `file://${src}`;
      } else {
        resolvedSrc = `file://${path.resolve(assetsDir, src)}`;
      }

      const scale = planeRef.scale ?? 1;
      const size: [number, number] = [
        (geoSlot.size?.[0] ?? 10) * scale,
        (geoSlot.size?.[1] ?? 10) * scale,
      ];

      slots[slotName] = {
        position: planeRef.position_override ?? geoSlot.position ?? [0, 0, 0],
        rotation: planeRef.rotation_override ?? geoSlot.rotation ?? [0, 0, 0],
        size,
        textureSrc: resolvedSrc,
        transparent: geoSlot.transparent ?? false,
        renderOrder: geoSlot.renderOrder ?? 0,
        fogImmune: geoSlot.fogImmune ?? false,
      };
    }

    return {
      sceneId: scene.id,
      slots,
      fog: geometry.fog ?? undefined,
    };
  }
}
