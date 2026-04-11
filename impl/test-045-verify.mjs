/**
 * Comprehensive test verification for OBJ-045: Portrait/vertical adaptation
 */

import { computeAspectRatioContext, adaptFovForAspect, adaptSlotSizeForAspect, adaptGeometryForAspect, computeFrustumRect, computePlaneSize, computeOversizeFactor, computeMinimumFacingPlaneSize, COMPOSITION_PRESETS, PLANE_ROTATIONS } from './dist/spatial/index.js';
import { toCameraState } from './dist/camera/types.js';
import { validateGeometryDefinition, getGeometry } from './dist/scenes/geometries/index.js';
import { validateGeometryEdgeReveal } from './dist/spatial/edge-reveal.js';

let passed = 0;
let failed = 0;

function test(id, desc, fn) {
  try {
    fn();
    console.log(`  ✅ Test ${id}: ${desc}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ Test ${id}: ${desc}`);
    console.log(`     Error: ${e.message}`);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertApprox(a, b, tol, msg) {
  if (Math.abs(a - b) > (tol || 0.01)) throw new Error(`${msg || ''} Expected ~${b}, got ${a}`);
}

// Import geometry modules to trigger registration (they self-register on import)
// The barrel import already does this
const { stageGeometry } = await import('./dist/scenes/geometries/stage.js');
const { tunnelGeometry } = await import('./dist/scenes/geometries/tunnel.js');
const { canyonGeometry } = await import('./dist/scenes/geometries/canyon.js');
const { flyoverGeometry } = await import('./dist/scenes/geometries/flyover.js');
const { dioramaGeometry } = await import('./dist/scenes/geometries/diorama.js');
const { portalGeometry } = await import('./dist/scenes/geometries/portal.js');
const { panoramaGeometry } = await import('./dist/scenes/geometries/panorama.js');
const { closeUpGeometry } = await import('./dist/scenes/geometries/close_up.js');

// Use the exported constants directly instead of getGeometry (to avoid locking issues)
const stage = stageGeometry;
const tunnel = tunnelGeometry;
const canyon = canyonGeometry;
const flyover = flyoverGeometry;
const diorama = dioramaGeometry;
const portal = portalGeometry;
const panorama = panoramaGeometry;
const closeUp = closeUpGeometry;

// Load camera presets
const pushPull = await import('./dist/camera/presets/push_pull.js');
const slowPushForwardPreset = pushPull.slowPushForward;
const tunnelPush = await import('./dist/camera/presets/tunnel_push.js');
const tunnelPushForwardPreset = tunnelPush.tunnelPushForward;
const gf = await import('./dist/camera/presets/gentle_float.js');
const gentleFloatPreset = gf.gentleFloat;

console.log('\n=== Test 1: File exists and compiles ===');
test(1, 'portrait-adaptation module exists and exports', () => {
  assert(typeof computeAspectRatioContext === 'function');
  assert(typeof adaptFovForAspect === 'function');
  assert(typeof adaptSlotSizeForAspect === 'function');
  assert(typeof adaptGeometryForAspect === 'function');
});

console.log('\n=== Tests 4-6: AspectRatioContext ===');
test(4, 'Landscape classification', () => {
  const ctx = computeAspectRatioContext(1920, 1080);
  assertApprox(ctx.aspectRatio, 16/9, 0.001);
  assert(ctx.orientation === 'landscape', `Expected landscape, got ${ctx.orientation}`);
  const ctx2 = computeAspectRatioContext(2560, 1440);
  assert(ctx2.orientation === 'landscape');
});

test(5, 'Portrait classification', () => {
  const ctx = computeAspectRatioContext(1080, 1920);
  assertApprox(ctx.aspectRatio, 9/16, 0.001);
  assert(ctx.orientation === 'portrait', `Expected portrait, got ${ctx.orientation}`);
  const ctx2 = computeAspectRatioContext(720, 1280);
  assert(ctx2.orientation === 'portrait');
});

test(6, 'Square classification', () => {
  const ctx = computeAspectRatioContext(1080, 1080);
  assert(ctx.aspectRatio === 1.0, `Expected 1.0, got ${ctx.aspectRatio}`);
  assert(ctx.orientation === 'square', `Expected square, got ${ctx.orientation}`);
});

console.log('\n=== Test 7: Frustum dimensions ===');
test(7, 'Portrait frustum is taller than wide', () => {
  const landscape = computeFrustumRect(30, 50, 16/9);
  const portrait = computeFrustumRect(30, 50, 9/16);
  assert(landscape.visibleWidth > landscape.visibleHeight, 'landscape should be wider');
  assert(portrait.visibleHeight > portrait.visibleWidth, 'portrait should be taller');
  assertApprox(landscape.visibleHeight, portrait.visibleHeight, 0.01, 'Same vertical FOV = same height');
  assertApprox(portrait.visibleWidth, portrait.visibleHeight * (9/16), 0.1, 'portrait width');
});

console.log('\n=== Tests 8-9: FOV adaptation ===');
test(8, 'Portrait FOV is wider than base', () => {
  const adapted = adaptFovForAspect(50, 9/16);
  assert(adapted > 50, `Expected > 50, got ${adapted}`);
  const landscapeAdapted = adaptFovForAspect(50, 16/9);
  assert(landscapeAdapted === 50, `Expected 50 unchanged for landscape, got ${landscapeAdapted}`);
  assert(adapted >= 10 && adapted <= 120, `FOV out of range: ${adapted}`);
});

test(9, 'Adapted FOV gives sufficient horizontal coverage for tunnel', () => {
  const adaptedFov = adaptFovForAspect(50, 9/16);
  // Camera starts at z=5, tunnel walls at x=±4
  const frustum = computeFrustumRect(5, adaptedFov, 9/16); // distance from cam z=5 to nearby view
  // Check at a reasonable distance - walls need 8 units width
  const frustumAtWalls = computeFrustumRect(25, adaptedFov, 9/16); // camera z=5, walls centered at z=-20
  assert(frustumAtWalls.visibleWidth >= 8, `frustum width ${frustumAtWalls.visibleWidth} should be >= 8 for tunnel walls`);
});

console.log('\n=== Tests 10-13: Slot size adaptation ===');
test(10, 'Facing-camera planes: portrait taller than landscape', () => {
  const adaptedFov = adaptFovForAspect(50, 9/16);
  const landscapeSize = adaptSlotSizeForAspect(stage.slots.backdrop, 16/9, 50, 50);
  const portraitSize = adaptSlotSizeForAspect(stage.slots.backdrop, 9/16, adaptedFov, 50);
  // Portrait should be taller relative to width
  const landscapeRatio = landscapeSize[0] / landscapeSize[1];
  const portraitRatio = portraitSize[0] / portraitSize[1];
  assert(portraitRatio < landscapeRatio, `Portrait should be taller relative to width: L ratio=${landscapeRatio}, P ratio=${portraitRatio}`);
  assert(portraitSize[0] > 0 && portraitSize[1] > 0, 'All dimensions positive');
});

test(11, 'Floor plane adapts for portrait', () => {
  const adaptedFov = adaptFovForAspect(50, 9/16);
  const adapted = adaptSlotSizeForAspect(stage.slots.floor, 9/16, adaptedFov, 50);
  assert(adapted[0] > 0 && adapted[1] > 0, 'Both dimensions > 0');
});

test(12, 'Tunnel walls taller for portrait', () => {
  const adaptedFov = adaptFovForAspect(50, 9/16);
  const adapted = adaptSlotSizeForAspect(tunnel.slots.left_wall, 9/16, adaptedFov, 50);
  assert(adapted[1] >= 6, `Wall height should be >= 6 (original), got ${adapted[1]}`);
  assert(adapted[0] >= 50, `Wall depth should be >= 50 (original), got ${adapted[0]}`);
});

test(13, 'Tunnel floor width >= 8 in portrait', () => {
  const adaptedFov = adaptFovForAspect(50, 9/16);
  const adapted = adaptSlotSizeForAspect(tunnel.slots.floor, 9/16, adaptedFov, 50);
  assert(adapted[0] >= 8, `Floor width should be >= 8 (tunnel cross-section), got ${adapted[0]}`);
  assert(adapted[1] >= 50, `Floor depth should be >= 50, got ${adapted[1]}`);
});

console.log('\n=== Tests 14-19: Geometry adaptation ===');
test(14, 'adaptGeometryForAspect returns full geometry', () => {
  const adapted = adaptGeometryForAspect(stage, 9/16);
  assert(adapted.name === 'stage');
  assert(adapted.description === stage.description);
  assert(adapted.default_camera === stage.default_camera);
  assert(JSON.stringify(adapted.compatible_cameras) === JSON.stringify(stage.compatible_cameras));
  // Positions and rotations unchanged
  for (const [name, slot] of Object.entries(adapted.slots)) {
    assert(JSON.stringify(slot.position) === JSON.stringify(stage.slots[name].position), `${name} position changed`);
    assert(JSON.stringify(slot.rotation) === JSON.stringify(stage.slots[name].rotation), `${name} rotation changed`);
  }
  // Metadata preserved
  for (const [name, slot] of Object.entries(adapted.slots)) {
    const orig = stage.slots[name];
    assert(slot.required === orig.required, `${name} required changed`);
    assert(slot.description === orig.description, `${name} description changed`);
    if (orig.renderOrder !== undefined) assert(slot.renderOrder === orig.renderOrder, `${name} renderOrder changed`);
    if (orig.transparent !== undefined) assert(slot.transparent === orig.transparent, `${name} transparent changed`);
    if (orig.fogImmune !== undefined) assert(slot.fogImmune === orig.fogImmune, `${name} fogImmune changed`);
  }
  // At least some sizes differ
  let anyDiffer = false;
  for (const [name, slot] of Object.entries(adapted.slots)) {
    if (slot.size[0] !== stage.slots[name].size[0] || slot.size[1] !== stage.slots[name].size[1]) {
      anyDiffer = true;
      break;
    }
  }
  assert(anyDiffer, 'Some sizes should differ for portrait');
});

test(15, 'Landscape adaptation returns minimal changes', () => {
  const adapted = adaptGeometryForAspect(stage, 16/9);
  for (const [name, slot] of Object.entries(adapted.slots)) {
    const orig = stage.slots[name];
    const widthDiff = Math.abs(slot.size[0] - orig.size[0]) / orig.size[0];
    const heightDiff = Math.abs(slot.size[1] - orig.size[1]) / orig.size[1];
    assert(widthDiff < 0.1, `${name} width changed by ${(widthDiff*100).toFixed(1)}%`);
    assert(heightDiff < 0.1, `${name} height changed by ${(heightDiff*100).toFixed(1)}%`);
  }
});

test(16, 'All 8 geometries adapt without errors', () => {
  const geos = [stage, tunnel, canyon, flyover, diorama, portal, panorama, closeUp];
  for (const geo of geos) {
    const adapted = adaptGeometryForAspect(geo, 9/16);
    assert(Object.keys(adapted.slots).length === Object.keys(geo.slots).length, `${geo.name} slot count changed`);
    for (const [name, slot] of Object.entries(adapted.slots)) {
      assert(slot.size[0] > 0 && slot.size[1] > 0, `${geo.name}.${name} has non-positive size: [${slot.size}]`);
    }
  }
});

test(17, 'No parallel portrait geometry variants exist', () => {
  // Just verify the 8 standard names
  const expected = ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal', 'panorama', 'close_up'];
  for (const name of expected) {
    assert(getGeometry(name), `Missing geometry: ${name}`);
  }
  assert(!getGeometry('stage_portrait'), 'No stage_portrait');
  assert(!getGeometry('tunnel_portrait'), 'No tunnel_portrait');
});

test(18, 'preferred_aspect=landscape adapts for portrait without error', () => {
  const adapted = adaptGeometryForAspect(tunnel, 9/16);
  assert(adapted.name === 'tunnel');
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(19, 'preferred_aspect=both adapts for all orientations', () => {
  for (const ar of [16/9, 9/16, 1/1]) {
    const adapted = adaptGeometryForAspect(stage, ar);
    for (const [, slot] of Object.entries(adapted.slots)) {
      assert(slot.size[0] > 0 && slot.size[1] > 0, `Failed for aspect ratio ${ar}`);
    }
  }
});

console.log('\n=== Tests 22-24: FOV edge cases ===');
test(22, 'Square aspect ratio gets moderate FOV', () => {
  const fovSquare = adaptFovForAspect(50, 1/1);
  const fovPortrait = adaptFovForAspect(50, 9/16);
  assert(fovSquare > 50, `Square FOV should be > 50, got ${fovSquare}`);
  assert(fovSquare < fovPortrait, `Square FOV ${fovSquare} should be < portrait FOV ${fovPortrait}`);
});

test(23, 'Extreme portrait (9:21) still valid FOV', () => {
  const fov = adaptFovForAspect(50, 9/21);
  assert(fov >= 10 && fov <= 120, `FOV out of range: ${fov}`);
  const fov916 = adaptFovForAspect(50, 9/16);
  assert(fov > fov916, `Ultra-tall FOV ${fov} should be > 9:16 FOV ${fov916}`);
});

test(24, 'Portrait frustum math is correct', () => {
  const f = computeFrustumRect(30, 50, 9/16);
  assertApprox(f.visibleHeight, 2 * 30 * Math.tan(25 * Math.PI / 180), 0.1, 'visibleHeight');
  assertApprox(f.visibleWidth, f.visibleHeight * (9/16), 0.1, 'visibleWidth');
});

console.log('\n=== Tests 25-26: Manifest integration ===');
test(25, 'Portrait manifest parses', async () => {
  const { parseManifest } = await import('./dist/manifest/loader.js');
  const manifest = {
    version: '3.0',
    composition: { width: 1080, height: 1920, fps: 30 },
    scenes: [{
      id: 'scene_001',
      duration: 5,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      planes: {
        backdrop: { src: './images/bg.png' },
        floor: { src: './images/floor.png' },
        subject: { src: './images/subject.png' },
      }
    }]
  };
  const result = parseManifest(manifest);
  assert(result.success, `Parse failed: ${JSON.stringify(result.errors || [])}`);
  assert(result.manifest.composition.width === 1080);
  assert(result.manifest.composition.height === 1920);
});

test(26, 'Both C-04 portrait combinations work', async () => {
  const { parseManifest } = await import('./dist/manifest/loader.js');
  for (const fps of [24, 30]) {
    const manifest = {
      version: '3.0',
      composition: { width: 1080, height: 1920, fps },
      scenes: [{
        id: 'scene_001', duration: 5, start_time: 0,
        geometry: 'stage', camera: 'slow_push_forward',
        planes: { backdrop: { src: './bg.png' }, floor: { src: './f.png' }, subject: { src: './s.png' } }
      }]
    };
    const result = parseManifest(manifest);
    assert(result.success, `Failed for fps=${fps}`);
  }
});

console.log('\n=== Tests 27-29: Integration with edge-reveal and sizing ===');
test(27, 'validateGeometryEdgeReveal accepts portrait aspect ratio', () => {
  const report = validateGeometryEdgeReveal(stage, slowPushForwardPreset, undefined, 9/16);
  assert(report.geometryName === 'stage');
  assertApprox(report.aspectRatio, 9/16, 0.001);
  assert(report.planes.length > 0);
});

test(28, 'computeFrustumRect handles portrait correctly', () => {
  const portrait = computeFrustumRect(30, 50, 9/16);
  const landscape = computeFrustumRect(30, 50, 16/9);
  assert(portrait.visibleWidth < landscape.visibleWidth, 'portrait narrower');
  assertApprox(portrait.visibleHeight, landscape.visibleHeight, 0.01, 'same vertical height');
});

test(29, 'computePlaneSize portrait produces taller results', () => {
  const portrait = computePlaneSize({ distanceFromCamera: 30, fov: 50, aspectRatio: 9/16, oversizeFactor: 1.2 });
  const landscape = computePlaneSize({ distanceFromCamera: 30, fov: 50, aspectRatio: 16/9, oversizeFactor: 1.2 });
  assert(portrait.size[1] > portrait.size[0], 'portrait: height > width');
  assert(landscape.size[0] > landscape.size[1], 'landscape: width > height');
});

console.log('\n=== Tests 30-32: Camera integration ===');
test(30, 'Camera evaluate is aspect-ratio-agnostic', () => {
  const state = slowPushForwardPreset.evaluate(0.5);
  assert(state.position !== undefined);
  assert(state.lookAt !== undefined);
  assert(state.fov !== undefined);
  assert(!('aspectRatio' in state), 'CameraFrameState should not have aspectRatio');
});

test(31, 'toCameraState accepts portrait aspect ratio', () => {
  const frame = { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 };
  const cs = toCameraState(frame, 9/16);
  assertApprox(cs.aspectRatio, 9/16, 0.001);
});

test(32, 'COMPOSITION_PRESETS has portrait', () => {
  assert(COMPOSITION_PRESETS.PORTRAIT_1080P, 'Missing PORTRAIT_1080P');
  assert(COMPOSITION_PRESETS.PORTRAIT_1080P.width === 1080);
  assert(COMPOSITION_PRESETS.PORTRAIT_1080P.height === 1920);
  assertApprox(COMPOSITION_PRESETS.PORTRAIT_1080P.aspectRatio, 9/16, 0.001);
  assertApprox(COMPOSITION_PRESETS.LANDSCAPE_1080P.aspectRatio, 16/9, 0.001);
});

console.log('\n=== Tests 33-40: Edge cases ===');
test(33, 'Very narrow portrait (1:3)', () => {
  const adapted = adaptGeometryForAspect(stage, 1/3);
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(34, 'Very wide landscape (3:1)', () => {
  const adapted = adaptGeometryForAspect(stage, 3/1);
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(35, 'Square (1:1)', () => {
  const adapted = adaptGeometryForAspect(stage, 1/1);
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(36, 'Original geometry not mutated', () => {
  const origSize0 = stage.slots.backdrop.size[0];
  const origSize1 = stage.slots.backdrop.size[1];
  adaptGeometryForAspect(stage, 9/16);
  assert(stage.slots.backdrop.size[0] === origSize0);
  assert(stage.slots.backdrop.size[1] === origSize1);
});

test(37, 'Zero or negative dimensions throw', () => {
  let threw = false;
  try { computeAspectRatioContext(0, 1080); } catch { threw = true; }
  assert(threw, 'Should throw for width=0');
  threw = false;
  try { computeAspectRatioContext(-1920, 1080); } catch { threw = true; }
  assert(threw, 'Should throw for negative width');
  threw = false;
  try { computeAspectRatioContext(1920, 0); } catch { threw = true; }
  assert(threw, 'Should throw for height=0');
});

test(38, 'Non-finite aspect ratios rejected', () => {
  let threw;
  threw = false;
  try { adaptGeometryForAspect(stage, NaN); } catch { threw = true; }
  assert(threw, 'NaN should throw');
  threw = false;
  try { adaptGeometryForAspect(stage, Infinity); } catch { threw = true; }
  assert(threw, 'Infinity should throw');
  threw = false;
  try { adaptGeometryForAspect(stage, 0); } catch { threw = true; }
  assert(threw, '0 should throw');
});

test(39, 'High base FOV capped at 120', () => {
  const fov110 = adaptFovForAspect(110, 9/16);
  assert(fov110 <= 120, `FOV ${fov110} should be <= 120`);
  const fov120 = adaptFovForAspect(120, 9/16);
  assert(fov120 <= 120, `FOV ${fov120} should be <= 120`);
});

test(40, 'Low base FOV still produces valid result', () => {
  const fov = adaptFovForAspect(10, 9/16);
  assert(fov >= 10, `FOV ${fov} should be >= 10`);
  assert(fov > 10, `Portrait should compensate: FOV ${fov} should be > 10`);
  assert(fov <= 120, `FOV ${fov} should be <= 120`);
});

console.log('\n=== Tests 41-48: Geometry-specific adaptations ===');
test(41, 'Tunnel walls taller for portrait', () => {
  const adapted = adaptGeometryForAspect(tunnel, 9/16);
  assert(adapted.slots.left_wall.size[1] >= 6, `Wall height ${adapted.slots.left_wall.size[1]} should be >= 6`);
  assert(adapted.slots.right_wall.size[1] >= 6, `Wall height ${adapted.slots.right_wall.size[1]} should be >= 6`);
});

test(42, 'Close-up adapts for portrait', () => {
  const adapted = adaptGeometryForAspect(closeUp, 9/16);
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(43, 'Canyon walls adapt for portrait', () => {
  const adapted = adaptGeometryForAspect(canyon, 9/16);
  for (const [name, slot] of Object.entries(adapted.slots)) {
    const orig = canyon.slots[name];
    if (name.includes('wall')) {
      assert(slot.size[1] >= orig.size[1], `${name} height should be >= original`);
    }
  }
});

test(44, 'Flyover ground plane adapts for portrait', () => {
  const adapted = adaptGeometryForAspect(flyover, 9/16);
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(45, 'Adapted geometry preserves identity', () => {
  const adapted = adaptGeometryForAspect(stage, 9/16);
  assert(adapted.name === 'stage');
  assert(adapted.default_camera === stage.default_camera);
  assert(JSON.stringify(adapted.compatible_cameras) === JSON.stringify(stage.compatible_cameras));
  assert(adapted.description === stage.description);
});

test(46, 'Fog preserved unchanged', () => {
  const adapted = adaptGeometryForAspect(tunnel, 9/16);
  assert(adapted.fog.color === '#000000');
  assert(adapted.fog.near === 15);
  assert(adapted.fog.far === 50);
});

test(47, 'Positions preserved', () => {
  const adapted = adaptGeometryForAspect(tunnel, 9/16);
  for (const [name, slot] of Object.entries(adapted.slots)) {
    assert(JSON.stringify(slot.position) === JSON.stringify(tunnel.slots[name].position), `${name} position changed`);
  }
});

test(48, 'Rotations preserved', () => {
  const adapted = adaptGeometryForAspect(tunnel, 9/16);
  assert(JSON.stringify(adapted.slots.floor.rotation) === JSON.stringify(PLANE_ROTATIONS.FLOOR));
  assert(JSON.stringify(adapted.slots.ceiling.rotation) === JSON.stringify(PLANE_ROTATIONS.CEILING));
  assert(JSON.stringify(adapted.slots.left_wall.rotation) === JSON.stringify(PLANE_ROTATIONS.LEFT_WALL));
  assert(JSON.stringify(adapted.slots.right_wall.rotation) === JSON.stringify(PLANE_ROTATIONS.RIGHT_WALL));
  assert(JSON.stringify(adapted.slots.end_wall.rotation) === JSON.stringify(PLANE_ROTATIONS.FACING_CAMERA));
});

console.log('\n=== Tests 51-55: More edge cases and validation ===');
test(51, 'Adapted geometry passes validateGeometryDefinition', () => {
  const adaptedStage = adaptGeometryForAspect(stage, 9/16);
  const errors1 = validateGeometryDefinition(adaptedStage);
  assert(errors1.length === 0, `Stage errors: ${JSON.stringify(errors1)}`);
  const adaptedTunnel = adaptGeometryForAspect(tunnel, 9/16);
  const errors2 = validateGeometryDefinition(adaptedTunnel);
  assert(errors2.length === 0, `Tunnel errors: ${JSON.stringify(errors2)}`);
});

test(52, 'Determinism: same inputs produce identical results', () => {
  const r1 = adaptGeometryForAspect(stage, 9/16);
  const r2 = adaptGeometryForAspect(stage, 9/16);
  for (const name of Object.keys(r1.slots)) {
    assert(r1.slots[name].size[0] === r2.slots[name].size[0], `${name} width differs`);
    assert(r1.slots[name].size[1] === r2.slots[name].size[1], `${name} height differs`);
  }
  const t1 = adaptGeometryForAspect(tunnel, 9/16);
  const t2 = adaptGeometryForAspect(tunnel, 9/16);
  for (const name of Object.keys(t1.slots)) {
    assert(t1.slots[name].size[0] === t2.slots[name].size[0], `tunnel.${name} width differs`);
    assert(t1.slots[name].size[1] === t2.slots[name].size[1], `tunnel.${name} height differs`);
  }
});

test(53, 'Geometry without fog adapts without error', () => {
  // close_up might not have fog, or create test
  const adapted = adaptGeometryForAspect(closeUp, 9/16);
  // closeUp may or may not have fog
  if (!closeUp.fog) {
    assert(!adapted.fog, 'Should not have fog if original doesnt');
  }
});

test(54, 'Single-slot (or few-slot) geometry adapts', () => {
  // close_up may have few slots
  const adapted = adaptGeometryForAspect(closeUp, 9/16);
  const slotCount = Object.keys(adapted.slots).length;
  assert(slotCount >= 1, 'Must have at least one slot');
  for (const [, slot] of Object.entries(adapted.slots)) {
    assert(slot.size[0] > 0 && slot.size[1] > 0);
  }
});

test(55, 'Aspect ratio very close to 1.0', () => {
  const adapted101 = adaptGeometryForAspect(stage, 1.01);
  const ctx101 = computeAspectRatioContext(1010, 1000);
  assert(ctx101.orientation === 'landscape');
  const adapted099 = adaptGeometryForAspect(stage, 0.99);
  const ctx099 = computeAspectRatioContext(990, 1000);
  assert(ctx099.orientation === 'portrait');
});

console.log('\n=== Tests 56-58: Formula and integration ===');
test(56, 'FOV adaptation formula is consistent', () => {
  // Landscape horizontal FOV
  const baseFov = 50;
  const hFovLandscape = 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) * (16/9)) * 180 / Math.PI;
  // Portrait horizontal FOV at base 50
  const hFovPortraitBase = 2 * Math.atan(Math.tan(baseFov * Math.PI / 360) * (9/16)) * 180 / Math.PI;
  // Adapted portrait FOV
  const adaptedFov = adaptFovForAspect(50, 9/16);
  const hFovPortraitAdapted = 2 * Math.atan(Math.tan(adaptedFov * Math.PI / 360) * (9/16)) * 180 / Math.PI;
  // The adapted horizontal FOV should match the landscape horizontal FOV
  assertApprox(hFovPortraitAdapted, hFovLandscape, 0.5, 'Adapted hFOV should match landscape hFOV');
});

test(57, 'Portrait oversize factors differ from landscape', () => {
  // Use adapted FOV for portrait (this is the realistic scenario)
  const portraitFov = adaptFovForAspect(50, 9/16);
  const landscapeFactor = computeOversizeFactor(
    stage.slots.backdrop.position,
    [0, 0, 5],
    slowPushForwardPreset.oversizeRequirements,
    1.0, [0, 0, 0], 50, 16/9
  );
  const portraitFactor = computeOversizeFactor(
    stage.slots.backdrop.position,
    [0, 0, 5],
    slowPushForwardPreset.oversizeRequirements,
    1.0, [0, 0, 0], portraitFov, 9/16
  );
  assert(landscapeFactor >= 1.0, `Landscape factor should be >= 1.0, got ${landscapeFactor}`);
  assert(portraitFactor >= 1.0, `Portrait factor should be >= 1.0, got ${portraitFactor}`);
  // With adapted FOV, the factors should differ
  assert(Math.abs(landscapeFactor - portraitFactor) > 0.001, `Factors should differ: L=${landscapeFactor}, P=${portraitFactor}`);
});

test(58, 'computeMinimumFacingPlaneSize differs for portrait vs landscape', () => {
  const landscapeMin = computeMinimumFacingPlaneSize(
    [0, 0, -30], slowPushForwardPreset, undefined, 16/9
  );
  const portraitMin = computeMinimumFacingPlaneSize(
    [0, 0, -30], slowPushForwardPreset, undefined, 9/16
  );
  // Landscape wider than tall
  assert(landscapeMin[0] > landscapeMin[1], `Landscape: width ${landscapeMin[0]} should be > height ${landscapeMin[1]}`);
  // Portrait taller than wide
  assert(portraitMin[1] > portraitMin[0], `Portrait: height ${portraitMin[1]} should be > width ${portraitMin[0]}`);
});

console.log('\n\n===========================================');
console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
console.log('===========================================\n');

if (failed > 0) process.exit(1);
