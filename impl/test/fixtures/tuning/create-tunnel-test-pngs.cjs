// Creates test PNG images for OBJ-060 tunnel geometry tuning
// 5 images for the 5 slots: floor, ceiling, left_wall, right_wall, end_wall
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
 * Create a solid-color PNG with optional alpha channel.
 */
function createSolidPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const hasAlpha = a !== undefined;
  const colorType = hasAlpha ? 6 : 2; // 6 = RGBA, 2 = RGB
  const bpp = hasAlpha ? 4 : 3;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rawRow = Buffer.alloc(1 + width * bpp);
  rawRow[0] = 0;
  for (let x = 0; x < width; x++) {
    rawRow[1 + x * bpp] = r;
    rawRow[1 + x * bpp + 1] = g;
    rawRow[1 + x * bpp + 2] = b;
    if (hasAlpha) rawRow[1 + x * bpp + 3] = a;
  }

  const rows = [];
  for (let y = 0; y < height; y++) rows.push(rawRow);
  const raw = Buffer.concat(rows);
  const compressed = zlib.deflateSync(raw);

  const iend = Buffer.alloc(0);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', iend),
  ]);
}

const dir = path.join(__dirname, 'tunnel');
fs.mkdirSync(dir, { recursive: true });

// --- Core slot images ---

// floor: brown/gray ground texture, opaque, 800x5000 (elongated for 8x50 aspect)
fs.writeFileSync(path.join(dir, 'floor.png'), createSolidPNG(800, 5000, 139, 90, 43));

// ceiling: dark gray overhead, opaque, 800x5000
fs.writeFileSync(path.join(dir, 'ceiling.png'), createSolidPNG(800, 5000, 80, 80, 80));

// left_wall: dark red/brick, opaque, 5000x600 (for 50x6 aspect)
fs.writeFileSync(path.join(dir, 'left_wall.png'), createSolidPNG(5000, 600, 139, 50, 50));

// right_wall: dark red/brick, opaque, 5000x600
fs.writeFileSync(path.join(dir, 'right_wall.png'), createSolidPNG(5000, 600, 139, 50, 50));

// end_wall: bright white/light source, opaque, 800x600 (for 8x6 aspect)
fs.writeFileSync(path.join(dir, 'end_wall.png'), createSolidPNG(800, 600, 255, 255, 255));

// --- Distinctly colored test images for visual assessment ---

// red floor
fs.writeFileSync(path.join(dir, 'floor_red.png'), createSolidPNG(800, 5000, 255, 0, 0));

// brown floor
fs.writeFileSync(path.join(dir, 'floor_brown.png'), createSolidPNG(800, 5000, 139, 90, 43));

// gray floor
fs.writeFileSync(path.join(dir, 'floor_gray.png'), createSolidPNG(800, 5000, 128, 128, 128));

// green left wall
fs.writeFileSync(path.join(dir, 'left_wall_green.png'), createSolidPNG(5000, 600, 0, 255, 0));

// blue right wall
fs.writeFileSync(path.join(dir, 'right_wall_blue.png'), createSolidPNG(5000, 600, 0, 0, 255));

// gray walls
fs.writeFileSync(path.join(dir, 'wall_gray.png'), createSolidPNG(5000, 600, 128, 128, 128));

// yellow ceiling
fs.writeFileSync(path.join(dir, 'ceiling_yellow.png'), createSolidPNG(800, 5000, 255, 255, 0));

// dark ceiling
fs.writeFileSync(path.join(dir, 'ceiling_dark.png'), createSolidPNG(800, 5000, 40, 40, 40));

// white end wall
fs.writeFileSync(path.join(dir, 'end_wall_white.png'), createSolidPNG(800, 600, 255, 255, 255));

// blue end wall
fs.writeFileSync(path.join(dir, 'end_wall_blue.png'), createSolidPNG(800, 600, 0, 0, 255));

// dark end wall (for fog tests)
fs.writeFileSync(path.join(dir, 'end_wall_dark.png'), createSolidPNG(800, 600, 40, 40, 40));

// Checkerboard-like floor (just a solid for now — good enough for spatial tests)
fs.writeFileSync(path.join(dir, 'floor_checker.png'), createSolidPNG(800, 5000, 200, 200, 200));

console.log('Tunnel test fixtures created in', dir);
console.log('Files:', fs.readdirSync(dir).join(', '));
