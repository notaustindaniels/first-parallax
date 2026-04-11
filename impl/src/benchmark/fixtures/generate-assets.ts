/**
 * OBJ-074 — Benchmark Asset Generator
 *
 * Generates solid-color PNG test images for the benchmark manifest
 * using only Node.js built-in `zlib` (no image library dependency).
 *
 * Each slot type gets a distinct color:
 *   sky      = deep blue    #001133  (RGB)
 *   backdrop = dark green   #003311  (RGB)
 *   midground = brown       #553311  (RGB)
 *   floor    = gray         #444444  (RGB)
 *   subject  = red          #CC0000  (RGBA — centered rectangle on transparent bg)
 *   near_fg  = semi-white   rgba(255,255,255,128) (RGBA — centered rectangle on transparent bg)
 *
 * Subject and near_fg use RGBA (color type 6) with alpha channels.
 * Others use RGB (color type 2) — opaque images.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

// ────────────────────────────────────────────
// Slot color definitions
// ────────────────────────────────────────────

interface SlotColor {
  r: number;
  g: number;
  b: number;
  a?: number;       // only for RGBA slots
  hasAlpha: boolean; // if true, generates RGBA PNG with centered rect on transparent bg
}

const SLOT_COLORS: Record<string, SlotColor> = {
  sky:       { r: 0x00, g: 0x11, b: 0x33, hasAlpha: false },
  backdrop:  { r: 0x00, g: 0x33, b: 0x11, hasAlpha: false },
  midground: { r: 0x55, g: 0x33, b: 0x11, hasAlpha: false },
  floor:     { r: 0x44, g: 0x44, b: 0x44, hasAlpha: false },
  subject:   { r: 0xCC, g: 0x00, b: 0x00, a: 0xFF, hasAlpha: true },
  near_fg:   { r: 0xFF, g: 0xFF, b: 0xFF, a: 0x80, hasAlpha: true },
};

// ────────────────────────────────────────────
// PNG construction helpers
// ────────────────────────────────────────────

/**
 * CRC-32 computation for PNG chunks.
 */
function crc32(data: Buffer): number {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * Creates a PNG chunk: 4-byte length + type + data + 4-byte CRC.
 */
function createChunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuffer, data]);
  const crcValue = crc32(crcInput);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crcValue, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

/**
 * Creates the IHDR chunk.
 */
function createIHDR(width: number, height: number, colorType: number): Buffer {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = 8;         // bit depth
  data[9] = colorType; // 2 = RGB, 6 = RGBA
  data[10] = 0;        // compression method
  data[11] = 0;        // filter method
  data[12] = 0;        // interlace method
  return createChunk('IHDR', data);
}

/**
 * Creates the IDAT chunk from raw pixel data.
 */
function createIDAT(rawData: Buffer): Buffer {
  const compressed = zlib.deflateSync(rawData);
  return createChunk('IDAT', compressed);
}

/**
 * Creates the IEND chunk.
 */
function createIEND(): Buffer {
  return createChunk('IEND', Buffer.alloc(0));
}

/**
 * PNG magic bytes.
 */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

/**
 * Creates a solid-color RGB PNG (color type 2).
 */
function createSolidRGBPng(width: number, height: number, r: number, g: number, b: number): Buffer {
  // Each row: filter byte (0) + width * 3 bytes (RGB)
  const rowSize = 1 + width * 3;
  const rawData = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y++) {
    const offset = y * rowSize;
    rawData[offset] = 0; // no filter
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * 3;
      rawData[px] = r;
      rawData[px + 1] = g;
      rawData[px + 2] = b;
    }
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    createIHDR(width, height, 2), // color type 2 = RGB
    createIDAT(rawData),
    createIEND(),
  ]);
}

/**
 * Creates an RGBA PNG (color type 6) with a centered colored rectangle
 * on a transparent background. The rectangle is centered and sized to
 * ~60% of the image dimensions.
 */
function createCenteredRectRGBAPng(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a: number,
): Buffer {
  // Each row: filter byte (0) + width * 4 bytes (RGBA)
  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(rowSize * height);

  // Center rectangle: 60% of dimensions
  const rectW = Math.floor(width * 0.6);
  const rectH = Math.floor(height * 0.6);
  const rectX = Math.floor((width - rectW) / 2);
  const rectY = Math.floor((height - rectH) / 2);

  for (let y = 0; y < height; y++) {
    const offset = y * rowSize;
    rawData[offset] = 0; // no filter
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * 4;
      const inRect = x >= rectX && x < rectX + rectW && y >= rectY && y < rectY + rectH;
      if (inRect) {
        rawData[px] = r;
        rawData[px + 1] = g;
        rawData[px + 2] = b;
        rawData[px + 3] = a;
      } else {
        rawData[px] = 0;
        rawData[px + 1] = 0;
        rawData[px + 2] = 0;
        rawData[px + 3] = 0;
      }
    }
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    createIHDR(width, height, 6), // color type 6 = RGBA
    createIDAT(rawData),
    createIEND(),
  ]);
}

// ────────────────────────────────────────────
// Public API
// ────────────────────────────────────────────

/**
 * Returns the slot color definitions (for external reference).
 */
export function getSlotColors(): Readonly<Record<string, SlotColor>> {
  return SLOT_COLORS;
}

/**
 * Generates solid-color PNG test images for the benchmark manifest
 * and writes them to the specified directory.
 *
 * Creates one image per unique slot type. Images are 1920x1080
 * solid-color PNGs constructed using Node.js `zlib`.
 *
 * @param outputDir - Directory to write images. Created if missing.
 * @returns Map of slot names to absolute file paths on disk.
 */
export async function generateBenchmarkAssets(
  outputDir: string,
): Promise<Map<string, string>> {
  if (!outputDir || outputDir.trim() === '') {
    const { BenchmarkError } = await import('../runner.js');
    throw new BenchmarkError(
      'ASSET_GENERATION_FAILED',
      'Output directory path cannot be empty',
    );
  }

  const width = 1920;
  const height = 1080;

  // Create output directory recursively
  await fs.promises.mkdir(outputDir, { recursive: true });

  const result = new Map<string, string>();

  for (const [slotName, color] of Object.entries(SLOT_COLORS)) {
    const filename = `benchmark_${slotName}.png`;
    const filePath = path.resolve(outputDir, filename);

    let pngBuffer: Buffer;
    if (color.hasAlpha) {
      pngBuffer = createCenteredRectRGBAPng(width, height, color.r, color.g, color.b, color.a ?? 0xFF);
    } else {
      pngBuffer = createSolidRGBPng(width, height, color.r, color.g, color.b);
    }

    await fs.promises.writeFile(filePath, pngBuffer);
    result.set(slotName, filePath);
  }

  return result;
}
