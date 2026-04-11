// src/engine/protocol-types.ts
// OBJ-011 — All protocol data types crossing the Node.js/browser boundary.
// JSON-serializable — no functions, no class instances, no Three.js types.

import type { PageInitConfig, RendererInfo } from './page-types.js';
import type { FogConfig, LightConfig, AmbientLightConfig, DirectionalLightConfig } from '../scenes/geometries/types.js';
import type { HUDLayerConfig, HUDElement, HUDElementUpdate } from './hud-types.js';

// Re-export for protocol consumers
export type { PageInitConfig, RendererInfo, FogConfig, LightConfig, AmbientLightConfig, DirectionalLightConfig };
export type { HUDLayerConfig, HUDElement, HUDElementUpdate };

// ────────────────────────────────────────────
// Camera State
// ────────────────────────────────────────────

/**
 * Fully-specified camera state for a render pass.
 * All fields are required — the orchestrator always computes
 * the complete camera state per frame per pass. No optional
 * fields, no carry-forward semantics.
 *
 * Distinct from OBJ-010's FrameCameraState (all-optional),
 * which is used by OBJ-010's lower-level renderFrame() method.
 * This type is used exclusively in the OBJ-011 render protocol.
 */
export interface RequiredCameraState {
  /** Camera position in world units [x, y, z]. */
  position: [number, number, number];
  /** Camera lookAt target in world units [x, y, z]. */
  lookAt: [number, number, number];
  /** Vertical field of view in degrees. */
  fov: number;
}

// ────────────────────────────────────────────
// Scene Setup
// ────────────────────────────────────────────

/**
 * Configuration for setting up a scene on the page.
 * Sent by the orchestrator when preparing a scene for rendering.
 */
export interface SceneSetupConfig {
  /**
   * Unique identifier for this scene instance.
   * Must be non-empty.
   */
  sceneId: string;

  /**
   * The plane slots to create as textured meshes.
   * Keys are slot names (from the geometry definition).
   * Values define spatial placement + texture source.
   */
  slots: Record<string, SlotSetup>;

  /**
   * Optional fog configuration for this scene.
   * null or omitted means no fog.
   */
  fog?: FogConfig | null;

  /**
   * Optional lighting configuration for this scene.
   * null or omitted means no lighting (backward-compatible unlit rendering).
   * Follows the same pattern as the existing fog?: FogConfig | null field.
   */
  lighting?: LightConfig | null;

  /**
   * Override material side for all meshes in this scene.
   * 'front' = THREE.FrontSide (single-sided, back invisible)
   * 'double' = THREE.DoubleSide (visible from both sides)
   * Default: 'double'.
   */
  materialSide?: 'front' | 'double';
}

/**
 * Setup data for a single plane slot within a scene.
 */
export interface SlotSetup {
  /** Position in world units [x, y, z]. */
  position: [number, number, number];
  /** Euler rotation in radians [rx, ry, rz]. */
  rotation: [number, number, number];
  /** Plane geometry dimensions in world units [width, height]. */
  size: [number, number];
  /**
   * Texture source. One of:
   * - Absolute POSIX file path (starting with '/')
   * - file:// URL
   * - data: URI (base64-encoded image)
   * - http:// or https:// URL (development/testing only)
   *
   * Path resolution assumes POSIX filesystem paths (Linux/macOS).
   * Windows paths are not supported.
   */
  textureSrc: string;
  /**
   * Whether the material should enable transparency (alpha blending).
   * When true: material.transparent = true, material.alphaTest = 0.01.
   * When false or omitted: material is fully opaque.
   */
  transparent?: boolean;
  /**
   * Three.js render order for depth-sorting.
   * Higher values render on top. Default: 0.
   */
  renderOrder?: number;
  /**
   * Whether this plane should ignore scene fog.
   * When true: material.fog = false.
   * When false or omitted: material.fog = true (default).
   */
  fogImmune?: boolean;

  /**
   * Whether this plane should use MeshStandardMaterial (lit) instead of
   * MeshBasicMaterial (unlit). When true, the page-side renderer creates
   * a MeshStandardMaterial that responds to ambient and directional lights.
   * When false or omitted, MeshBasicMaterial is used (backward-compatible).
   * Note: fogImmune takes precedence — if both are true, MeshBasicMaterial is used.
   */
  litMaterial?: boolean;

  /** Mesh type: 'plane' (default), 'cylinder' for cylindrical backdrops, or 'sphere' for sky domes. */
  meshType?: 'plane' | 'cylinder' | 'sphere';

  /** Cylinder configuration when meshType is 'cylinder'. */
  cylinderConfig?: { radius: number; height: number; segments: number };

  /** Sphere configuration when meshType is 'sphere'. */
  sphereConfig?: {
    radius: number;
    widthSegments: number;
    heightSegments: number;
    phiStart: number;
    phiLength: number;
    thetaStart: number;
    thetaLength: number;
  };

  /** Vertex displacement configuration. Applied CPU-side during geometry creation. */
  displacementConfig?: {
    heightScale: number;
    roughness: number;
    rockiness: number;
    noiseScale: number;
    segments: number;
    seed?: number;
    rimFogColor?: string;
    rimPower?: number;
    rimIntensity?: number;
  };
}

/**
 * Result of a scene setup operation.
 */
export interface SceneSetupResult {
  /** The scene ID that was set up. */
  sceneId: string;
  /** Per-slot loading results. Keys match the input slots. */
  slots: Record<string, SlotLoadResult>;
  /** True if ALL slots loaded successfully. */
  success: boolean;
}

/**
 * Result of loading a single slot's texture.
 */
export interface SlotLoadResult {
  /** Whether the texture loaded successfully. */
  status: 'loaded' | 'error';
  /** Natural width of the loaded texture in pixels. Present when status='loaded'. */
  naturalWidth?: number;
  /** Natural height of the loaded texture in pixels. Present when status='loaded'. */
  naturalHeight?: number;
  /** Error message if status='error'. */
  error?: string;
}

// ────────────────────────────────────────────
// Frame Rendering
// ────────────────────────────────────────────

/**
 * Command to render a single output frame.
 *
 * Supports multi-pass rendering for transitions: each pass
 * renders one scene with its own camera state and opacity.
 */
export interface RenderFrameCommand {
  /**
   * Ordered list of render passes. Rendered in order;
   * later passes paint over earlier ones.
   * Must contain at least one pass.
   */
  passes: RenderPass[];

  /**
   * Optional frame metadata for debugging/logging.
   * Not used by the page for any rendering logic.
   */
  debug?: {
    /** Current frame number (zero-indexed). */
    frame?: number;
    /** Frames per second. */
    fps?: number;
    /** Total frames in the composition. */
    totalFrames?: number;
  };

  /**
   * Optional fog configuration for oner mode.
   * Applied to the scene before rendering when present.
   */
  fog?: {
    /** Fog color as hex string (#RRGGBB). */
    color: string;
    /** Fog near distance. */
    near: number;
    /** Fog far distance. */
    far: number;
  };
}

/**
 * A single render pass within a frame.
 */
export interface RenderPass {
  /**
   * The scene to render. Must have been set up via setupScene().
   */
  sceneId: string;

  /**
   * Opacity for this pass (0.0 = fully transparent, 1.0 = fully opaque).
   * Clamped to [0.0, 1.0] by the page handler.
   */
  opacity: number;

  /**
   * Camera state for this pass. All three fields are required.
   */
  camera: RequiredCameraState;

  /**
   * Optional helper camera state for debug visualization.
   * When present, the page renders a CameraHelper wireframe frustum
   * at this position/orientation, showing what another camera sees.
   * Used by the debug_observer preset to visualize the review camera.
   */
  helperCamera?: RequiredCameraState;

  /**
   * OBJ-044: Optional per-plane opacity overrides for this render pass.
   * Keys are slot names, values are opacity numbers in [0, 1].
   * Applied on top of the pass-level opacity (multiplicative).
   * When a slot name doesn't exist in the scene, it is silently ignored.
   */
  planeOpacities?: Record<string, number>;
}

// ────────────────────────────────────────────
// Scene Teardown
// ────────────────────────────────────────────

/**
 * Result of tearing down a scene.
 */
export interface SceneTeardownResult {
  /** The scene ID that was torn down. */
  sceneId: string;
  /** Number of meshes removed. */
  meshesRemoved: number;
  /** Number of textures disposed. */
  texturesDisposed: number;
}

// ────────────────────────────────────────────
// Error Reporting
// ────────────────────────────────────────────

/**
 * Structured error from the page.
 */
export interface PageErrorInfo {
  /** Error category for programmatic handling. */
  code: PageErrorCode;
  /** Human-readable error description. */
  message: string;
  /** Additional context (e.g., which sceneId, which slot). */
  details?: Record<string, unknown>;
}

/**
 * Error codes for page-side errors.
 */
export type PageErrorCode =
  | 'NOT_INITIALIZED'
  | 'ALREADY_INITIALIZED'
  | 'SCENE_EXISTS'
  | 'SCENE_NOT_FOUND'
  | 'TEXTURE_LOAD_FAILED'
  | 'WEBGL_ERROR'
  | 'INVALID_COMMAND'
  ;
