// Quick test: Single worker parallel render
import { initRegistries } from './dist/registry.js';
import { ParallelRenderer } from './dist/engine/parallel-renderer.js';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { PNG } from 'pngjs';

const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();
const tmpDir = path.join(os.tmpdir(), 'dk-083-q-' + Date.now());
await fs.mkdir(tmpDir, { recursive: true });
const imgDir = path.join(tmpDir, 'images');
await fs.mkdir(imgDir, { recursive: true });

function createTestImage(w, h, r, g, b) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (w * y + x) << 2;
      png.data[idx] = r; png.data[idx+1] = g; png.data[idx+2] = b; png.data[idx+3] = 255;
    }
  }
  return PNG.sync.write(png);
}
await fs.writeFile(path.join(imgDir, 'r.png'), createTestImage(320, 240, 255, 0, 0));
await fs.writeFile(path.join(imgDir, 'g.png'), createTestImage(320, 240, 0, 255, 0));
await fs.writeFile(path.join(imgDir, 'b.png'), createTestImage(320, 240, 0, 0, 255));

const manifest = {
  version: '3.0',
  composition: { width: 320, height: 240, fps: 10 },
  scenes: [{
    id: 'scene_001', duration: 0.5, start_time: 0,
    geometry: 'stage', camera: 'static',
    planes: {
      backdrop: { src: path.join(imgDir, 'r.png') },
      floor: { src: path.join(imgDir, 'g.png') },
      subject: { src: path.join(imgDir, 'b.png') },
    },
  }],
};

const outPath = path.join(tmpDir, 'out.mp4');
console.log('Starting parallel render with 1 worker...');
const pr = new ParallelRenderer({
  manifest,
  registry: manifestRegistry,
  geometryRegistry,
  cameraRegistry,
  outputPath: outPath,
  workers: 1,
  gpu: true,
  assetsDir: tmpDir,
  encodingPreset: 'ultrafast',
  debug: true,
});

try {
  const result = await pr.render();
  console.log('SUCCESS:', JSON.stringify({
    totalFrames: result.totalFrames,
    workersUsed: result.workersUsed,
    renderDurationMs: Math.round(result.renderDurationMs),
    speedup: result.speedup.toFixed(2),
  }));
} catch(e) {
  console.error('FAILED:', e.message);
  if (e.cause) console.error('Cause:', e.cause.message);
} finally {
  try { await fs.rm(tmpDir, { recursive: true, force: true }); } catch {}
}
