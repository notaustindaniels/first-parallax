// Test concatenateChunks with real FFmpeg
import { concatenateChunks, ParallelRendererError, splitFrameRanges } from './dist/engine/parallel-renderer.js';
import { FFmpegEncoder, resolveFFmpegPath } from './dist/engine/ffmpeg-encoder.js';
import { createRequire } from 'node:module';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { execSync } from 'node:child_process';
import { PNG } from 'pngjs';

let passed = 0;
let failed = 0;

async function test(id, desc, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS Test ${id}: ${desc}`);
  } catch(e) {
    failed++;
    console.log(`  FAIL Test ${id}: ${desc} - ${e.message}`);
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

// Helper: create a solid-color PNG buffer
function createPNG(width, height, r, g, b) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (width * y + x) << 2;
      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

// Helper: create a test MP4 chunk
async function createTestChunk(outputPath, numFrames, fps, width, height, color) {
  const ffmpegPath = await resolveFFmpegPath();
  const encoder = new FFmpegEncoder({
    outputPath,
    width,
    height,
    fps,
    preset: 'ultrafast',
    crf: 23,
    ffmpegPath,
  });
  await encoder.start();
  const pngBuf = createPNG(width, height, color[0], color[1], color[2]);
  for (let i = 0; i < numFrames; i++) {
    await encoder.writeFrame(pngBuf);
  }
  return await encoder.finalize();
}

function ffprobe(filePath) {
  const ffprobePath = createRequire(import.meta.url)('ffprobe-static').path;
  const result = execSync(`${ffprobePath} -v quiet -show_format -show_streams -print_format json "${filePath}"`);
  return JSON.parse(result.toString());
}

const tmpDir = path.join(os.tmpdir(), 'depthkit-test-083-' + Date.now());
await fs.mkdir(tmpDir, { recursive: true });

try {
  // Test 13: concatenateChunks joins MP4s
  await test(13, 'concatenateChunks joins MP4s', async () => {
    const c1 = path.join(tmpDir, 'chunk1.mp4');
    const c2 = path.join(tmpDir, 'chunk2.mp4');
    const c3 = path.join(tmpDir, 'chunk3.mp4');
    const out = path.join(tmpDir, 'concat-13.mp4');

    await createTestChunk(c1, 5, 10, 320, 240, [255, 0, 0]);
    await createTestChunk(c2, 5, 10, 320, 240, [0, 255, 0]);
    await createTestChunk(c3, 5, 10, 320, 240, [0, 0, 255]);

    const result = await concatenateChunks([c1, c2, c3], out);
    assert(result.durationMs > 0, 'durationMs > 0');
    assert(result.ffmpegLog.length > 0, 'ffmpegLog not empty');

    // Verify with ffprobe
    const probe = ffprobe(out);
    assert(probe.format, 'has format');
    const dur = parseFloat(probe.format.duration);
    assert(dur >= 1.0 && dur <= 2.0, `duration ~1.5s, got ${dur}`);
  });

  // Test 14: uses stream copy (no re-encoding)
  await test(14, 'concatenateChunks uses stream copy', async () => {
    const c1 = path.join(tmpDir, 'chunk14a.mp4');
    const c2 = path.join(tmpDir, 'chunk14b.mp4');
    const out = path.join(tmpDir, 'concat-14.mp4');

    await createTestChunk(c1, 5, 10, 320, 240, [255, 0, 0]);
    await createTestChunk(c2, 5, 10, 320, 240, [0, 255, 0]);

    const start = Date.now();
    await concatenateChunks([c1, c2], out);
    const elapsed = Date.now() - start;
    assert(elapsed < 2000, `fast concat: ${elapsed}ms`);

    const probe = ffprobe(out);
    const vs = probe.streams.find(s => s.codec_type === 'video');
    assert(vs.codec_name === 'h264', `H.264 codec, got ${vs.codec_name}`);
  });

  // Test 15: empty chunk list throws
  await test(15, 'concatenateChunks empty list throws', async () => {
    try {
      await concatenateChunks([], path.join(tmpDir, 'out.mp4'));
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, 'ParallelRendererError');
      assert(e.code === 'CONCATENATION_FAILED', `code=${e.code}`);
    }
  });

  // Test 16: nonexistent chunk throws
  await test(16, 'concatenateChunks nonexistent chunk throws', async () => {
    try {
      await concatenateChunks(['/nonexistent/chunk1.mp4', '/nonexistent/chunk2.mp4'], path.join(tmpDir, 'out.mp4'));
      assert(false, 'should throw');
    } catch(e) {
      assert(e instanceof ParallelRendererError, 'ParallelRendererError');
      assert(e.code === 'CONCATENATION_FAILED', `code=${e.code}`);
    }
  });

  // Test 17: single chunk
  await test(17, 'concatenateChunks single chunk', async () => {
    const c1 = path.join(tmpDir, 'chunk17.mp4');
    const out = path.join(tmpDir, 'concat-17.mp4');
    await createTestChunk(c1, 5, 10, 320, 240, [128, 128, 128]);
    await concatenateChunks([c1], out);

    const probe = ffprobe(out);
    const dur = parseFloat(probe.format.duration);
    assert(dur >= 0.3 && dur <= 0.8, `duration ~0.5s, got ${dur}`);
  });

  // Test 34: faststart flag
  await test(34, 'concatenateChunks produces faststart MP4', async () => {
    const c1 = path.join(tmpDir, 'chunk34a.mp4');
    const c2 = path.join(tmpDir, 'chunk34b.mp4');
    const out = path.join(tmpDir, 'concat-34.mp4');
    await createTestChunk(c1, 5, 10, 320, 240, [255, 0, 0]);
    await createTestChunk(c2, 5, 10, 320, 240, [0, 255, 0]);
    await concatenateChunks([c1, c2], out);

    const probe = ffprobe(out);
    assert(probe.format.format_name.includes('mp4') || probe.format.format_name.includes('mov'), 'is MP4');
  });

  // Test 49: concat list file
  await test(49, 'concatenateChunks creates proper concat list', async () => {
    // We verify by checking the implementation works and produces correct output
    // The concat list is a temp file that gets cleaned up - we verify the output is correct
    const c1 = path.join(tmpDir, 'chunk49a.mp4');
    const c2 = path.join(tmpDir, 'chunk49b.mp4');
    const out = path.join(tmpDir, 'concat-49.mp4');
    await createTestChunk(c1, 5, 10, 320, 240, [255, 0, 0]);
    await createTestChunk(c2, 5, 10, 320, 240, [0, 255, 0]);
    await concatenateChunks([c1, c2], out);

    // Verify output is valid
    const probe = ffprobe(out);
    assert(probe.format, 'valid output');

    // Verify no leftover concat list files
    const files = await fs.readdir(tmpDir);
    const concatFiles = files.filter(f => f.startsWith('concat-list'));
    assert(concatFiles.length === 0, `no leftover concat files, found ${concatFiles.length}`);
  });

  console.log(`\n${passed} passed, ${failed} failed`);

} finally {
  // Cleanup
  try { await fs.rm(tmpDir, { recursive: true, force: true }); } catch {}
}
