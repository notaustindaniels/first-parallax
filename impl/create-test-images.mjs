import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

const dir = '/tmp/claude/depthkit-test';
fs.mkdirSync(dir, { recursive: true });

function makeImage(name, r, g, b, w=100, h=100) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (w * y + x) << 2;
      png.data[idx] = r;
      png.data[idx+1] = g;
      png.data[idx+2] = b;
      png.data[idx+3] = 255;
    }
  }
  fs.writeFileSync(path.join(dir, name), PNG.sync.write(png));
}

makeImage('red.png', 255, 0, 0);
makeImage('blue.png', 0, 0, 255);
makeImage('green.png', 0, 255, 0);
makeImage('white.png', 255, 255, 255);
makeImage('yellow.png', 255, 255, 0);
makeImage('big.png', 128, 128, 128, 4096, 4096);

console.log('Test images created in', dir);
