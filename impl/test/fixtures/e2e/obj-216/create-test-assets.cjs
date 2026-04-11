// OBJ-216 E2E test asset generator
// Creates minimal valid PNGs for all 3 scenes + silent audio
// Uses the same CRC32/zlib PNG construction pattern as test/fixtures/create-test-pngs.cjs
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(data) {
  let crc = 0xffffffff;
  const table = new Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c;
  }
  for (let i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crcData = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcData));
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

/**
 * Create a minimal valid PNG file
 * @param {number} width
 * @param {number} height
 * @param {number} r - Red 0-255
 * @param {number} g - Green 0-255
 * @param {number} b - Blue 0-255
 * @param {number} [a] - Alpha 0-255 (undefined = no alpha, color type 2; defined = RGBA, color type 6)
 * @returns {Buffer}
 */
function createMinimalPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = a !== undefined ? 6 : 2;  // color type: 6=RGBA, 2=RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const bpp = a !== undefined ? 4 : 3;
  const rawRow = Buffer.alloc(1 + width * bpp);
  rawRow[0] = 0; // filter none
  for (let x = 0; x < width; x++) {
    rawRow[1 + x * bpp] = r;
    rawRow[1 + x * bpp + 1] = g;
    rawRow[1 + x * bpp + 2] = b;
    if (a !== undefined) rawRow[1 + x * bpp + 3] = a;
  }

  const rawData = Buffer.alloc(rawRow.length * height);
  for (let y = 0; y < height; y++) rawRow.copy(rawData, y * rawRow.length);

  const compressed = zlib.deflateSync(rawData);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Ensure output directories exist
const baseDir = __dirname;
const imagesDir = path.join(baseDir, 'images');
const audioDir = path.join(baseDir, 'audio');
fs.mkdirSync(imagesDir, { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });

// Helper to parse hex color
function hex(color) {
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  return { r, g, b };
}

// ============================================================
// Scene 1: Forest/Stage geometry plane slots
// ============================================================

// forest_bg.png — 200x150 pixels, solid green #2d5016 — backdrop slot (no alpha)
const forestBg = hex('#2d5016');
fs.writeFileSync(path.join(imagesDir, 'forest_bg.png'),
  createMinimalPNG(200, 150, forestBg.r, forestBg.g, forestBg.b));

// forest_floor.png — 200x150 pixels, solid brown #4a3728 — floor slot (no alpha)
const forestFloor = hex('#4a3728');
fs.writeFileSync(path.join(imagesDir, 'forest_floor.png'),
  createMinimalPNG(200, 150, forestFloor.r, forestFloor.g, forestFloor.b));

// ancient_tree.png — 100x150 pixels, dark green #1a3a0a with alpha=200 — subject slot (RGBA)
const ancientTree = hex('#1a3a0a');
fs.writeFileSync(path.join(imagesDir, 'ancient_tree.png'),
  createMinimalPNG(100, 150, ancientTree.r, ancientTree.g, ancientTree.b, 200));

// ferns.png — 150x100 pixels, green #3a6b2a with alpha=180 — near_fg slot (RGBA)
const ferns = hex('#3a6b2a');
fs.writeFileSync(path.join(imagesDir, 'ferns.png'),
  createMinimalPNG(150, 100, ferns.r, ferns.g, ferns.b, 180));

// ============================================================
// Scene 2: Vertical Shaft geometry plane slots
// ============================================================

// ground_with_hole.png — 200x200, earthy green #5a7a3a with alpha (RGBA)
const groundHole = hex('#5a7a3a');
fs.writeFileSync(path.join(imagesDir, 'ground_with_hole.png'),
  createMinimalPNG(200, 200, groundHole.r, groundHole.g, groundHole.b, 200));

// soil_cross_section.png — 200x200, layered brown #6b4423 (no alpha)
const soilCross = hex('#6b4423');
fs.writeFileSync(path.join(imagesDir, 'soil_cross_section.png'),
  createMinimalPNG(200, 200, soilCross.r, soilCross.g, soilCross.b));

// rock_layers.png — 200x200, gray #5a5a5a (no alpha)
const rockLayers = hex('#5a5a5a');
fs.writeFileSync(path.join(imagesDir, 'rock_layers.png'),
  createMinimalPNG(200, 200, rockLayers.r, rockLayers.g, rockLayers.b));

// cave_floor.png — 100x100, dark gray #2a2a2a (no alpha)
const caveFloor = hex('#2a2a2a');
fs.writeFileSync(path.join(imagesDir, 'cave_floor.png'),
  createMinimalPNG(100, 100, caveFloor.r, caveFloor.g, caveFloor.b));

// bones_in_dirt.png — 80x60, cream #d4c4a0 with alpha=200 (RGBA)
const bones = hex('#d4c4a0');
fs.writeFileSync(path.join(imagesDir, 'bones_in_dirt.png'),
  createMinimalPNG(80, 60, bones.r, bones.g, bones.b, 200));

// tree_roots.png — 60x40, dark brown #3a2a1a with alpha=180 (RGBA)
const roots = hex('#3a2a1a');
fs.writeFileSync(path.join(imagesDir, 'tree_roots.png'),
  createMinimalPNG(60, 40, roots.r, roots.g, roots.b, 180));

// ============================================================
// Scene 3: Cavern geometry plane slots
// ============================================================

// cave_ceiling.png — 200x200, dark brown #1a1410 (no alpha)
const caveCeiling = hex('#1a1410');
fs.writeFileSync(path.join(imagesDir, 'cave_ceiling.png'),
  createMinimalPNG(200, 200, caveCeiling.r, caveCeiling.g, caveCeiling.b));

// cave_floor_rubble.png — 200x200, dark gray #2a2520 (no alpha)
const caveFloorRubble = hex('#2a2520');
fs.writeFileSync(path.join(imagesDir, 'cave_floor_rubble.png'),
  createMinimalPNG(200, 200, caveFloorRubble.r, caveFloorRubble.g, caveFloorRubble.b));

// cave_wall_left.png — 200x200, brown-gray #3a3530 (no alpha)
const caveWallL = hex('#3a3530');
fs.writeFileSync(path.join(imagesDir, 'cave_wall_left.png'),
  createMinimalPNG(200, 200, caveWallL.r, caveWallL.g, caveWallL.b));

// cave_wall_right.png — 200x200, brown-gray #353025 (no alpha)
const caveWallR = hex('#353025');
fs.writeFileSync(path.join(imagesDir, 'cave_wall_right.png'),
  createMinimalPNG(200, 200, caveWallR.r, caveWallR.g, caveWallR.b));

// cave_deep_darkness.png — 200x200, near-black #0a0a0f (no alpha)
const caveDeep = hex('#0a0a0f');
fs.writeFileSync(path.join(imagesDir, 'cave_deep_darkness.png'),
  createMinimalPNG(200, 200, caveDeep.r, caveDeep.g, caveDeep.b));

// light_beam.png — 80x120, warm yellow #ffd700 with alpha=150 (RGBA)
const lightBeam = hex('#ffd700');
fs.writeFileSync(path.join(imagesDir, 'light_beam.png'),
  createMinimalPNG(80, 120, lightBeam.r, lightBeam.g, lightBeam.b, 150));

// ancient_artifact.png — 60x80, gold #c4a040 with alpha=200 (RGBA)
const artifact = hex('#c4a040');
fs.writeFileSync(path.join(imagesDir, 'ancient_artifact.png'),
  createMinimalPNG(60, 80, artifact.r, artifact.g, artifact.b, 200));

// ============================================================
// Summary
// ============================================================
const allImages = fs.readdirSync(imagesDir).filter(f => f.endsWith('.png'));
console.log(`OBJ-216 test assets created in ${baseDir}`);
console.log(`Images (${allImages.length}):`, allImages.join(', '));
console.log('Audio dir ready at:', audioDir);
