/**
 * Library API for depthkit — render() and renderFile() functions.
 *
 * OBJ-047: High-level programmatic interface that wraps the Orchestrator
 * (OBJ-035) with ergonomic APIs, registry auto-initialization, event hooks,
 * and resolution/fps overrides.
 *
 * @module
 */
import type { OrchestratorResult } from './engine/orchestrator.js';
import type { H264Preset } from './engine/ffmpeg-encoder.js';
import type { CaptureStrategy } from './engine/frame-capture.js';
/**
 * Resolution and timing overrides applied to the manifest
 * before rendering begins. These override the manifest's
 * composition fields without modifying the source manifest object.
 */
export interface RenderOverrides {
    /** Override composition.width. Must be a positive even integer. */
    width?: number;
    /** Override composition.height. Must be a positive even integer. */
    height?: number;
    /** Override composition.fps. Must be 1-120. */
    fps?: number;
}
/**
 * Event data emitted when a scene starts or ends rendering.
 */
export interface SceneEvent {
    /** The scene's `id` from the manifest. */
    sceneId: string;
    /** Zero-based index of this scene in the sorted scene array. */
    sceneIndex: number;
    /** Total number of scenes in the manifest. */
    totalScenes: number;
    /** The scene's geometry name. */
    geometry: string;
    /** The scene's camera preset name. */
    camera: string;
    /** The scene's start time in seconds. */
    startTime: number;
    /** The scene's duration in seconds. */
    duration: number;
}
/**
 * Event data emitted after each frame is rendered.
 * Superset of OrchestratorResult's RenderProgress with additional
 * convenience fields.
 */
export interface FrameEvent {
    /** Current frame number (zero-indexed). */
    frame: number;
    /** Total number of frames. */
    totalFrames: number;
    /** Progress as a percentage [0, 100]. Computed as ratio * 100. */
    percent: number;
    /** Progress ratio [0, 1]. */
    ratio: number;
    /** Elapsed wall-clock time in milliseconds. */
    elapsedMs: number;
    /** Estimated remaining time in milliseconds. */
    estimatedRemainingMs: number;
    /** Rendered frames per second throughput. */
    throughputFps: number;
    /** Scene IDs active for this frame. */
    activeSceneIds: string[];
}
/**
 * Event hooks for observing the render lifecycle.
 *
 * All hooks are optional. All hooks are invoked synchronously
 * within the render loop -- long-running hooks slow rendering.
 * Hooks must not throw -- if they do, the render is cancelled
 * (same behavior as OrchestratorConfig.onProgress throwing).
 *
 * Hooks are NOT called on validation failure -- only once
 * rendering begins.
 */
export interface RenderHooks {
    /**
     * Called after each frame is rendered, captured, and written to FFmpeg.
     *
     * Return `false` to cancel the render. Returning anything else
     * (including undefined/void) continues rendering.
     */
    onFrameRendered?: (event: FrameEvent) => boolean | void;
    /**
     * Called when a scene begins rendering for the first time.
     */
    onSceneStart?: (event: SceneEvent) => void;
    /**
     * Called when a scene finishes rendering its last frame.
     */
    onSceneEnd?: (event: SceneEvent) => void;
    /**
     * Called after render completes successfully, just before the
     * promise resolves.
     */
    onComplete?: (result: RenderResult) => void;
    /**
     * Called when the render fails, just before the promise rejects.
     */
    onError?: (error: Error) => void;
}
/**
 * Full result returned by render() and renderFile().
 * Wraps OrchestratorResult with additional convenience fields.
 */
export interface RenderResult {
    /** Absolute path to the output MP4 file. */
    outputPath: string;
    /** Total frames rendered. */
    totalFrames: number;
    /**
     * Video content duration in seconds (totalFrames / fps).
     */
    durationSeconds: number;
    /** Total wall-clock time for the entire operation (ms). */
    totalDurationMs: number;
    /** Wall-clock time for the frame render loop only (ms). */
    renderDurationMs: number;
    /** Average milliseconds per frame. */
    averageFrameMs: number;
    /**
     * Validation warnings (non-blocking). Each string is the
     * message field from a ManifestError with severity "warning".
     */
    warnings: string[];
    /** Whether audio was muxed into the output. */
    hasAudio: boolean;
    /** The underlying OrchestratorResult for callers needing full detail. */
    raw: OrchestratorResult;
}
/**
 * Options for the render() function.
 */
export interface RenderOptions {
    /**
     * The manifest to render. Accepts:
     * - A manifest object (validated before rendering).
     * - A JSON string (parsed via JSON.parse(), then validated).
     *
     * For file paths, use renderFile() instead.
     */
    manifest: unknown;
    /**
     * Output file path for the final MP4.
     * Parent directory must exist. File is overwritten if it exists.
     */
    outputPath: string;
    /**
     * Base directory for resolving relative image paths.
     * Default: process.cwd()
     */
    assetsDir?: string;
    /**
     * Resolution and timing overrides.
     */
    overrides?: RenderOverrides;
    /**
     * Event hooks for observing the render lifecycle.
     */
    hooks?: RenderHooks;
    /**
     * Enable GPU-accelerated WebGL. Default: false (software/SwiftShader).
     */
    gpu?: boolean;
    /**
     * H.264 encoding preset. Default: 'medium'.
     */
    encodingPreset?: H264Preset;
    /**
     * Constant Rate Factor (0-51). Default: 23.
     */
    crf?: number;
    /**
     * Capture strategy for pixel extraction from headless Chromium.
     * Default: 'viewport-png'.
     */
    captureStrategy?: CaptureStrategy;
    /**
     * Path to FFmpeg binary. Default: auto-resolved.
     */
    ffmpegPath?: string;
    /**
     * Path to Chromium executable. Default: Puppeteer's bundled Chromium.
     */
    chromiumPath?: string;
    /**
     * Forward headless browser console to Node stdout. Default: false.
     */
    debug?: boolean;
    /**
     * Skip manifest validation. Default: false.
     * WARNING: Only for testing/debugging.
     */
    skipValidation?: boolean;
}
/**
 * Render a depthkit manifest to an MP4 video file.
 *
 * This is the primary programmatic entry point.
 */
export declare function render(options: RenderOptions): Promise<RenderResult>;
/**
 * Render a manifest from a JSON file path.
 *
 * Convenience wrapper: reads and parses the file, then delegates to render().
 *
 * If `options.assetsDir` is not provided, it defaults to
 * `path.dirname(manifestPath)`.
 */
export declare function renderFile(manifestPath: string, options: Omit<RenderOptions, 'manifest'>): Promise<RenderResult>;
//# sourceMappingURL=api.d.ts.map