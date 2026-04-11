// Creates test PNG images for OBJ-059 stage geometry tuning
// 6 images for the 6 slots: sky, backdrop, floor, midground, subject, near_fg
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
 * @param {number} width
 * @param {number} height
 * @param {number} r 0-255
 * @param {number} g 0-255
 * @param {number} b 0-255
 * @param {number|undefined} a 0-255, undefined = no alpha (RGB)
 */
function createSolidPNG(width, height, r, g, b, a) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const hasAlpha = a !== undefined;
  const colorType = hasAlpha ? 6 : 2; // 6 = RGBA, 2 = RGB
  const bpp = hasAlpha ? 4 : 3;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;       // bit depth
  ihdr[9] = colorType;
  ihdr[10] = 0;      // compression
  ihdr[11] = 0;      // filter
  ihdr[12] = 0;      // interlace

  const rawRow = Buffer.alloc(1 + width * bpp);
  rawRow[0] = 0; // filter byte: None
  for (let x = 0; x < width; x++) {
    rawRow[1 + x * bpp] = r;
    rawRow[1 + x * bpp + 1] = g;
    rawRow[1 + x * bpp + 2] = b;
    if (hasAlpha) rawRow[1 + x * bpp + 3] = a;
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

const dir = path.join(__dirname, 'stage');
fs.mkdirSync(dir, { recursive: true });

// Create 6 images for 6 stage slots per test 7 spec
// sky: light blue, 1920x1080, opaque (RGB)
fs.writeFileSync(path.join(dir, 'sky.png'), createSolidPNG(1920, 1080, 135, 206, 235));

// backdrop: green, 1920x1080, opaque (RGB)
fs.writeFileSync(path.join(dir, 'backdrop.png'), createSolidPNG(1920, 1080, 0, 180, 0));

// floor: brown/gray, 1920x1080, opaque (RGB)
fs.writeFileSync(path.join(dir, 'floor.png'), createSolidPNG(1920, 1080, 139, 119, 101));

// midground: dark green, 1920x1080, opaque (RGB)
fs.writeFileSync(path.join(dir, 'midground.png'), createSolidPNG(1920, 1080, 0, 100, 0));

// subject: red on transparent background, 1080x1080, with alpha (RGBA)
fs.writeFileSync(path.join(dir, 'subject.png'), createSolidPNG(1080, 1080, 255, 0, 0, 200));

// near_fg: white dots on transparent, 1920x1080, with alpha (RGBA)
fs.writeFileSync(path.join(dir, 'near_fg.png'), createSolidPNG(1920, 1080, 255, 255, 255, 80));

// Additional test images
// blue backdrop for specific tests
fs.writeFileSync(path.join(dir, 'backdrop_blue.png'), createSolidPNG(1920, 1080, 0, 0, 255));

// red floor for specific tests
fs.writeFileSync(path.join(dir, 'floor_red.png'), createSolidPNG(1920, 1080, 255, 0, 0));

// gray floor
fs.writeFileSync(path.join(dir, 'floor_gray.png'), createSolidPNG(1920, 1080, 128, 128, 128));

// green backdrop
fs.writeFileSync(path.join(dir, 'backdrop_green.png'), createSolidPNG(1920, 1080, 0, 255, 0));

// cyan sky
fs.writeFileSync(path.join(dir, 'sky_cyan.png'), createSolidPNG(1920, 1080, 0, 255, 255));

// white backdrop for fog tests
fs.writeFileSync(path.join(dir, 'backdrop_white.png'), createSolidPNG(1920, 1080, 255, 255, 255));
fs.writeFileSync(path.join(dir, 'midground_white.png'), createSolidPNG(1920, 1080, 255, 255, 255));
fs.writeFileSync(path.join(dir, 'sky_white.png'), createSolidPNG(1920, 1080, 255, 255, 255));

// yellow near_fg (opaque for layering tests)
fs.writeFileSync(path.join(dir, 'near_fg_yellow.png'), createSolidPNG(1920, 1080, 255, 255, 0));

// subject_opaque (for layering tests)
fs.writeFileSync(path.join(dir, 'subject_opaque.png'), createSolidPNG(1080, 1080, 255, 0, 0));

// brown floor
fs.writeFileSync(path.join(dir, 'floor_brown.png'), createSolidPNG(1920, 1080, 139, 90, 43));

console.log('Stage test fixtures created in', dir);
console.log('Files:', fs.readdirSync(dir).join(', '));
