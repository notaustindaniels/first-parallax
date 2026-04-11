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
export type WebGLValidationErrorCode = 'NO_WEBGL' | 'CONTEXT_LOST' | 'VIEWPORT_TOO_SMALL';
/**
 * Error thrown when WebGL validation fails after launch.
 */
export declare class WebGLValidationError extends Error {
    readonly code: WebGLValidationErrorCode;
    readonly rendererInfo?: WebGLRendererInfo;
    constructor(code: WebGLValidationErrorCode, message: string, rendererInfo?: WebGLRendererInfo);
}
/**
 * Supplementary baseline args that OBJ-009 does NOT add.
 * These prevent Chromium from throttling background pages,
 * which is critical for C-03 (deterministic virtualized timing).
 */
export declare const EXTRA_BASELINE_ARGS: readonly string[];
/**
 * Supplementary software-rendering args that OBJ-009 does NOT add.
 * OBJ-009 already adds --disable-gpu when gpu:false.
 */
export declare const EXTRA_SOFTWARE_ARGS: readonly string[];
/**
 * Supplementary hardware-rendering args for GPU optimization.
 */
export declare const EXTRA_HARDWARE_ARGS: readonly string[];
/**
 * Detect whether a renderer string indicates software rendering.
 */
export declare function isSoftwareRendererString(renderer: string | null): boolean;
/**
 * Resolve the supplementary Chromium args and bridge config
 * for a given GPU mode. Pure function — no I/O.
 */
export declare function resolveRenderingConfig(mode: GpuMode): ResolvedRenderingConfig;
/**
 * Probe the WebGL rendering backend of a launched PuppeteerBridge.
 *
 * Creates a temporary <canvas> in the page, obtains a WebGL context
 * (tries WebGL2 first, falls back to WebGL1), queries debug info,
 * then removes the canvas.
 */
export declare function probeWebGLRenderer(bridge: PuppeteerBridge): Promise<WebGLRendererInfo>;
/**
 * Validate that the WebGL backend meets depthkit's minimum
 * requirements for a given viewport size.
 */
export declare function validateWebGLCapabilities(info: WebGLRendererInfo, viewportWidth: number, viewportHeight: number): void;
//# sourceMappingURL=rendering-config.d.ts.map