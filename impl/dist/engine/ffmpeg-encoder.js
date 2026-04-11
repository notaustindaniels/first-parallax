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
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
/**
 * Custom error class for FFmpeg encoding failures.
 * Contains the FFmpeg stderr log for diagnosis.
 */
export class FFmpegEncoderError extends Error {
    exitCode;
    ffmpegLog;
    framesWritten;
    constructor(message, exitCode, ffmpegLog, framesWritten) {
        super(message);
        this.name = 'FFmpegEncoderError';
        this.exitCode = exitCode;
        this.ffmpegLog = ffmpegLog;
        this.framesWritten = framesWritten;
    }
}
// ---------------------------------------------------------------------------
// FFmpeg path resolution
// ---------------------------------------------------------------------------
const STDERR_MAX_BYTES = 1_048_576; // 1MB cap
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
export async function resolveFFmpegPath(explicitPath) {
    const candidates = [];
    // 1. Explicit path
    if (explicitPath) {
        candidates.push(explicitPath);
    }
    // 2. FFMPEG_PATH env var
    if (process.env.FFMPEG_PATH) {
        candidates.push(process.env.FFMPEG_PATH);
    }
    // 3. ffmpeg-static package
    try {
        // Try ESM default import first
        const mod = await import('ffmpeg-static');
        const ffmpegStaticPath = mod.default ?? mod;
        if (typeof ffmpegStaticPath === 'string' && ffmpegStaticPath) {
            candidates.push(ffmpegStaticPath);
        }
    }
    catch {
        // ESM import failed, try createRequire fallback
        try {
            const require = createRequire(import.meta.url);
            const ffmpegStaticPath = require('ffmpeg-static');
            if (typeof ffmpegStaticPath === 'string' && ffmpegStaticPath) {
                candidates.push(ffmpegStaticPath);
            }
        }
        catch {
            // ffmpeg-static not installed — continue
        }
    }
    // 4. System PATH fallback
    candidates.push('ffmpeg');
    // Try each candidate
    for (const candidate of candidates) {
        try {
            await validateFFmpegBinary(candidate);
            return candidate;
        }
        catch {
            // Try next candidate
        }
    }
    throw new FFmpegEncoderError('FFmpeg binary not found. Install ffmpeg-static, set FFMPEG_PATH, or ensure ffmpeg is on your system PATH.', null, '', 0);
}
/**
 * Validates an FFmpeg binary by spawning `ffmpeg -version` and checking for exit code 0.
 */
function validateFFmpegBinary(binaryPath) {
    return new Promise((resolve, reject) => {
        const proc = spawn(binaryPath, ['-version'], {
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        proc.on('error', () => reject(new Error(`Cannot spawn: ${binaryPath}`)));
        proc.on('close', (code) => {
            if (code === 0)
                resolve();
            else
                reject(new Error(`ffmpeg -version exited with code ${code}`));
        });
    });
}
// ---------------------------------------------------------------------------
// FFmpegEncoder class
// ---------------------------------------------------------------------------
const EncoderState = {
    Created: 0,
    Started: 1,
    Finalized: 2,
    Aborted: 3,
};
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
export class FFmpegEncoder {
    config;
    state = EncoderState.Created;
    process = null;
    _framesWritten = 0;
    stderrChunks = [];
    stderrSize = 0;
    startTime = 0;
    // For tracking unexpected process exit
    processExited = false;
    processExitCode = null;
    // Pending drain promise (for backpressure)
    pendingDrain = null;
    constructor(config) {
        this.config = config;
    }
    /**
     * Number of frames successfully written so far.
     */
    get framesWritten() {
        return this._framesWritten;
    }
    /**
     * Whether the encoder is currently active (started and not finalized/aborted).
     */
    get isActive() {
        return this.state === EncoderState.Started;
    }
    /**
     * Spawns the FFmpeg child process via child_process.spawn().
     * Resolves once the child process is spawned and stdin is writable.
     */
    async start() {
        if (this.state !== EncoderState.Created) {
            throw new FFmpegEncoderError('Encoder already started. Create a new FFmpegEncoder instance for a new encode.', null, this.getStderrLog(), this._framesWritten);
        }
        // Resolve FFmpeg binary path
        // If ffmpegPath is explicitly provided in config, validate only that path (no fallback).
        // If not, use resolveFFmpegPath() with its full fallback chain.
        let ffmpegBinary;
        try {
            if (this.config.ffmpegPath) {
                await validateFFmpegBinary(this.config.ffmpegPath);
                ffmpegBinary = this.config.ffmpegPath;
            }
            else {
                ffmpegBinary = await resolveFFmpegPath();
            }
        }
        catch (err) {
            this.state = EncoderState.Aborted;
            throw err instanceof FFmpegEncoderError ? err : new FFmpegEncoderError(`Failed to resolve FFmpeg binary: ${err.message}`, null, '', 0);
        }
        // Build argument array per D-02
        const args = this.buildArgs();
        // Spawn the process
        return new Promise((resolve, reject) => {
            let settled = false;
            const proc = spawn(ffmpegBinary, args, {
                stdio: ['pipe', 'ignore', 'pipe'],
            });
            this.process = proc;
            // Handle spawn error
            proc.on('error', (err) => {
                this.processExited = true;
                if (!settled) {
                    settled = true;
                    this.state = EncoderState.Aborted;
                    reject(new FFmpegEncoderError(`Failed to spawn FFmpeg: ${err.message}`, null, '', 0));
                    return;
                }
                // Reject pending drain if any
                if (this.pendingDrain) {
                    this.pendingDrain.reject(new FFmpegEncoderError(`FFmpeg process error: ${err.message}`, null, this.getStderrLog(), this._framesWritten));
                    this.pendingDrain = null;
                }
            });
            // Accumulate stderr (capped at 1MB, keeping the last 1MB)
            proc.stderr.on('data', (chunk) => {
                this.stderrChunks.push(chunk);
                this.stderrSize += chunk.length;
                // Trim if over cap: drop oldest chunks
                while (this.stderrSize > STDERR_MAX_BYTES && this.stderrChunks.length > 1) {
                    const removed = this.stderrChunks.shift();
                    this.stderrSize -= removed.length;
                }
            });
            // Track process exit
            proc.on('close', (code) => {
                this.processExited = true;
                this.processExitCode = code;
                // Reject pending drain if any
                if (this.pendingDrain) {
                    this.pendingDrain.reject(new FFmpegEncoderError(`FFmpeg process exited unexpectedly with code ${code}`, code, this.getStderrLog(), this._framesWritten));
                    this.pendingDrain = null;
                }
            });
            // Handle stdin errors (e.g., broken pipe after FFmpeg exits)
            proc.stdin.on('error', () => {
                // Reject pending drain if any
                if (this.pendingDrain) {
                    this.pendingDrain.reject(new FFmpegEncoderError(`FFmpeg stdin error`, this.processExitCode, this.getStderrLog(), this._framesWritten));
                    this.pendingDrain = null;
                }
            });
            // Mark as started and resolve immediately after spawn
            this.state = EncoderState.Started;
            this.startTime = Date.now();
            settled = true;
            resolve();
        });
    }
    /**
     * Writes a single frame's pixel data to FFmpeg's stdin.
     * Handles backpressure: if stream.write() returns false, awaits the 'drain' event.
     */
    async writeFrame(data) {
        if (this.state === EncoderState.Created) {
            throw new FFmpegEncoderError('Encoder has not been started. Call start() before writeFrame().', null, '', 0);
        }
        if (this.state === EncoderState.Finalized) {
            throw new FFmpegEncoderError('Encoder has already been finalized. Cannot write more frames.', null, this.getStderrLog(), this._framesWritten);
        }
        if (this.state === EncoderState.Aborted) {
            throw new FFmpegEncoderError('Encoder has been aborted. Cannot write more frames.', this.processExitCode, this.getStderrLog(), this._framesWritten);
        }
        // Check if FFmpeg has exited unexpectedly
        if (this.processExited) {
            this.state = EncoderState.Aborted;
            throw new FFmpegEncoderError(`FFmpeg process exited unexpectedly with code ${this.processExitCode}`, this.processExitCode, this.getStderrLog(), this._framesWritten);
        }
        // RGBA buffer size validation
        const format = this.config.frameFormat ?? 'png';
        if (format === 'rgba') {
            const expected = this.config.width * this.config.height * 4;
            if (data.length !== expected) {
                throw new FFmpegEncoderError(`RGBA frame buffer size mismatch: expected ${expected} bytes (${this.config.width}x${this.config.height}x4), got ${data.length}.`, null, this.getStderrLog(), this._framesWritten);
            }
        }
        const stdin = this.process.stdin;
        // Write with backpressure handling
        const canContinue = stdin.write(data);
        this._framesWritten++;
        if (!canContinue) {
            // Wait for drain
            await new Promise((resolve, reject) => {
                this.pendingDrain = { resolve, reject };
                stdin.once('drain', () => {
                    if (this.pendingDrain) {
                        this.pendingDrain = null;
                        resolve();
                    }
                });
            });
        }
    }
    /**
     * Closes FFmpeg's stdin and waits for the process to exit.
     * Returns the encoding result on success.
     * Throws FFmpegEncoderError if FFmpeg exits with a non-zero code.
     */
    async finalize() {
        if (this.state !== EncoderState.Started) {
            if (this.state === EncoderState.Aborted) {
                throw new FFmpegEncoderError('Encoder has been aborted. Cannot finalize.', this.processExitCode, this.getStderrLog(), this._framesWritten);
            }
            if (this.state === EncoderState.Finalized) {
                throw new FFmpegEncoderError('Encoder has already been finalized.', null, this.getStderrLog(), this._framesWritten);
            }
            throw new FFmpegEncoderError('Encoder has not been started. Call start() before finalize().', null, '', 0);
        }
        this.state = EncoderState.Finalized;
        // If process already exited, check its exit code
        if (this.processExited) {
            const log = this.getStderrLog();
            if (this.processExitCode !== 0) {
                const msg = this._framesWritten === 0
                    ? `FFmpeg exited with code ${this.processExitCode}: no frames were written before finalize().`
                    : `FFmpeg exited with code ${this.processExitCode}`;
                throw new FFmpegEncoderError(msg, this.processExitCode, log, this._framesWritten);
            }
            return {
                outputPath: this.config.outputPath,
                frameCount: this._framesWritten,
                durationMs: Date.now() - this.startTime,
                ffmpegLog: log,
            };
        }
        // Close stdin and wait for FFmpeg to finish
        return new Promise((resolve, reject) => {
            const proc = this.process;
            proc.on('close', (code) => {
                const log = this.getStderrLog();
                if (code !== 0) {
                    const msg = this._framesWritten === 0
                        ? `FFmpeg exited with code ${code}: no frames were written before finalize().`
                        : `FFmpeg exited with code ${code}`;
                    reject(new FFmpegEncoderError(msg, code, log, this._framesWritten));
                }
                else {
                    resolve({
                        outputPath: this.config.outputPath,
                        frameCount: this._framesWritten,
                        durationMs: Date.now() - this.startTime,
                        ffmpegLog: log,
                    });
                }
            });
            proc.stdin.end();
        });
    }
    /**
     * Kills the FFmpeg process immediately (SIGKILL) and cleans up.
     * Idempotent — safe to call multiple times or after finalize().
     * Does NOT delete the partial output file at outputPath.
     */
    abort() {
        if (this.state === EncoderState.Started) {
            this.state = EncoderState.Aborted;
        }
        else if (this.state === EncoderState.Created) {
            this.state = EncoderState.Aborted;
            return;
        }
        if (this.process && !this.processExited) {
            try {
                this.process.kill('SIGKILL');
            }
            catch {
                // Process may have already exited
            }
        }
    }
    // ---------------------------------------------------------------------------
    // Private helpers
    // ---------------------------------------------------------------------------
    /**
     * Build the FFmpeg argument array per D-02 normative specification.
     */
    buildArgs() {
        const format = this.config.frameFormat ?? 'png';
        const preset = this.config.preset ?? 'medium';
        const crf = this.config.crf ?? 23;
        const pixelFormat = this.config.pixelFormat ?? 'yuv420p';
        const deterministic = this.config.deterministic ?? false;
        const args = [];
        // Always first: overwrite without prompting (D-06)
        args.push('-y');
        if (format === 'png') {
            // PNG input format per D-02
            args.push('-f', 'image2pipe');
            args.push('-framerate', String(this.config.fps));
            args.push('-i', 'pipe:0');
        }
        else {
            // RGBA input format per D-02
            args.push('-f', 'rawvideo');
            args.push('-pix_fmt', 'rgba');
            args.push('-s', `${this.config.width}x${this.config.height}`);
            args.push('-framerate', String(this.config.fps));
            args.push('-i', 'pipe:0');
        }
        // Output codec and settings
        args.push('-c:v', 'libx264');
        args.push('-preset', preset);
        args.push('-crf', String(crf));
        args.push('-pix_fmt', pixelFormat);
        args.push('-movflags', '+faststart');
        // Deterministic mode (D-09)
        if (deterministic) {
            args.push('-threads', '1');
        }
        // Output path (always last)
        args.push(this.config.outputPath);
        return args;
    }
    /**
     * Get accumulated stderr as a string, capped at 1MB (last content retained).
     */
    getStderrLog() {
        return Buffer.concat(this.stderrChunks).toString('utf-8');
    }
}
//# sourceMappingURL=ffmpeg-encoder.js.map