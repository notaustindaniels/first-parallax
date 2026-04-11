/**
 * OBJ-219: Generate procedural test assets for the 45-second oner integration test.
 *
 * Creates:
 * - 3 panoramic textures (4096x1024) with colored gradients and text labels
 * - 3 floor textures (512x512) with distinct colors
 * - 7 object PNGs on transparent backgrounds (256x512)
 * - 1 silent 45-second MP3 audio file
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const OUTPUT_DIR = path.dirname(new URL(import.meta.url).pathname);

// Ensure output directory exists
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

/**
 * Create a solid color PNG with optional text-like pattern using sharp.
 */
async function createColorPNG(filename, width, height, r, g, b, a = 255) {
  const channels = a < 255 ? 4 : 3;
  const pixelSize = channels;
  const buf = Buffer.alloc(width * height * pixelSize);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * pixelSize;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      if (channels === 4) buf[idx + 3] = a;
    }
  }

  await sharp(buf, { raw: { width, height, channels } })
    .png()
    .toFile(path.join(OUTPUT_DIR, filename));
}

/**
 * Create a gradient panoramic texture with distinct colored bands.
 */
async function createPanorama(filename, width, height, baseR, baseG, baseB, label) {
  const channels = 3;
  const buf = Buffer.alloc(width * height * channels);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      // Horizontal gradient variation
      const xFactor = x / width;
      const yFactor = y / height;

      // Create a gradient with variation
      const r = Math.min(255, Math.max(0, Math.round(baseR + (xFactor * 40) - 20 + (yFactor * 30) - 15)));
      const g = Math.min(255, Math.max(0, Math.round(baseG + (xFactor * 40) - 20 - (yFactor * 20))));
      const b = Math.min(255, Math.max(0, Math.round(baseB + (Math.sin(xFactor * Math.PI * 4) * 15))));

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
    }
  }

  // Add a text-like label strip in the center (a brighter horizontal band)
  const labelY = Math.floor(height * 0.45);
  const labelH = Math.floor(height * 0.1);
  for (let y = labelY; y < labelY + labelH; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      // Make the label area brighter
      buf[idx] = Math.min(255, buf[idx] + 60);
      buf[idx + 1] = Math.min(255, buf[idx + 1] + 60);
      buf[idx + 2] = Math.min(255, buf[idx + 2] + 60);
    }
  }

  // Use sharp's text overlay capability for the label
  const textSvg = `<svg width="${width}" height="${height}">
    <text x="${width/2}" y="${height/2}"
          font-family="Arial, sans-serif" font-size="80" fill="white"
          text-anchor="middle" dominant-baseline="middle"
          stroke="black" stroke-width="2">${label}</text>
  </svg>`;

  const baseImage = sharp(buf, { raw: { width, height, channels } }).png();
  const textOverlay = Buffer.from(textSvg);

  await baseImage
    .composite([{ input: textOverlay, top: 0, left: 0 }])
    .toFile(path.join(OUTPUT_DIR, filename));

  console.log(`  Created ${filename} (${width}x${height})`);
}

/**
 * Create a floor texture with a pattern.
 */
async function createFloorTexture(filename, width, height, baseR, baseG, baseB) {
  const channels = 3;
  const buf = Buffer.alloc(width * height * channels);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      // Checkerboard-ish pattern for visual distinction
      const checker = ((Math.floor(x / 32) + Math.floor(y / 32)) % 2);
      const variation = checker * 20;

      buf[idx] = Math.min(255, Math.max(0, baseR + variation));
      buf[idx + 1] = Math.min(255, Math.max(0, baseG + variation));
      buf[idx + 2] = Math.min(255, Math.max(0, baseB + variation));
    }
  }

  await sharp(buf, { raw: { width, height, channels } })
    .png()
    .toFile(path.join(OUTPUT_DIR, filename));

  console.log(`  Created ${filename} (${width}x${height})`);
}

/**
 * Create an object PNG with transparency (colored shape on transparent background).
 */
async function createObjectPNG(filename, width, height, shapeType, r, g, b) {
  const channels = 4; // RGBA for transparency
  const buf = Buffer.alloc(width * height * channels);

  // Start fully transparent
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = 0;
    buf[i + 1] = 0;
    buf[i + 2] = 0;
    buf[i + 3] = 0;
  }

  const cx = width / 2;
  const cy = height / 2;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let inside = false;

      switch (shapeType) {
        case 'triangle': {
          // Triangle pointing up
          const topY = height * 0.1;
          const botY = height * 0.9;
          const triHeight = botY - topY;
          const relY = (y - topY) / triHeight;
          if (relY >= 0 && relY <= 1) {
            const halfWidth = (width * 0.4) * relY;
            inside = Math.abs(x - cx) <= halfWidth;
          }
          break;
        }
        case 'small_shape': {
          // Small ellipse
          const rx = width * 0.35;
          const ry = height * 0.25;
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          inside = (dx * dx + dy * dy) <= 1;
          break;
        }
        case 'rectangle': {
          // Horizontal rectangle (log)
          inside = x > width * 0.1 && x < width * 0.9 && y > height * 0.35 && y < height * 0.65;
          break;
        }
        case 'dots': {
          // Clustered dots (wildflowers)
          const dots = [
            [0.3, 0.3, 15], [0.5, 0.2, 12], [0.7, 0.35, 14],
            [0.2, 0.5, 10], [0.5, 0.5, 16], [0.8, 0.55, 11],
            [0.35, 0.7, 13], [0.6, 0.75, 12], [0.45, 0.45, 9],
          ];
          for (const [dx2, dy2, radius] of dots) {
            const ddx = x - dx2 * width;
            const ddy = y - dy2 * height;
            if (ddx * ddx + ddy * ddy <= radius * radius) {
              inside = true;
              break;
            }
          }
          break;
        }
        case 'circle': {
          // Circle (boulder)
          const radius = Math.min(width, height) * 0.35;
          const dx = x - cx;
          const dy = y - cy;
          inside = (dx * dx + dy * dy) <= radius * radius;
          break;
        }
        case 'tall_rect': {
          // Tall rectangle (rock pillar)
          inside = x > width * 0.25 && x < width * 0.75 && y > height * 0.05 && y < height * 0.95;
          break;
        }
        case 'blob': {
          // Organic blob (moss patch)
          const blobR = Math.min(width, height) * 0.3;
          const dx3 = x - cx;
          const dy3 = y - cy * 1.1;
          const angle = Math.atan2(dy3, dx3);
          const wobble = blobR * (0.8 + 0.2 * Math.sin(angle * 5));
          inside = (dx3 * dx3 + dy3 * dy3) <= wobble * wobble;
          break;
        }
      }

      if (inside) {
        const idx = (y * width + x) * channels;
        // Add slight shading variation
        const shade = 0.8 + 0.2 * (y / height);
        buf[idx] = Math.min(255, Math.round(r * shade));
        buf[idx + 1] = Math.min(255, Math.round(g * shade));
        buf[idx + 2] = Math.min(255, Math.round(b * shade));
        buf[idx + 3] = 255; // Fully opaque where shape is
      }
    }
  }

  await sharp(buf, { raw: { width, height, channels } })
    .png()
    .toFile(path.join(OUTPUT_DIR, filename));

  console.log(`  Created ${filename} (${width}x${height}, transparent bg)`);
}

async function main() {
  console.log('Generating OBJ-219 test assets...');
  console.log(`Output directory: ${OUTPUT_DIR}`);

  // Step 2: Panoramic textures (4096x1024)
  console.log('\nPanoramic textures:');
  await createPanorama('forest_pano.png', 4096, 1024, 26, 80, 10, 'FOREST PANORAMA');
  await createPanorama('meadow_tree_line_pano.png', 4096, 1024, 100, 140, 60, 'MEADOW PANORAMA');
  await createPanorama('rock_cliff_pano.png', 4096, 1024, 60, 60, 65, 'ROCK CLIFF PANORAMA');

  // Step 3: Floor textures (512x512)
  console.log('\nFloor textures:');
  await createFloorTexture('forest_floor_leaves.png', 512, 512, 100, 70, 30);  // Brown
  await createFloorTexture('grass_floor.png', 512, 512, 50, 120, 30);           // Green
  await createFloorTexture('rocky_ground.png', 512, 512, 60, 60, 65);           // Dark grey

  // Step 4: Object PNGs on transparent backgrounds (256x512)
  console.log('\nObject PNGs:');
  await createObjectPNG('pine_tree.png', 256, 512, 'triangle', 30, 130, 30);     // Green triangle
  await createObjectPNG('fern.png', 256, 512, 'small_shape', 40, 150, 40);       // Small green shape
  await createObjectPNG('fallen_log.png', 256, 512, 'rectangle', 120, 80, 30);   // Brown rectangle
  await createObjectPNG('wildflower.png', 256, 512, 'dots', 200, 100, 150);      // Colored dots
  await createObjectPNG('boulder.png', 256, 512, 'circle', 140, 140, 140);       // Grey circle
  await createObjectPNG('rock_pillar.png', 256, 512, 'tall_rect', 100, 100, 105);// Tall grey rectangle
  await createObjectPNG('moss_patch.png', 256, 512, 'blob', 50, 120, 40);        // Green blob

  console.log('\nAll image assets generated successfully!');
}

main().catch(err => { console.error(err); process.exit(1); });
