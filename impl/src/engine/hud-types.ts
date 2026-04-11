// src/engine/hud-types.ts
// OBJ-043 — HUD layer system type definitions.
// JSON-serializable — no functions, no class instances, no Three.js types.

/**
 * Anchor position for a HUD element within the viewport.
 * 9-position grid: top/center/bottom × left/center/right.
 */
export type HUDAnchor =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center-left'
  | 'center'
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

/**
 * Style properties for a HUD element.
 * All fields are optional — defaults are applied by the page-side HUD manager.
 */
export interface HUDStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  backgroundColor?: string;
  padding?: string;
  borderRadius?: number;
  opacity?: number;
  textAlign?: string;
  maxWidth?: number;
  lineHeight?: number;
  textShadow?: string;
}

/**
 * A single HUD element definition.
 * Rendered as an HTML/CSS overlay on top of the Three.js canvas.
 * Not part of the 3D scene graph — viewport-pinned per AP-07.
 */
export interface HUDElement {
  /** Unique identifier for this HUD element. Required. */
  id: string;
  /** Text content to display. Required. */
  content: string;
  /** Anchor position within the viewport. Default: 'bottom-center'. */
  anchor?: HUDAnchor;
  /** Horizontal offset from anchor position in pixels. */
  offsetX?: number;
  /** Vertical offset from anchor position in pixels. */
  offsetY?: number;
  /** Style overrides for this element. */
  style?: HUDStyle;
}

/**
 * Configuration for setting up HUD elements on a scene.
 * Sent to the page-side HUD manager via PageProtocol.
 */
export interface HUDLayerConfig {
  /** Array of HUD elements to render. */
  elements: HUDElement[];
  /** Viewport width in pixels. */
  viewportWidth: number;
  /** Viewport height in pixels. */
  viewportHeight: number;
}

/**
 * Update payload for a single HUD element.
 * Only opacity and content can be updated per-frame.
 */
export interface HUDElementUpdate {
  /** Updated opacity (0-1). */
  opacity?: number;
  /** Updated text content. */
  content?: string;
}
