import { Orchestrator } from '../../dist/engine/orchestrator.js';
import { initRegistries } from '../../dist/registry.js';
import { loadManifestFromFile } from '../../dist/manifest/loader.js';

const bundle = initRegistries();
const result = await loadManifestFromFile('test/fixtures/e2e/benchmark/manifest.json', bundle.manifestRegistry);
if (!result.success) { console.log('FAIL: manifest load failed'); process.exit(1); }

const config = {
  manifest: result.manifest,
  registry: bundle.manifestRegistry,
  geometryRegistry: bundle.geometryRegistry,
  cameraRegistry: bundle.cameraRegistry,
  outputPath: '/tmp/test.mp4',
  gpu: true,
  skipValidation: true,
};

const orch = new Orchestrator(config);
console.log('OK: Orchestrator instantiated');
console.log('Type:', typeof orch.render);
