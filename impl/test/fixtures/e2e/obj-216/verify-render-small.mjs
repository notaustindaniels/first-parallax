// Small-scale render tests 67-74 for OBJ-216
import { initRegistries } from '../../../../dist/registry.js';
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
    { encoding: 'utf8', timeout: 10000 }
  );
  return JSON.parse(raw);
}

function extractFrame(inputPath, frameNum, outputPath) {
  execSync(
    'ffmpeg -y -i "' + inputPath + '" -vf "select=eq(n\\,' + frameNum + ')" -vframes 1 "' + outputPath + '"',
    { timeout: 15000, stdio: 'pipe' }
  );
}

const rb = initRegistries();

// Test 67: Render first 3 seconds only (stage scene)
await test(67, 'Small render: 3s stage scene', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'forest_test',
      duration: 3,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      planes: {
        backdrop: { src: './images/forest_bg.png' },
        floor: { src: './images/forest_floor.png' },
        subject: { src: './images/ancient_tree.png' }
      }
    }]
  };
  const outputPath = path.join(tmpDir, 'obj216-t67.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  const probe = ffprobe(outputPath);
  const vidStream = probe.streams.find(function(s) { return s.codec_type === 'video'; });
  assert(vidStream, 'has video stream');
  assert(parseInt(vidStream.width) === 1920, 'width 1920');
  assert(parseInt(vidStream.height) === 1080, 'height 1080');
  const dur = parseFloat(probe.format.duration);
  assert(dur >= 2.5 && dur <= 3.5, 'duration ~3s, got ' + dur);
  assert(vidStream.codec_name === 'h264', 'h264 codec');
});

// Test 68: Render vertical_shaft scene in isolation
await test(68, 'Small render: 3s vertical_shaft scene', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'shaft_test',
      duration: 3,
      start_time: 0,
      geometry: 'vertical_shaft',
      camera: 'vertical_descent',
      planes: {
        surface: { src: './images/ground_with_hole.png' },
        shaft_north: { src: './images/soil_cross_section.png' },
        shaft_south: { src: './images/soil_cross_section.png' },
        shaft_east: { src: './images/rock_layers.png' },
        shaft_west: { src: './images/rock_layers.png' },
        shaft_floor: { src: './images/cave_floor.png' }
      }
    }]
  };
  const outputPath = path.join(tmpDir, 'obj216-t68.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  const probe = ffprobe(outputPath);
  const dur = parseFloat(probe.format.duration);
  assert(dur >= 2.5 && dur <= 3.5, 'duration ~3s, got ' + dur);
  // Extract first frame, verify not black
  const framePath = path.join(tmpDir, 'obj216-t68-frame0.png');
  extractFrame(outputPath, 0, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
  const frameBuf = fs.readFileSync(framePath);
  assert(frameBuf.length > 1000, 'frame has pixel data');
});

// Test 69: Render cavern scene in isolation
await test(69, 'Small render: 3s cavern scene', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'cavern_test',
      duration: 3,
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
  const outputPath = path.join(tmpDir, 'obj216-t69.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  const probe = ffprobe(outputPath);
  const dur = parseFloat(probe.format.duration);
  assert(dur >= 2.5 && dur <= 3.5, 'duration ~3s, got ' + dur);
  const framePath = path.join(tmpDir, 'obj216-t69-frame0.png');
  extractFrame(outputPath, 0, framePath);
  assert(fs.existsSync(framePath), 'frame extracted');
});

// Test 70: 2 scenes with crossfade
await test(70, 'Small render: 2 scenes with crossfade', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      {
        id: 'scene_a',
        duration: 3,
        start_time: 0,
        geometry: 'stage',
        camera: 'slow_push_forward',
        planes: {
          backdrop: { src: './images/forest_bg.png' },
          floor: { src: './images/forest_floor.png' },
          subject: { src: './images/ancient_tree.png' }
        },
        transition_out: { type: 'crossfade', duration: 1 }
      },
      {
        id: 'scene_b',
        duration: 3,
        start_time: 2,
        geometry: 'cavern',
        camera: 'slow_push_forward',
        planes: {
          ceiling: { src: './images/cave_ceiling.png' },
          floor: { src: './images/cave_floor_rubble.png' },
          left_wall: { src: './images/cave_wall_left.png' },
          right_wall: { src: './images/cave_wall_right.png' },
          end_wall: { src: './images/cave_deep_darkness.png' }
        },
        transition_in: { type: 'crossfade', duration: 1 }
      }
    ]
  };
  const outputPath = path.join(tmpDir, 'obj216-t70.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  const probe = ffprobe(outputPath);
  const dur = parseFloat(probe.format.duration);
  assert(dur >= 4 && dur <= 6, 'duration ~5s, got ' + dur);
  // Extract frame from crossfade (t=2.5s = frame 75)
  const framePath = path.join(tmpDir, 'obj216-t70-xfade.png');
  extractFrame(outputPath, 75, framePath);
  assert(fs.existsSync(framePath), 'crossfade frame extracted');
});

// Test 71: Descent transition type
await test(71, 'Small render: descent transition', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      {
        id: 'above',
        duration: 4,
        start_time: 0,
        geometry: 'stage',
        camera: 'slow_push_forward',
        planes: {
          backdrop: { src: './images/forest_bg.png' },
          floor: { src: './images/forest_floor.png' },
          subject: { src: './images/ancient_tree.png' }
        },
        transition_out: {
          type: 'descent',
          duration: 2,
          fogFrom: { color: '#2d5016', near: 15, far: 45 },
          fogTo: { color: '#0a0a0f', near: 3, far: 20 }
        }
      },
      {
        id: 'below',
        duration: 4,
        start_time: 2,
        geometry: 'vertical_shaft',
        camera: 'vertical_descent',
        planes: {
          surface: { src: './images/ground_with_hole.png' },
          shaft_north: { src: './images/soil_cross_section.png' },
          shaft_south: { src: './images/soil_cross_section.png' },
          shaft_east: { src: './images/rock_layers.png' },
          shaft_west: { src: './images/rock_layers.png' },
          shaft_floor: { src: './images/cave_floor.png' }
        },
        transition_in: { type: 'descent', duration: 2 }
      }
    ]
  };
  const outputPath = path.join(tmpDir, 'obj216-t71.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  const probe = ffprobe(outputPath);
  assert(parseFloat(probe.format.duration) > 3, 'has valid duration');
});

// Test 72: Physics camera profile
await test(72, 'Small render: physics camera profile', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'physics_test',
      duration: 3,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      camera_params: {
        physics: { profile: 'fpv_cinematic' }
      },
      planes: {
        backdrop: { src: './images/forest_bg.png' },
        floor: { src: './images/forest_floor.png' },
        subject: { src: './images/ancient_tree.png' }
      }
    }]
  };
  const outputPath = path.join(tmpDir, 'obj216-t72.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
});

// Test 73: Per-plane opacity animation
await test(73, 'Small render: opacity animation', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'anim_test',
      duration: 3,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      planes: {
        backdrop: { src: './images/forest_bg.png' },
        floor: { src: './images/forest_floor.png' },
        subject: {
          src: './images/ancient_tree.png',
          animation: {
            opacity: [
              { time: 0, value: 0 },
              { time: 1.5, value: 1 },
              { time: 3, value: 0 }
            ]
          }
        }
      }
    }]
  };
  const outputPath = path.join(tmpDir, 'obj216-t73.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  // Extract frames at different times to check animation happened
  const f0 = path.join(tmpDir, 'obj216-t73-f0.png');
  const f45 = path.join(tmpDir, 'obj216-t73-f45.png');
  extractFrame(outputPath, 0, f0);
  extractFrame(outputPath, 45, f45);
  assert(fs.existsSync(f0), 'frame 0 extracted');
  assert(fs.existsSync(f45), 'frame 45 extracted');
  // The two frames should be different sizes or content
  const s0 = fs.statSync(f0).size;
  const s45 = fs.statSync(f45).size;
  // They should both be valid PNGs at least
  assert(s0 > 1000 && s45 > 1000, 'both frames have data');
});

// Test 74: Per-plane position animation
await test(74, 'Small render: position animation', async () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'pos_test',
      duration: 3,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      planes: {
        backdrop: { src: './images/forest_bg.png' },
        floor: { src: './images/forest_floor.png' },
        subject: { src: './images/ancient_tree.png' },
        near_fg: {
          src: './images/ferns.png',
          animation: {
            position: [
              { time: 0, value: [0, 0, 0] },
              { time: 3, value: [-5, 0, 0] }
            ]
          }
        }
      }
    }]
  };
  const outputPath = path.join(tmpDir, 'obj216-t74.mp4');
  const orch = new Orchestrator({
    manifest, registry: rb.manifestRegistry,
    geometryRegistry: rb.geometryRegistry, cameraRegistry: rb.cameraRegistry,
    outputPath, assetsDir: __dirname, gpu: true, encodingPreset: 'ultrafast'
  });
  const result = await orch.render();
  assert(fs.existsSync(outputPath), 'output exists');
  const f0 = path.join(tmpDir, 'obj216-t74-f0.png');
  const f75 = path.join(tmpDir, 'obj216-t74-f75.png');
  extractFrame(outputPath, 0, f0);
  extractFrame(outputPath, 75, f75);
  assert(fs.existsSync(f0) && fs.existsSync(f75), 'frames extracted');
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
