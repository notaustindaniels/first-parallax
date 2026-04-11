#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const { initRegistries } = await import(path.join(ROOT, 'dist/registry.js'));
const { renderTestClip } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();

const FIXTURE_DIR = path.join(ROOT, 'test/fixtures/tuning/canyon');
const TMP = '/private/tmp/claude/depthkit-061-t95';
fs.mkdirSync(TMP, { recursive: true });

const planes = {};
for (const s of ['sky', 'left_wall', 'right_wall', 'floor']) {
  planes[s] = { src: path.join(FIXTURE_DIR, `${s}.png`) };
}

const manifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'canyon_test', duration: 0.2, start_time: 0,
    geometry: 'canyon', camera: 'static', planes,
  }],
};

const result = await renderTestClip({
  manifest, registry: manifestRegistry, geometryRegistry, cameraRegistry,
  outputPath: path.join(TMP, 'test95.mp4'),
  assetsDir: ROOT, quality: 'draft', extractKeyframes: true, gpu: true,
});

console.log('totalFrames:', result.orchestratorResult.totalFrames);
console.log('keyframePaths:', result.keyframePaths);
console.log('renderedDuration:', result.renderedDurationSeconds);
for (const kf of result.keyframePaths) {
  console.log(`  ${kf} exists: ${fs.existsSync(kf)}`);
}
