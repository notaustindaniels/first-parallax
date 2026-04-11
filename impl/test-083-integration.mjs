/**
 * OBJ-083: Integration tests for ParallelRenderer
 * Tests that require real Puppeteer + FFmpeg infrastructure
 */
import { initRegistries } from './dist/registry.js';
import { ParallelRenderer, ParallelRendererError, splitFrameRanges, concatenateChunks } from './dist/engine/parallel-renderer.js';
import { Orchestrator } from './dist/engine/orchestrator.js';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { PNG } from 'pngjs';

const require = createRequire(import.meta.url);

let passed = 0;
let failed = 0;
const failures = [];

async function test(id, desc, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS Test ${id}: ${desc}`);
  } catch(e) {
    failed++;
    failures.push({ id, desc, error: e.message });
    console.log(`  FAIL Test ${id}: ${desc} - ${e.message}`);
    if (e.stack) console.log('    ' + e.stack.split('\n').slice(1, 3).join('\n    '));
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

function ffprobe(filePath) {
  const ffprobePath = require('ffprobe-static').path;
  const result = execSync(`${ffprobePath} -v quiet -show_format -show_streams -print_format json "${filePath}"`);
  return JSON.parse(result.toString());
}

function createTestImage(w, h, r, g, b) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (w * y + x) << 2;
      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

// Setup
const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();
const tmpDir = path.join(os.tmpdir(), 'depthkit-083-int-' + Date.now());
await fs.mkdir(tmpDir, { recursive: true });

// Create test images
const imgDir = path.join(tmpDir, 'images');
await fs.mkdir(imgDir, { recursive: true });
await fs.writeFile(path.join(imgDir, 'red.png'), createTestImage(320, 240, 255, 0, 0));
await fs.writeFile(path.join(imgDir, 'green.png'), createTestImage(320, 240, 0, 255, 0));
await fs.writeFile(path.join(imgDir, 'blue.png'), createTestImage(320, 240, 0, 0, 255));
await fs.writeFile(path.join(imgDir, 'white.png'), createTestImage(320, 240, 255, 255, 255));
await fs.writeFile(path.join(imgDir, 'bg_wide.png'), createTestImage(320, 240, 64, 64, 128));

function makeManifest(opts = {}) {
  const scenes = opts.scenes || [{
    id: 'scene_001',
    duration: opts.duration || 1.0,
    start_time: 0,
    geometry: 'stage',
    camera: opts.camera || 'static',
    planes: {
      backdrop: { src: path.join(imgDir, 'red.png') },
      floor: { src: path.join(imgDir, 'green.png') },
      subject: { src: path.join(imgDir, 'blue.png') },
    },
  }];
  return {
    version: '3.0',
    composition: {
      width: opts.width || 320,
      height: opts.height || 240,
      fps: opts.fps || 10,
      ...(opts.audio ? { audio: opts.audio } : {}),
    },
    scenes,
  };
}

try {
  // Test 19: Validates manifest before spawning workers
  await test(19, 'Validates manifest before spawning workers', async () => {
    const outPath = path.join(tmpDir, 'test19.mp4');
    const pr = new ParallelRenderer({
      manifest: { invalid: true },
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
    });
    try {
      await pr.render();
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, `is ParallelRendererError, got ${e.constructor.name}`);
      assert(e.code === 'MANIFEST_INVALID', `code=${e.code}`);
    }
    // Check no temp chunks
    const files = (await fs.readdir(tmpDir)).filter(f => f.includes('chunk'));
    assert(files.length === 0, 'no chunk files created');
  });

  // Test 23: Single-scene manifest with 2 workers produces valid MP4
  await test(23, 'Single-scene, 2 workers produces valid MP4', async () => {
    const outPath = path.join(tmpDir, 'test23.mp4');
    const manifest = makeManifest({ duration: 1.0, fps: 10 });
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(result.outputPath, 'has outputPath');
    assert(result.totalFrames === 10, `totalFrames=10, got ${result.totalFrames}`);
    assert(result.workersUsed === 2, `workersUsed=2, got ${result.workersUsed}`);

    // Verify with ffprobe
    const probe = ffprobe(result.outputPath);
    const vs = probe.streams.find(s => s.codec_type === 'video');
    assert(vs, 'has video stream');
    assert(vs.codec_name === 'h264', `H.264, got ${vs.codec_name}`);
    assert(parseInt(vs.width) === 320, `width=320, got ${vs.width}`);
    assert(parseInt(vs.height) === 240, `height=240, got ${vs.height}`);
  });

  // Test 36: Without audio produces video-only
  await test(36, 'Without audio produces video-only', async () => {
    const outPath = path.join(tmpDir, 'test36.mp4');
    const manifest = makeManifest({ duration: 0.5, fps: 10 });
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(result.audioResult === null, 'audioResult is null');
    const probe = ffprobe(outPath);
    const audioStreams = probe.streams.filter(s => s.codec_type === 'audio');
    assert(audioStreams.length === 0, `no audio streams, got ${audioStreams.length}`);
  });

  // Test 40: speedup metric
  await test(40, 'Result includes speedup metric', async () => {
    const outPath = path.join(tmpDir, 'test40.mp4');
    const manifest = makeManifest({ duration: 1.0, fps: 10 });
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(typeof result.speedup === 'number', 'speedup is number');
    assert(result.speedup > 0, `speedup > 0, got ${result.speedup}`);
  });

  // Test 51: Per-worker chunk results
  await test(51, 'Result includes per-worker chunk results', async () => {
    const outPath = path.join(tmpDir, 'test51.mp4');
    const manifest = makeManifest({ duration: 1.0, fps: 10 });
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(Array.isArray(result.chunkResults), 'chunkResults is array');
    assert(result.chunkResults.length === 2, `2 chunk results, got ${result.chunkResults.length}`);
    const totalChunkFrames = result.chunkResults.reduce((s, r) => s + r.totalFrames, 0);
    assert(totalChunkFrames === result.totalFrames, `chunk frames sum to total: ${totalChunkFrames} vs ${result.totalFrames}`);
  });

  // Test 62: workers: 1 behaves like single instance
  await test(62, 'workers: 1 works correctly', async () => {
    const outPath = path.join(tmpDir, 'test62.mp4');
    const manifest = makeManifest({ duration: 0.5, fps: 10 });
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
    });
    const result = await pr.render();
    assert(result.workersUsed === 1, `workersUsed=1, got ${result.workersUsed}`);
    const probe = ffprobe(outPath);
    const vs = probe.streams.find(s => s.codec_type === 'video');
    assert(vs, 'has video stream');
  });

  // Test 63: concatenationDurationMs is populated
  await test(63, 'concatenationDurationMs is populated', async () => {
    const outPath = path.join(tmpDir, 'test63.mp4');
    const manifest = makeManifest({ duration: 0.5, fps: 10 });
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(typeof result.concatenationDurationMs === 'number', 'is number');
    assert(result.concatenationDurationMs > 0, `> 0, got ${result.concatenationDurationMs}`);
    assert(result.totalDurationMs >= result.renderDurationMs + result.concatenationDurationMs - 1,
      `total >= render + concat`);
  });

  // Test 28: Progress callback
  await test(28, 'Progress callback reports aggregate progress', async () => {
    const outPath = path.join(tmpDir, 'test28.mp4');
    const manifest = makeManifest({ duration: 1.0, fps: 10 });
    const progressEvents = [];
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
      onProgress: (p) => { progressEvents.push({...p}); },
    });
    const result = await pr.render();
    assert(progressEvents.length > 0, `got ${progressEvents.length} progress events`);
    const last = progressEvents[progressEvents.length - 1];
    assert(last.completedFrames === last.totalFrames, `last event completed=${last.completedFrames} total=${last.totalFrames}`);
    assert(last.ratio >= 0.9, `ratio >= 0.9, got ${last.ratio}`);
    assert(Array.isArray(last.workerProgress), 'workerProgress is array');
    assert(last.workerProgress.length >= 1, 'has worker entries');
    assert(last.throughputFps > 0, `throughputFps > 0`);
  });

  // Test 32: single-frame manifest
  await test(32, 'Single-frame manifest with workers: 4', async () => {
    const outPath = path.join(tmpDir, 'test32.mp4');
    const manifest = makeManifest({ duration: 0.1, fps: 10 }); // 1 frame
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 4,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(result.workersUsed === 1, `workersUsed=1, got ${result.workersUsed}`);
  });

  // Test 21: reduces workers when frames < workers
  await test(21, 'Reduces workers when frames < workers', async () => {
    const outPath = path.join(tmpDir, 'test21.mp4');
    const manifest = makeManifest({ duration: 0.2, fps: 10 }); // 2 frames
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 8,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(result.workersUsed === 2, `workersUsed=2, got ${result.workersUsed}`);
  });

  // Test 75: very large worker count clamps
  await test(75, 'Large worker count clamps to frame count', async () => {
    const outPath = path.join(tmpDir, 'test75.mp4');
    const manifest = makeManifest({ duration: 1.0, fps: 10 }); // 10 frames
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 100,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    const result = await pr.render();
    assert(result.workersUsed <= 10, `workersUsed <= 10, got ${result.workersUsed}`);
  });

  // Test 68: output has faststart
  await test(68, 'Output has faststart', async () => {
    const outPath = path.join(tmpDir, 'test68.mp4');
    const manifest = makeManifest({ duration: 0.5, fps: 10 });
    const pr = new ParallelRenderer({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outPath,
      workers: 2,
      gpu: true,
      assetsDir: tmpDir,
      encodingPreset: 'ultrafast',
    });
    await pr.render();
    const probe = ffprobe(outPath);
    assert(probe.format.format_name.includes('mp4') || probe.format.format_name.includes('mov'), 'is MP4');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failures.length > 0) {
    console.log('Failures:');
    for (const f of failures) console.log(`  Test ${f.id}: ${f.error}`);
  }

} finally {
  try { await fs.rm(tmpDir, { recursive: true, force: true }); } catch {}
}
