// src/engine/background-removal-types.ts
// OBJ-052 — Types for background removal integration.
// Per AP-04: background removal is asset pipeline, not rendering engine.

/**
 * Method used for background removal.
 * - 'rembg': AI-based removal via Python rembg subprocess
 * - 'chroma_key': Color-based removal via Sharp
 * - 'none': No removal applied (opaque slot or already has alpha)
 */
export type BackgroundRemovalMethod = 'rembg' | 'chroma_key' | 'none';

/**
 * Options for background removal operations.
 */
export interface BackgroundRemovalOptions {
  /** Which removal method to use. Defaults to 'rembg' with fallback to 'chroma_key'. */
  method?: BackgroundRemovalMethod;
  /** Hex color for chroma key removal (e.g., '#FFFFFF'). Only used when method is 'chroma_key'. */
  chromaKeyColor?: string;
  /** Color distance threshold for chroma key (0-255). Only used when method is 'chroma_key'. */
  chromaKeyThreshold?: number;
  /** Timeout in milliseconds for rembg subprocess. Default: 30000. */
  timeout?: number;
}

/**
 * Result of a background removal operation.
 */
export interface BackgroundRemovalResult {
  /** Path to the output image file. */
  outputPath: string;
  /** Which removal method was actually used. */
  method: BackgroundRemovalMethod;
  /** Processing duration in milliseconds. */
  durationMs: number;
  /** Whether the operation completed successfully. */
  success: boolean;
}

/**
 * Strategy for a specific slot type, indicating whether and how
 * background removal should be applied.
 */
export interface SlotRemovalStrategy {
  /** Whether background removal should be applied for this slot type. */
  shouldRemove: boolean;
  /** Preferred removal method. 'none' if shouldRemove is false. */
  preferredMethod: BackgroundRemovalMethod;
  /** Fallback method if preferred is unavailable. */
  fallbackMethod: BackgroundRemovalMethod;
}
