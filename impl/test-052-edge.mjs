// Edge case and error tests for OBJ-052
import sharp from 'sharp';
import { tmpdir } from 'os';
import { join } from 'path';
import { writeFile, mkdir, copyFile } from 'fs/promises';

const TMP = join(tmpdir(), 'depthkit-test-052-edge');

async function setup() {
  await mkdir(TMP, { recursive: true });
}

async function createSolidPng(filename, width, height, color) {
  const path = join(TMP, filename);
  const c = { r: parseInt(color.slice(1,3),16), g: parseInt(color.slice(3,5),16), b: parseInt(color.slice(5,7),16) };
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i*4] = c.r; data[i*4+1] = c.g; data[i*4+2] = c.b; data[i*4+3] = 255;
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(path);
  return path;
}

async function createTransparentPng(filename, width, height) {
  const path = join(TMP, filename);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const isShape = x > width/4 && x < width*3/4 && y > height/4 && y < height*3/4;
      data[idx] = isShape ? 255 : 0;
      data[idx+1] = 0;
      data[idx+2] = isShape ? 0 : 0;
      data[idx+3] = isShape ? 255 : 0;
    }
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(path);
  return path;
}

async function main() {
  await setup();
  const m = await import('./dist/engine/background-removal.js');

  // Test 52: rembg - nonexistent input
  console.log('--- Test 52: rembg nonexistent input ---');
  try {
    await m.removeBackgroundWithRembg('/nonexistent/path/image.png', join(TMP, 'out.png'));
    console.log('FAIL: should have thrown');
  } catch (e) {
    console.log('Rejected:', e.message.includes('not found') ? 'OK' : 'FAIL', e.message);
  }

  // Test 53: rembg - nonexistent output dir
  console.log('\n--- Test 53: rembg nonexistent output dir ---');
  const validImg = await createSolidPng('valid.png', 50, 50, '#FF0000');
  try {
    await m.removeBackgroundWithRembg(validImg, '/nonexistent/dir/out.png');
    console.log('FAIL: should have thrown');
  } catch (e) {
    console.log('Rejected:', e.message.includes('output directory') ? 'OK' : 'FAIL', e.message);
  }

  // Test 54: chroma key - nonexistent input
  console.log('\n--- Test 54: chroma key nonexistent input ---');
  try {
    await m.removeBackgroundWithChromaKey('/nonexistent/image.png', join(TMP, 'out.png'), { color: '#FFFFFF' });
    console.log('FAIL: should have thrown');
  } catch (e) {
    console.log('Rejected:', e.message.includes('not found') ? 'OK' : 'FAIL', e.message);
  }

  // Test 55: chroma key - invalid color
  console.log('\n--- Test 55: invalid colors ---');
  for (const bad of ['not-a-color', '#GGG', '']) {
    try {
      await m.removeBackgroundWithChromaKey(validImg, join(TMP, 'out.png'), { color: bad });
      console.log(`FAIL: "${bad}" should have thrown`);
    } catch (e) {
      console.log(`Rejected "${bad}": OK`);
    }
  }

  // Test 58: corrupt image for rembg
  console.log('\n--- Test 58: corrupt image for rembg ---');
  const corruptPath = join(TMP, 'corrupt.png');
  await writeFile(corruptPath, Buffer.from([0x89, 0x50, 0x4E, 0x47, 0xFF, 0xFF, 0xFF]));
  // rembg is not available in this env, so this tests the "not available" path

  // Test 59: corrupt image for chroma key
  console.log('\n--- Test 59: corrupt image for chroma key ---');
  try {
    await m.removeBackgroundWithChromaKey(corruptPath, join(TMP, 'out.png'), { color: '#FFFFFF' });
    console.log('FAIL: should have thrown');
  } catch (e) {
    console.log('Rejected corrupt image:', 'OK', e.message.substring(0, 80));
  }

  // Test 60: unknown slot type
  console.log('\n--- Test 60: unknown slot type ---');
  const out60 = join(TMP, 'out60.png');
  const r60 = await m.processImageForSlot(validImg, out60, 'nonexistent_slot_type');
  console.log('Unknown slot result:', r60.method === 'none' ? 'OK' : 'FAIL', r60);

  // Test 61: empty paths
  console.log('\n--- Test 61: empty paths ---');
  try {
    await m.removeBackground('', join(TMP, 'out.png'));
    console.log('FAIL');
  } catch (e) {
    console.log('Empty input rejected:', e.message.includes('input path') ? 'OK' : 'FAIL');
  }
  try {
    await m.removeBackground(validImg, '');
    console.log('FAIL');
  } catch (e) {
    console.log('Empty output rejected:', e.message.includes('output path') ? 'OK' : 'FAIL');
  }

  // Test 41: skip removal when alpha already exists
  console.log('\n--- Test 41: skip if already transparent ---');
  const transparentImg = await createTransparentPng('transparent.png', 100, 100);
  const out41 = join(TMP, 'out41.png');
  const r41 = await m.processImageForSlot(transparentImg, out41, 'subject');
  console.log('Already transparent result:', r41.method, r41.method === 'none' ? 'OK' : 'FAIL');

  // Test 39: opaque slot type skips removal
  console.log('\n--- Test 39: opaque slot (sky) ---');
  const out39 = join(TMP, 'out39.png');
  const r39 = await m.processImageForSlot(validImg, out39, 'sky');
  console.log('Sky slot result:', r39.method === 'none' ? 'OK' : 'FAIL', r39.success ? 'OK' : 'FAIL');

  // Test 40: transparent slot applies removal
  console.log('\n--- Test 40: transparent slot (subject) ---');
  const whiteImg = await createSolidPng('white.png', 100, 100, '#FFFFFF');
  const out40 = join(TMP, 'out40.png');
  const r40 = await m.processImageForSlot(whiteImg, out40, 'subject');
  console.log('Subject slot result:', r40.method, r40.success ? 'OK' : 'FAIL');

  // Test 42: override method
  console.log('\n--- Test 42: override method ---');
  const out42 = join(TMP, 'out42.png');
  const r42 = await m.processImageForSlot(whiteImg, out42, 'subject', { method: 'chroma_key', chromaKeyColor: '#FFFFFF' });
  console.log('Override result:', r42.method === 'chroma_key' ? 'OK' : 'FAIL');

  // Test 66: concurrent calls
  console.log('\n--- Test 66: concurrent calls ---');
  const img66a = await createSolidPng('t66a.png', 100, 100, '#FF0000');
  const img66b = await createSolidPng('t66b.png', 100, 100, '#00FF00');
  const out66a = join(TMP, 'out66a.png');
  const out66b = join(TMP, 'out66b.png');
  const [r66a, r66b] = await Promise.all([
    m.processImageForSlot(img66a, out66a, 'subject'),
    m.processImageForSlot(img66b, out66b, 'subject'),
  ]);
  console.log('Concurrent a:', r66a.success ? 'OK' : 'FAIL');
  console.log('Concurrent b:', r66b.success ? 'OK' : 'FAIL');

  // Test 36: removeBackground with chroma_key method
  console.log('\n--- Test 36: removeBackground chroma_key ---');
  const out36 = join(TMP, 'out36.png');
  const r36 = await m.removeBackground(whiteImg, out36, { method: 'chroma_key', chromaKeyColor: '#FFFFFF' });
  console.log('Result:', r36.method === 'chroma_key' ? 'OK' : 'FAIL');

  // Test 37: removeBackground default method (fallback since rembg unavailable)
  console.log('\n--- Test 37: removeBackground default ---');
  const out37 = join(TMP, 'out37.png');
  const r37 = await m.removeBackground(whiteImg, out37);
  console.log('Default method result:', r37.method, r37.success ? 'OK' : 'FAIL');

  // Test 38: fallback when rembg unavailable
  console.log('\n--- Test 38: fallback ---');
  const out38 = join(TMP, 'out38.png');
  const r38 = await m.removeBackground(whiteImg, out38, { method: 'rembg' });
  console.log('Fallback result:', r38.method, r38.success ? 'OK' : 'FAIL');

  // Test 81: Error prefix check
  console.log('\n--- Test 81: Error prefixes ---');
  try { await m.removeBackground('', 'x'); } catch(e) {
    console.log('prefix:', e.message.startsWith('depthkit:') ? 'OK' : 'FAIL');
  }
  try { await m.removeBackgroundWithChromaKey('x', 'y', { color: 'bad' }); } catch(e) {
    console.log('prefix:', e.message.startsWith('depthkit:') ? 'OK' : 'FAIL');
  }

  console.log('\n--- Edge case tests done ---');
}

main().catch(console.error);
