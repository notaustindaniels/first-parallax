/**
 * OBJ-219: Render integration tests 41, 65, 66
 * Short 3-second oner render smoke test.
 */
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';
import sharp from 'sharp';

const FIXTURE_DIR = 'test/fixtures/oner-219';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    console.error(`  FAIL: ${message}`);
    failed++;
    return false;
  }
  console.log(`  PASS: ${message}`);
  passed++;
  return true;
}

const { initRegistries } = await import('./dist/registry.js');
const { Orchestrator } = await import('./dist/engine/orchestrator.js');
const registries = initRegistries();

// Create a simplified 3-second oner manifest for smoke testing
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'depthkit-219-render-'));
const assetsDir = tmpDir;
const outputPath = path.join(tmpDir, 'oner_3s.mp4');

// Generate minimal test assets
console.log('Generating minimal test assets...');

// Create a 4096x1024 solid color panorama
const panoBuffer = await sharp({
  create: { width: 4096, height: 1024, channels: 4, background: { r: 40, g: 100, b: 20, alpha: 255 } }
}).png().toBuffer();
const panoPath = path.join(tmpDir, 'test_pano.png');
fs.writeFileSync(panoPath, panoBuffer);

// Create a 512x512 solid color floor
const floorBuffer = await sharp({
  create: { width: 512, height: 512, channels: 4, background: { r: 80, g: 60, b: 40, alpha: 255 } }
}).png().toBuffer();
const floorPath = path.join(tmpDir, 'test_floor.png');
fs.writeFileSync(floorPath, floorBuffer);

// Create a 3-second silent audio file
try {
  execSync(`ffmpeg -y -f lavfi -i anullsrc=r=44100:cl=stereo -t 3 -q:a 9 -acodec libmp3lame "${path.join(tmpDir, 'silence_3s.mp3')}" 2>/dev/null`);
} catch {
  // If ffmpeg not available for audio, create without audio
}
const hasAudio = fs.existsSync(path.join(tmpDir, 'silence_3s.mp3'));

const smokeManifest = {
  version: '3.0',
  composition: {
    width: 640,
    height: 360,
    fps: 30,
    mode: 'oner',
    ...(hasAudio ? { audio: { src: path.join(tmpDir, 'silence_3s.mp3'), volume: 1.0 } } : {}),
  },
  scenes: [
    {
      id: 'smoke_scene',
      duration: 3,
      start_time: 0,
      geometry: 'cylindrical_backdrop',
      camera: 'slow_push_forward',
      planes: {
        panorama: { src: panoPath },
        floor: { src: floorPath },
      },
    },
  ],
  oner: {
    backdropRadius: 25,
    transitionDuration: 1.0,
    compositeCamera: {
      segments: [
        {
          path: 'slow_push_forward',
          startT: 0,
          endT: 1.0,
          blendIn: 0,
          blendOut: 0,
        },
      ],
    },
    regions: [
      {
        id: 'test_region',
        startT: 0,
        endT: 1.0,
        panoramaTexture: panoPath,
        fogConfig: { color: '#1a3a0a', near: 10, far: 35 },
        poolObjects: [],
        floorTexture: floorPath,
      },
    ],
  },
};

// ============================================================
// TEST 41: Short 3-second oner render smoke test
// ============================================================
console.log('\n=== TEST 41: 3-second oner render smoke test ===');
let renderResult = null;
const progressFrames = [];
try {
  const orch = new Orchestrator({
    manifest: smokeManifest,
    registry: registries.manifestRegistry,
    geometryRegistry: registries.geometryRegistry,
    cameraRegistry: registries.cameraRegistry,
    outputPath,
    assetsDir: tmpDir,
    gpu: true,
    skipValidation: true,
    encodingPreset: 'ultrafast',
    crf: 28,
    onProgress: (progress) => {
      progressFrames.push(progress);
    },
  });
  renderResult = await orch.render();
  assert(true, 'render() completes without throwing');
  assert(fs.existsSync(outputPath) || fs.existsSync(renderResult.outputPath), 'output file exists');

  // Check ffprobe
  const actualPath = fs.existsSync(outputPath) ? outputPath : renderResult.outputPath;
  const probeStr = execSync(`ffprobe -v quiet -print_format json -show_streams "${actualPath}"`, { encoding: 'utf-8' });
  const probe = JSON.parse(probeStr);
  const videoStream = probe.streams.find(s => s.codec_type === 'video');
  assert(videoStream !== undefined, 'ffprobe reports a video stream');

  const duration = parseFloat(videoStream.duration || '0');
  assert(duration > 2.5 && duration < 3.5, `video duration ≈ 3s (got ${duration}s)`);

} catch (e) {
  assert(false, `render threw: ${e.message}\n${e.stack}`);
}

// ============================================================
// TEST 65: Progress callback
// ============================================================
console.log('\n=== TEST 65: Render progress callback ===');
if (progressFrames.length > 0) {
  const first = progressFrames[0];
  assert(first.frame === 0 || first.frame === 1, `first frame is 0 or 1 (got ${first.frame})`);

  const last = progressFrames[progressFrames.length - 1];
  assert(last.frame >= 88, `last frame >= 88 (got ${last.frame})`);

  // Monotonically increasing
  let monotonic = true;
  for (let i = 1; i < progressFrames.length; i++) {
    if (progressFrames[i].frame < progressFrames[i-1].frame) {
      monotonic = false;
      break;
    }
  }
  assert(monotonic, 'frame numbers are monotonically increasing');

  assert(last.ratio > 0.95, `final ratio ≈ 1.0 (got ${last.ratio.toFixed(3)})`);
} else {
  assert(false, 'no progress frames received');
}

// ============================================================
// TEST 66: Result fields
// ============================================================
console.log('\n=== TEST 66: Orchestrator result fields ===');
if (renderResult) {
  assert(typeof renderResult.outputPath === 'string' && renderResult.outputPath.length > 0, 'result.outputPath is a non-empty string');
  assert(renderResult.totalFrames === 90, `result.totalFrames = 90 (got ${renderResult.totalFrames})`);
  assert(typeof renderResult.renderDurationMs === 'number' && renderResult.renderDurationMs > 0, `result.renderDurationMs > 0 (got ${renderResult.renderDurationMs})`);
  assert(Math.abs(renderResult.videoDurationSeconds - 3.0) < 0.1, `result.videoDurationSeconds ≈ 3.0 (got ${renderResult.videoDurationSeconds})`);
  assert(typeof renderResult.averageFrameMs === 'number' && renderResult.averageFrameMs > 0, `result.averageFrameMs > 0 (got ${renderResult.averageFrameMs})`);
  assert(renderResult.captureStats !== undefined, 'result.captureStats defined');
  assert(renderResult.encoderResult !== undefined, 'result.encoderResult defined');
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);

// Cleanup
try { fs.rmSync(tmpDir, { recursive: true }); } catch {}

if (failed > 0) process.exit(1);
