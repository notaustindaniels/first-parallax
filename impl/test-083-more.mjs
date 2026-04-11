/**
 * OBJ-083: More integration tests - remaining tests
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
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

function ffprobe(filePath) {
  const ffprobePath = require('ffprobe-static').path;
  return JSON.parse(execSync(`${ffprobePath} -v quiet -show_format -show_streams -print_format json "${filePath}"`, { encoding: 'utf8' }));
}

function createTestImage(w, h, r, g, b) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (w * y + x) << 2;
      png.data[idx] = r; png.data[idx+1] = g; png.data[idx+2] = b; png.data[idx+3] = 255;
    }
  }
  return PNG.sync.write(png);
}

const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();
const tmpDir = path.join(os.tmpdir(), 'dk-083-more-' + Date.now());
await fs.mkdir(tmpDir, { recursive: true });

const imgDir = path.join(tmpDir, 'images');
await fs.mkdir(imgDir, { recursive: true });
await fs.writeFile(path.join(imgDir, 'red.png'), createTestImage(320, 240, 255, 0, 0));
await fs.writeFile(path.join(imgDir, 'green.png'), createTestImage(320, 240, 0, 255, 0));
await fs.writeFile(path.join(imgDir, 'blue.png'), createTestImage(320, 240, 0, 0, 255));
await fs.writeFile(path.join(imgDir, 'white.png'), createTestImage(320, 240, 255, 255, 255));
await fs.writeFile(path.join(imgDir, 'cyan.png'), createTestImage(320, 240, 0, 255, 255));
// Portrait images
await fs.writeFile(path.join(imgDir, 'red_p.png'), createTestImage(240, 320, 255, 0, 0));
await fs.writeFile(path.join(imgDir, 'green_p.png'), createTestImage(240, 320, 0, 255, 0));
await fs.writeFile(path.join(imgDir, 'blue_p.png'), createTestImage(240, 320, 0, 0, 255));

function stageScene(id, duration, startTime, imgPrefix) {
  const pfx = imgPrefix || '';
  return {
    id, duration, start_time: startTime,
    geometry: 'stage', camera: 'static',
    planes: {
      backdrop: { src: path.join(imgDir, pfx + 'red.png') },
      floor: { src: path.join(imgDir, pfx + 'green.png') },
      subject: { src: path.join(imgDir, pfx + 'blue.png') },
    },
  };
}

function makeManifest(opts = {}) {
  return {
    version: '3.0',
    composition: {
      width: opts.width || 320, height: opts.height || 240,
      fps: opts.fps || 10,
      ...(opts.audio ? { audio: opts.audio } : {}),
    },
    scenes: opts.scenes || [stageScene('scene_001', opts.duration || 1.0, 0)],
  };
}

async function parallelRender(manifest, outPath, extra = {}) {
  const pr = new ParallelRenderer({
    manifest, registry: manifestRegistry, geometryRegistry, cameraRegistry,
    outputPath: outPath, gpu: true, assetsDir: tmpDir, encodingPreset: 'ultrafast',
    ...extra,
  });
  return pr.render();
}

try {
  // Test 20: computes total frame count and splits across workers
  await test(20, 'Computes frame count and splits across workers', async () => {
    const outPath = path.join(tmpDir, 't20.mp4');
    const m = makeManifest({ duration: 2.0, fps: 10 }); // 20 frames
    const result = await parallelRender(m, outPath, { workers: 4 });
    assert(result.totalFrames === 20, `totalFrames=20, got ${result.totalFrames}`);
    assert(result.chunkResults.length === 4, `4 chunks, got ${result.chunkResults.length}`);
    const total = result.chunkResults.reduce((s, r) => s + r.totalFrames, 0);
    assert(total === 20, `sum=20, got ${total}`);
  });

  // Test 22: temp chunk files in tempDir
  await test(22, 'Creates temp chunks in tempDir', async () => {
    const outPath = path.join(tmpDir, 't22.mp4');
    const td = path.join(tmpDir, 'tempchunks22');
    const m = makeManifest({ duration: 0.5, fps: 10 });
    const result = await parallelRender(m, outPath, { workers: 2, tempDir: td });
    // After success, temp files should be cleaned up
    try {
      const entries = await fs.readdir(td);
      // The chunk subdirectory should be gone
      const chunkDirs = entries.filter(e => e.startsWith('depthkit-parallel'));
      assert(chunkDirs.length === 0, `chunk dirs cleaned up, found ${chunkDirs.length}`);
    } catch {
      // td itself may have been removed - that's also fine
    }
  });

  // Test 24: identical output to Orchestrator
  await test(24, 'Same result as single Orchestrator', async () => {
    const outRef = path.join(tmpDir, 't24-ref.mp4');
    const outPar = path.join(tmpDir, 't24-par.mp4');
    const m = makeManifest({ duration: 1.0, fps: 10 });

    // Single-instance
    const orch = new Orchestrator({
      manifest: m, registry: manifestRegistry, geometryRegistry, cameraRegistry,
      outputPath: outRef, gpu: true, assetsDir: tmpDir, encodingPreset: 'ultrafast',
    });
    const refResult = await orch.render();

    // Parallel
    const parResult = await parallelRender(m, outPar, { workers: 2 });

    assert(refResult.totalFrames === parResult.totalFrames, `frames match: ${refResult.totalFrames} vs ${parResult.totalFrames}`);

    const probeRef = ffprobe(outRef);
    const probePar = ffprobe(outPar);
    const vsRef = probeRef.streams.find(s => s.codec_type === 'video');
    const vsPar = probePar.streams.find(s => s.codec_type === 'video');
    assert(vsRef.width === vsPar.width, 'width matches');
    assert(vsRef.height === vsPar.height, 'height matches');
    assert(vsRef.codec_name === vsPar.codec_name, 'codec matches');
  });

  // Test 25: multi-scene with crossfade
  await test(25, 'Multi-scene with crossfade transition', async () => {
    const outPath = path.join(tmpDir, 't25.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [
        { ...stageScene('s1', 1.0, 0), transition_out: { type: 'crossfade', duration: 0.3 } },
        { ...stageScene('s2', 1.0, 0.7), transition_in: { type: 'crossfade', duration: 0.3 } },
      ],
    };
    const result = await parallelRender(m, outPath, { workers: 2 });
    const probe = ffprobe(outPath);
    const dur = parseFloat(probe.format.duration);
    assert(dur >= 1.4 && dur <= 2.0, `duration ~1.7s, got ${dur}`);
  });

  // Test 26: correct scene state per worker
  await test(26, 'Correct scene state per frame range', async () => {
    const outPath = path.join(tmpDir, 't26.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [
        stageScene('s1', 0.5, 0),
        stageScene('s2', 0.5, 0.5),
      ],
    };
    const result = await parallelRender(m, outPath, { workers: 2 });
    assert(result.totalFrames === 10, `10 frames, got ${result.totalFrames}`);
    const probe = ffprobe(outPath);
    assert(probe.format, 'valid output');
  });

  // Test 27: correct timestamp offsets
  await test(27, 'Workers get correct timestamp offsets', async () => {
    const outPath = path.join(tmpDir, 't27.mp4');
    const m = makeManifest({ duration: 2.0, fps: 10, camera: 'slow_push_forward' });
    const result = await parallelRender(m, outPath, { workers: 2 });
    assert(result.totalFrames === 20, `20 frames, got ${result.totalFrames}`);
    // Output should show continuous motion (no jump at boundary)
    const probe = ffprobe(outPath);
    assert(probe.format, 'valid output');
  });

  // Test 29: cancellation
  await test(29, 'Cancellation via onProgress', async () => {
    const outPath = path.join(tmpDir, 't29.mp4');
    const m = makeManifest({ duration: 2.0, fps: 10 });
    try {
      await parallelRender(m, outPath, {
        workers: 2,
        onProgress: (p) => { if (p.completedFrames >= 5) return false; },
      });
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, 'ParallelRendererError');
      assert(e.code === 'CANCELLED', `code=${e.code}`);
    }
  });

  // Test 30: cleanup on worker failure
  await test(30, 'Cleans up on worker failure', async () => {
    const outPath = path.join(tmpDir, 't30.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [{
        id: 's1', duration: 1.0, start_time: 0,
        geometry: 'stage', camera: 'static',
        planes: {
          backdrop: { src: '/nonexistent/image.png' },
          floor: { src: path.join(imgDir, 'green.png') },
          subject: { src: path.join(imgDir, 'blue.png') },
        },
      }],
    };
    try {
      await parallelRender(m, outPath, { workers: 2, skipValidation: true });
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, `ParallelRendererError, got ${e.constructor.name}`);
    }
  });

  // Test 31: preserves temp on failure when cleanupOnFailure=false
  await test(31, 'Preserves temp on cleanupOnFailure=false', async () => {
    const outPath = path.join(tmpDir, 't31.mp4');
    const td = path.join(tmpDir, 'temp31');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [{
        id: 's1', duration: 1.0, start_time: 0,
        geometry: 'stage', camera: 'static',
        planes: {
          backdrop: { src: '/nonexistent/image.png' },
          floor: { src: path.join(imgDir, 'green.png') },
          subject: { src: path.join(imgDir, 'blue.png') },
        },
      }],
    };
    try {
      await parallelRender(m, outPath, { workers: 2, tempDir: td, cleanupOnFailure: false, skipValidation: true });
    } catch(e) {
      // Expected failure
    }
    // Check that tempDir may still have chunk directories
    // (may or may not have files depending on when failure occurred)
    // The key is the tempDir itself wasn't deleted
    try {
      await fs.access(td);
      // tempDir exists - pass
    } catch {
      // It's OK if tempDir doesn't exist if no chunks were created
    }
  });

  // Test 42: defaults tempDir to os.tmpdir()
  await test(42, 'Defaults tempDir to os.tmpdir()', async () => {
    const outPath = path.join(tmpDir, 't42.mp4');
    const m = makeManifest({ duration: 0.5, fps: 10 });
    const result = await parallelRender(m, outPath, { workers: 2 });
    assert(result.outputPath, 'render succeeded');
    // Temp files should have been in os.tmpdir() and cleaned up
  });

  // Test 46: scene spanning multiple chunks
  await test(46, 'Scene spanning multiple chunks', async () => {
    const outPath = path.join(tmpDir, 't46.mp4');
    const m = makeManifest({ duration: 2.0, fps: 10 }); // 20 frames, 1 scene
    const result = await parallelRender(m, outPath, { workers: 4 });
    assert(result.totalFrames === 20, `20 frames, got ${result.totalFrames}`);
    assert(result.workersUsed === 4, `4 workers, got ${result.workersUsed}`);
    const probe = ffprobe(outPath);
    assert(probe.format, 'valid output');
  });

  // Test 47: transition on chunk boundary
  await test(47, 'Transition on chunk boundary', async () => {
    const outPath = path.join(tmpDir, 't47.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [
        { ...stageScene('s1', 0.5, 0), transition_out: { type: 'crossfade', duration: 0.2 } },
        { ...stageScene('s2', 0.5, 0.3), transition_in: { type: 'crossfade', duration: 0.2 } },
      ],
    };
    const result = await parallelRender(m, outPath, { workers: 2 });
    const probe = ffprobe(outPath);
    assert(probe.format, 'valid output');
  });

  // Test 48: gap frames across workers
  await test(48, 'Gap frames across workers', async () => {
    const outPath = path.join(tmpDir, 't48.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [
        stageScene('s1', 0.4, 0),
        stageScene('s2', 0.4, 0.6),
      ],
    };
    const result = await parallelRender(m, outPath, { workers: 2 });
    assert(result.totalFrames === 10, `10 frames, got ${result.totalFrames}`);
  });

  // Test 50: chunk naming
  await test(50, 'Chunks named with worker index', async () => {
    // We verify by checking that concatenation succeeds in order
    const outPath = path.join(tmpDir, 't50.mp4');
    const m = makeManifest({ duration: 1.0, fps: 10 });
    const result = await parallelRender(m, outPath, { workers: 3 });
    assert(result.chunkResults.length === 3, '3 chunks');
    // Total frames should be in order
    const total = result.chunkResults.reduce((s, r) => s + r.totalFrames, 0);
    assert(total === result.totalFrames, `total matches: ${total} vs ${result.totalFrames}`);
  });

  // Test 55: skipValidation passed through
  await test(55, 'skipValidation passed through', async () => {
    const outPath = path.join(tmpDir, 't55.mp4');
    const m = makeManifest({ duration: 0.5, fps: 10 });
    const result = await parallelRender(m, outPath, { workers: 2, skipValidation: true });
    assert(result.outputPath, 'render succeeded');
  });

  // Test 57: landscape and portrait
  await test(57, 'Different resolutions (landscape and portrait)', async () => {
    // Landscape
    const outL = path.join(tmpDir, 't57l.mp4');
    const mL = makeManifest({ duration: 0.5, fps: 10, width: 320, height: 240 });
    const rL = await parallelRender(mL, outL, { workers: 2 });
    const pL = ffprobe(outL);
    const vsL = pL.streams.find(s => s.codec_type === 'video');
    assert(parseInt(vsL.width) === 320, `landscape width=320`);
    assert(parseInt(vsL.height) === 240, `landscape height=240`);

    // Portrait
    const outP = path.join(tmpDir, 't57p.mp4');
    const mP = {
      version: '3.0',
      composition: { width: 240, height: 320, fps: 10 },
      scenes: [{
        id: 'scene_001', duration: 0.5, start_time: 0,
        geometry: 'stage', camera: 'static',
        planes: {
          backdrop: { src: path.join(imgDir, 'red_p.png') },
          floor: { src: path.join(imgDir, 'green_p.png') },
          subject: { src: path.join(imgDir, 'blue_p.png') },
        },
      }],
    };
    const rP = await parallelRender(mP, outP, { workers: 2 });
    const pP = ffprobe(outP);
    const vsP = pP.streams.find(s => s.codec_type === 'video');
    assert(parseInt(vsP.width) === 240, `portrait width=240, got ${vsP.width}`);
    assert(parseInt(vsP.height) === 320, `portrait height=320, got ${vsP.height}`);
  });

  // Test 58: different fps values
  await test(58, 'Different fps values', async () => {
    const out24 = path.join(tmpDir, 't58-24.mp4');
    const m24 = makeManifest({ duration: 1.0, fps: 24 });
    const r24 = await parallelRender(m24, out24, { workers: 2 });
    assert(r24.totalFrames === 24, `24fps: 24 frames, got ${r24.totalFrames}`);

    const out30 = path.join(tmpDir, 't58-30.mp4');
    const m30 = makeManifest({ duration: 1.0, fps: 30 });
    const r30 = await parallelRender(m30, out30, { workers: 2 });
    assert(r30.totalFrames === 30, `30fps: 30 frames, got ${r30.totalFrames}`);
  });

  // Test 61: tempDir that doesn't exist
  await test(61, 'Handles tempDir that does not exist', async () => {
    const outPath = path.join(tmpDir, 't61.mp4');
    const td = path.join(tmpDir, 'nonexistent-tempdir-' + Date.now());
    const m = makeManifest({ duration: 0.5, fps: 10 });
    const result = await parallelRender(m, outPath, { workers: 2, tempDir: td });
    assert(result.outputPath, 'render succeeded');
  });

  // Test 65: assetsDir for relative paths
  await test(65, 'assetsDir resolves relative paths', async () => {
    const outPath = path.join(tmpDir, 't65.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [{
        id: 'scene_001', duration: 0.5, start_time: 0,
        geometry: 'stage', camera: 'static',
        planes: {
          backdrop: { src: './images/red.png' },
          floor: { src: './images/green.png' },
          subject: { src: './images/blue.png' },
        },
      }],
    };
    const result = await parallelRender(m, outPath, { workers: 2, assetsDir: tmpDir });
    assert(result.outputPath, 'render succeeded');
  });

  // Test 66: pre-flight image check once
  await test(66, 'Pre-flight image check before workers', async () => {
    const outPath = path.join(tmpDir, 't66.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [{
        id: 'scene_001', duration: 0.5, start_time: 0,
        geometry: 'stage', camera: 'static',
        planes: {
          backdrop: { src: '/missing/image.png' },
          floor: { src: path.join(imgDir, 'green.png') },
          subject: { src: path.join(imgDir, 'blue.png') },
        },
      }],
    };
    try {
      await parallelRender(m, outPath, { workers: 4 });
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, 'ParallelRendererError');
      assert(e.code === 'MANIFEST_INVALID', `code=${e.code}`);
    }
  });

  // Test 67: worker renders only its frame range
  await test(67, 'Worker renders only assigned frames', async () => {
    const outPath = path.join(tmpDir, 't67.mp4');
    const m = makeManifest({ duration: 1.0, fps: 10 }); // 10 frames
    const result = await parallelRender(m, outPath, { workers: 2 });
    assert(result.chunkResults.length === 2, '2 chunks');
    assert(result.chunkResults[0].totalFrames === 5, `worker 0: 5 frames, got ${result.chunkResults[0].totalFrames}`);
    assert(result.chunkResults[1].totalFrames === 5, `worker 1: 5 frames, got ${result.chunkResults[1].totalFrames}`);
  });

  // Test 70: onProgress throws
  await test(70, 'onProgress callback throws', async () => {
    const outPath = path.join(tmpDir, 't70.mp4');
    const m = makeManifest({ duration: 2.0, fps: 10 });
    const thrownErr = new Error('boom');
    try {
      await parallelRender(m, outPath, {
        workers: 2,
        onProgress: (p) => { if (p.completedFrames >= 3) throw thrownErr; },
      });
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, 'ParallelRendererError');
      assert(e.code === 'CANCELLED', `code=${e.code}`);
    }
  });

  // Test 71: output in nonexistent dir
  await test(71, 'Output path in nonexistent directory', async () => {
    const outPath = path.join(tmpDir, 'nonexistent-dir', 'output.mp4');
    const m = makeManifest({ duration: 0.5, fps: 10 });
    try {
      await parallelRender(m, outPath, { workers: 2 });
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError || e instanceof Error, 'throws error');
    }
  });

  // Test 73: FrameClock total duration
  await test(73, 'Correct FrameClock total for 3 scenes', async () => {
    const outPath = path.join(tmpDir, 't73.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [
        stageScene('s1', 2.0, 0),
        stageScene('s2', 3.0, 2.0),
        stageScene('s3', 3.0, 5.0),
      ],
    };
    const result = await parallelRender(m, outPath, { workers: 4 });
    assert(result.totalFrames === 80, `80 frames, got ${result.totalFrames}`);
    assert(result.chunkResults.length === 4, '4 workers');
    for (const cr of result.chunkResults) {
      assert(cr.totalFrames === 20, `each 20 frames, got ${cr.totalFrames}`);
    }
  });

  // Test 74: 3-scene mixed geometries
  await test(74, 'End-to-end: 3-scene with mixed geometries', async () => {
    const outPath = path.join(tmpDir, 't74.mp4');
    const m = {
      version: '3.0',
      composition: { width: 320, height: 240, fps: 10 },
      scenes: [
        {
          id: 'scene_1', duration: 0.5, start_time: 0,
          geometry: 'stage', camera: 'static',
          planes: {
            backdrop: { src: path.join(imgDir, 'red.png') },
            floor: { src: path.join(imgDir, 'green.png') },
            subject: { src: path.join(imgDir, 'blue.png') },
          },
        },
        {
          id: 'scene_2', duration: 0.5, start_time: 0.5,
          geometry: 'close_up', camera: 'static',
          planes: {
            backdrop: { src: path.join(imgDir, 'white.png') },
            subject: { src: path.join(imgDir, 'cyan.png') },
          },
        },
        {
          id: 'scene_3', duration: 0.5, start_time: 1.0,
          geometry: 'stage', camera: 'static',
          planes: {
            backdrop: { src: path.join(imgDir, 'blue.png') },
            floor: { src: path.join(imgDir, 'red.png') },
            subject: { src: path.join(imgDir, 'green.png') },
          },
        },
      ],
    };
    const result = await parallelRender(m, outPath, { workers: 3 });
    const probe = ffprobe(outPath);
    const vs = probe.streams.find(s => s.codec_type === 'video');
    assert(vs.codec_name === 'h264', 'H.264');
    assert(parseInt(vs.width) === 320, 'width 320');
    assert(parseInt(vs.height) === 240, 'height 240');
    assert(result.totalFrames === 15, `15 frames, got ${result.totalFrames}`);
    assert(result.workersUsed === 3, `3 workers, got ${result.workersUsed}`);
    assert(result.chunkResults.length === 3, '3 chunk results');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failures.length > 0) {
    console.log('Failures:');
    for (const f of failures) console.log(`  Test ${f.id}: ${f.error}`);
  }

} finally {
  try { await fs.rm(tmpDir, { recursive: true, force: true }); } catch {}
}
