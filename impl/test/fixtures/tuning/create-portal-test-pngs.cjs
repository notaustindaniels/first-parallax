// Creates test PNG images for OBJ-064 portal geometry tuning
// 6 images for the 6 slots: frame_outer, frame_mid, frame_inner, frame_deep, backdrop, near_fg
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

function createPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const hasAlpha = a !== undefined;
  const colorType = hasAlpha ? 6 : 2;
  const bpp = hasAlpha ? 4 : 3;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;

  const rawRow = Buffer.alloc(1 + width * bpp);
  rawRow[0] = 0;
  for (let x = 0; x < width; x++) {
    rawRow[1 + x * bpp] = r;
    rawRow[1 + x * bpp + 1] = g;
    rawRow[1 + x * bpp + 2] = b;
    if (hasAlpha) rawRow[1 + x * bpp + 3] = a;
  }

  const rawData = Buffer.alloc(height * rawRow.length);
  for (let y = 0; y < height; y++) rawRow.copy(rawData, y * rawRow.length);

  const compressed = zlib.deflateSync(rawData, { level: 1 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Create portal-specific test PNGs with transparent centers for frame slots
function createFramePNG(width, height, r, g, b, borderWidth) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const bpp = 4; // RGBA
  const colorType = 6;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;

  const rawRows = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * bpp);
    row[0] = 0; // filter none
    for (let x = 0; x < width; x++) {
      const isBorder = x < borderWidth || x >= width - borderWidth ||
                       y < borderWidth || y >= height - borderWidth;
      row[1 + x * bpp] = r;
      row[1 + x * bpp + 1] = g;
      row[1 + x * bpp + 2] = b;
      row[1 + x * bpp + 3] = isBorder ? 255 : 0; // border opaque, center transparent
    }
    rawRows.push(row);
  }

  const rawData = Buffer.concat(rawRows);
  const compressed = zlib.deflateSync(rawData, { level: 1 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.join(__dirname, 'portal');
fs.mkdirSync(outDir, { recursive: true });

const images = [
  // Frame slots - RGBA with transparent centers (border frames)
  { name: 'frame_outer.png', fn: () => createFramePNG(512, 512, 160, 82, 45, 80) },   // brown frame
  { name: 'frame_mid.png', fn: () => createFramePNG(512, 512, 128, 128, 160, 60) },    // purple-gray frame
  { name: 'frame_inner.png', fn: () => createFramePNG(512, 512, 100, 150, 130, 50) },  // teal frame
  { name: 'frame_deep.png', fn: () => createFramePNG(512, 512, 180, 140, 80, 40) },    // gold frame
  // Backdrop - opaque RGB
  { name: 'backdrop.png', fn: () => createPNG(512, 512, 20, 40, 120) },                // deep blue vista
  // Near foreground - RGBA with partial alpha
  { name: 'near_fg.png', fn: () => createPNG(512, 512, 200, 200, 220, 80) },           // semi-transparent mist
];

for (const img of images) {
  const buf = img.fn();
  fs.writeFileSync(path.join(outDir, img.name), buf);
  console.log(`Created ${img.name} (${buf.length} bytes)`);
}

console.log(`\nAll ${images.length} portal test PNGs created in ${outDir}`);
