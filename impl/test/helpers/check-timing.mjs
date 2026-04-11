import { resolveTimeline } from '../../dist/engine/scene-timing.js';
import { loadManifestFromFile } from '../../dist/manifest/loader.js';
import { initRegistries } from '../../dist/registry.js';

const bundle = initRegistries();
const result = await loadManifestFromFile('test/fixtures/e2e/benchmark/manifest.json', bundle.manifestRegistry);
if (!result.success) {
  console.log('Manifest load failed:', result.errors);
  process.exit(1);
}

const manifest = result.manifest;
const timeline = resolveTimeline(manifest, { durationSeconds: 60 });

console.log('Mode:', timeline.mode);
console.log('Total duration:', timeline.totalDuration);
console.log('Total frames:', timeline.totalFrames);
console.log('FPS:', timeline.fps);
console.log('Scenes:', timeline.scenes.length);
timeline.scenes.forEach((s, i) => {
  console.log(`  Scene ${i}: id=${s.id} start=${s.startFrame} end=${s.endFrame} frames=${s.frameCount} startTime=${s.startTime.toFixed(3)} dur=${s.duration.toFixed(3)}`);
});
