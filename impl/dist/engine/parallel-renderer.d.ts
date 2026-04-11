/**
 * OBJ-083 — Parallel Rendering: Multi-instance frame splitting
 *
 * Splits a render across multiple Puppeteer+FFmpeg worker instances,
 * each rendering a chunk of frames to a separate MP4, then concatenates
 * the chunks into the final output. Addresses OQ-10.
 */
import type { ManifestRegistry } from '../manifest/schema.js';
import type { OrchestratorResult, AudioMuxerResult } from './orchestrator.js';
import type { CaptureStrategy } from './frame-capture.js';
import type { H264Preset } from './ffmpeg-encoder.js';
import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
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
export type ParallelRendererErrorCode = 'MANIFEST_INVALID' | 'SPLIT_FAILED' | 'WORKER_FAILED' | 'CONCATENATION_FAILED' | 'AUDIO_MUX_FAILED' | 'CANCELLED' | 'INSUFFICIENT_FRAMES';
/** Error class for parallel rendering failures. */
export declare class ParallelRendererError extends Error {
    readonly code: ParallelRendererErrorCode;
    readonly cause?: Error;
    readonly workerId?: number;
    constructor(code: ParallelRendererErrorCode, message: string, options?: {
        cause?: Error;
        workerId?: number;
    });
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
/**
 * Splits a total frame count evenly across a number of workers.
 * Remainder frames are distributed to the first N workers (one extra each).
 */
export declare function splitFrameRanges(totalFrames: number, workers: number): FrameRange[];
/**
 * Concatenates multiple MP4 chunk files into a single MP4 using FFmpeg's concat demuxer.
 * Uses stream copy (no re-encoding) for speed.
 */
export declare function concatenateChunks(chunkPaths: string[], outputPath: string, options?: {
    ffmpegPath?: string;
}): Promise<{
    durationMs: number;
    ffmpegLog: string;
}>;
export declare class ParallelRenderer {
    private config;
    private used;
    private cancelled;
    constructor(config: ParallelRendererConfig);
    render(): Promise<ParallelRendererResult>;
    /**
     * Renders a chunk of frames using a dedicated Orchestrator instance.
     * Each chunk gets its own browser, FFmpeg process, and output file.
     */
    private renderChunk;
    private getActiveScenesForTimestamp;
    private computeCameraState;
    private buildSceneSetupConfig;
}
//# sourceMappingURL=parallel-renderer.d.ts.map