// Creates minimal PNG test fixtures for OBJ-039 tests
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

function createMinimalPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = a !== undefined ? 6 : 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const bpp = a !== undefined ? 4 : 3;
  const rawRow = Buffer.alloc(1 + width * bpp);
  rawRow[0] = 0;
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

const dir = '/private/tmp/claude/depthkit-test-fixtures';
fs.mkdirSync(dir, { recursive: true });

fs.writeFileSync(path.join(dir, 'red_100x75.png'), createMinimalPNG(100, 75, 255, 0, 0));
fs.writeFileSync(path.join(dir, 'blue_80x60.png'), createMinimalPNG(80, 60, 0, 0, 255));
fs.writeFileSync(path.join(dir, 'green_120x90.png'), createMinimalPNG(120, 90, 0, 255, 0));
fs.writeFileSync(path.join(dir, 'red_100x100.png'), createMinimalPNG(100, 100, 255, 0, 0));
fs.writeFileSync(path.join(dir, 'blue_100x100.png'), createMinimalPNG(100, 100, 0, 0, 255));
fs.writeFileSync(path.join(dir, 'green_100x100.png'), createMinimalPNG(100, 100, 0, 255, 0));
fs.writeFileSync(path.join(dir, 'bright_green_100x100.png'), createMinimalPNG(100, 100, 0, 255, 0));
fs.writeFileSync(path.join(dir, 'transparent_100x100.png'), createMinimalPNG(100, 100, 255, 0, 0, 128));
fs.writeFileSync(path.join(dir, 'dim150x90.png'), createMinimalPNG(150, 90, 100, 100, 100));

const tiny = createMinimalPNG(2, 2, 255, 0, 0);
fs.writeFileSync(path.join(dir, 'tiny_2x2.png'), tiny);
const tinyBase64 = tiny.toString('base64');
fs.writeFileSync(path.join(dir, 'tiny_data_uri.txt'), 'data:image/png;base64,' + tinyBase64);

fs.writeFileSync(path.join(dir, 'corrupt.png'), 'not an image at all');

console.log('Test fixtures created in', dir);
console.log('Files:', fs.readdirSync(dir).join(', '));
