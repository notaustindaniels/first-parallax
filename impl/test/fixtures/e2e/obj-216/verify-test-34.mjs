// Test 34: Orchestrator can be instantiated with OBJ-216 manifest
import { initRegistries } from '../../../../dist/registry.js';
import { Orchestrator } from '../../../../dist/engine/orchestrator.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(__dirname, 'manifest.json');
const rawManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

try {
  const rb = initRegistries();
  const tmpDir = os.tmpdir();
  const outputPath = path.join(tmpDir, 'obj216-test.mp4');

  const orchestrator = new Orchestrator({
    manifest: rawManifest,
    registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry,
    cameraRegistry: rb.cameraRegistry,
    outputPath: outputPath,
    assetsDir: __dirname,
    gpu: true,
    encodingPreset: 'ultrafast'
  });

  console.log('PASS test 34: Orchestrator instantiated successfully');
  console.log('  outputPath:', outputPath);
} catch (e) {
  console.log('FAIL test 34: Orchestrator instantiation failed');
  console.log('  Error:', e.message);
}
