import { Orchestrator } from '../../dist/engine/orchestrator.js';
import { initRegistries } from '../../dist/registry.js';
import path from 'path';
import os from 'os';

const registries = initRegistries();
const manifestPath = path.resolve('test/fixtures/e2e/smoke/manifest.json');
const outputPath = path.join(os.tmpdir(), 'depthkit-e2e', 'smoke', 'debug-output.mp4');

const orch = new Orchestrator({
  manifestPath,
  outputPath,
  gpu: true,
  verbose: true,
  registries,
});

try {
  const result = await orch.render();
  console.log('SUCCESS:', JSON.stringify(result, null, 2));
} catch (err) {
  console.error('FAILED:', err.message);
  console.error('Code:', err.code);
  console.error('Full error:', JSON.stringify(err, Object.getOwnPropertyNames(err), 2));
  if (err.cause) {
    console.error('Cause:', err.cause.message);
    if (err.cause.ffmpegLog) {
      console.error('FFmpeg Log:', err.cause.ffmpegLog);
    }
  }
}
