import type { ManifestRegistry, ManifestError } from '../manifest/schema.js';
import type { CaptureStrategy, CaptureStats } from './frame-capture.js';
import type { FFmpegEncoderResult, H264Preset } from './ffmpeg-encoder.js';
import type { RendererInfo } from './protocol-types.js';
import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
export type OrchestratorErrorCode = 'MANIFEST_INVALID' | 'BROWSER_LAUNCH_FAILED' | 'PAGE_INIT_FAILED' | 'SCENE_SETUP_FAILED' | 'RENDER_FAILED' | 'CAPTURE_FAILED' | 'ENCODE_FAILED' | 'AUDIO_MUX_FAILED' | 'CANCELLED' | 'GEOMETRY_NOT_FOUND' | 'CAMERA_NOT_FOUND';
export declare class OrchestratorError extends Error {
    readonly code: OrchestratorErrorCode;
    readonly frame: number;
    readonly cause?: Error;
    readonly validationErrors?: ManifestError[];
    constructor(code: OrchestratorErrorCode, message: string, options?: {
        frame?: number;
        cause?: Error;
        validationErrors?: ManifestError[];
    });
}
export interface RenderProgress {
    frame: number;
    totalFrames: number;
    ratio: number;
    elapsedMs: number;
    estimatedRemainingMs: number;
    throughputFps: number;
    activeSceneIds: string[];
}
export interface AudioMuxerResult {
    outputPath: string;
    durationMs: number;
}
export interface OrchestratorConfig {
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
    extraArgs?: string[];
    ffmpegPath?: string;
    chromiumPath?: string;
    skipValidation?: boolean;
    debug?: boolean;
    onProgress?: (progress: RenderProgress) => boolean | void;
    /** Override material side for all meshes. 'front' | 'double'. */
    materialSide?: 'front' | 'double';
}
export interface OrchestratorResult {
    outputPath: string;
    totalFrames: number;
    renderDurationMs: number;
    totalDurationMs: number;
    averageFrameMs: number;
    videoDurationSeconds: number;
    captureStats: CaptureStats;
    encoderResult: FFmpegEncoderResult;
    audioResult: AudioMuxerResult | null;
    rendererInfo: RendererInfo;
    warnings: ManifestError[];
}
/**
 * The main rendering orchestrator for depthkit.
 *
 * Composes the full pipeline per seed Section 4.4:
 * Validation -> Infrastructure Launch -> Frame Render Loop -> Finalization.
 *
 * NOT reusable — one instance per render. Not thread-safe.
 */
export declare class Orchestrator {
    private config;
    private used;
    constructor(config: OrchestratorConfig);
    render(): Promise<OrchestratorResult>;
    /**
     * Render in oner mode: single continuous scene with composite camera path.
     * The oner manifest defines regions (sub-environments), a composite camera
     * path (chained segments), and optional physics smoothing. The orchestrator
     * sets up a single Three.js scene with cylindrical_backdrop geometry and
     * drives the camera via CompositePath + PhysicsCamera each frame.
     */
    private renderOnerMode;
    /**
     * Determine which scenes are active at a given timestamp,
     * along with their opacity and camera state.
     */
    private getActiveScenesForTimestamp;
    /**
     * Compute camera state for a scene at a given timestamp (D4).
     */
    private computeCameraState;
    /**
     * Build SceneSetupConfig from a resolved scene (D5).
     */
    private buildSceneSetupConfig;
    /**
     * Resolve a texture source path for the page (D8).
     */
    private resolveTextureSrc;
    /**
     * Check if a scene is needed for any frame after the given timestamp.
     */
    private isSceneNeededAfter;
    /**
     * Mux audio into the video file using FFmpeg (D6).
     */
    private muxAudio;
}
export declare function renderFromFile(manifestPath: string, registry: ManifestRegistry, geometryRegistry: GeometryRegistry, cameraRegistry: CameraPathRegistry, options: Omit<OrchestratorConfig, 'manifest' | 'registry' | 'geometryRegistry' | 'cameraRegistry'>): Promise<OrchestratorResult>;
//# sourceMappingURL=orchestrator.d.ts.map