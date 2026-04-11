const { PNG } = require('pngjs');
const fs = require('fs');
const path = require('path');

function createSolidPng(w, h, r, g, b, a, filename) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      png.data[idx] = r;
      png.data[idx+1] = g;
      png.data[idx+2] = b;
      png.data[idx+3] = a;
    }
  }
  const buf = PNG.sync.write(png);
  fs.writeFileSync(filename, buf);
  console.log('Created', filename, buf.length, 'bytes');
}

const dir = path.join(__dirname, 'images');
fs.mkdirSync(dir, { recursive: true });
createSolidPng(100, 100, 255, 0, 0, 255, path.join(dir, 'red.png'));
createSolidPng(100, 100, 0, 128, 0, 255, path.join(dir, 'green.png'));
createSolidPng(100, 100, 0, 0, 255, 255, path.join(dir, 'blue.png'));
createSolidPng(100, 100, 128, 128, 128, 255, path.join(dir, 'gray.png'));
createSolidPng(100, 100, 255, 255, 0, 255, path.join(dir, 'yellow.png'));
