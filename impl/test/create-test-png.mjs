// Creates small solid-color test PNGs for integration tests
import fs from 'fs';
import path from 'path';

// Minimal PNG creation using zlib
import zlib from 'zlib';

function createPNG(width, height, r, g, b, a = 255) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // color type: RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace
  const ihdr = createChunk('IHDR', ihdrData);

  // IDAT chunk - raw pixel data
  const rawData = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const offset = y * (1 + width * 4);
    rawData[offset] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * 4;
      rawData[px] = r;
      rawData[px + 1] = g;
      rawData[px + 2] = b;
      rawData[px + 3] = a;
    }
  }
  const compressed = zlib.deflateSync(rawData);
  const idat = createChunk('IDAT', compressed);

  // IEND chunk
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuffer, data]);

  // CRC32
  let crc = 0xffffffff;
  for (let i = 0; i < crcData.length; i++) {
    crc ^= crcData[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  crc ^= 0xffffffff;
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc >>> 0, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

// Create test directory
const dir = '/private/tmp/claude/depthkit-test';
fs.mkdirSync(dir, { recursive: true });

// Create test PNGs
const files = {
  'red.png': createPNG(100, 100, 255, 0, 0),
  'blue.png': createPNG(100, 100, 0, 0, 255),
  'green.png': createPNG(50, 50, 0, 255, 0),
  'white.png': createPNG(100, 100, 255, 255, 255),
  'red_80x100.png': createPNG(80, 100, 255, 0, 0),
  'blue_100x80.png': createPNG(100, 80, 0, 0, 255),
  'transparent.png': createPNG(100, 100, 255, 0, 0, 128),
};

for (const [name, data] of Object.entries(files)) {
  const filePath = path.join(dir, name);
  fs.writeFileSync(filePath, data);
  console.log(`Created: ${filePath} (${data.length} bytes)`);
}

console.log('All test PNGs created!');
