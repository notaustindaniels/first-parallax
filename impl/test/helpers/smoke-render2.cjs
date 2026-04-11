const { initRegistries } = require('../../dist/registry.js');
const { Orchestrator } = require('../../dist/engine/orchestrator.js');
const fs = require('fs');
const path = require('path');
const os = require('os');

async function main() {
  const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();
  const manifestPath = path.resolve('test/fixtures/e2e/smoke/manifest.json');
  const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const outputPath = path.join(os.tmpdir(), 'smoke_test_output.mp4');

  const orch = new Orchestrator({
    manifest: data,
    registry: manifestRegistry,
    geometryRegistry,
    cameraRegistry,
    outputPath,
    assetsDir: path.dirname(manifestPath),
    gpu: true,
    debug: false,
  });

  try {
    const result = await orch.render();
    console.log('SUCCESS');
    console.log('totalFrames:', result.totalFrames);
    console.log('videoDurationSeconds:', result.videoDurationSeconds);
    console.log('averageFrameMs:', result.averageFrameMs);
    console.log('outputPath:', result.outputPath);
    console.log('rendererInfo:', JSON.stringify(result.rendererInfo));
    console.log('audioResult:', result.audioResult);

    const { execSync } = require('child_process');
    const probe = JSON.parse(execSync(`ffprobe -v quiet -print_format json -show_format -show_streams "${outputPath}"`, { encoding: 'utf8' }));
    console.log('codec:', probe.streams[0].codec_name);
    console.log('width:', probe.streams[0].width);
    console.log('height:', probe.streams[0].height);
    console.log('duration:', probe.format.duration);
    console.log('streams:', probe.streams.length);
  } catch (e) {
    console.log('RENDER FAILED:', e.code || e.message);
    if (e.cause) console.log('cause:', e.cause.message);
    console.log(e.stack);
  }
}

main();
