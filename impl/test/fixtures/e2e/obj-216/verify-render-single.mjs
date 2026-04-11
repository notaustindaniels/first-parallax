// Test a single small render to debug the browser issue
import { initRegistries } from '../../../../dist/registry.js';
import { Orchestrator } from '../../../../dist/engine/orchestrator.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = os.tmpdir();

const rb = initRegistries();

const manifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'forest_test',
    duration: 3,
    start_time: 0,
    geometry: 'stage',
    camera: 'slow_push_forward',
    planes: {
      backdrop: { src: './images/forest_bg.png' },
      floor: { src: './images/forest_floor.png' },
      subject: { src: './images/ancient_tree.png' }
    }
  }]
};
const outputPath = path.join(tmpDir, 'obj216-single.mp4');

console.log('Starting single render test...');
console.log('Output:', outputPath);

try {
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast',
    debug: true
  });
  const result = await orch.render();
  console.log('PASS: Render completed');
  console.log('  totalFrames:', result.totalFrames);
  console.log('  duration:', result.videoDurationSeconds + 's');
  console.log('  avgFrame:', result.averageFrameMs + 'ms');
  console.log('  rendererInfo:', JSON.stringify(result.rendererInfo));
} catch (e) {
  console.log('FAIL: ' + e.message);
  if (e.cause) console.log('  Cause:', e.cause.message);
}
