// src/engine/background-removal.ts
// OBJ-052 — Background removal integration.
// Per AP-04: this is asset pipeline code, NOT rendering engine code.
// It runs in Node.js and does not import Three.js or Puppeteer.

import { execFile } from 'node:child_process';
import { access, copyFile, constants } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ExecFileException } from 'node:child_process';

import type {
  BackgroundRemovalMethod,
  BackgroundRemovalOptions,
  BackgroundRemovalResult,
  SlotRemovalStrategy,
} from './background-removal-types.js';

import type { TextureMetadata } from './texture-types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';

// Re-export types for convenience
export type {
  BackgroundRemovalMethod,
  BackgroundRemovalOptions,
  BackgroundRemovalResult,
  SlotRemovalStrategy,
} from './background-removal-types.js';

// ---------------------------------------------------------------------------
// Slot-type strategy mapping
// ---------------------------------------------------------------------------

/**
 * Slot types that are known to need transparency for proper 2.5D rendering.
 * This set is the ground truth derived from geometry PlaneSlot.transparent fields.
 */
const TRANSPARENT_SLOT_TYPES = new Set([
  'subject',
  'near_fg',
  'foreground',
  // Flyover landmark slots
  'landmark_far',
  'landmark_left',
  'landmark_right',
  'near_landmark',
  // Diorama midground (transparent in diorama context)
  'midground',
  // Legacy flyover names (test compatibility)
  'far_landmark',
  'left_landmark',
  'right_landmark',
  // Diorama slots
  'wing_left',
  'wing_right',
  'left_wing',
  'right_wing',
  'mid_layer',
  // Portal slots
  'frame_outer',
  'frame_mid',
  'frame_inner',
  'frame_deep',
  'outer_frame',
  'mid_frame',
  'inner_frame',
  'deep_frame',
  // Close-up
  'accent',
]);

/**
 * Slot types that are known to be opaque — background planes, walls, floors, etc.
 */
const OPAQUE_SLOT_TYPES = new Set([
  'sky',
  'back_wall',
  'floor',
  'ceiling',
  'left_wall',
  'right_wall',
  'end_wall',
  'backdrop',
  'ground',
  // Panorama
  'left_panel',
  'center_panel',
  'right_panel',
]);

/**
 * Returns whether background removal should be applied for a given slot type.
 * Uses the known transparent slot set as the source of truth.
 * Unknown slot types default to false (no removal).
 */
export function shouldRemoveBackground(slotType: string): boolean {
  return TRANSPARENT_SLOT_TYPES.has(slotType);
}

/**
 * Returns the removal strategy for a given slot type.
 */
export function getRemovalStrategy(slotType: string): SlotRemovalStrategy {
  if (TRANSPARENT_SLOT_TYPES.has(slotType)) {
    return {
      shouldRemove: true,
      preferredMethod: 'rembg',
      fallbackMethod: 'chroma_key',
    };
  }
  return {
    shouldRemove: false,
    preferredMethod: 'none',
    fallbackMethod: 'none',
  };
}

/**
 * Returns the removal strategy for a specific slot within a geometry definition.
 * Uses the geometry's PlaneSlot.transparent field as ground truth.
 */
export function getRemovalStrategyForGeometrySlot(
  geometry: SceneGeometry,
  slotName: string
): SlotRemovalStrategy {
  const slot = geometry.slots[slotName];
  if (slot && slot.transparent === true) {
    return {
      shouldRemove: true,
      preferredMethod: 'rembg',
      fallbackMethod: 'chroma_key',
    };
  }
  return {
    shouldRemove: false,
    preferredMethod: 'none',
    fallbackMethod: 'none',
  };
}

// ---------------------------------------------------------------------------
// Availability checks
// ---------------------------------------------------------------------------

let _rembgAvailableCache: boolean | null = null;
let _sharpAvailableCache: boolean | null = null;

/**
 * Checks whether the 'rembg' Python command is available on the system PATH.
 * Caches the result to avoid repeated subprocess calls.
 */
export async function isRembgAvailable(): Promise<boolean> {
  if (_rembgAvailableCache !== null) {
    return _rembgAvailableCache;
  }

  return new Promise<boolean>((resolve) => {
    execFile('rembg', ['--help'], { timeout: 5000 }, (error) => {
      _rembgAvailableCache = error === null;
      resolve(_rembgAvailableCache);
    });
  });
}

/**
 * Checks whether the Sharp npm module can be dynamically imported.
 * Caches the result.
 */
export async function isSharpAvailable(): Promise<boolean> {
  if (_sharpAvailableCache !== null) {
    return _sharpAvailableCache;
  }

  try {
    await import('sharp');
    _sharpAvailableCache = true;
  } catch {
    _sharpAvailableCache = false;
  }
  return _sharpAvailableCache;
}

/**
 * Resets availability caches. For testing only.
 */
export function _resetAvailabilityCache(): void {
  _rembgAvailableCache = null;
  _sharpAvailableCache = null;
}

// ---------------------------------------------------------------------------
// Hex color validation
// ---------------------------------------------------------------------------

const HEX_COLOR_6_REGEX = /^#[0-9A-Fa-f]{6}$/;

function parseHexColor(hex: string): { r: number; g: number; b: number } {
  if (!hex || !HEX_COLOR_6_REGEX.test(hex)) {
    throw new Error(
      `depthkit: invalid color format '${hex}'. Expected 6-digit hex color (e.g., '#FFFFFF').`
    );
  }
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

// ---------------------------------------------------------------------------
// Alpha detection helper (Node-side, using Sharp)
// ---------------------------------------------------------------------------

async function imageHasAlpha(filePath: string): Promise<boolean> {
  try {
    const sharpModule = await import('sharp');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sharpFn: any = sharpModule.default ?? sharpModule;
    const metadata = await sharpFn(filePath).metadata();
    if (!metadata.hasAlpha) {
      return false;
    }
    // The image format supports alpha — check if any pixel actually uses it
    const { data, info } = await sharpFn(filePath)
      .resize(64, 64, { fit: 'fill' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const channels = info.channels;
    for (let i = 3; i < data.length; i += channels) {
      if (data[i] < 250) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// rembg background removal
// ---------------------------------------------------------------------------

/**
 * Removes background using the rembg Python subprocess.
 * Uses 'rembg i <input> <output>' CLI syntax.
 * Uses execFile (not exec) for security — no shell interpolation.
 */
export async function removeBackgroundWithRembg(
  inputPath: string,
  outputPath: string,
  timeout: number = 30000
): Promise<BackgroundRemovalResult> {
  if (!inputPath) {
    throw new Error('depthkit: input path is required for background removal');
  }
  if (!outputPath) {
    throw new Error('depthkit: output path is required for background removal');
  }

  // Verify input file exists
  try {
    await access(inputPath, constants.R_OK);
  } catch {
    throw new Error(
      `depthkit: input file not found: '${inputPath}'`
    );
  }

  // Verify output directory exists
  const outDir = dirname(outputPath);
  try {
    await access(outDir, constants.W_OK);
  } catch {
    throw new Error(
      `depthkit: output directory does not exist: '${outDir}'`
    );
  }

  // Check rembg availability
  const available = await isRembgAvailable();
  if (!available) {
    throw new Error(
      'depthkit: rembg is not installed or not found on PATH. ' +
      'Install it with: pip install rembg[cli]'
    );
  }

  const startTime = Date.now();

  return new Promise<BackgroundRemovalResult>((resolve, reject) => {
    execFile(
      'rembg',
      ['i', inputPath, outputPath],
      { timeout },
      (error, _stdout, stderr) => {
        const durationMs = Date.now() - startTime;

        if (error) {
          if ((error as ExecFileException & { killed?: boolean }).killed || error.message.includes('TIMEOUT')) {
            reject(
              new Error(
                `depthkit: rembg timed out after ${timeout}ms. ` +
                'The image may be too large or the system too slow.'
              )
            );
            return;
          }
          reject(
            new Error(
              `depthkit: rembg failed with exit code ${(error as ExecFileException).code ?? 'unknown'}: ${stderr || error.message}`
            )
          );
          return;
        }

        resolve({
          outputPath,
          method: 'rembg',
          durationMs,
          success: true,
        });
      }
    );
  });
}

// ---------------------------------------------------------------------------
// Sharp chroma key background removal
// ---------------------------------------------------------------------------

/**
 * Removes background using Sharp chroma key (color-based removal).
 * Reads image pixels, makes pixels within `threshold` distance of `color`
 * transparent, and writes a PNG output.
 */
export async function removeBackgroundWithChromaKey(
  inputPath: string,
  outputPath: string,
  options: { color: string; threshold?: number } = { color: '#FFFFFF' }
): Promise<BackgroundRemovalResult> {
  if (!inputPath) {
    throw new Error('depthkit: input path is required for background removal');
  }
  if (!outputPath) {
    throw new Error('depthkit: output path is required for background removal');
  }

  const { r: targetR, g: targetG, b: targetB } = parseHexColor(options.color);
  const threshold = options.threshold ?? 30;

  if (threshold < 0) {
    throw new Error(
      `depthkit: invalid threshold value ${threshold}. Threshold must be >= 0.`
    );
  }

  // Verify input file exists
  try {
    await access(inputPath, constants.R_OK);
  } catch {
    throw new Error(
      `depthkit: input file not found: '${inputPath}'`
    );
  }

  const startTime = Date.now();

  // Dynamic import of sharp
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let sharpFn: any;
  try {
    const sharpModule = await import('sharp');
    sharpFn = sharpModule.default ?? sharpModule;
  } catch {
    throw new Error(
      'depthkit: sharp is not installed. Install it with: npm install sharp'
    );
  }

  // Read image as raw RGBA buffer
  const metadata = await sharpFn(inputPath).metadata();
  const width = metadata.width!;
  const height = metadata.height!;

  const { data } = await sharpFn(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Process pixels: set alpha to 0 for pixels matching the chroma key color
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const distance = Math.sqrt(
      (r - targetR) ** 2 + (g - targetG) ** 2 + (b - targetB) ** 2
    );

    if (distance <= threshold) {
      data[i + 3] = 0; // Make transparent
    }
  }

  // Write output as PNG (always PNG for alpha support)
  await sharpFn(data, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toFile(outputPath);

  const durationMs = Date.now() - startTime;

  return {
    outputPath,
    method: 'chroma_key',
    durationMs,
    success: true,
  };
}

// ---------------------------------------------------------------------------
// Main removeBackground dispatcher
// ---------------------------------------------------------------------------

/**
 * Removes background from an image using the specified or default method.
 * If method is 'rembg' and rembg is unavailable, falls back to 'chroma_key'.
 */
export async function removeBackground(
  inputPath: string,
  outputPath: string,
  options?: BackgroundRemovalOptions
): Promise<BackgroundRemovalResult> {
  if (!inputPath) {
    throw new Error('depthkit: input path is required for background removal');
  }
  if (!outputPath) {
    throw new Error('depthkit: output path is required for background removal');
  }

  const method = options?.method ?? 'rembg';

  if (method === 'none') {
    // Copy input to output (or just reference)
    await copyFile(inputPath, outputPath);
    return {
      outputPath,
      method: 'none',
      durationMs: 0,
      success: true,
    };
  }

  if (method === 'chroma_key') {
    return removeBackgroundWithChromaKey(inputPath, outputPath, {
      color: options?.chromaKeyColor ?? '#FFFFFF',
      threshold: options?.chromaKeyThreshold,
    });
  }

  // method === 'rembg' (default)
  const rembgOk = await isRembgAvailable();
  if (rembgOk) {
    return removeBackgroundWithRembg(inputPath, outputPath, options?.timeout);
  }

  // Fallback to chroma_key
  console.warn(
    'depthkit: rembg is not available, falling back to chroma_key method.'
  );
  return removeBackgroundWithChromaKey(inputPath, outputPath, {
    color: options?.chromaKeyColor ?? '#FFFFFF',
    threshold: options?.chromaKeyThreshold,
  });
}

// ---------------------------------------------------------------------------
// processImageForSlot — high-level orchestrator
// ---------------------------------------------------------------------------

/**
 * Processes an image for a specific slot type, applying background removal
 * if the slot type requires transparency.
 *
 * - For opaque slots (sky, floor, walls, etc.): copies input to output, returns method='none'.
 * - For transparent slots (subject, near_fg, etc.): checks if image already has alpha;
 *   if yes, skips removal; if no, applies removal using the best available method.
 */
export async function processImageForSlot(
  inputPath: string,
  outputPath: string,
  slotType: string,
  options?: BackgroundRemovalOptions
): Promise<BackgroundRemovalResult> {
  if (!inputPath) {
    throw new Error('depthkit: input path is required for background removal');
  }
  if (!outputPath) {
    throw new Error('depthkit: output path is required for background removal');
  }

  const strategy = getRemovalStrategy(slotType);

  // If slot doesn't need removal, copy/reference input
  if (!strategy.shouldRemove) {
    await copyFile(inputPath, outputPath);
    return {
      outputPath,
      method: 'none',
      durationMs: 0,
      success: true,
    };
  }

  // Check if image already has alpha (skip removal if so)
  const hasAlpha = await imageHasAlpha(inputPath);
  if (hasAlpha) {
    console.info(
      `depthkit: image '${inputPath}' already has transparency for slot '${slotType}'. Skipping background removal.`
    );
    await copyFile(inputPath, outputPath);
    return {
      outputPath,
      method: 'none',
      durationMs: 0,
      success: true,
    };
  }

  // Apply removal with override or strategy defaults
  if (options?.method) {
    return removeBackground(inputPath, outputPath, options);
  }

  // Use strategy's preferred method with fallback
  const rembgOk = await isRembgAvailable();
  if (strategy.preferredMethod === 'rembg' && rembgOk) {
    return removeBackgroundWithRembg(inputPath, outputPath, options?.timeout);
  }

  // Fallback to chroma_key
  return removeBackgroundWithChromaKey(inputPath, outputPath, {
    color: options?.chromaKeyColor ?? '#FFFFFF',
    threshold: options?.chromaKeyThreshold,
  });
}

/**
 * Accepts a TextureMetadata object (from OBJ-015) to determine if
 * background removal should be skipped based on existing alpha.
 * This bridges OBJ-052 with OBJ-015's alpha detection.
 */
export async function processImageForSlotWithMetadata(
  inputPath: string,
  outputPath: string,
  slotType: string,
  textureMetadata?: TextureMetadata,
  options?: BackgroundRemovalOptions
): Promise<BackgroundRemovalResult> {
  if (!inputPath) {
    throw new Error('depthkit: input path is required for background removal');
  }
  if (!outputPath) {
    throw new Error('depthkit: output path is required for background removal');
  }

  const strategy = getRemovalStrategy(slotType);

  if (!strategy.shouldRemove) {
    await copyFile(inputPath, outputPath);
    return {
      outputPath,
      method: 'none',
      durationMs: 0,
      success: true,
    };
  }

  // Use OBJ-015 TextureMetadata.hasAlpha if available
  if (textureMetadata?.hasAlpha) {
    console.info(
      `depthkit: image '${inputPath}' already has transparency (per TextureMetadata) for slot '${slotType}'. Skipping background removal.`
    );
    await copyFile(inputPath, outputPath);
    return {
      outputPath,
      method: 'none',
      durationMs: 0,
      success: true,
    };
  }

  if (options?.method) {
    return removeBackground(inputPath, outputPath, options);
  }

  const rembgOk = await isRembgAvailable();
  if (strategy.preferredMethod === 'rembg' && rembgOk) {
    return removeBackgroundWithRembg(inputPath, outputPath, options?.timeout);
  }

  return removeBackgroundWithChromaKey(inputPath, outputPath, {
    color: options?.chromaKeyColor ?? '#FFFFFF',
    threshold: options?.chromaKeyThreshold,
  });
}
