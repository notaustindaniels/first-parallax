// Comprehensive test for OBJ-052: tests 68, 69, 70, 71
import sharp from 'sharp';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdir, access } from 'fs/promises';

const TMP = join(tmpdir(), 'depthkit-test-052-comp');

function parseColor(hex) {
  return { r: parseInt(hex.slice(1,3),16), g: parseInt(hex.slice(3,5),16), b: parseInt(hex.slice(5,7),16) };
}

async function createTestImage(filename, width, height, bgColor, shapeColor) {
  const path = join(TMP, filename);
  const bg = parseColor(bgColor), shape = parseColor(shapeColor);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const cx = width/2, cy = height/2, r = Math.min(width, height)/4;
      const isShape = Math.sqrt((x-cx)**2 + (y-cy)**2) < r;
      data[idx] = isShape ? shape.r : bg.r;
      data[idx+1] = isShape ? shape.g : bg.g;
      data[idx+2] = isShape ? shape.b : bg.b;
      data[idx+3] = 255;
    }
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(path);
  return path;
}

async function createSolidPng(filename, width, height, color) {
  const path = join(TMP, filename);
  const c = parseColor(color);
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i*4] = c.r; data[i*4+1] = c.g; data[i*4+2] = c.b; data[i*4+3] = 255;
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(path);
  return path;
}

async function readPixel(path, x, y) {
  const meta = await sharp(path).metadata();
  const { data } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const idx = (y * meta.width + x) * 4;
  return { r: data[idx], g: data[idx+1], b: data[idx+2], a: data[idx+3] };
}

async function main() {
  await mkdir(TMP, { recursive: true });
  const m = await import('./dist/engine/background-removal.js');

  // Test 68: End-to-end chroma key with pixel verification
  console.log('--- Test 68: E2E chroma key ---');
  const img68 = await createTestImage('t68.png', 200, 200, '#FFFFFF', '#0000FF');
  const out68 = join(TMP, 't68_out.png');
  const r68 = await m.removeBackgroundWithChromaKey(img68, out68, { color: '#FFFFFF', threshold: 20 });
  console.log('success:', r68.success ? 'OK' : 'FAIL');
  console.log('durationMs > 0:', r68.durationMs > 0 ? 'OK' : 'FAIL');
  try { await access(out68); console.log('output exists: OK'); } catch { console.log('output exists: FAIL'); }
  const center68 = await readPixel(out68, 100, 100);
  console.log('center pixel (blue):', center68.r === 0 && center68.g === 0 && center68.b === 255 && center68.a === 255 ? 'OK' : 'FAIL', center68);
  const corner68 = await readPixel(out68, 0, 0);
  console.log('corner pixel (transparent):', corner68.a === 0 ? 'OK' : 'FAIL', corner68);
  const meta68 = await sharp(out68).metadata();
  console.log('dimensions:', meta68.width === 200 && meta68.height === 200 ? 'OK' : 'FAIL');

  // Test 69: E2E processImageForSlot for subject
  console.log('\n--- Test 69: E2E processImageForSlot subject ---');
  const img69 = await createTestImage('t69.png', 150, 150, '#FFFFFF', '#00FF00');
  const out69 = join(TMP, 't69_out.png');
  const r69 = await m.processImageForSlot(img69, out69, 'subject');
  console.log('success:', r69.success ? 'OK' : 'FAIL');
  console.log('method:', r69.method !== 'none' ? 'OK' : 'FAIL', r69.method);
  try { await access(out69); console.log('output exists: OK'); } catch { console.log('output exists: FAIL'); }
  const meta69 = await sharp(out69).metadata();
  console.log('has alpha:', meta69.hasAlpha ? 'OK' : 'FAIL');
  console.log('durationMs > 0:', r69.durationMs > 0 ? 'OK' : 'FAIL');

  // Test 70: E2E processImageForSlot for floor (no removal)
  console.log('\n--- Test 70: E2E processImageForSlot floor ---');
  const img70 = await createSolidPng('t70.png', 150, 150, '#FF0000');
  const out70 = join(TMP, 't70_out.png');
  const r70 = await m.processImageForSlot(img70, out70, 'floor');
  console.log('method:', r70.method === 'none' ? 'OK' : 'FAIL', r70.method);
  console.log('success:', r70.success ? 'OK' : 'FAIL');
  try { await access(out70); console.log('output exists: OK'); } catch { console.log('output exists: FAIL'); }

  // Test 71: Batch processing for stage geometry
  console.log('\n--- Test 71: Batch for stage geometry ---');
  await import('./dist/scenes/geometries/stage.js');
  const { getGeometry } = await import('./dist/scenes/geometries/registry.js');
  const stageGeo = getGeometry('stage');
  const stageSlots = ['backdrop', 'floor', 'subject', 'near_fg'];
  const results = [];
  for (const slot of stageSlots) {
    const img = await createSolidPng(`t71_${slot}.png`, 100, 100, '#FFFFFF');
    const out = join(TMP, `t71_${slot}_out.png`);
    const r = await m.processImageForSlot(img, out, slot);
    results.push({ slot, ...r });
  }
  console.log('backdrop:', results[0].method === 'none' ? 'OK' : 'FAIL');
  console.log('floor:', results[1].method === 'none' ? 'OK' : 'FAIL');
  console.log('subject:', results[2].method !== 'none' ? 'OK' : 'FAIL', results[2].method);
  console.log('near_fg:', results[3].method !== 'none' ? 'OK' : 'FAIL', results[3].method);
  console.log('all success:', results.every(r => r.success) ? 'OK' : 'FAIL');

  // Test 49: Integration with TextureMetadata
  console.log('\n--- Test 49: TextureMetadata integration ---');
  const img49_alpha = await createSolidPng('t49.png', 100, 100, '#FFFFFF');
  const out49 = join(TMP, 't49_out.png');
  // Simulate TextureMetadata with hasAlpha: true
  const r49 = await m.processImageForSlotWithMetadata(img49_alpha, out49, 'subject', { id: 'test', width: 100, height: 100, aspectRatio: 1, hasAlpha: true });
  console.log('With hasAlpha=true, method:', r49.method === 'none' ? 'OK (skipped)' : 'FAIL');

  console.log('\n--- Comprehensive tests done ---');
}

main().catch(console.error);
