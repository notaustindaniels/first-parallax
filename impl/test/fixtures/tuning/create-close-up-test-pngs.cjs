// Creates test PNG images for OBJ-066 close_up geometry tuning
// 3 images for the 3 slots: backdrop (opaque), subject (RGBA), accent (RGBA)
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
  const colorType = 2; // RGB
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = colorType;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0);
    for (let x = 0; x < width; x++) rawData.push(r, g, b);
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function createRGBAPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const colorType = 6; // RGBA
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = colorType;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0);
    for (let x = 0; x < width; x++) rawData.push(r, g, b, a);
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Create a subject with circular shape on transparent background (RGBA)
function createSubjectPNG(width, height) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const colorType = 6; // RGBA
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = colorType;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const cx = width / 2, cy = height / 2, radius = Math.min(width, height) * 0.4;
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0);
    for (let x = 0; x < width; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < radius) {
        rawData.push(255, 0, 0, 255); // solid red
      } else {
        rawData.push(0, 0, 0, 0); // transparent
      }
    }
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Create accent with sparse dots on transparent background (RGBA)
function createAccentPNG(width, height) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const colorType = 6; // RGBA
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = colorType;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0);
    for (let x = 0; x < width; x++) {
      // Sparse white dots - every ~50px
      if ((x % 50 < 3) && (y % 50 < 3)) {
        rawData.push(255, 255, 255, 180); // semi-transparent white
      } else {
        rawData.push(0, 0, 0, 0); // transparent
      }
    }
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Create an opaque subject (no alpha) for edge case test
function createOpaqueSubjectPNG(width, height) {
  return createPNG(width, height, 255, 0, 0); // solid red, no alpha
}

const outDir = path.join(__dirname, 'close_up');
fs.mkdirSync(outDir, { recursive: true });

// backdrop: dark blue, opaque, 1920x1080
fs.writeFileSync(path.join(outDir, 'backdrop.png'), createPNG(1920, 1080, 20, 30, 80));
console.log('Created backdrop.png (1920x1080, opaque dark blue)');

// subject: red circle on transparent background, 1080x1080
fs.writeFileSync(path.join(outDir, 'subject.png'), createSubjectPNG(1080, 1080));
console.log('Created subject.png (1080x1080, RGBA red circle)');

// accent: sparse white dots on transparent background, 1920x1080
fs.writeFileSync(path.join(outDir, 'accent.png'), createAccentPNG(1920, 1080));
console.log('Created accent.png (1920x1080, RGBA sparse dots)');

// opaque subject: for edge case test 74
fs.writeFileSync(path.join(outDir, 'subject_opaque.png'), createOpaqueSubjectPNG(1080, 1080));
console.log('Created subject_opaque.png (1080x1080, RGB opaque red)');

console.log('All close_up test PNGs created.');
