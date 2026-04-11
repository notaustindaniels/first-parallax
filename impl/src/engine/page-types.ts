// src/engine/page-types.ts
// OBJ-010 — Node-side TypeScript types for data crossing the Node/browser boundary.
// These types live on the Node side only — the browser receives plain objects
// via page.evaluate(). Limited to types OBJ-010 owns: initialization config,
// renderer info, and per-frame camera state. Geometry serialization types
// are deferred to OBJ-011.

import type { Vec3 } from '../spatial/types.js';

/**
 * Configuration sent to the page's init() function.
 * Serializable as JSON — no functions, no class instances.
 */
export interface PageInitConfig {
  /** Canvas width in pixels. Rounded to nearest integer if non-integer. Must be > 0 after rounding. */
  width: number;
  /** Canvas height in pixels. Rounded to nearest integer if non-integer. Must be > 0 after rounding. */
  height: number;
  /**
   * Background clear color as CSS hex string (e.g., '#000000').
   * Applied via renderer.setClearColor(). scene.background is NOT set.
   * Default: '#000000'.
   */
  clearColor?: string;
  /** Background clear alpha (0-1). Default: 1. */
  clearAlpha?: number;
  /** Initial camera FOV in degrees. Default: 50 (from OBJ-003 DEFAULT_CAMERA). */
  fov?: number;
  /** Camera near plane. Default: 0.1 (from OBJ-003 DEFAULT_CAMERA). */
  near?: number;
  /** Camera far plane. Default: 100 (from OBJ-003 DEFAULT_CAMERA). */
  far?: number;
  /** Initial camera position [x, y, z]. Default: [0, 0, 5] (from OBJ-003 DEFAULT_CAMERA). */
  cameraPosition?: Vec3;
  /** Initial camera lookAt target [x, y, z]. Default: [0, 0, 0] (from OBJ-003 DEFAULT_CAMERA). */
  cameraLookAt?: Vec3;
  /**
   * Whether to enable antialiasing on the WebGL context.
   * Default: false. Antialiasing produces implementation-defined results
   * across GPU hardware and SwiftShader, violating C-05 (deterministic output).
   */
  antialias?: boolean;
  /**
   * Whether to request a WebGL context with preserveDrawingBuffer.
   * Required for canvas.toDataURL() capture method.
   * Default: true (required for frame capture).
   */
  preserveDrawingBuffer?: boolean;
}

/**
 * Diagnostic info returned by the page's getRendererInfo() function.
 */
export interface RendererInfo {
  /** True if init() succeeded. */
  initialized: boolean;
  /** Canvas dimensions [width, height] in pixels. */
  canvasSize: [number, number];
  /** WebGL version string (e.g., 'WebGL 2.0 (OpenGL ES 3.0 Chromium)'). */
  webglVersion: string;
  /** GPU vendor string from WEBGL_debug_renderer_info, or 'unknown'. */
  vendor: string;
  /** GPU renderer string (e.g., 'SwiftShader', 'ANGLE (...)'), or 'unknown'. */
  gpuRenderer: string;
  /** Max texture size supported by the WebGL context. */
  maxTextureSize: number;
  /** Whether antialiasing is enabled. */
  antialias: boolean;
}

/**
 * Partial camera state for the page's renderFrame() function.
 * Sent per-frame by the orchestrator (via OBJ-011 message protocol).
 */
export interface FrameCameraState {
  position?: Vec3;
  lookAt?: Vec3;
  fov?: number;
}
