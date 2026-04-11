// Creates test PNG images for OBJ-063 diorama geometry tuning
// 6 images for the 6 slots: backdrop, wing_left, wing_right, midground, subject, near_fg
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

  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', compressed);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

const outDir = path.join(__dirname, 'diorama');
fs.mkdirSync(outDir, { recursive: true });

// Slot images per OBJ-063 test 8 requirements:
const images = [
  // backdrop: sky blue gradient (opaque), 1920x1080
  { name: 'backdrop.png',   w: 1920, h: 1080, r: 100, g: 149, b: 237, a: undefined },
  // backdrop_blue for specific tests
  { name: 'backdrop_blue.png', w: 1920, h: 1080, r: 0,   g: 0,   b: 255, a: undefined },
  // wing_left: dark forest green with alpha, 900x1400
  { name: 'wing_left.png',  w: 900,  h: 1400, r: 34,  g: 100, b: 34,  a: 200 },
  // wing_right: dark forest green with alpha, 900x1400
  { name: 'wing_right.png', w: 900,  h: 1400, r: 34,  g: 100, b: 34,  a: 200 },
  // wing images in bright yellow for foreshortening tests
  { name: 'wing_left_yellow.png',  w: 900,  h: 1400, r: 255, g: 255, b: 0, a: 200 },
  { name: 'wing_right_yellow.png', w: 900,  h: 1400, r: 255, g: 255, b: 0, a: 200 },
  // midground: olive/sage terrain silhouette with alpha, 1750x1100
  { name: 'midground.png',  w: 1750, h: 1100, r: 128, g: 128, b: 0,   a: 180 },
  // midground yellow for color tests
  { name: 'midground_yellow.png', w: 1750, h: 1100, r: 255, g: 255, b: 0, a: 180 },
  // subject: red/orange figure on transparent background, 600x600
  { name: 'subject.png',    w: 600,  h: 600,  r: 255, g: 69,  b: 0,   a: 220 },
  // subject red for specific tests
  { name: 'subject_red.png', w: 600, h: 600, r: 255, g: 0,   b: 0, a: 220 },
  // near_fg: proscenium arch frame on transparent, 1250x800
  { name: 'near_fg.png',    w: 1250, h: 800,  r: 200, g: 200, b: 200, a: 150 },
  // near_fg white for specific tests
  { name: 'near_fg_white.png', w: 1250, h: 800, r: 255, g: 255, b: 255, a: 150 },
  // White wings for fog test
  { name: 'wing_left_white.png',  w: 900, h: 1400, r: 255, g: 255, b: 255, a: 200 },
  { name: 'wing_right_white.png', w: 900, h: 1400, r: 255, g: 255, b: 255, a: 200 },
  // Green wings for specific tests
  { name: 'wing_left_green.png',  w: 900, h: 1400, r: 0, g: 200, b: 0, a: 200 },
  { name: 'wing_right_green.png', w: 900, h: 1400, r: 0, g: 200, b: 0, a: 200 },
  // backdrop white for fog tests
  { name: 'backdrop_white.png', w: 1920, h: 1080, r: 255, g: 255, b: 255, a: undefined },
];

for (const img of images) {
  const buf = createSolidPNG(img.w, img.h, img.r, img.g, img.b, img.a);
  fs.writeFileSync(path.join(outDir, img.name), buf);
  console.log(`Created ${img.name} (${img.w}x${img.h}, ${img.a !== undefined ? 'RGBA' : 'RGB'})`);
}

console.log(`\nAll diorama test images created in ${outDir}`);
