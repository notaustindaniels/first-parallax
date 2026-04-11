/**
 * FFmpeg Encoder — OBJ-013
 *
 * Manages a single FFmpeg child process for encoding raw pixel buffers (PNG or RGBA)
 * into an H.264 MP4 video file. Independent of Puppeteer — receives Buffer data from
 * any source. Implements the encoding half of constraint C-02.
 *
 * Lifecycle: new FFmpegEncoder(config) → start() → writeFrame() × N → finalize()
 * Not reusable — one encoder instance per output file.
 */
/**
 * Supported input pixel formats for frame data piped to FFmpeg.
 * - 'png': Each frame is a complete PNG-encoded buffer. FFmpeg uses `image2pipe` demuxer.
 * - 'rgba': Each frame is raw RGBA pixel data (width * height * 4 bytes). FFmpeg uses `rawvideo` input.
 */
export type FrameFormat = 'png' | 'rgba';
/**
 * H.264 encoding preset. Controls the speed/quality/filesize tradeoff.
 * Maps directly to FFmpeg's `-preset` flag.
 */
export type H264Preset = 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium' | 'slow' | 'slower' | 'veryslow';
/**
 * Configuration for the FFmpeg encoder.
 */
export interface FFmpegEncoderConfig {
    /** Output file path for the MP4. Must be writable. Parent directory must exist. */
    outputPath: string;
    /** Frame width in pixels. */
    width: number;
    /** Frame height in pixels. */
    height: number;
    /**
     * Frames per second. Sets FFmpeg's input framerate. No output -r flag is set,
     * so output framerate equals input framerate — preserving 1:1 frame correspondence (C-03).
     */
    fps: number;
    /**
     * Input frame format. Default: 'png'.
     * - 'png': frames are PNG buffers piped via image2pipe. Self-describing, simpler.
     * - 'rgba': frames are raw RGBA buffers. Faster, requires exact buffer sizes.
     */
    frameFormat?: FrameFormat;
    /** H.264 encoding preset. Default: 'medium'. */
    preset?: H264Preset;
    /**
     * Constant Rate Factor (0-51). Lower = higher quality, larger file. Default: 23.
     * 18-23 is visually lossless for most content.
     */
    crf?: number;
    /**
     * Output pixel format. Default: 'yuv420p'.
     * Passed directly to FFmpeg's -pix_fmt flag. Invalid values will surface as
     * FFmpegEncoderError from FFmpeg's stderr — no encoder-side validation is performed.
     */
    pixelFormat?: string;
    /**
     * If true, forces single-threaded encoding (-threads 1) for byte-identical
     * video stream output across runs. Default: false.
     */
    deterministic?: boolean;
    /**
     * Optional path to FFmpeg binary. If not provided, resolves via resolveFFmpegPath().
     */
    ffmpegPath?: string;
}
/**
 * Result returned when encoding completes successfully.
 */
export interface FFmpegEncoderResult {
    /** Absolute path to the output MP4 file. */
    outputPath: string;
    /** Total number of frames written. */
    frameCount: number;
    /** Total encoding duration in milliseconds (wall-clock time from start() to finalize()). */
    durationMs: number;
    /** FFmpeg's stderr output (contains encoding stats, warnings). Capped at last 1MB. */
    ffmpegLog: string;
}
/**
 * Custom error class for FFmpeg encoding failures.
 * Contains the FFmpeg stderr log for diagnosis.
 */
export declare class FFmpegEncoderError extends Error {
    readonly exitCode: number | null;
    readonly ffmpegLog: string;
    readonly framesWritten: number;
    constructor(message: string, exitCode: number | null, ffmpegLog: string, framesWritten: number);
}
/**
 * Resolves the FFmpeg binary path. Tries in order:
 * 1. Explicit path (if provided)
 * 2. FFMPEG_PATH environment variable
 * 3. ffmpeg-static package (ESM import)
 * 4. 'ffmpeg' (assumes it's on system PATH)
 *
 * Validates the resolved path by spawning `ffmpeg -version` and checking exit code 0.
 * Throws FFmpegEncoderError if no working FFmpeg binary is found.
 */
export declare function resolveFFmpegPath(explicitPath?: string): Promise<string>;
/**
 * The FFmpeg encoder. Manages a single FFmpeg child process for one video encode.
 *
 * Lifecycle:
 *   const encoder = new FFmpegEncoder(config);
 *   await encoder.start();
 *   for each frame:
 *     await encoder.writeFrame(buffer);
 *   const result = await encoder.finalize();
 *
 * Not reusable — one encoder instance per output file.
 */
export declare class FFmpegEncoder {
    private readonly config;
    private state;
    private process;
    private _framesWritten;
    private stderrChunks;
    private stderrSize;
    private startTime;
    private processExited;
    private processExitCode;
    private pendingDrain;
    constructor(config: FFmpegEncoderConfig);
    /**
     * Number of frames successfully written so far.
     */
    get framesWritten(): number;
    /**
     * Whether the encoder is currently active (started and not finalized/aborted).
     */
    get isActive(): boolean;
    /**
     * Spawns the FFmpeg child process via child_process.spawn().
     * Resolves once the child process is spawned and stdin is writable.
     */
    start(): Promise<void>;
    /**
     * Writes a single frame's pixel data to FFmpeg's stdin.
     * Handles backpressure: if stream.write() returns false, awaits the 'drain' event.
     */
    writeFrame(data: Buffer): Promise<void>;
    /**
     * Closes FFmpeg's stdin and waits for the process to exit.
     * Returns the encoding result on success.
     * Throws FFmpegEncoderError if FFmpeg exits with a non-zero code.
     */
    finalize(): Promise<FFmpegEncoderResult>;
    /**
     * Kills the FFmpeg process immediately (SIGKILL) and cleans up.
     * Idempotent — safe to call multiple times or after finalize().
     * Does NOT delete the partial output file at outputPath.
     */
    abort(): void;
    /**
     * Build the FFmpeg argument array per D-02 normative specification.
     */
    private buildArgs;
    /**
     * Get accumulated stderr as a string, capped at 1MB (last content retained).
     */
    private getStderrLog;
}
//# sourceMappingURL=ffmpeg-encoder.d.ts.map