/**
 * Audio Muxer — OBJ-014
 *
 * Combines a video-only MP4 (from OBJ-013's FFmpegEncoder) with an audio file
 * (WAV or MP3) to produce the final deliverable MP4 with synchronized audio.
 * Implements constraint C-07 (audio synchronization) at the encoding level.
 *
 * This module is deliberately separate from OBJ-013's FFmpegEncoder — it
 * operates on completed files, not on streaming frame data.
 */

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { resolveFFmpegPath } from './ffmpeg-encoder.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Strategy for handling duration mismatches between video and audio.
 */
export type DurationStrategy = 'match_shortest' | 'match_audio' | 'match_video' | 'error';

/**
 * Configuration for the audio muxer.
 */
export interface AudioMuxerConfig {
  /** Path to the video-only MP4 file produced by OBJ-013's FFmpegEncoder. */
  videoPath: string;

  /** Path to the audio file (WAV or MP3). */
  audioPath: string;

  /** Path for the final output MP4 with muxed audio+video. */
  outputPath: string;

  /**
   * Strategy for handling duration mismatches. Default: 'match_audio'.
   */
  durationStrategy?: DurationStrategy;

  /**
   * Tolerance in milliseconds for the 'error' duration strategy.
   * Default: 100.
   */
  toleranceMs?: number;

  /**
   * Audio volume adjustment. 1.0 = original volume.
   * Valid range: 0.0 to 5.0.
   */
  volume?: number;

  /**
   * AAC audio bitrate when audio re-encoding is needed.
   * Default: '192k'.
   */
  audioBitrate?: string;

  /**
   * Optional path to FFmpeg binary.
   */
  ffmpegPath?: string;
}

/**
 * Result returned when muxing completes successfully.
 */
export interface AudioMuxerResult {
  /** Absolute path to the output MP4 file. */
  outputPath: string;

  /** Duration of the output file in seconds, from post-mux probe. */
  durationSeconds: number;

  /** Whether the video stream was re-encoded or stream-copied. */
  videoCodecAction: 'copy' | 'reencode';

  /** Whether the audio stream was re-encoded or stream-copied. */
  audioCodecAction: 'copy' | 'encode';

  /** Total muxing duration in milliseconds (wall-clock time). */
  durationMs: number;

  /** FFmpeg's stderr output. Capped at last 1MB. */
  ffmpegLog: string;
}

/**
 * Metadata about a media file, obtained via ffprobe.
 */
export interface MediaProbeResult {
  /** Duration in seconds. */
  durationSeconds: number;

  /** Detected format/container. */
  formatName: string;

  /** Whether the file contains a video stream. */
  hasVideo: boolean;

  /** Whether the file contains an audio stream. */
  hasAudio: boolean;

  /** Audio codec name if present. */
  audioCodec?: string;

  /** Audio sample rate if present. */
  audioSampleRate?: number;
}

/**
 * Custom error class for audio muxing failures.
 */
export class AudioMuxerError extends Error {
  readonly exitCode: number | null;
  readonly ffmpegLog: string;

  constructor(
    message: string,
    exitCode: number | null,
    ffmpegLog: string,
  ) {
    super(message);
    this.name = 'AudioMuxerError';
    this.exitCode = exitCode;
    this.ffmpegLog = ffmpegLog;
  }
}

/**
 * Threshold in milliseconds below which video and audio durations are
 * considered "equal" for the purposes of the `match_audio` strategy.
 */
export const DURATION_EQUAL_THRESHOLD_MS = 50;

const STDERR_MAX_BYTES = 1_048_576; // 1MB cap

// ---------------------------------------------------------------------------
// ffprobe resolution
// ---------------------------------------------------------------------------

/**
 * Validates an ffprobe binary by spawning `ffprobe -version` and checking exit code 0.
 */
function validateFfprobeBinary(binaryPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(binaryPath, ['-version'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    proc.on('error', () => reject(new Error(`Cannot spawn: ${binaryPath}`)));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffprobe -version exited with code ${code}`));
    });
  });
}

/**
 * Resolves the ffprobe binary path. Tries in order:
 * 1. Explicit path (if provided via ffprobePath parameter)
 * 2. FFPROBE_PATH environment variable
 * 3. ffprobe-static package
 * 4. Co-located with the resolved FFmpeg binary (same directory)
 * 5. 'ffprobe' on system PATH
 */
export async function resolveFFprobePath(ffmpegPath?: string, ffprobePath?: string): Promise<string> {
  const candidates: string[] = [];

  // 1. Explicit ffprobe path
  if (ffprobePath) {
    candidates.push(ffprobePath);
  }

  // 2. FFPROBE_PATH env var
  if (process.env.FFPROBE_PATH) {
    candidates.push(process.env.FFPROBE_PATH);
  }

  // 3. ffprobe-static package
  try {
    const mod = await import('ffprobe-static');
    const resolved = mod.default?.path ?? mod.path;
    if (typeof resolved === 'string' && resolved) {
      candidates.push(resolved);
    }
  } catch {
    try {
      const require = createRequire(import.meta.url);
      const mod = require('ffprobe-static');
      const resolved = mod?.path ?? mod;
      if (typeof resolved === 'string' && resolved) {
        candidates.push(resolved);
      }
    } catch {
      // ffprobe-static not installed
    }
  }

  // 4. Co-located with FFmpeg binary
  if (ffmpegPath) {
    const ffmpegDir = path.dirname(ffmpegPath);
    candidates.push(path.join(ffmpegDir, 'ffprobe'));
  } else {
    // Try resolving FFmpeg path to find co-located ffprobe
    try {
      const resolvedFfmpeg = await resolveFFmpegPath();
      const ffmpegDir = path.dirname(resolvedFfmpeg);
      candidates.push(path.join(ffmpegDir, 'ffprobe'));
    } catch {
      // Cannot resolve FFmpeg path
    }
  }

  // 5. System PATH fallback
  candidates.push('ffprobe');

  // Try each candidate
  for (const candidate of candidates) {
    try {
      await validateFfprobeBinary(candidate);
      return candidate;
    } catch {
      // Try next
    }
  }

  throw new AudioMuxerError(
    'ffprobe binary not found. Install ffprobe-static, set FFPROBE_PATH, or ensure ffprobe is on your system PATH.',
    null,
    '',
  );
}

// ---------------------------------------------------------------------------
// probeMedia
// ---------------------------------------------------------------------------

/**
 * Probes a media file using ffprobe, returning duration and stream info.
 */
export async function probeMedia(filePath: string, ffmpegPath?: string): Promise<MediaProbeResult> {
  const ffprobeBin = await resolveFFprobePath(ffmpegPath);

  return new Promise<MediaProbeResult>((resolve, reject) => {
    const args = [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      filePath,
    ];

    const proc = spawn(ffprobeBin, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    proc.stdout!.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    proc.stderr!.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    proc.on('error', (err) => {
      reject(new AudioMuxerError(
        `Cannot probe file: ${filePath} - ${err.message}`,
        null,
        '',
      ));
    });

    proc.on('close', (code) => {
      if (code !== 0) {
        const stderr = Buffer.concat(stderrChunks).toString('utf-8');
        reject(new AudioMuxerError(
          `Cannot probe file: ${filePath} does not exist or is unreadable.`,
          code,
          stderr,
        ));
        return;
      }

      const stdout = Buffer.concat(stdoutChunks).toString('utf-8');

      let parsed: { format?: Record<string, unknown>; streams?: Array<Record<string, unknown>> };
      try {
        parsed = JSON.parse(stdout);
      } catch {
        reject(new AudioMuxerError(
          `Cannot probe file: ${filePath} - ffprobe output is not valid JSON`,
          code,
          stdout,
        ));
        return;
      }

      const streams = parsed.streams ?? [];
      const format = parsed.format ?? {};

      // Reject if ffprobe found no streams and no meaningful format
      // (handles corrupt/empty files that ffprobe exits 0 for)
      if (streams.length === 0 && !format.duration) {
        reject(new AudioMuxerError(
          `Cannot probe file: ${filePath} does not exist or is unreadable.`,
          code,
          stdout,
        ));
        return;
      }

      const videoStream = streams.find((s) => s.codec_type === 'video');
      const audioStream = streams.find((s) => s.codec_type === 'audio');

      const durationStr = format.duration as string | undefined;
      const durationSeconds = durationStr ? parseFloat(durationStr) : 0;

      const result: MediaProbeResult = {
        durationSeconds,
        formatName: (format.format_name as string) ?? '',
        hasVideo: !!videoStream,
        hasAudio: !!audioStream,
      };

      if (audioStream) {
        result.audioCodec = audioStream.codec_name as string;
        const sampleRate = audioStream.sample_rate as string | undefined;
        if (sampleRate) {
          result.audioSampleRate = parseInt(sampleRate, 10);
        }
      }

      resolve(result);
    });
  });
}

// ---------------------------------------------------------------------------
// muxAudio
// ---------------------------------------------------------------------------

/**
 * Determines if an audio codec should be stream-copied or re-encoded.
 * Only MP3 can be stream-copied (and only when volume is 1.0).
 */
function isStreamCopyableAudio(audioCodec: string): boolean {
  return audioCodec.toLowerCase().includes('mp3');
}

/**
 * Determines if an audio codec is PCM (WAV).
 */
function isPcmAudio(audioCodec: string): boolean {
  return audioCodec.toLowerCase().includes('pcm');
}

/**
 * Muxes a video-only MP4 with an audio file to produce the final MP4.
 *
 * This is a stateless function (not a class) because muxing is a single
 * atomic FFmpeg invocation.
 */
export async function muxAudio(config: AudioMuxerConfig): Promise<AudioMuxerResult> {
  const startTime = Date.now();

  const {
    videoPath,
    audioPath,
    outputPath,
    durationStrategy = 'match_audio',
    toleranceMs = 100,
    volume = 1.0,
    audioBitrate = '192k',
    ffmpegPath: configFfmpegPath,
  } = config;

  // ---------------------------------------------------------------------------
  // Synchronous validation (before any async work)
  // ---------------------------------------------------------------------------

  // Volume validation (D-10)
  if (volume < 0.0 || volume > 5.0) {
    throw new AudioMuxerError(
      `Volume must be between 0.0 and 5.0, got ${volume}`,
      null,
      '',
    );
  }

  // Output path collision detection (D-13)
  const resolvedOutput = path.resolve(outputPath);
  const resolvedVideo = path.resolve(videoPath);
  const resolvedAudio = path.resolve(audioPath);

  if (resolvedOutput === resolvedVideo) {
    throw new AudioMuxerError(
      `Output path must differ from input paths: ${outputPath} collides with ${videoPath}`,
      null,
      '',
    );
  }

  if (resolvedOutput === resolvedAudio) {
    throw new AudioMuxerError(
      `Output path must differ from input paths: ${outputPath} collides with ${audioPath}`,
      null,
      '',
    );
  }

  // ---------------------------------------------------------------------------
  // Resolve FFmpeg binary
  // ---------------------------------------------------------------------------

  let ffmpegBin: string;
  try {
    ffmpegBin = configFfmpegPath
      ? (await resolveFFmpegPath(configFfmpegPath), configFfmpegPath)
      : await resolveFFmpegPath();
  } catch (err) {
    if (err instanceof AudioMuxerError) throw err;
    throw new AudioMuxerError(
      `Failed to resolve FFmpeg binary: ${(err as Error).message}`,
      null,
      '',
    );
  }

  // ---------------------------------------------------------------------------
  // Pre-mux validation via ffprobe (D-07)
  // ---------------------------------------------------------------------------

  let videoProbe: MediaProbeResult;
  let audioProbe: MediaProbeResult;

  try {
    videoProbe = await probeMedia(videoPath, configFfmpegPath);
  } catch (err) {
    if (err instanceof AudioMuxerError) throw err;
    throw new AudioMuxerError(
      `Cannot probe video file: ${videoPath}`,
      null,
      '',
    );
  }

  try {
    audioProbe = await probeMedia(audioPath, configFfmpegPath);
  } catch (err) {
    if (err instanceof AudioMuxerError) throw err;
    throw new AudioMuxerError(
      `Cannot probe audio file: ${audioPath}`,
      null,
      '',
    );
  }

  // Validate streams
  if (!videoProbe.hasVideo) {
    throw new AudioMuxerError(
      `Video file has no video stream: ${videoPath}`,
      null,
      '',
    );
  }

  if (!audioProbe.hasAudio) {
    throw new AudioMuxerError(
      `Audio file has no audio stream: ${audioPath}`,
      null,
      '',
    );
  }

  // ---------------------------------------------------------------------------
  // Duration strategy logic (D-05)
  // ---------------------------------------------------------------------------

  const videoDuration = videoProbe.durationSeconds;
  const audioDuration = audioProbe.durationSeconds;
  const deltaMs = Math.abs(videoDuration - audioDuration) * 1000;

  // 'error' strategy: reject if durations differ
  if (durationStrategy === 'error') {
    if (deltaMs > toleranceMs) {
      throw new AudioMuxerError(
        `Duration mismatch: video is ${videoDuration.toFixed(3)}s, audio is ${audioDuration.toFixed(3)}s (delta ${deltaMs.toFixed(0)}ms exceeds tolerance of ${toleranceMs}ms)`,
        null,
        '',
      );
    }
  }

  // Determine codec actions and build FFmpeg args
  let videoCodecAction: 'copy' | 'reencode' = 'copy';
  let audioCodecAction: 'copy' | 'encode';

  // Audio codec decision (D-04)
  const audioCodec = audioProbe.audioCodec ?? '';
  const canStreamCopyAudio = isStreamCopyableAudio(audioCodec) && volume === 1.0;
  audioCodecAction = canStreamCopyAudio ? 'copy' : 'encode';

  // Build FFmpeg argument array (D-06)
  const args: string[] = [];

  // Always: overwrite without prompting
  args.push('-y');

  // Input 0: video-only MP4
  args.push('-i', videoPath);

  // Input 1: audio file
  args.push('-i', audioPath);

  // Video filter (tpad) — determined by duration strategy
  let needsTpad = false;
  let tpadDuration = 0;

  if (durationStrategy === 'match_audio' && videoDuration < audioDuration && deltaMs > DURATION_EQUAL_THRESHOLD_MS) {
    needsTpad = true;
    tpadDuration = audioDuration - videoDuration;
    videoCodecAction = 'reencode';
  }

  // Video codec flags (D-03)
  if (videoCodecAction === 'reencode') {
    args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18');
  } else {
    args.push('-c:v', 'copy');
  }

  // Audio codec flags (D-04)
  if (audioCodecAction === 'copy') {
    args.push('-c:a', 'copy');
  } else {
    args.push('-c:a', 'aac', '-b:a', audioBitrate);
  }

  // Video filter for tpad (must come before -map)
  if (needsTpad) {
    args.push('-vf', `tpad=stop_mode=clone:stop_duration=${tpadDuration}`);
  }

  // Audio filter for volume (if not 1.0)
  if (volume !== 1.0) {
    args.push('-filter:a', `volume=${volume}`);
  }

  // Explicit stream mapping (D-11)
  args.push('-map', '0:v:0');
  args.push('-map', '1:a:0');

  // Duration flags (D-05)
  if (durationStrategy === 'match_shortest') {
    args.push('-shortest');
  } else if (durationStrategy === 'match_audio') {
    if (!needsTpad && videoDuration > audioDuration && deltaMs > DURATION_EQUAL_THRESHOLD_MS) {
      // Video longer than audio: truncate to audio duration
      args.push('-t', String(audioDuration));
    }
  } else if (durationStrategy === 'match_video') {
    if (audioDuration > videoDuration) {
      // Audio longer than video: truncate to video duration
      args.push('-t', String(videoDuration));
    }
  }

  // Always: faststart for web progressive playback (D-09)
  args.push('-movflags', '+faststart');

  // Output path
  args.push(resolvedOutput);

  // ---------------------------------------------------------------------------
  // Spawn FFmpeg (AC-19: spawn with array args, no shell)
  // ---------------------------------------------------------------------------

  const result = await new Promise<{ exitCode: number | null; ffmpegLog: string }>((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, {
      stdio: ['ignore', 'ignore', 'pipe'],
    });

    const stderrChunks: Buffer[] = [];
    let stderrSize = 0;

    proc.stderr!.on('data', (chunk: Buffer) => {
      stderrChunks.push(chunk);
      stderrSize += chunk.length;

      // Cap at 1MB
      while (stderrSize > STDERR_MAX_BYTES && stderrChunks.length > 1) {
        const removed = stderrChunks.shift()!;
        stderrSize -= removed.length;
      }
    });

    proc.on('error', (err) => {
      reject(new AudioMuxerError(
        `Failed to spawn FFmpeg: ${err.message}`,
        null,
        '',
      ));
    });

    proc.on('close', (code) => {
      const ffmpegLog = Buffer.concat(stderrChunks).toString('utf-8');
      resolve({ exitCode: code, ffmpegLog });
    });
  });

  if (result.exitCode !== 0) {
    throw new AudioMuxerError(
      `FFmpeg muxing failed with exit code ${result.exitCode}`,
      result.exitCode,
      result.ffmpegLog,
    );
  }

  // ---------------------------------------------------------------------------
  // Post-mux validation (D-07)
  // ---------------------------------------------------------------------------

  const outputProbe = await probeMedia(resolvedOutput, configFfmpegPath);
  const endTime = Date.now();

  return {
    outputPath: resolvedOutput,
    durationSeconds: outputProbe.durationSeconds,
    videoCodecAction,
    audioCodecAction,
    durationMs: endTime - startTime,
    ffmpegLog: result.ffmpegLog,
  };
}
