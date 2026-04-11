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
export declare class AudioMuxerError extends Error {
    readonly exitCode: number | null;
    readonly ffmpegLog: string;
    constructor(message: string, exitCode: number | null, ffmpegLog: string);
}
/**
 * Threshold in milliseconds below which video and audio durations are
 * considered "equal" for the purposes of the `match_audio` strategy.
 */
export declare const DURATION_EQUAL_THRESHOLD_MS = 50;
/**
 * Resolves the ffprobe binary path. Tries in order:
 * 1. Explicit path (if provided via ffprobePath parameter)
 * 2. FFPROBE_PATH environment variable
 * 3. ffprobe-static package
 * 4. Co-located with the resolved FFmpeg binary (same directory)
 * 5. 'ffprobe' on system PATH
 */
export declare function resolveFFprobePath(ffmpegPath?: string, ffprobePath?: string): Promise<string>;
/**
 * Probes a media file using ffprobe, returning duration and stream info.
 */
export declare function probeMedia(filePath: string, ffmpegPath?: string): Promise<MediaProbeResult>;
/**
 * Muxes a video-only MP4 with an audio file to produce the final MP4.
 *
 * This is a stateless function (not a class) because muxing is a single
 * atomic FFmpeg invocation.
 */
export declare function muxAudio(config: AudioMuxerConfig): Promise<AudioMuxerResult>;
//# sourceMappingURL=audio-muxer.d.ts.map