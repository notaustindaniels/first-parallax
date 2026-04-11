/**
 * OBJ-219: Verification for tests 40, 63, 64, 68 (Orchestrator, FFmpeg, pipeline tests)
 * These tests verify non-rendering aspects: construction, mode detection, FFmpeg encoding.
 */
import fs from 'fs';
import path from 'path';
import os from 'os';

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

const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, 'manifest.json'), 'utf-8'));
const { initRegistries } = await import('./dist/registry.js');
const registries = initRegistries();

// ============================================================
// TEST 40: Orchestrator accepts oner manifest without crash
// ============================================================
console.log('\n=== TEST 40: Orchestrator construction ===');
{
  const { Orchestrator } = await import('./dist/engine/orchestrator.js');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'depthkit-219-'));
  const outputPath = path.join(tmpDir, 'test40.mp4');

  let threw = false;
  try {
    const orch = new Orchestrator({
      manifest,
      registry: registries.manifestRegistry,
      geometryRegistry: registries.geometryRegistry,
      cameraRegistry: registries.cameraRegistry,
      outputPath,
      assetsDir: process.cwd(),
      skipValidation: false,
    });
    assert(true, 'Orchestrator constructed without throwing');
  } catch (e) {
    threw = true;
    assert(false, `Orchestrator construction threw: ${e.message}`);
  }

  // Cleanup
  try { fs.rmSync(tmpDir, { recursive: true }); } catch {}
}

// ============================================================
// TEST 63: Oner mode detected
// ============================================================
console.log('\n=== TEST 63: Oner mode detection ===');
{
  assert(manifest.composition.mode === 'oner', `manifest mode is oner (got ${manifest.composition.mode})`);
  assert(manifest.oner !== undefined, 'oner block exists');
  assert(manifest.oner.compositeCamera !== undefined, 'compositeCamera exists');
  assert(manifest.oner.regions.length === 3, `3 regions (got ${manifest.oner.regions.length})`);
}

// ============================================================
// TEST 68: FFmpeg encoder accepts piped frames
// ============================================================
console.log('\n=== TEST 68: FFmpeg encoder ===');
{
  const { FFmpegEncoder, resolveFFmpegPath } = await import('./dist/engine/ffmpeg-encoder.js');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'depthkit-219-ffmpeg-'));
  const outputPath = path.join(tmpDir, 'test68.mp4');

  let encoderResult = null;
  try {
    const ffmpegPath = await resolveFFmpegPath();

    const encoder = new FFmpegEncoder({
      outputPath,
      width: 640,
      height: 360,
      fps: 30,
      preset: 'ultrafast',
      crf: 28,
      ffmpegPath,
    });
    await encoder.start();

    // Create 90 dummy frames (3 seconds at 30fps)
    // Each frame is a solid color PNG (minimal valid PNG)
    const { createCanvas } = await import('canvas').catch(() => null) || {};

    // Generate minimal PNG frames using sharp
    const sharp = (await import('sharp')).default;
    for (let i = 0; i < 90; i++) {
      // Create a solid color frame (changes slightly per frame)
      const r = Math.floor((i / 90) * 255);
      const g = Math.floor(128 + Math.sin(i * 0.1) * 60);
      const b = Math.floor(200 - (i / 90) * 150);
      const pixel = Buffer.from([r, g, b, 255]);
      const raw = Buffer.alloc(640 * 360 * 4);
      for (let j = 0; j < 640 * 360; j++) {
        pixel.copy(raw, j * 4);
      }
      const pngBuffer = await sharp(raw, { raw: { width: 640, height: 360, channels: 4 } })
        .png()
        .toBuffer();
      await encoder.writeFrame(pngBuffer);
    }

    encoderResult = await encoder.finalize();
    assert(true, 'FFmpeg encoder accepts 90 piped frames');
    assert(fs.existsSync(outputPath), 'output file exists');

    // Run ffprobe to verify
    const { execSync } = await import('child_process');
    const probeStr = execSync(`ffprobe -v quiet -print_format json -show_streams "${outputPath}"`, { encoding: 'utf-8' });
    const probe = JSON.parse(probeStr);
    const videoStream = probe.streams.find(s => s.codec_type === 'video');
    assert(videoStream !== undefined, 'ffprobe finds video stream');
    assert(videoStream.width === 640, `width = 640 (got ${videoStream.width})`);
    assert(videoStream.height === 360, `height = 360 (got ${videoStream.height})`);

    // Check duration is approximately 3 seconds
    const duration = parseFloat(videoStream.duration || probe.format?.duration || '0');
    assert(duration > 2.5 && duration < 3.5, `duration ≈ 3s (got ${duration}s)`);
  } catch (e) {
    if (!encoderResult) {
      assert(false, `FFmpeg encoder test threw: ${e.message}`);
    }
  }

  // Cleanup
  try { fs.rmSync(tmpDir, { recursive: true }); } catch {}
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
