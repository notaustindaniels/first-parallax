import { initRegistries } from '../dist/registry.js';
import { renderTestClip } from '../dist/tools/test-render.js';
import path from 'path';
import fs from 'fs';

const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();
const FIXTURES = path.resolve('test/fixtures/tuning/close_up');
const manifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 2,
    start_time: 0,
    geometry: 'close_up',
    camera: 'static',
    planes: {
      backdrop: { src: path.join(FIXTURES, 'backdrop.png') },
      subject: { src: path.join(FIXTURES, 'subject.png') },
    }
  }]
};
const outputPath = path.resolve('test/output/066/test-single.mp4');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
try {
  const result = await renderTestClip({
    manifest,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    quality: 'draft',
    maxDuration: 2,
    extractKeyframes: false,
    gpu: true,
    debug: true,
  });
  console.log('SUCCESS:', result.orchestratorResult.totalFrames, 'frames');
} catch(e) {
  console.error('ERROR:', e.message);
}
