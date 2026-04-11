/**
 * Creates solid-color test PNG images for OBJ-068 transition testing.
 * Each geometry gets distinct solid colors so transitions are visually obvious.
 */
const fs = require('fs');
const path = require('path');

const BASE = path.join(__dirname, 'transitions');

// Minimal valid PNG generator for a solid color
function makePNG(width, height, r, g, b, a) {
  a = a !== undefined ? a : 255;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function crc32(buf) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
      }
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeB = Buffer.from(type);
    const crcData = Buffer.concat([typeB, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(crcData));
    return Buffer.concat([len, typeB, data, crc]);
  }

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // IDAT - raw pixel data
  const rowSize = 1 + width * 4; // filter byte + RGBA
  const rawData = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const offset = y * rowSize;
    rawData[offset] = 0; // No filter
    for (let x = 0; x < width; x++) {
      const px = offset + 1 + x * 4;
      rawData[px] = r;
      rawData[px + 1] = g;
      rawData[px + 2] = b;
      rawData[px + 3] = a;
    }
  }

  const zlib = require('zlib');
  const compressed = zlib.deflateSync(rawData);

  // IEND
  const iend = Buffer.alloc(0);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', iend),
  ]);
}

const W = 640;
const H = 360;

// Stage images - Scene A colors (blue theme)
const stageImages = {
  // Blue theme
  'backdrop_blue.png': [0, 0, 255],
  'floor_gray.png': [128, 128, 128],
  'subject_red.png': [255, 0, 0],
  // Red theme
  'backdrop_red.png': [255, 0, 0],
  'floor_brown.png': [139, 69, 19],
  'subject_green.png': [0, 255, 0],
  // Green theme
  'backdrop_green.png': [0, 128, 0],
  'floor_dark.png': [64, 64, 64],
  'subject_yellow.png': [255, 255, 0],
  // Orange/warm theme
  'backdrop_orange.png': [255, 165, 0],
  'floor_tan.png': [210, 180, 140],
  'subject_cyan.png': [0, 255, 255],
  // White theme (for opacity testing)
  'backdrop_white.png': [255, 255, 255],
  'floor_white.png': [255, 255, 255],
  'subject_white.png': [255, 255, 255],
  // Black theme (for opacity testing)
  'backdrop_black.png': [0, 0, 0],
  'floor_black.png': [0, 0, 0],
  'subject_black.png': [0, 0, 0],
  // Yellow theme
  'backdrop_yellow.png': [255, 255, 0],
  'floor_yellow.png': [200, 200, 0],
  'subject_purple.png': [128, 0, 128],
};

// Tunnel images
const tunnelImages = {
  'floor_brown.png': [139, 69, 19],
  'ceiling_dark.png': [64, 64, 64],
  'left_wall_green.png': [0, 128, 0],
  'right_wall_green.png': [0, 136, 0],
  'end_wall_purple.png': [128, 0, 128],
};

// Canyon images
const canyonImages = {
  'sky_cyan.png': [0, 200, 255],
  'left_wall_brown.png': [139, 90, 43],
  'right_wall_brown.png': [160, 100, 50],
  'floor_sandy.png': [194, 178, 128],
  'subject_rock.png': [120, 120, 120],
};

// Portal images
const portalImages = {
  'frame_outer_gold.png': [218, 165, 32],
  'frame_mid_silver.png': [192, 192, 192],
  'frame_inner_bronze.png': [205, 127, 50],
  'backdrop_dark.png': [20, 20, 40],
};

// Flyover images
const flyoverImages = {
  'sky_blue.png': [135, 206, 235],
  'ground_green.png': [34, 139, 34],
};

// Diorama images
const dioramaImages = {
  'backdrop_purple.png': [75, 0, 130],
  'subject_orange.png': [255, 140, 0],
};

// Panorama images
const panoramaImages = {
  'backdrop_sunset.png': [255, 99, 71],
};

// Close_up images
const closeUpImages = {
  'backdrop_teal.png': [0, 128, 128],
  'subject_pink.png': [255, 105, 180],
};

function writeImages(subdir, images, alpha) {
  const dir = path.join(BASE, subdir);
  fs.mkdirSync(dir, { recursive: true });
  for (const [filename, [r, g, b]] of Object.entries(images)) {
    const a = alpha !== undefined ? alpha : 255;
    const png = makePNG(W, H, r, g, b, a);
    fs.writeFileSync(path.join(dir, filename), png);
  }
}

// Write all images
writeImages('stage', stageImages);
writeImages('tunnel', tunnelImages);
writeImages('canyon', canyonImages);
writeImages('portal', portalImages);
writeImages('flyover', flyoverImages);
writeImages('diorama', dioramaImages);
writeImages('panorama', panoramaImages);
writeImages('close_up', closeUpImages);

console.log('Created transition test PNGs in', BASE);
console.log('Stage:', Object.keys(stageImages).length);
console.log('Tunnel:', Object.keys(tunnelImages).length);
console.log('Canyon:', Object.keys(canyonImages).length);
console.log('Portal:', Object.keys(portalImages).length);
console.log('Flyover:', Object.keys(flyoverImages).length);
console.log('Diorama:', Object.keys(dioramaImages).length);
console.log('Panorama:', Object.keys(panoramaImages).length);
console.log('Close_up:', Object.keys(closeUpImages).length);
