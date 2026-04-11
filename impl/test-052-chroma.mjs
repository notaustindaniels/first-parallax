// Test chroma key functionality for OBJ-052
import sharp from 'sharp';
import { tmpdir } from 'os';
import { join } from 'path';
import { readFile, mkdir, unlink } from 'fs/promises';

const TMP = join(tmpdir(), 'depthkit-test-052');

async function setup() {
  await mkdir(TMP, { recursive: true });
}

// Create a test image: colored shape on a background
async function createTestImage(filename, width, height, bgColor, shapeColor, format = 'png') {
  const path = join(TMP, filename);
  const channels = 4;
  const data = Buffer.alloc(width * height * channels);

  const bg = parseColor(bgColor);
  const shape = parseColor(shapeColor);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      // Circle in center
      const cx = width / 2, cy = height / 2, r = Math.min(width, height) / 4;
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const isShape = dist < r;

      data[idx] = isShape ? shape.r : bg.r;
      data[idx + 1] = isShape ? shape.g : bg.g;
      data[idx + 2] = isShape ? shape.b : bg.b;
      data[idx + 3] = 255;
    }
  }

  if (format === 'png') {
    await sharp(data, { raw: { width, height, channels } }).png().toFile(path);
  } else if (format === 'jpg' || format === 'jpeg') {
    await sharp(data, { raw: { width, height, channels } }).jpeg().toFile(path);
  } else if (format === 'webp') {
    await sharp(data, { raw: { width, height, channels } }).webp().toFile(path);
  }
  return path;
}

// Create transparent PNG
async function createTransparentPng(filename, width, height) {
  const path = join(TMP, filename);
  const channels = 4;
  const data = Buffer.alloc(width * height * channels);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const cx = width / 2, cy = height / 2, r = Math.min(width, height) / 4;
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      const isShape = dist < r;

      data[idx] = isShape ? 0 : 0;
      data[idx + 1] = isShape ? 0 : 0;
      data[idx + 2] = isShape ? 255 : 0;
      data[idx + 3] = isShape ? 255 : 0; // transparent background
    }
  }

  await sharp(data, { raw: { width, height, channels } }).png().toFile(path);
  return path;
}

// Solid color image
async function createSolidImage(filename, width, height, color, format = 'png') {
  const path = join(TMP, filename);
  const c = parseColor(color);
  const channels = 4;
  const data = Buffer.alloc(width * height * channels);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = c.r;
    data[i * 4 + 1] = c.g;
    data[i * 4 + 2] = c.b;
    data[i * 4 + 3] = 255;
  }

  if (format === 'png') {
    await sharp(data, { raw: { width, height, channels } }).png().toFile(path);
  } else if (format === 'jpg' || format === 'jpeg') {
    await sharp(data, { raw: { width, height, channels } }).jpeg().toFile(path);
  } else if (format === 'webp') {
    await sharp(data, { raw: { width, height, channels } }).webp().toFile(path);
  }
  return path;
}

function parseColor(hex) {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

async function readPixel(path, x, y) {
  const meta = await sharp(path).metadata();
  const { data } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const idx = (y * meta.width + x) * 4;
  return { r: data[idx], g: data[idx + 1], b: data[idx + 2], a: data[idx + 3] };
}

async function main() {
  await setup();
  const { removeBackgroundWithChromaKey, removeBackground, processImageForSlot, isSharpAvailable } = await import('./dist/engine/background-removal.js');

  console.log('Sharp available:', await isSharpAvailable());

  // Test 28: White background removal
  console.log('\n--- Test 28: White BG removal ---');
  const img28 = await createTestImage('t28.png', 100, 100, '#FFFFFF', '#0000FF');
  const out28 = join(TMP, 't28_out.png');
  const r28 = await removeBackgroundWithChromaKey(img28, out28, { color: '#FFFFFF', threshold: 30 });
  console.log('Result:', r28);
  const corner28 = await readPixel(out28, 0, 0);
  const center28 = await readPixel(out28, 50, 50);
  console.log('Corner (was white):', corner28, 'alpha should be 0:', corner28.a === 0 ? 'OK' : 'FAIL');
  console.log('Center (blue circle):', center28, 'alpha should be 255:', center28.a === 255 ? 'OK' : 'FAIL');

  // Test 29: Black background removal
  console.log('\n--- Test 29: Black BG removal ---');
  const img29 = await createTestImage('t29.png', 100, 100, '#000000', '#FF0000');
  const out29 = join(TMP, 't29_out.png');
  const r29 = await removeBackgroundWithChromaKey(img29, out29, { color: '#000000', threshold: 30 });
  console.log('Result:', r29);
  const corner29 = await readPixel(out29, 0, 0);
  console.log('Corner (was black):', corner29, 'alpha=0:', corner29.a === 0 ? 'OK' : 'FAIL');

  // Test 30: Threshold sensitivity
  console.log('\n--- Test 30: Threshold sensitivity ---');
  const img30 = await createSolidImage('t30_bg.png', 100, 100, '#F0F0F0');
  // Make image with near-white bg and a shape - use sharp composite
  const img30real = await createTestImage('t30.png', 100, 100, '#F0F0F0', '#0000FF');
  const out30_strict = join(TMP, 't30_strict.png');
  const out30_lenient = join(TMP, 't30_lenient.png');

  await removeBackgroundWithChromaKey(img30real, out30_strict, { color: '#FFFFFF', threshold: 5 });
  const corner30s = await readPixel(out30_strict, 0, 0);
  console.log('Strict threshold - corner alpha:', corner30s.a, '(should be 255 - not removed):', corner30s.a === 255 ? 'OK' : 'FAIL');

  await removeBackgroundWithChromaKey(img30real, out30_lenient, { color: '#FFFFFF', threshold: 30 });
  const corner30l = await readPixel(out30_lenient, 0, 0);
  console.log('Lenient threshold - corner alpha:', corner30l.a, '(should be 0 - removed):', corner30l.a === 0 ? 'OK' : 'FAIL');

  // Test 31: Default threshold
  console.log('\n--- Test 31: Default threshold ---');
  const out31 = join(TMP, 't31_out.png');
  const r31 = await removeBackgroundWithChromaKey(img28, out31, { color: '#FFFFFF' });
  console.log('Default threshold result:', r31.success ? 'OK' : 'FAIL');

  // Test 32: JPEG input
  console.log('\n--- Test 32: JPEG input ---');
  const img32 = await createTestImage('t32.jpg', 100, 100, '#FFFFFF', '#FF0000', 'jpg');
  const out32 = join(TMP, 't32_out.png');
  const r32 = await removeBackgroundWithChromaKey(img32, out32, { color: '#FFFFFF' });
  console.log('JPEG -> PNG result:', r32.success ? 'OK' : 'FAIL');
  const meta32 = await sharp(out32).metadata();
  console.log('Output format:', meta32.format, meta32.format === 'png' ? 'OK' : 'FAIL');
  console.log('Output channels:', meta32.channels, meta32.channels === 4 ? 'OK' : 'FAIL');

  // Test 33: Color format validation
  console.log('\n--- Test 33: Color format ---');
  try {
    await removeBackgroundWithChromaKey(img28, join(TMP, 'x.png'), { color: 'red' });
    console.log('FAIL: should have thrown for "red"');
  } catch (e) {
    console.log('Rejected "red":', e.message.includes('invalid color') ? 'OK' : 'FAIL');
  }
  try {
    await removeBackgroundWithChromaKey(img28, join(TMP, 'x.png'), { color: '#GGG' });
    console.log('FAIL: should have thrown for "#GGG"');
  } catch (e) {
    console.log('Rejected "#GGG":', e.message.includes('invalid color') ? 'OK' : 'FAIL');
  }

  // Test 34: Timing info
  console.log('\n--- Test 34: Timing ---');
  console.log('method:', r28.method === 'chroma_key' ? 'OK' : 'FAIL');
  console.log('durationMs:', r28.durationMs, r28.durationMs > 0 ? 'OK' : 'FAIL');
  console.log('success:', r28.success ? 'OK' : 'FAIL');
  console.log('outputPath:', r28.outputPath === out28 ? 'OK' : 'FAIL');

  // Test 62: Preserves dimensions
  console.log('\n--- Test 62: Dimension preservation ---');
  const img62 = await createTestImage('t62.png', 1920, 1080, '#FFFFFF', '#0000FF');
  const out62 = join(TMP, 't62_out.png');
  await removeBackgroundWithChromaKey(img62, out62, { color: '#FFFFFF' });
  const meta62 = await sharp(out62).metadata();
  console.log('Dimensions:', meta62.width, 'x', meta62.height, (meta62.width === 1920 && meta62.height === 1080) ? 'OK' : 'FAIL');

  // Test 64: WebP input
  console.log('\n--- Test 64: WebP input ---');
  const img64 = await createTestImage('t64.webp', 100, 100, '#FFFFFF', '#0000FF', 'webp');
  const out64 = join(TMP, 't64_out.png');
  const r64 = await removeBackgroundWithChromaKey(img64, out64, { color: '#FFFFFF' });
  console.log('WebP result:', r64.success ? 'OK' : 'FAIL');

  // Test 65: Boundary thresholds
  console.log('\n--- Test 65: Boundary thresholds ---');
  const out65_0 = join(TMP, 't65_0.png');
  const out65_255 = join(TMP, 't65_255.png');
  await removeBackgroundWithChromaKey(img28, out65_0, { color: '#FFFFFF', threshold: 0 });
  console.log('threshold=0 OK');
  await removeBackgroundWithChromaKey(img28, out65_255, { color: '#FFFFFF', threshold: 255 });
  console.log('threshold=255 OK');

  // Test 74: 1x1 pixel
  console.log('\n--- Test 74: 1x1 pixel ---');
  const img74 = await createSolidImage('t74.png', 1, 1, '#FFFFFF');
  const out74 = join(TMP, 't74_out.png');
  const r74 = await removeBackgroundWithChromaKey(img74, out74, { color: '#FFFFFF' });
  console.log('1x1 result:', r74.success ? 'OK' : 'FAIL');
  const pix74 = await readPixel(out74, 0, 0);
  console.log('1x1 alpha:', pix74.a, pix74.a === 0 ? 'OK' : 'FAIL');

  // Test 75: No matching pixels
  console.log('\n--- Test 75: No matching pixels ---');
  const img75 = await createSolidImage('t75.png', 50, 50, '#FF0000');
  const out75 = join(TMP, 't75_out.png');
  const r75 = await removeBackgroundWithChromaKey(img75, out75, { color: '#00FF00' });
  console.log('No match result:', r75.success ? 'OK' : 'FAIL');
  const pix75 = await readPixel(out75, 0, 0);
  console.log('Pixel alpha (should be 255):', pix75.a, pix75.a === 255 ? 'OK' : 'FAIL');

  // Test 76: All matching pixels
  console.log('\n--- Test 76: All matching pixels ---');
  const img76 = await createSolidImage('t76.png', 100, 100, '#FFFFFF');
  const out76 = join(TMP, 't76_out.png');
  await removeBackgroundWithChromaKey(img76, out76, { color: '#FFFFFF' });
  const pix76 = await readPixel(out76, 0, 0);
  console.log('All white alpha (should be 0):', pix76.a, pix76.a === 0 ? 'OK' : 'FAIL');

  // Test 56: Negative threshold
  console.log('\n--- Test 56: Negative threshold ---');
  try {
    await removeBackgroundWithChromaKey(img28, join(TMP, 'x.png'), { color: '#FFFFFF', threshold: -10 });
    console.log('FAIL: should have thrown');
  } catch (e) {
    console.log('Rejected negative threshold:', e.message.includes('invalid threshold') ? 'OK' : 'FAIL');
  }

  // Test 83: 3-digit hex
  console.log('\n--- Test 83: 3-digit hex ---');
  try {
    await removeBackgroundWithChromaKey(img28, join(TMP, 'x.png'), { color: '#FFF' });
    console.log('3-digit hex accepted (expanded)');
  } catch (e) {
    console.log('3-digit hex rejected:', e.message);
  }

  console.log('\n--- All chroma key tests done ---');
}

main().catch(console.error);
