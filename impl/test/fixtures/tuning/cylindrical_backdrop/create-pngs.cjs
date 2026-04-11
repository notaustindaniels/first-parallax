// Creates test PNG images for OBJ-203 cylindrical backdrop geometry tuning
// Slots: panorama (required, cylinder), floor (required), ceiling, subject, near_fg_1, midground_1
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

function createSolidPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const hasAlpha = a !== undefined;
  const colorType = hasAlpha ? 6 : 2;
  const bpp = hasAlpha ? 4 : 3;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowBytes = 1 + width * bpp;
  const raw = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const offset = y * rowBytes;
    raw[offset] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * bpp;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      if (hasAlpha) raw[px + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Create a gradient PNG for the panorama (more visually interesting)
function createGradientPNG(width, height, r1, g1, b1, r2, g2, b2) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const colorType = 2; // RGB
  const bpp = 3;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;

  const rowBytes = 1 + width * bpp;
  const raw = Buffer.alloc(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const offset = y * rowBytes;
    raw[offset] = 0;
    const t = x => x / (width - 1);
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * bpp;
      const f = x / (width - 1);
      raw[px] = Math.round(r1 + (r2 - r1) * f);
      raw[px + 1] = Math.round(g1 + (g2 - g1) * f);
      raw[px + 2] = Math.round(b1 + (b2 - b1) * f);
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const dir = __dirname;

// panorama: wide panoramic image (4:1 aspect ratio) — gradient for visual interest
fs.writeFileSync(path.join(dir, 'panorama.png'), createGradientPNG(1024, 256, 40, 60, 100, 100, 40, 80));

// floor: ground texture (square)
fs.writeFileSync(path.join(dir, 'floor.png'), createSolidPNG(512, 512, 80, 100, 60));

// ceiling: overhead surface
fs.writeFileSync(path.join(dir, 'ceiling.png'), createSolidPNG(512, 512, 50, 50, 70));

// subject: transparent background subject
fs.writeFileSync(path.join(dir, 'subject.png'), createSolidPNG(256, 384, 200, 80, 80, 220));

// near_fg_1: foreground element with transparency
fs.writeFileSync(path.join(dir, 'near_fg_1.png'), createSolidPNG(256, 192, 60, 180, 80, 180));

// midground_1: midground element
fs.writeFileSync(path.join(dir, 'midground_1.png'), createSolidPNG(384, 384, 120, 90, 60));

console.log('Created 6 fixture PNGs for cylindrical_backdrop geometry');
