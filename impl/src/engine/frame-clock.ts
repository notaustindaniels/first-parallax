/**
 * OBJ-009 — Virtualized clock: frame-to-timestamp mapping.
 *
 * Pure, immutable utility for deterministic frame-to-timestamp mapping.
 * No I/O, no scene awareness, no side effects.
 *
 * The clock defines the global temporal coordinate system for a composition.
 * It does NOT compute per-scene normalized time — that is OBJ-036's
 * responsibility using the clock's frame/timestamp outputs as inputs.
 */

/**
 * Configuration for creating a FrameClock.
 */
export interface FrameClockConfig {
  /** Frames per second. Must be a positive finite number. */
  fps: number;
  /** Total number of frames in the composition. Must be a positive integer. */
  totalFrames: number;
}

/**
 * Information about a single frame tick.
 * Yielded by FrameClock.frames() iterator.
 */
export interface FrameTick {
  /** Zero-indexed frame number: 0 to totalFrames - 1 */
  frame: number;
  /** Absolute timestamp in seconds: frame / fps */
  timestamp: number;
  /** Whether this is the first frame (frame === 0) */
  isFirst: boolean;
  /** Whether this is the last frame (frame === totalFrames - 1) */
  isLast: boolean;
}

/**
 * Pure, immutable utility for deterministic frame-to-timestamp mapping.
 * No I/O, no scene awareness, no side effects.
 */
export class FrameClock {
  /** Frames per second. */
  readonly fps: number;
  /** Total number of frames in the composition. */
  readonly totalFrames: number;
  /** Total duration in seconds: totalFrames / fps */
  readonly duration: number;
  /** Duration of a single frame in seconds: 1 / fps */
  readonly frameDuration: number;

  constructor(config: FrameClockConfig) {
    const { fps, totalFrames } = config;

    // Validate fps
    if (typeof fps !== 'number' || !Number.isFinite(fps) || fps <= 0) {
      throw new RangeError(
        `fps must be a positive finite number, got ${fps}`
      );
    }

    // Validate totalFrames
    if (
      typeof totalFrames !== 'number' ||
      !Number.isFinite(totalFrames) ||
      totalFrames <= 0 ||
      !Number.isInteger(totalFrames)
    ) {
      throw new RangeError(
        `totalFrames must be a positive integer, got ${totalFrames}`
      );
    }

    this.fps = fps;
    this.totalFrames = totalFrames;
    this.duration = totalFrames / fps;
    this.frameDuration = 1 / fps;

    // Freeze to enforce immutability at runtime
    Object.freeze(this);
  }

  /**
   * Convert a frame number to an absolute timestamp in seconds.
   * @param frame — Zero-indexed frame number.
   * @returns timestamp in seconds (frame / fps).
   * @throws RangeError if frame < 0 or frame >= totalFrames or not an integer.
   */
  frameToTimestamp(frame: number): number {
    if (typeof frame !== 'number' || !Number.isFinite(frame) || !Number.isInteger(frame)) {
      throw new RangeError(
        `frame must be an integer, got ${frame}`
      );
    }
    if (frame < 0 || frame >= this.totalFrames) {
      throw new RangeError(
        `frame must be in range [0, ${this.totalFrames - 1}], got ${frame}`
      );
    }
    return frame / this.fps;
  }

  /**
   * Convert an absolute timestamp (seconds) to the nearest frame number.
   * Uses Math.round(), then clamps to [0, totalFrames - 1].
   * @param timestamp — Time in seconds.
   * @returns frame number (integer, clamped).
   * @throws RangeError if timestamp is negative or NaN.
   */
  timestampToFrame(timestamp: number): number {
    if (typeof timestamp !== 'number' || Number.isNaN(timestamp)) {
      throw new RangeError(
        `timestamp must be non-negative, got ${timestamp}`
      );
    }
    if (timestamp < 0) {
      throw new RangeError(
        `timestamp must be non-negative, got ${timestamp}`
      );
    }
    const raw = Math.round(timestamp * this.fps);
    return Math.min(Math.max(0, raw), this.totalFrames - 1);
  }

  /**
   * Generator that yields FrameTick objects for every frame from 0
   * to totalFrames - 1, in order.
   */
  *frames(): Generator<FrameTick, void, undefined> {
    for (let i = 0; i < this.totalFrames; i++) {
      yield {
        frame: i,
        timestamp: i / this.fps,
        isFirst: i === 0,
        isLast: i === this.totalFrames - 1,
      };
    }
  }

  /**
   * Static factory: create a FrameClock from a duration in seconds.
   * totalFrames = Math.ceil(durationSeconds * fps).
   */
  static fromDuration(fps: number, durationSeconds: number): FrameClock {
    if (typeof fps !== 'number' || !Number.isFinite(fps) || fps <= 0) {
      throw new RangeError(
        `fps must be a positive finite number, got ${fps}`
      );
    }
    if (
      typeof durationSeconds !== 'number' ||
      !Number.isFinite(durationSeconds) ||
      durationSeconds <= 0
    ) {
      throw new RangeError(
        `durationSeconds must be positive, got ${durationSeconds}`
      );
    }
    const totalFrames = Math.ceil(durationSeconds * fps);
    return new FrameClock({ fps, totalFrames });
  }
}
