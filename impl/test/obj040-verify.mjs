import { computeTexturePlaneSize, suggestTextureSizeMode, computeFrustumCenterAtDepth, computeFacingPlaneMargins, validateFacingPlaneEdgeReveal, validateGeometryEdgeReveal, computeMinimumFacingPlaneSize, computeOversizeFactor, isFacingCameraRotation, computeFrustumRect, computePlaneSize, computeViewAxisDistance, PLANE_ROTATIONS, add } from '../dist/spatial/index.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.log('  FAIL:', msg); }
}

function approx(a, b, tol) { return Math.abs(a - b) < (tol || 0.01); }

console.log('=== TEXTURE SIZING ===');

// AC-01: contain 16:9
const r1 = computeTexturePlaneSize(1920, 1080, 50, 30, 'contain');
assert(r1.size[0] === 50 && approx(r1.size[1], 28.125), 'AC-01: contain 16:9 -> [50, 28.125]');
assert(r1.mode === 'contain', 'AC-01: mode is contain');
assert(r1.areaCoverageRatio <= 1.0, 'AC-01: coverage <= 1.0');

// AC-02: contain 9:16
const r2 = computeTexturePlaneSize(1080, 1920, 50, 30, 'contain');
assert(approx(r2.size[0], 16.875) && r2.size[1] === 30, 'AC-02: contain 9:16 -> [16.875, 30]');

// AC-03: cover 16:9
const r3 = computeTexturePlaneSize(1920, 1080, 50, 30, 'cover');
assert(approx(r3.size[0], 53.333) && r3.size[1] === 30, 'AC-03: cover 16:9 -> [~53.333, 30]');
assert(r3.areaCoverageRatio >= 1.0, 'AC-03: coverage >= 1.0');

// AC-04: cover 9:16
const r4 = computeTexturePlaneSize(1080, 1920, 50, 30, 'cover');
assert(r4.size[0] === 50 && approx(r4.size[1], 88.888), 'AC-04: cover 9:16 -> [50, ~88.888]');

// AC-05: stretch
const r5 = computeTexturePlaneSize(1920, 1080, 50, 30, 'stretch');
assert(r5.size[0] === 50 && r5.size[1] === 30, 'AC-05: stretch -> [50, 30]');
assert(r5.areaCoverageRatio === 1.0, 'AC-05: coverage === 1.0');

// AC-06: RangeError
try { computeTexturePlaneSize(0, 1080, 50, 30); assert(false, 'AC-06: should throw'); }
catch(e) { assert(e instanceof RangeError && e.message.includes('textureWidth'), 'AC-06: throws RangeError for 0 width'); }

try { computeTexturePlaneSize(1920, -1, 50, 30); assert(false, 'AC-06b'); }
catch(e) { assert(e instanceof RangeError && e.message.includes('textureHeight'), 'AC-06: throws RangeError for neg height'); }

// AC-07: default mode
const r7 = computeTexturePlaneSize(1920, 1080, 50, 30);
assert(r7.mode === 'contain', 'AC-07: default mode is contain');

// AC-09: equal aspect ratio
const r9a = computeTexturePlaneSize(1920, 1080, 50, 28.125, 'contain');
const r9b = computeTexturePlaneSize(1920, 1080, 50, 28.125, 'cover');
const r9c = computeTexturePlaneSize(1920, 1080, 50, 28.125, 'stretch');
assert(approx(r9a.size[0], 50) && approx(r9a.size[1], 28.125), 'AC-09: contain equal AR');
assert(approx(r9b.size[0], 50) && approx(r9b.size[1], 28.125), 'AC-09: cover equal AR');
assert(approx(r9c.size[0], 50) && approx(r9c.size[1], 28.125), 'AC-09: stretch equal AR');

console.log('\n=== SUGGEST MODE ===');

// AC-10: transparent -> contain
const slot_transparent = { position: [0,0,-5], rotation: [0,0,0], size: [10,10], required: true, description: 'Subject', transparent: true };
assert(suggestTextureSizeMode(slot_transparent) === 'contain', 'AC-10: transparent -> contain');

// AC-11: floor -> cover
const slot_floor = { position: [0,-3,-15], rotation: [-Math.PI/2,0,0], size: [8,40], required: true, description: 'Floor', transparent: false };
assert(suggestTextureSizeMode(slot_floor) === 'cover', 'AC-11: floor -> cover');

// AC-12: fogImmune -> cover
const slot_fog = { position: [0,5,-50], rotation: [0,0,0], size: [120,70], required: false, description: 'Sky', transparent: false, fogImmune: true };
assert(suggestTextureSizeMode(slot_fog) === 'cover', 'AC-12: fogImmune -> cover');

// AC-13: default facing -> cover
const slot_default = { position: [0,0,-30], rotation: [0,0,0], size: [75,45], required: true, description: 'Backdrop' };
assert(suggestTextureSizeMode(slot_default) === 'cover', 'AC-13: default facing -> cover');

console.log('\n=== FACING CAMERA ===');

assert(isFacingCameraRotation([0, 0, 0]) === true, 'AC-33: [0,0,0] -> true');
assert(isFacingCameraRotation([-Math.PI/2, 0, 0]) === false, 'AC-34: FLOOR -> false');
assert(isFacingCameraRotation([0, Math.PI/2, 0]) === false, 'AC-35: LEFT_WALL -> false');
assert(isFacingCameraRotation([0.005, -0.003, 0.001]) === true, 'AC-36: small perturbation -> true');
assert(isFacingCameraRotation([0.011, 0, 0]) === false, 'outside tolerance -> false');

console.log('\n=== FRUSTUM CENTER ===');

const fc1 = computeFrustumCenterAtDepth([0, 0, 5], [0, 0, 0], -25);
assert(approx(fc1[0], 0) && approx(fc1[1], 0), 'FC: axis-aligned -> [0, 0]');

const fc2 = computeFrustumCenterAtDepth([3, 2, 5], [3, 2, 0], -25);
assert(approx(fc2[0], 3) && approx(fc2[1], 2), 'FC: offset -> [3, 2]');

console.log('\n=== MARGINS ===');

// AC-14: oversized plane
const m14 = computeFacingPlaneMargins([0, 0, -25], [50, 28], [0, 0, 5], [0, 0, 0], 50, 16/9);
assert(m14.left > 0 && m14.right > 0 && m14.top > 0 && m14.bottom > 0, 'AC-14: all margins positive');

// AC-15: undersized width
const m15 = computeFacingPlaneMargins([0, 0, -25], [40, 28], [0, 0, 5], [0, 0, 0], 50, 16/9);
assert(m15.left < 0 && m15.right < 0, 'AC-15: left/right negative');
assert(m15.top > 0 && m15.bottom > 0, 'AC-15: top/bottom positive');

// AC-16: camera shifted right
const m16a = computeFacingPlaneMargins([0, 0, -25], [50, 28], [0, 0, 5], [0, 0, 0], 50, 16/9);
const m16b = computeFacingPlaneMargins([0, 0, -25], [50, 28], [3, 0, 5], [3, 0, 0], 50, 16/9);
assert(approx(m16b.right, m16a.right - 3, 0.1), 'AC-16: right margin decreased by ~3');
assert(approx(m16b.left, m16a.left + 3, 0.1), 'AC-16: left margin increased by ~3');

// AC-17: behind camera
try {
  computeFacingPlaneMargins([0, 0, 10], [50, 28], [0, 0, 5], [0, 0, 0], 50, 16/9);
  assert(false, 'AC-17: should throw');
} catch(e) {
  assert(e instanceof RangeError && e.message.includes('plane is at or behind camera'), 'AC-17: throws RangeError');
}

console.log('\n=== OVERSIZE FACTOR ===');

// AC-29: zero-displacement -> 1.0
const staticOversizeReqs = { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0, fovRange: [50, 50], recommendedOversizeFactor: 1.0 };
const of29 = computeOversizeFactor([0, 0, -25], [0, 0, 5], staticOversizeReqs, 1.0, [0, 0, 0], 50, 16/9);
assert(of29 === 1.0, 'AC-29: static -> 1.0, got ' + of29);

// AC-30: Z-displacement -> > 1.0
const pushOversizeReqs = { maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 8, fovRange: [50, 50], recommendedOversizeFactor: 1.5 };
const of30 = computeOversizeFactor([0, 0, -25], [0, 0, 5], pushOversizeReqs, 1.0, [0, 0, 0], 50, 16/9);
assert(of30 > 1.0, 'AC-30: push Z -> > 1.0, got ' + of30);

console.log('\n=== SUMMARY ===');
console.log('Passed:', passed, '/', passed + failed);
if (failed > 0) process.exit(1);
