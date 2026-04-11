/**
 * OBJ-049 — Software Rendering Configuration
 *
 * Resolves supplementary Chromium launch arguments for software or
 * hardware-accelerated WebGL rendering, probes the active WebGL backend
 * after launch, and validates that the backend meets depthkit's minimum
 * requirements. Enforces C-11 (engine must render correctly with software
 * WebGL / SwiftShader, without GPU passthrough) while providing an opt-in
 * path to GPU acceleration when available.
 *
 * This module does NOT own the Puppeteer lifecycle — it produces
 * configuration that PuppeteerBridge (OBJ-009) consumes via its existing
 * `gpu` and `extraArgs` config, and provides post-launch validation.
 */

import type { PuppeteerBridge } from './puppeteer-bridge.js';

// ────────────────────────────────────────────
// Types
// ────────────────────────────────────────────

/**
 * GPU rendering mode for the engine.
 *
 * - 'software': Force software rendering via SwiftShader/ANGLE.
 * - 'hardware': Request hardware GPU acceleration.
 * - 'auto': Launch with hardware flags, probe WebGL. If the probe
 *   detects a software renderer, log the result and continue.
 */
export type GpuMode = 'software' | 'hardware' | 'auto';

/**
 * Information about the active WebGL rendering backend,
 * obtained by probing the launched browser's WebGL context.
 */
export interface WebGLRendererInfo {
  /** The WebGL renderer string from WEBGL_debug_renderer_info.
   *  e.g., "Google SwiftShader", "ANGLE (NVIDIA GeForce RTX 3080 ...)"
   *  null if the extension is unavailable. */
  renderer: string | null;

  /** The WebGL vendor string from WEBGL_debug_renderer_info.
   *  e.g., "Google Inc. (Google)", "Google Inc. (NVIDIA)"
   *  null if the extension is unavailable. */
  vendor: string | null;

  /** WebGL version string from gl.getParameter(gl.VERSION).
   *  e.g., "WebGL 2.0 (OpenGL ES 3.0 SwiftShader 5.0.0)" */
  version: string;

  /** Whether the renderer appears to be software-based.
   *  Detected by checking if the renderer string contains
   *  "SwiftShader", "llvmpipe", or "softpipe" (case-insensitive). */
  isSoftwareRenderer: boolean;

  /** Maximum texture size supported (gl.MAX_TEXTURE_SIZE). */
  maxTextureSize: number;

  /** Maximum viewport dimensions (gl.MAX_VIEWPORT_DIMS). */
  maxViewportDims: [number, number];
}

/**
 * Result of resolving the GPU mode.
 */
export interface ResolvedRenderingConfig {
  /** The resolved GPU mode. For 'auto', this is 'hardware'. */
  resolvedMode: 'software' | 'hardware';

  /** The requested GPU mode (what the caller asked for). */
  requestedMode: GpuMode;

  /** The value to pass to PuppeteerBridge's `gpu` config option. */
  bridgeGpu: boolean;

  /** Supplementary Chromium args to pass to PuppeteerBridge's `extraArgs`. */
  extraArgs: string[];

  /** Whether GPU was detected as available. null until probed. */
  gpuDetected: boolean | null;
}

/**
 * Error codes for WebGL validation failures.
 */
export type WebGLValidationErrorCode =
  | 'NO_WEBGL'            // WebGL context could not be created
  | 'CONTEXT_LOST'        // WebGL context was created but is lost
  | 'VIEWPORT_TOO_SMALL'  // maxViewportDims < requested viewport size
  ;

/**
 * Error thrown when WebGL validation fails after launch.
 */
export class WebGLValidationError extends Error {
  readonly code: WebGLValidationErrorCode;
  readonly rendererInfo?: WebGLRendererInfo;

  constructor(
    code: WebGLValidationErrorCode,
    message: string,
    rendererInfo?: WebGLRendererInfo
  ) {
    super(message);
    this.code = code;
    this.rendererInfo = rendererInfo;
    this.name = 'WebGLValidationError';
    // Fix prototype chain for instanceof checks
    Object.setPrototypeOf(this, WebGLValidationError.prototype);
  }
}

// ────────────────────────────────────────────
// Arg Constants
// ────────────────────────────────────────────

/**
 * Supplementary baseline args that OBJ-009 does NOT add.
 * These prevent Chromium from throttling background pages,
 * which is critical for C-03 (deterministic virtualized timing).
 */
export const EXTRA_BASELINE_ARGS: readonly string[] = Object.freeze([
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
] as const);

/**
 * Supplementary software-rendering args that OBJ-009 does NOT add.
 * OBJ-009 already adds --disable-gpu when gpu:false.
 */
export const EXTRA_SOFTWARE_ARGS: readonly string[] = Object.freeze([
  '--use-gl=swiftshader',
  '--use-angle=swiftshader',
  '--disable-gpu-compositing',
] as const);

/**
 * Supplementary hardware-rendering args for GPU optimization.
 */
export const EXTRA_HARDWARE_ARGS: readonly string[] = Object.freeze([
  '--enable-gpu-rasterization',
  '--enable-zero-copy',
  '--ignore-gpu-blocklist',
] as const);

// ────────────────────────────────────────────
// Software Renderer Detection
// ────────────────────────────────────────────

/** Software renderer keywords (case-insensitive). */
const SOFTWARE_RENDERER_KEYWORDS = ['swiftshader', 'llvmpipe', 'softpipe'];

/**
 * Detect whether a renderer string indicates software rendering.
 */
export function isSoftwareRendererString(renderer: string | null): boolean {
  if (!renderer) return false;
  const lower = renderer.toLowerCase();
  return SOFTWARE_RENDERER_KEYWORDS.some(kw => lower.includes(kw));
}

// ────────────────────────────────────────────
// resolveRenderingConfig
// ────────────────────────────────────────────

/**
 * Resolve the supplementary Chromium args and bridge config
 * for a given GPU mode. Pure function — no I/O.
 */
export function resolveRenderingConfig(mode: GpuMode): ResolvedRenderingConfig {
  const isSoftware = mode === 'software';

  const resolvedMode: 'software' | 'hardware' = isSoftware ? 'software' : 'hardware';
  const bridgeGpu = !isSoftware;

  // Build extraArgs: baseline + mode-specific, as new arrays each call
  const modeArgs = isSoftware ? EXTRA_SOFTWARE_ARGS : EXTRA_HARDWARE_ARGS;
  const extraArgs: string[] = [...EXTRA_BASELINE_ARGS, ...modeArgs];

  return {
    resolvedMode,
    requestedMode: mode,
    bridgeGpu,
    extraArgs,
    gpuDetected: null,
  };
}

// ────────────────────────────────────────────
// probeWebGLRenderer
// ────────────────────────────────────────────

/**
 * Probe the WebGL rendering backend of a launched PuppeteerBridge.
 *
 * Creates a temporary <canvas> in the page, obtains a WebGL context
 * (tries WebGL2 first, falls back to WebGL1), queries debug info,
 * then removes the canvas.
 */
export async function probeWebGLRenderer(
  bridge: PuppeteerBridge
): Promise<WebGLRendererInfo> {
  if (!bridge.isLaunched) {
    throw new Error('PuppeteerBridge is not launched. Call bridge.launch() first.');
  }

  const rawInfo = await bridge.evaluate(() => {
    // Create temporary canvas
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    canvas.id = '__depthkit_probe_canvas__';
    document.body.appendChild(canvas);

    try {
      // Try WebGL2 first, fall back to WebGL1
      const gl = (
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')
      ) as WebGLRenderingContext | null;

      if (!gl) {
        return { error: 'NO_WEBGL' } as const;
      }

      // Get debug info
      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = debugExt
        ? gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) as string
        : null;
      const vendor = debugExt
        ? gl.getParameter(debugExt.UNMASKED_VENDOR_WEBGL) as string
        : null;

      const version = gl.getParameter(gl.VERSION) as string;
      const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      const maxViewportDimsRaw = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
      const maxViewportDims: [number, number] = [
        maxViewportDimsRaw[0],
        maxViewportDimsRaw[1],
      ];

      return {
        renderer,
        vendor,
        version,
        maxTextureSize,
        maxViewportDims,
      };
    } finally {
      // Always remove the temporary canvas
      canvas.remove();
    }
  });

  // Handle error case
  if ('error' in rawInfo && rawInfo.error === 'NO_WEBGL') {
    throw new WebGLValidationError(
      'NO_WEBGL',
      'WebGL context could not be created in the browser page.'
    );
  }

  const info = rawInfo as {
    renderer: string | null;
    vendor: string | null;
    version: string;
    maxTextureSize: number;
    maxViewportDims: [number, number];
  };

  return {
    renderer: info.renderer,
    vendor: info.vendor,
    version: info.version,
    isSoftwareRenderer: isSoftwareRendererString(info.renderer),
    maxTextureSize: info.maxTextureSize,
    maxViewportDims: info.maxViewportDims,
  };
}

// ────────────────────────────────────────────
// validateWebGLCapabilities
// ────────────────────────────────────────────

/**
 * Validate that the WebGL backend meets depthkit's minimum
 * requirements for a given viewport size.
 */
export function validateWebGLCapabilities(
  info: WebGLRendererInfo,
  viewportWidth: number,
  viewportHeight: number
): void {
  const [maxW, maxH] = info.maxViewportDims;

  if (viewportWidth > maxW || viewportHeight > maxH) {
    throw new WebGLValidationError(
      'VIEWPORT_TOO_SMALL',
      `Requested viewport ${viewportWidth}x${viewportHeight} exceeds WebGL ` +
      `maxViewportDims ${maxW}x${maxH}.`,
      info
    );
  }
}
