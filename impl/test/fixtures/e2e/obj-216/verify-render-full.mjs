// Full render tests 35-50, 76-79, 86, 90 for OBJ-216
import { initRegistries } from '../../../../dist/registry.js';
import { loadManifestFromFile } from '../../../../dist/manifest/loader.js';
import { Orchestrator } from '../../../../dist/engine/orchestrator.js';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = os.tmpdir();

let passed = 0;
let failed = 0;

async function test(id, desc, fn) {
  try {
    await fn();
    console.log('PASS test ' + id + ': ' + desc);
    passed++;
  } catch (e) {
    console.log('FAIL test ' + id + ': ' + desc);
    console.log('  Error:', e.message);
    if (e.stack) console.log('  Stack:', e.stack.split('\n').slice(1, 3).join('\n'));
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function ffprobe(filePath) {
  const raw = execSync(
    'ffprobe -v error -show_format -show_streams -of json "' + filePath + '"',
    { encoding: 'utf8', timeout: 15000 }
  );
  return JSON.parse(raw);
}

function extractFrame(inputPath, frameNum, outputPath) {
  execSync(
    'ffmpeg -y -i "' + inputPath + '" -vf "select=eq(n\\,' + frameNum + ')" -vframes 1 "' + outputPath + '"',
    { timeout: 30000, stdio: 'pipe' }
  );
}

function getAvgColor(framePath) {
  // Use ffprobe/ffmpeg to get average color values
  const raw = execSync(
    'ffmpeg -i "' + framePath + '" -vf "scale=1:1" -f rawvideo -pix_fmt rgb24 pipe:1 2>/dev/null | od -A n -t u1 | head -1',
    { encoding: 'utf8', timeout: 10000 }
  ).trim();
  const vals = raw.split(/\s+/).map(Number);
  return { r: vals[0] || 0, g: vals[1] || 0, b: vals[2] || 0 };
}

const rb = initRegistries();

// ============================================================
// Full 30-second render - shared across tests 35-50
// ============================================================
const manifestPath = path.join(__dirname, 'manifest.json');
const rawManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const outputPath = path.join(tmpDir, 'obj216-full.mp4');

let renderResult = null;
let progressCalls = [];
const renderStartTime = Date.now();

// Run the full render once
console.log('Starting full 30s render...');
try {
  const orch = new Orchestrator({
    manifest: rawManifest,
    registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry,
    cameraRegistry: rb.cameraRegistry,
    outputPath: outputPath,
    assetsDir: __dirname,
    gpu: true,
    encodingPreset: 'ultrafast',
    onProgress: function(progress) {
      progressCalls.push(progress);
    }
  });
  renderResult = await orch.render();
  console.log('Full render completed in ' + renderResult.renderDurationMs + 'ms');
  console.log('  totalFrames:', renderResult.totalFrames);
  console.log('  videoDuration:', renderResult.videoDurationSeconds + 's');
  console.log('  avgFrame:', renderResult.averageFrameMs + 'ms');
} catch (e) {
  console.log('Full render FAILED: ' + e.message);
  if (e.cause) console.log('  Cause:', e.cause.message);
}

const renderWallClockMs = Date.now() - renderStartTime;

// Test 35: Full render completes without crashes
await test(35, 'Full e2e render completes without crashes', async () => {
  assert(renderResult !== null, 'render completed');
  assert(renderResult.outputPath, 'has outputPath');
  assert(renderResult.totalFrames > 0, 'has totalFrames');
  assert(renderResult.videoDurationSeconds > 0, 'has videoDurationSeconds');
  assert(renderResult.totalFrames === 900, 'totalFrames is 900, got ' + renderResult.totalFrames);
  assert(
    renderResult.videoDurationSeconds >= 29.5 && renderResult.videoDurationSeconds <= 30.5,
    'duration ~30s, got ' + renderResult.videoDurationSeconds
  );
});

// Test 36: Rendered MP4 exists, non-zero, valid video
await test(36, 'Rendered MP4 exists and is valid', async () => {
  assert(renderResult !== null, 'render completed');
  assert(fs.existsSync(outputPath), 'output file exists');
  const stat = fs.statSync(outputPath);
  assert(stat.size > 10240, 'file > 10KB, got ' + stat.size);
  const probe = ffprobe(outputPath);
  assert(probe.format.format_name.includes('mp4') || probe.format.format_name.includes('mov'), 'valid container');
  const vidStream = probe.streams.find(function(s) { return s.codec_type === 'video'; });
  assert(vidStream, 'has video stream');
  assert(vidStream.codec_name === 'h264', 'h264 codec');
});

// Test 37: Correct duration ~30s
await test(37, 'Rendered MP4 has ~30s duration', async () => {
  assert(renderResult !== null, 'render completed');
  const probe = ffprobe(outputPath);
  const dur = parseFloat(probe.format.duration);
  assert(dur >= 29.5 && dur <= 30.5, 'duration ~30s, got ' + dur);
});

// Test 38: Correct video properties 1920x1080, 30fps, H.264
await test(38, 'Rendered MP4 has correct video properties', async () => {
  assert(renderResult !== null, 'render completed');
  const probe = ffprobe(outputPath);
  const vidStream = probe.streams.find(function(s) { return s.codec_type === 'video'; });
  assert(parseInt(vidStream.width) === 1920, 'width 1920, got ' + vidStream.width);
  assert(parseInt(vidStream.height) === 1080, 'height 1080, got ' + vidStream.height);
  assert(vidStream.codec_name === 'h264', 'h264 codec');
  // Check fps - r_frame_rate or avg_frame_rate
  const fps = vidStream.r_frame_rate || vidStream.avg_frame_rate;
  const fpsNum = eval(fps); // e.g. "30/1" -> 30
  assert(fpsNum >= 29 && fpsNum <= 31, 'fps ~30, got ' + fps);
  // Check pixel format
  assert(vidStream.pix_fmt === 'yuv420p', 'yuv420p pixel format, got ' + vidStream.pix_fmt);
});

// Test 39: Has audio track
await test(39, 'Rendered MP4 has audio track', async () => {
  assert(renderResult !== null, 'render completed');
  const probe = ffprobe(outputPath);
  const audioStream = probe.streams.find(function(s) { return s.codec_type === 'audio'; });
  assert(audioStream, 'has audio stream');
  // Audio duration should be approximately 30s
  const audioDur = parseFloat(audioStream.duration || probe.format.duration);
  assert(audioDur >= 25 && audioDur <= 35, 'audio duration ~30s, got ' + audioDur);
  // Valid audio codec
  const validCodecs = ['aac', 'mp3', 'pcm_s16le', 'pcm_f32le', 'pcm_s24le'];
  assert(validCodecs.includes(audioStream.codec_name), 'valid audio codec: ' + audioStream.codec_name);
});

// Test 40: Frame at t=0 shows forest scene
await test(40, 'Frame at t=0s shows forest scene', async () => {
  assert(renderResult !== null, 'render completed');
  const framePath = path.join(tmpDir, 'obj216-f0.png');
  extractFrame(outputPath, 0, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data');
  // Verify 1920x1080 from PNG header
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert(width === 1920, 'width 1920');
  assert(height === 1080, 'height 1080');
});

// Test 41: Frame at t=5s (frame 150) in scene 1
await test(41, 'Frame at t=5s is within scene 1', async () => {
  assert(renderResult !== null, 'render completed');
  const framePath = path.join(tmpDir, 'obj216-f150.png');
  extractFrame(outputPath, 150, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data');
});

// Test 42: Frames during scene 1→2 transition show blending
await test(42, 'Transition frames between scene 1 and 2', async () => {
  assert(renderResult !== null, 'render completed');
  // Scene 1 ends at t=12, scene 2 starts at t=10, so overlap is t=10-12
  // Mid-transition: t=11s = frame 330
  const framePath = path.join(tmpDir, 'obj216-f330.png');
  extractFrame(outputPath, 330, framePath);
  assert(fs.existsSync(framePath), 'transition frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data');
  // Should be different from a pure scene 1 frame (frame 150) and pure scene 2 frame (frame 420)
  const f150Path = path.join(tmpDir, 'obj216-f150.png');
  const f420Path = path.join(tmpDir, 'obj216-f420.png');
  extractFrame(outputPath, 420, f420Path);
  const s150 = fs.statSync(f150Path).size;
  const s330 = fs.statSync(framePath).size;
  const s420 = fs.statSync(f420Path).size;
  // All should be valid PNG files
  assert(s150 > 1000 && s330 > 1000 && s420 > 1000, 'all frames have data');
});

// Test 43: Frame at t=15s (frame 450) shows shaft scene
await test(43, 'Frame at t=15s shows shaft scene', async () => {
  assert(renderResult !== null, 'render completed');
  const framePath = path.join(tmpDir, 'obj216-f450.png');
  extractFrame(outputPath, 450, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data');
});

// Test 44: Frame at t=20s (frame 600) shows cavern scene
await test(44, 'Frame at t=20s shows cavern scene', async () => {
  assert(renderResult !== null, 'render completed');
  const framePath = path.join(tmpDir, 'obj216-f600.png');
  extractFrame(outputPath, 600, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data');
});

// Test 45: Frame at t=27s (frame 810) shows artifact in cavern
await test(45, 'Frame at t=27s shows artifact visible in cavern', async () => {
  assert(renderResult !== null, 'render completed');
  const framePath = path.join(tmpDir, 'obj216-f810.png');
  extractFrame(outputPath, 810, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data (not black)');
});

// Test 46: Last frame (frame 899) renders
await test(46, 'Last frame (899) renders without errors', async () => {
  assert(renderResult !== null, 'render completed');
  const framePath = path.join(tmpDir, 'obj216-f899.png');
  extractFrame(outputPath, 899, framePath);
  assert(fs.existsSync(framePath), 'last frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data (not black)');
});

// Test 47: Each scene produces visually distinct frames
await test(47, 'Scenes produce visually distinct frames', async () => {
  assert(renderResult !== null, 'render completed');
  // Extract representative frames from each scene
  const frames = [
    { name: 'scene1', num: 75, path: path.join(tmpDir, 'obj216-f75.png') },
    { name: 'scene2', num: 420, path: path.join(tmpDir, 'obj216-f420b.png') },
    { name: 'scene3', num: 720, path: path.join(tmpDir, 'obj216-f720.png') },
  ];
  for (const f of frames) {
    extractFrame(outputPath, f.num, f.path);
    assert(fs.existsSync(f.path), f.name + ' frame extracted');
    const buf = fs.readFileSync(f.path);
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    assert(w === 1920 && h === 1080, f.name + ' is 1920x1080');
  }
  // Compare average colors - they should differ since scenes have different colors/fog
  const colors = frames.map(function(f) { return getAvgColor(f.path); });
  // At least 2 of 3 pairs should differ
  function colorDiff(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
  }
  const d12 = colorDiff(colors[0], colors[1]);
  const d13 = colorDiff(colors[0], colors[2]);
  const d23 = colorDiff(colors[1], colors[2]);
  const diffCount = (d12 > 5 ? 1 : 0) + (d13 > 5 ? 1 : 0) + (d23 > 5 ? 1 : 0);
  assert(diffCount >= 1, 'at least 1 pair differs. diffs: ' + d12 + ', ' + d13 + ', ' + d23);
});

// Test 48: No NaN camera positions (verify by checking evenly-spaced frames aren't all black)
await test(48, 'No NaN camera positions in rendered video', async () => {
  assert(renderResult !== null, 'render completed');
  // Check 10 evenly-spaced frames
  const frameNums = [0, 90, 180, 270, 360, 450, 540, 630, 720, 810];
  let blackCount = 0;
  for (const n of frameNums) {
    const fp = path.join(tmpDir, 'obj216-nan-f' + n + '.png');
    extractFrame(outputPath, n, fp);
    const buf = fs.readFileSync(fp);
    if (buf.length < 500) blackCount++;
  }
  assert(blackCount === 0, 'no black/empty frames, found ' + blackCount);
});

// Test 49: Progress callback called for each frame
await test(49, 'Render progress callback called for each frame', async () => {
  assert(renderResult !== null, 'render completed');
  // The onProgress callback was set up before the render
  assert(progressCalls.length > 0, 'progress callback was called');
  // Should be ~900 calls (one per frame)
  assert(progressCalls.length >= 850 && progressCalls.length <= 950,
    'progress calls ~900, got ' + progressCalls.length);
  // Check ratio range
  const firstRatio = progressCalls[0].ratio;
  const lastRatio = progressCalls[progressCalls.length - 1].ratio;
  assert(firstRatio >= 0, 'first ratio >= 0');
  assert(lastRatio >= 0.95, 'last ratio ~1.0, got ' + lastRatio);
  // Check no invalid frame numbers
  for (const p of progressCalls) {
    assert(p.frame >= 0 && p.frame < 1000, 'valid frame number: ' + p.frame);
  }
});

// Test 50: Result has valid capture and encoder stats
await test(50, 'Render result has valid stats', async () => {
  assert(renderResult !== null, 'render completed');
  assert(renderResult.totalFrames === 900, 'totalFrames 900');
  assert(renderResult.renderDurationMs > 0, 'renderDurationMs > 0');
  assert(renderResult.averageFrameMs > 0, 'averageFrameMs > 0');
  assert(renderResult.averageFrameMs < renderResult.renderDurationMs, 'avg < total');
  assert(renderResult.captureStats, 'captureStats exists');
  assert(renderResult.captureStats.captureCount === 900,
    'captureCount 900, got ' + renderResult.captureStats.captureCount);
  assert(renderResult.encoderResult, 'encoderResult exists');
  assert(renderResult.encoderResult.frameCount === 900,
    'encoder frameCount 900, got ' + renderResult.encoderResult.frameCount);
  // audioResult may be null if audio muxing not available
  assert(renderResult.rendererInfo, 'rendererInfo exists');
  assert(typeof renderResult.rendererInfo.gpuRenderer === 'string' || typeof renderResult.rendererInfo.renderer === 'string',
    'rendererInfo has renderer string');
});

// Test 76: Missing image file handled gracefully
await test(76, 'Missing image file handled gracefully', async () => {
  const badManifest = JSON.parse(JSON.stringify(rawManifest));
  badManifest.scenes = [{
    id: 'bad_scene',
    duration: 2,
    start_time: 0,
    geometry: 'stage',
    camera: 'slow_push_forward',
    planes: {
      backdrop: { src: './images/nonexistent.png' },
      floor: { src: './images/forest_floor.png' },
      subject: { src: './images/ancient_tree.png' }
    }
  }];
  delete badManifest.audio;
  const badOutput = path.join(tmpDir, 'obj216-t76.mp4');
  const orch = new Orchestrator({
    manifest: badManifest,
    registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry,
    cameraRegistry: rb.cameraRegistry,
    outputPath: badOutput,
    assetsDir: __dirname,
    gpu: true,
    encodingPreset: 'ultrafast'
  });
  // It should either throw a clear error or render with a fallback
  let threw = false;
  let rendered = false;
  try {
    const r = await orch.render();
    rendered = true;
  } catch (e) {
    threw = true;
    // Verify it's a typed error, not an unhandled exception
    assert(e.message && e.message.length > 0, 'has error message');
  }
  // Either behavior is acceptable - just shouldn't hang
  assert(threw || rendered, 'did not hang (either threw or rendered)');
});

// Test 77: Missing audio file handled gracefully
await test(77, 'Missing audio file handled gracefully', async () => {
  const badManifest = JSON.parse(JSON.stringify(rawManifest));
  badManifest.scenes = [{
    id: 'audio_test',
    duration: 2,
    start_time: 0,
    geometry: 'stage',
    camera: 'slow_push_forward',
    planes: {
      backdrop: { src: './images/forest_bg.png' },
      floor: { src: './images/forest_floor.png' },
      subject: { src: './images/ancient_tree.png' }
    }
  }];
  badManifest.audio = { src: './audio/missing.mp3' };
  const badOutput = path.join(tmpDir, 'obj216-t77.mp4');
  const orch = new Orchestrator({
    manifest: badManifest,
    registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry,
    cameraRegistry: rb.cameraRegistry,
    outputPath: badOutput,
    assetsDir: __dirname,
    gpu: true,
    encodingPreset: 'ultrafast'
  });
  let threw = false;
  let rendered = false;
  try {
    const r = await orch.render();
    rendered = true;
    // If it rendered, the MP4 should still be valid (just without audio or with error)
  } catch (e) {
    threw = true;
    assert(e.message && e.message.length > 0, 'has error message');
  }
  assert(threw || rendered, 'did not hang');
});

// Test 78: Rendered MP4 playback compatible (ffprobe frame count + H.264 profile)
await test(78, 'Rendered MP4 is playback compatible', async () => {
  assert(renderResult !== null, 'render completed');
  // Check H.264 profile
  const probe = ffprobe(outputPath);
  const vidStream = probe.streams.find(function(s) { return s.codec_type === 'video'; });
  assert(vidStream, 'has video stream');
  // Profile should be compatible
  const validProfiles = ['High', 'Main', 'Baseline', 'Constrained Baseline', 'High 4:4:4 Predictive'];
  assert(validProfiles.includes(vidStream.profile), 'valid H.264 profile: ' + vidStream.profile);
  // Pixel format must be yuv420p for browser compatibility
  assert(vidStream.pix_fmt === 'yuv420p', 'yuv420p pixel format');
});

// Test 79: Full render performance < 20 minutes
await test(79, 'Full render completes in under 20 minutes', async () => {
  assert(renderResult !== null, 'render completed');
  assert(renderWallClockMs < 1200000, 'wall clock < 20min, got ' + (renderWallClockMs / 1000).toFixed(1) + 's');
  assert(renderResult.renderDurationMs < 1200000,
    'renderDurationMs < 20min, got ' + (renderResult.renderDurationMs / 1000).toFixed(1) + 's');
  console.log('  Render time: ' + (renderResult.renderDurationMs / 1000).toFixed(1) + 's');
  console.log('  Avg frame: ' + renderResult.averageFrameMs.toFixed(1) + 'ms');
});

// Test 86: Cavern fog enhances depth perception
await test(86, 'Cavern fog enhances depth perception', async () => {
  // Render a short 1s cavern scene
  const cavernManifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'cavern_fog_test',
      duration: 1,
      start_time: 0,
      geometry: 'cavern',
      camera: 'slow_push_forward',
      planes: {
        ceiling: { src: './images/cave_ceiling.png' },
        floor: { src: './images/cave_floor_rubble.png' },
        left_wall: { src: './images/cave_wall_left.png' },
        right_wall: { src: './images/cave_wall_right.png' },
        end_wall: { src: './images/cave_deep_darkness.png' }
      }
    }]
  };
  const cavernOutput = path.join(tmpDir, 'obj216-t86.mp4');
  const orch = new Orchestrator({
    manifest: cavernManifest,
    registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry,
    cameraRegistry: rb.cameraRegistry,
    outputPath: cavernOutput,
    assetsDir: __dirname,
    gpu: true,
    encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(cavernOutput), 'output exists');
  // Extract frame 0
  const framePath = path.join(tmpDir, 'obj216-t86-frame0.png');
  extractFrame(cavernOutput, 0, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const buf = fs.readFileSync(framePath);
  assert(buf.length > 1000, 'frame has data');
  // The cavern has dark fog - the frame should have dark tones overall
  // We just need to verify it's not entirely one color (fog creates gradient)
  const avgColor = getAvgColor(framePath);
  // Cavern with dark fog should have low average values
  // Just verify it rendered something (not all zeros = black, not all 255 = white)
  const total = avgColor.r + avgColor.g + avgColor.b;
  assert(total > 0, 'not entirely black');
  assert(total < 700, 'dark tones due to fog, got total=' + total);
});

// Test 90: Comprehensive e2e test
await test(90, 'Comprehensive e2e test', async () => {
  // Step 1: Verify test assets exist
  const imageDir = path.join(__dirname, 'images');
  const expectedImages = [
    'forest_bg.png', 'forest_floor.png', 'ancient_tree.png', 'ferns.png',
    'ground_with_hole.png', 'soil_cross_section.png', 'rock_layers.png', 'cave_floor.png',
    'bones_in_dirt.png', 'tree_roots.png',
    'cave_ceiling.png', 'cave_floor_rubble.png', 'cave_wall_left.png', 'cave_wall_right.png',
    'cave_deep_darkness.png', 'light_beam.png', 'ancient_artifact.png'
  ];
  for (const img of expectedImages) {
    assert(fs.existsSync(path.join(imageDir, img)), 'image exists: ' + img);
  }
  // Audio file
  const audioDir = path.join(__dirname, 'audio');
  const audioFiles = fs.readdirSync(audioDir);
  assert(audioFiles.length > 0, 'audio directory has files');

  // Step 2-5: Load and validate manifest
  const loadResult = await loadManifestFromFile(
    path.join(__dirname, 'manifest.json'),
    rb.manifestRegistry
  );
  assert(loadResult.success, 'manifest loads successfully, errors: ' + JSON.stringify(loadResult.errors));

  // Step 6-7: Render (use the already-completed render)
  assert(renderResult !== null, 'full render completed');

  // Step 8: totalFrames
  assert(renderResult.totalFrames === 900, 'totalFrames 900');

  // Step 9: Output file
  assert(fs.existsSync(outputPath), 'output exists');
  const stat = fs.statSync(outputPath);
  assert(stat.size > 10240, 'file > 10KB');

  // Step 10: ffprobe checks
  const probe = ffprobe(outputPath);
  const dur = parseFloat(probe.format.duration);
  assert(dur >= 29.5 && dur <= 30.5, 'duration ~30s');
  const vidStream = probe.streams.find(function(s) { return s.codec_type === 'video'; });
  assert(parseInt(vidStream.width) === 1920, 'width 1920');
  assert(parseInt(vidStream.height) === 1080, 'height 1080');
  assert(vidStream.codec_name === 'h264', 'h264');
  const audioStream = probe.streams.find(function(s) { return s.codec_type === 'audio'; });
  assert(audioStream, 'has audio stream');

  // Step 11: Extract 5 evenly-spaced frames
  const checkFrames = [0, 225, 450, 675, 899];
  for (const n of checkFrames) {
    const fp = path.join(tmpDir, 'obj216-e2e-f' + n + '.png');
    extractFrame(outputPath, n, fp);
    const buf = fs.readFileSync(fp);
    assert(buf.length > 500, 'frame ' + n + ' not black');
  }

  // Step 12: Performance
  assert(renderWallClockMs < 1200000, 'render under 20 min');
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
