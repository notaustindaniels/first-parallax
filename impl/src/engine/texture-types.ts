// src/engine/texture-types.ts
// OBJ-015 — Node-side types for texture loading and format handling.
// JSON-serializable — no THREE.* references. These types document
// the data crossing the Node/browser boundary.

/**
 * Metadata returned after a texture is successfully loaded.
 * JSON-serializable — safe to return via page.evaluate().
 */
export interface TextureMetadata {
  /** The caller-assigned texture ID. */
  id: string;
  /** Original image width in pixels. */
  width: number;
  /** Original image height in pixels. */
  height: number;
  /** width / height. Pre-computed for convenience. */
  aspectRatio: number;
  /**
   * Whether the image contains meaningful transparency.
   * Determined by sampling the image's pixel data: if any sampled
   * pixel has alpha < 250, this is true.
   */
  hasAlpha: boolean;
}

/**
 * Options for texture loading. All optional with sensible defaults.
 */
export interface TextureLoadOptions {
  /**
   * Whether to flip the texture vertically.
   * Three.js TextureLoader defaults to texture.flipY = true.
   * OBJ-015 only explicitly sets texture.flipY when the caller passes flipY: false.
   * Default: not set (Three.js default = true).
   */
  flipY?: boolean;

  /**
   * Color space for the texture.
   * 'srgb' -> THREE.SRGBColorSpace (correct for photographic/AI-generated images).
   * 'linear' -> THREE.LinearSRGBColorSpace (for data textures, normal maps).
   * Default: 'srgb'.
   */
  colorSpace?: 'srgb' | 'linear';

  /**
   * Whether to skip alpha detection for this texture.
   * When true, hasAlpha is always reported as false.
   * Default: false.
   */
  skipAlphaDetection?: boolean;
}

/**
 * A single entry in a batch texture load command.
 */
export interface TextureLoadEntry {
  id: string;
  url: string;
  options?: TextureLoadOptions;
}

/**
 * A warning generated when a texture's alpha status doesn't match
 * the slot's transparency expectation.
 */
export interface TextureSlotWarning {
  /** The texture ID (typically matches the slot name). */
  textureId: string;
  /** The slot name in the geometry. */
  slotName: string;
  /** The geometry name. */
  geometryName: string;
  /** Warning severity. */
  severity: 'warning' | 'info';
  /** Human-readable warning message. */
  message: string;
}
