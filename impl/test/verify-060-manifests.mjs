#!/usr/bin/env node
// Verification script for OBJ-060: Manifest validation tests
// Tests 3, 4, 5, 58, 63, 64, 65

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const distDir = path.join(ROOT, 'dist');

let passed = 0;
let failed = 0;

function assert(condition, testId, message) {
  if (condition) {
    passed++;
    console.log(`  ✓ Test ${testId}: ${message}`);
  } else {
    failed++;
    console.log(`  ✗ Test ${testId}: ${message}`);
  }
}

// Load modules
const { tunnelGeometry } = await import(path.join(distDir, 'scenes/geometries/tunnel.js'));
const { loadManifest, parseManifest } = await import(path.join(distDir, 'manifest/loader.js'));
const { createRegistry } = await import(path.join(distDir, 'manifest/schema.js'));

// Build a registry with tunnel geometry + required cameras
function makeRegistry() {
  const reg = createRegistry();
  reg.registerGeometry({
    name: 'tunnel',
    slots: Object.fromEntries(
      Object.entries(tunnelGeometry.slots).map(([k, v]) => [k, { required: v.required, description: v.description }])
    ),
    compatibleCameras: tunnelGeometry.compatible_cameras,
    defaultCamera: tunnelGeometry.default_camera,
  });
  // Register stage geometry for multi-scene tests
  reg.registerGeometry({
    name: 'stage',
    slots: {
      backdrop: { required: true, description: 'Backdrop' },
      floor: { required: true, description: 'Floor' },
      subject: { required: true, description: 'Subject' },
    },
    compatibleCameras: ['static', 'slow_push_forward'],
    defaultCamera: 'slow_push_forward',
  });
  reg.registerCamera({ name: 'static', compatibleGeometries: ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal', 'panorama', 'close_up'], supportsFovAnimation: false });
  reg.registerCamera({ name: 'tunnel_push_forward', compatibleGeometries: ['tunnel'], supportsFovAnimation: false });
  reg.registerCamera({ name: 'gentle_float', compatibleGeometries: ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal', 'panorama', 'close_up'], supportsFovAnimation: false });
  reg.registerCamera({ name: 'slow_push_forward', compatibleGeometries: ['stage', 'tunnel'], supportsFovAnimation: false });
  reg.registerCamera({ name: 'lateral_track_left', compatibleGeometries: ['stage'], supportsFovAnimation: false });
  return reg;
}

const imgDir = path.join(ROOT, 'test/fixtures/tuning/tunnel');

console.log('=== OBJ-060 Manifest Verification ===\n');

// ─── Test 3: Manifest with static camera ───
console.log('--- Test 3: Manifest with tunnel+static ---');
const manifest3 = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 10,
    start_time: 0,
    geometry: 'tunnel',
    camera: 'static',
    planes: {
      floor: { src: path.join(imgDir, 'floor.png') },
      left_wall: { src: path.join(imgDir, 'left_wall.png') },
      right_wall: { src: path.join(imgDir, 'right_wall.png') },
      end_wall: { src: path.join(imgDir, 'end_wall.png') },
    }
  }]
};
const result3 = loadManifest(manifest3, makeRegistry());
assert(result3.success === true, 3, `manifest validates (${result3.success ? 'pass' : 'fail: ' + JSON.stringify(result3.errors?.map(e => e.message))})`);
// Check planes are subset of tunnel slots
const validSlotKeys = Object.keys(tunnelGeometry.slots);
const planeKeys3 = Object.keys(manifest3.scenes[0].planes);
assert(planeKeys3.every(k => validSlotKeys.includes(k)), 3, 'planes keys are valid tunnel slots');

// ─── Test 4: Manifest with tunnel_push_forward ───
console.log('\n--- Test 4: Manifest with tunnel+tunnel_push_forward ---');
const manifest4 = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 10,
    start_time: 0,
    geometry: 'tunnel',
    camera: 'tunnel_push_forward',
    planes: {
      floor: { src: path.join(imgDir, 'floor.png') },
      ceiling: { src: path.join(imgDir, 'ceiling.png') },
      left_wall: { src: path.join(imgDir, 'left_wall.png') },
      right_wall: { src: path.join(imgDir, 'right_wall.png') },
      end_wall: { src: path.join(imgDir, 'end_wall.png') },
    }
  }]
};
const result4 = loadManifest(manifest4, makeRegistry());
assert(result4.success === true, 4, `manifest validates (${result4.success ? 'pass' : 'fail: ' + JSON.stringify(result4.errors?.map(e => e.message))})`);
assert(tunnelGeometry.compatible_cameras.includes('tunnel_push_forward'), 4, 'tunnel_push_forward in compatible_cameras');

// ─── Test 5: Manifest with gentle_float ───
console.log('\n--- Test 5: Manifest with tunnel+gentle_float ---');
const manifest5 = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 15,
    start_time: 0,
    geometry: 'tunnel',
    camera: 'gentle_float',
    planes: {
      floor: { src: path.join(imgDir, 'floor.png') },
      ceiling: { src: path.join(imgDir, 'ceiling.png') },
      left_wall: { src: path.join(imgDir, 'left_wall.png') },
      right_wall: { src: path.join(imgDir, 'right_wall.png') },
      end_wall: { src: path.join(imgDir, 'end_wall.png') },
    }
  }]
};
const result5 = loadManifest(manifest5, makeRegistry());
assert(result5.success === true, 5, `manifest validates (${result5.success ? 'pass' : 'fail: ' + JSON.stringify(result5.errors?.map(e => e.message))})`);
assert(tunnelGeometry.compatible_cameras.includes('gentle_float'), 5, 'gentle_float in compatible_cameras');

// ─── Test 63: Incompatible camera rejected ───
console.log('\n--- Test 63: Incompatible camera rejected ---');
const manifest63 = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 10,
    start_time: 0,
    geometry: 'tunnel',
    camera: 'lateral_track_left',
    planes: {
      floor: { src: path.join(imgDir, 'floor.png') },
      left_wall: { src: path.join(imgDir, 'left_wall.png') },
      right_wall: { src: path.join(imgDir, 'right_wall.png') },
      end_wall: { src: path.join(imgDir, 'end_wall.png') },
    }
  }]
};
const result63 = loadManifest(manifest63, makeRegistry());
assert(result63.success === false, 63, 'incompatible camera rejected');
if (!result63.success) {
  const incompatErr = result63.errors.find(e => e.code === 'INCOMPATIBLE_CAMERA');
  assert(incompatErr !== undefined, 63, 'error code is INCOMPATIBLE_CAMERA');
  assert(incompatErr && incompatErr.message.includes('lateral_track_left'), 63, 'error names incompatible camera');
  assert(incompatErr && incompatErr.message.includes('Compatible cameras'), 63, 'error lists compatible options');
}

// ─── Test 64: Missing required slot rejected ───
console.log('\n--- Test 64: Missing required floor slot ---');
const manifest64 = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 10,
    start_time: 0,
    geometry: 'tunnel',
    camera: 'static',
    planes: {
      ceiling: { src: path.join(imgDir, 'ceiling.png') },
      left_wall: { src: path.join(imgDir, 'left_wall.png') },
      right_wall: { src: path.join(imgDir, 'right_wall.png') },
      end_wall: { src: path.join(imgDir, 'end_wall.png') },
    }
  }]
};
const result64 = loadManifest(manifest64, makeRegistry());
assert(result64.success === false, 64, 'missing floor rejected');
if (!result64.success) {
  const missingErr = result64.errors.find(e => e.code === 'MISSING_REQUIRED_SLOT');
  assert(missingErr !== undefined, 64, 'error code is MISSING_REQUIRED_SLOT');
  assert(missingErr && missingErr.message.includes('floor'), 64, 'error mentions floor');
}

// ─── Test 65: Extra unknown slot rejected ───
console.log('\n--- Test 65: Extra unknown slot rejected ---');
const manifest65 = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 'scene_001',
    duration: 10,
    start_time: 0,
    geometry: 'tunnel',
    camera: 'static',
    planes: {
      floor: { src: path.join(imgDir, 'floor.png') },
      left_wall: { src: path.join(imgDir, 'left_wall.png') },
      right_wall: { src: path.join(imgDir, 'right_wall.png') },
      end_wall: { src: path.join(imgDir, 'end_wall.png') },
      subject: { src: path.join(imgDir, 'floor.png') },
    }
  }]
};
const result65 = loadManifest(manifest65, makeRegistry());
assert(result65.success === false, 65, 'unknown slot rejected');
if (!result65.success) {
  const unknownErr = result65.errors.find(e => e.code === 'UNKNOWN_SLOT');
  assert(unknownErr !== undefined, 65, 'error code is UNKNOWN_SLOT');
  assert(unknownErr && unknownErr.message.includes('subject'), 65, 'error mentions subject');
}

// Summary
console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
