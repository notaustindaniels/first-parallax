/**
 * Library API for depthkit — render() and renderFile() functions.
 *
 * OBJ-047: High-level programmatic interface that wraps the Orchestrator
 * (OBJ-035) with ergonomic APIs, registry auto-initialization, event hooks,
 * and resolution/fps overrides.
 *
 * @module
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';

import {
  Orchestrator,
  OrchestratorError,
} from './engine/orchestrator.js';
import type {
  OrchestratorConfig,
  OrchestratorResult,
  RenderProgress,
} from './engine/orchestrator.js';
import type { H264Preset } from './engine/ffmpeg-encoder.js';
import type { CaptureStrategy } from './engine/frame-capture.js';
import type { Manifest, Scene } from './manifest/schema.js';
import { initRegistries } from './registry.js';
import type { RegistryBundle } from './registry.js';

// ────────────────────────────────────────────
// Module-level registry cache (D2)
// ────────────────────────────────────────────

let cachedRegistries: RegistryBundle | null = null;

function getRegistries(): RegistryBundle {
  if (!cachedRegistries) {
    cachedRegistries = initRegistries();
  }
  return cachedRegistries;
}

// ────────────────────────────────────────────
// Configuration Types
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Internal helpers
// ────────────────────────────────────────────

/**
 * Validate render overrides per D4.
 * Throws OrchestratorError with MANIFEST_INVALID if invalid.
 */
function validateOverrides(overrides: RenderOverrides): void {
  if (overrides.width !== undefined) {
    if (!Number.isInteger(overrides.width) || overrides.width <= 0 || overrides.width % 2 !== 0) {
      throw new OrchestratorError(
        'MANIFEST_INVALID',
        `Override width must be a positive even integer, got ${overrides.width}`,
      );
    }
  }
  if (overrides.height !== undefined) {
    if (!Number.isInteger(overrides.height) || overrides.height <= 0 || overrides.height % 2 !== 0) {
      throw new OrchestratorError(
        'MANIFEST_INVALID',
        `Override height must be a positive even integer, got ${overrides.height}`,
      );
    }
  }
  if (overrides.fps !== undefined) {
    if (!Number.isInteger(overrides.fps) || overrides.fps < 1 || overrides.fps > 120) {
      throw new OrchestratorError(
        'MANIFEST_INVALID',
        `Override fps must be an integer between 1 and 120, got ${overrides.fps}`,
      );
    }
  }
}

/**
 * Deep-clone and apply overrides to manifest (D4).
 * Returns a new manifest object; the original is never mutated.
 */
function applyOverrides(manifest: unknown, overrides: RenderOverrides): unknown {
  // Deep clone
  const cloned = JSON.parse(JSON.stringify(manifest));
  if (cloned && typeof cloned === 'object' && 'composition' in cloned) {
    const comp = (cloned as Record<string, unknown>).composition;
    if (comp && typeof comp === 'object') {
      const c = comp as Record<string, unknown>;
      if (overrides.width !== undefined) c.width = overrides.width;
      if (overrides.height !== undefined) c.height = overrides.height;
      if (overrides.fps !== undefined) c.fps = overrides.fps;
    }
  }
  return cloned;
}

/**
 * Parse manifest input per D6.
 * - If string: JSON.parse with file-path hint on failure
 * - Otherwise: pass through as-is
 */
function parseManifestInput(manifest: unknown): unknown {
  if (typeof manifest === 'string') {
    try {
      return JSON.parse(manifest);
    } catch (err) {
      const trimmed = manifest.trim();
      const isJsonLike = trimmed.startsWith('{') || trimmed.startsWith('[');
      let message = `Failed to parse manifest JSON string: ${(err as Error).message}`;
      if (!isJsonLike) {
        message += ' Did you mean to use renderFile()?';
      }
      throw new OrchestratorError(
        'MANIFEST_INVALID',
        message,
        { cause: err instanceof Error ? err : undefined },
      );
    }
  }
  return manifest;
}

/**
 * Build SceneEvent map from validated manifest scenes.
 */
function buildSceneEventMap(scenes: Scene[]): Map<string, SceneEvent> {
  const sorted = [...scenes].sort((a, b) => a.start_time - b.start_time);
  const map = new Map<string, SceneEvent>();
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    map.set(s.id, {
      sceneId: s.id,
      sceneIndex: i,
      totalScenes: sorted.length,
      geometry: s.geometry,
      camera: s.camera,
      startTime: s.start_time,
      duration: s.duration,
    });
  }
  return map;
}

/**
 * Map OrchestratorResult to RenderResult.
 */
function toRenderResult(orchResult: OrchestratorResult, fps: number): RenderResult {
  return {
    outputPath: orchResult.outputPath,
    totalFrames: orchResult.totalFrames,
    durationSeconds: orchResult.videoDurationSeconds,
    totalDurationMs: orchResult.totalDurationMs,
    renderDurationMs: orchResult.renderDurationMs,
    averageFrameMs: orchResult.averageFrameMs,
    warnings: orchResult.warnings.map((w) => w.message),
    hasAudio: orchResult.audioResult !== null,
    raw: orchResult,
  };
}

// ────────────────────────────────────────────
// Primary Functions
// ────────────────────────────────────────────

/**
 * Render a depthkit manifest to an MP4 video file.
 *
 * This is the primary programmatic entry point.
 */
export async function render(options: RenderOptions): Promise<RenderResult> {
  const {
    outputPath,
    assetsDir,
    overrides,
    hooks,
    gpu,
    encodingPreset,
    crf,
    captureStrategy,
    ffmpegPath,
    chromiumPath,
    debug,
    skipValidation,
  } = options;

  // 1. Parse manifest input (D6)
  let manifestInput = parseManifestInput(options.manifest);

  // 2. Validate overrides (D4)
  if (overrides && Object.keys(overrides).length > 0) {
    validateOverrides(overrides);
    manifestInput = applyOverrides(manifestInput, overrides);
  }

  // 3. Auto-initialize registries (D2)
  const registries = getRegistries();

  // 4. Determine if we need onProgress wiring (D3)
  const needsFrameTracking = !!(
    hooks?.onFrameRendered ||
    hooks?.onSceneStart ||
    hooks?.onSceneEnd
  );

  // 5. Scene event tracking state
  const trackingState = {
    previousActiveSceneIds: [] as string[],
    sceneEventMap: null as Map<string, SceneEvent> | null,
  };

  // 6. Build onProgress callback if needed
  let onProgress: ((progress: RenderProgress) => boolean | void) | undefined;

  if (needsFrameTracking) {
    onProgress = (progress: RenderProgress): boolean | void => {
      // Lazy-build scene event map from the manifest
      // (We rely on the orchestrator having validated the manifest by now)
      if (trackingState.sceneEventMap === null && manifestInput && typeof manifestInput === 'object' && 'scenes' in manifestInput) {
        const m = manifestInput as { scenes: Scene[] };
        trackingState.sceneEventMap = buildSceneEventMap(m.scenes);
      }

      const currentIds = progress.activeSceneIds;
      const eventMap = trackingState.sceneEventMap;

      // Detect scene ends first (so onSceneEnd fires before onSceneStart
      // for the next scene on the same frame — natural lifecycle ordering)
      if (hooks?.onSceneEnd && eventMap) {
        for (const id of trackingState.previousActiveSceneIds) {
          if (!currentIds.includes(id)) {
            const event = eventMap.get(id);
            if (event) {
              hooks.onSceneEnd(event);
            }
          }
        }
      }

      // Detect scene starts
      if (hooks?.onSceneStart && eventMap) {
        for (const id of currentIds) {
          if (!trackingState.previousActiveSceneIds.includes(id)) {
            const event = eventMap.get(id);
            if (event) {
              hooks.onSceneStart(event);
            }
          }
        }
      }

      // Update previous state (D3 step 3f)
      trackingState.previousActiveSceneIds = [...currentIds];

      // Invoke onFrameRendered (D3 step 3e)
      if (hooks?.onFrameRendered) {
        const frameEvent: FrameEvent = {
          frame: progress.frame,
          totalFrames: progress.totalFrames,
          ratio: progress.ratio,
          percent: progress.ratio * 100,
          elapsedMs: progress.elapsedMs,
          estimatedRemainingMs: progress.estimatedRemainingMs,
          throughputFps: progress.throughputFps,
          activeSceneIds: progress.activeSceneIds,
        };
        return hooks.onFrameRendered(frameEvent);
      }
    };
  }

  // 7. Construct and run orchestrator
  const config: OrchestratorConfig = {
    manifest: manifestInput,
    registry: registries.manifestRegistry,
    geometryRegistry: registries.geometryRegistry,
    cameraRegistry: registries.cameraRegistry,
    outputPath: path.resolve(outputPath),
    assetsDir,
    captureStrategy,
    encodingPreset,
    crf,
    gpu,
    ffmpegPath,
    chromiumPath,
    skipValidation,
    debug,
    onProgress,
  };

  const orchestrator = new Orchestrator(config);

  let orchResult: OrchestratorResult;
  try {
    orchResult = await orchestrator.render();
  } catch (err) {
    // Fire onError hook (D7)
    if (hooks?.onError) {
      try {
        hooks.onError(err instanceof Error ? err : new Error(String(err)));
      } catch (hookErr) {
        console.error('hooks.onError threw:', hookErr);
      }
    }
    throw err;
  }

  // After render loop: fire onSceneEnd for any scenes still active (D3 step 4)
  if (hooks?.onSceneEnd && trackingState.sceneEventMap) {
    const finalMap = trackingState.sceneEventMap;
    for (const id of trackingState.previousActiveSceneIds) {
      const event = finalMap.get(id);
      if (event) {
        hooks.onSceneEnd(event);
      }
    }
  }

  // Determine fps from the manifest or overrides
  let fps = 30; // default
  if (manifestInput && typeof manifestInput === 'object' && 'composition' in manifestInput) {
    const comp = (manifestInput as Record<string, unknown>).composition;
    if (comp && typeof comp === 'object' && 'fps' in comp) {
      fps = (comp as Record<string, number>).fps;
    }
  }

  const result = toRenderResult(orchResult, fps);

  // Fire onComplete hook (D7)
  if (hooks?.onComplete) {
    try {
      hooks.onComplete(result);
    } catch (hookErr) {
      console.error('hooks.onComplete threw:', hookErr);
    }
  }

  return result;
}

/**
 * Render a manifest from a JSON file path.
 *
 * Convenience wrapper: reads and parses the file, then delegates to render().
 *
 * If `options.assetsDir` is not provided, it defaults to
 * `path.dirname(manifestPath)`.
 */
export async function renderFile(
  manifestPath: string,
  options: Omit<RenderOptions, 'manifest'>,
): Promise<RenderResult> {
  let content: string;
  try {
    content = await fs.readFile(manifestPath, 'utf-8');
  } catch (err) {
    throw new OrchestratorError(
      'MANIFEST_INVALID',
      `Failed to read manifest file: ${manifestPath}: ${(err as Error).message}`,
      { cause: err instanceof Error ? err : undefined },
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    throw new OrchestratorError(
      'MANIFEST_INVALID',
      `Failed to parse manifest JSON from file ${manifestPath}: ${(err as Error).message}`,
      { cause: err instanceof Error ? err : undefined },
    );
  }

  // Default assetsDir to manifest file's parent directory
  const resolvedOptions: RenderOptions = {
    ...options,
    manifest: parsed,
    assetsDir: options.assetsDir ?? path.dirname(path.resolve(manifestPath)),
  };

  return render(resolvedOptions);
}
