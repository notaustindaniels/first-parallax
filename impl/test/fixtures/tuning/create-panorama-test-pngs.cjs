// Creates test PNG images for OBJ-065 panorama geometry tuning
// 3 images for the 3 slots: backdrop, sky, ground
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

function createPNG(width, height, r, g, b) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const colorType = 2; // RGB, no alpha
  const bpp = 3;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0); // filter byte
    for (let x = 0; x < width; x++) {
      rawData.push(r, g, b);
    }
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData));

  const iend = Buffer.alloc(0);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', iend),
  ]);
}

const outDir = path.join(__dirname, 'panorama');
fs.mkdirSync(outDir, { recursive: true });

// backdrop: wide blue-ish panoramic
fs.writeFileSync(path.join(outDir, 'backdrop.png'), createPNG(1920, 540, 70, 130, 180));
// sky: light blue gradient
fs.writeFileSync(path.join(outDir, 'sky.png'), createPNG(1920, 540, 135, 190, 230));
// ground: brown/green terrain
fs.writeFileSync(path.join(outDir, 'ground.png'), createPNG(1920, 540, 90, 120, 60));

console.log('Created panorama test PNGs in', outDir);
