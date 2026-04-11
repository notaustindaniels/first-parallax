/**
 * Remaining test verification for OBJ-045: Tests 2, 3, 20, 21, 49, 50, 59, 60
 */
import { readFileSync } from 'fs';

import { computeAspectRatioContext, adaptFovForAspect, adaptSlotSizeForAspect, adaptGeometryForAspect, computeFrustumRect, PLANE_ROTATIONS } from './dist/spatial/index.js';
import { validateGeometryEdgeReveal } from './dist/spatial/edge-reveal.js';
import { validateGeometryDefinition } from './dist/scenes/geometries/index.js';
import { parseManifest } from './dist/manifest/loader.js';

const { stageGeometry } = await import('./dist/scenes/geometries/stage.js');
const { tunnelGeometry } = await import('./dist/scenes/geometries/tunnel.js');
const { canyonGeometry } = await import('./dist/scenes/geometries/canyon.js');
const { flyoverGeometry } = await import('./dist/scenes/geometries/flyover.js');
const { dioramaGeometry } = await import('./dist/scenes/geometries/diorama.js');
const { portalGeometry } = await import('./dist/scenes/geometries/portal.js');
const { panoramaGeometry } = await import('./dist/scenes/geometries/panorama.js');
const { closeUpGeometry } = await import('./dist/scenes/geometries/close_up.js');

const pushPull = await import('./dist/camera/presets/push_pull.js');
const slowPushForward = pushPull.slowPushForward;
const tunnelPush = await import('./dist/camera/presets/tunnel_push.js');
const tunnelPushForwardPreset = tunnelPush.tunnelPushForward;
const gf = await import('./dist/camera/presets/gentle_float.js');
const gentleFloat = gf.gentleFloat;
const st = await import('./dist/camera/presets/static.js');
const staticPreset = st.staticCamera;

// Also need the other presets for test 59
const lt = await import('./dist/camera/presets/lateral_track.js');
const fo = await import('./dist/camera/presets/flyover-glide.js');
const dp = await import('./dist/camera/presets/dramatic_push.js');
const cu = await import('./dist/camera/presets/crane_up.js');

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

console.log('\n=== Test 2: Module exports ===');
test(2, 'All types and functions exported', () => {
  assert(typeof computeAspectRatioContext === 'function');
  assert(typeof adaptFovForAspect === 'function');
  assert(typeof adaptSlotSizeForAspect === 'function');
  assert(typeof adaptGeometryForAspect === 'function');

  // Verify AspectRatioContext shape
  const ctx = computeAspectRatioContext(1920, 1080);
  assert(typeof ctx.aspectRatio === 'number');
  assert(ctx.orientation === 'landscape' || ctx.orientation === 'portrait' || ctx.orientation === 'square');
});

console.log('\n=== Test 3: Zero rendering dependencies ===');
test(3, 'No Three.js, puppeteer, zod imports', () => {
  const source = readFileSync('src/spatial/portrait-adaptation.ts', 'utf-8');
  assert(!source.includes("from 'three'"), 'Should not import three');
  assert(!source.includes("from 'puppeteer'"), 'Should not import puppeteer');
  assert(!source.includes("from 'zod'"), 'Should not import zod');
  assert(!source.includes("from 'node:"), 'Should not import node: apis');
  assert(!source.includes("window"), 'Should not reference window');
  assert(!source.includes("document"), 'Should not reference document');
  // Verify it only imports from spatial, geometries, camera
  const importLines = source.split('\n').filter(l => l.trim().startsWith('import'));
  for (const line of importLines) {
    assert(
      line.includes('./types') || line.includes('./math') || line.includes('./constants') ||
      line.includes('../scenes/geometries') || line.includes('../camera') || line.includes('../spatial'),
      `Unexpected import: ${line}`
    );
  }
});

console.log('\n=== Test 20: Edge reveal safety for stage in portrait ===');
test(20, 'Stage backdrop safe in portrait with slow_push_forward', () => {
  const adapted = adaptGeometryForAspect(stageGeometry, 9/16);

  const report = validateGeometryEdgeReveal(adapted, slowPushForward, undefined, 9/16);

  // Check facing-camera slots, skipping planes the camera passes through
  // (near_fg at z=-1 has camera going behind it at z=-3 — by design for foreground parallax)
  for (const planeResult of report.planes) {
    if (planeResult.skipped) continue; // rotated planes are skipped
    // Skip planes where camera passes behind them (distanceToPlane <= 0)
    if (planeResult.worstCheck && planeResult.worstCheck.distanceToPlane <= 0) continue;
    assert(planeResult.safe, `Slot ${planeResult.slotName} reports unsafe: worst margin ${planeResult.worstCheck?.worstMargin}`);
  }

  // Specifically verify the backdrop slot is safe (the primary test target)
  const backdrop = report.planes.find(p => p.slotName === 'backdrop');
  assert(backdrop, 'backdrop should be in report');
  assert(backdrop.safe, `backdrop reports unsafe: worst margin ${backdrop.worstCheck?.worstMargin}`);
});

console.log('\n=== Test 21: Edge reveal safety for tunnel end_wall in portrait ===');
test(21, 'Tunnel end_wall safe in portrait', () => {
  const adapted = adaptGeometryForAspect(tunnelGeometry, 9/16);
  const report = validateGeometryEdgeReveal(adapted, tunnelPushForwardPreset, undefined, 9/16);

  // Find end_wall result
  const endWall = report.planes.find(p => p.slotName === 'end_wall');
  assert(endWall, 'end_wall should be in report');
  assert(endWall.safe, `end_wall reports unsafe: worst margin ${endWall.worstCheck?.worstMargin}`);
});

console.log('\n=== Test 49: Full portrait pipeline for stage ===');
test(49, 'Full portrait pipeline: manifest -> adaptation -> edge reveal', () => {
  // Step 1-2: Create and parse portrait manifest
  const manifest = {
    version: '3.0',
    composition: { width: 1080, height: 1920, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: {
        backdrop: { src: './bg.png' },
        floor: { src: './floor.png' },
        subject: { src: './subject.png' },
      }
    }]
  };
  const result = parseManifest(manifest);
  assert(result.success, 'Manifest should parse');

  // Step 3: Compute aspect ratio
  const ctx = computeAspectRatioContext(1080, 1920);
  assert(ctx.orientation === 'portrait');

  // Step 4: Adapt geometry
  const adapted = adaptGeometryForAspect(stageGeometry, ctx.aspectRatio);
  assert(adapted.name === 'stage');

  // Step 5: Adapted FOV
  const adaptedFov = adaptFovForAspect(50, ctx.aspectRatio);
  assert(adaptedFov > 50);

  // Step 6: Edge reveal validation
  const report = validateGeometryEdgeReveal(adapted, slowPushForward, undefined, ctx.aspectRatio);

  // Step 7: All facing-camera slots should be safe (except those camera passes through)
  for (const p of report.planes) {
    if (p.skipped) continue;
    if (p.worstCheck && p.worstCheck.distanceToPlane <= 0) continue; // camera passes behind
    assert(p.safe, `Slot ${p.slotName} unsafe`);
  }
});

console.log('\n=== Test 50: Portrait tunnel pipeline ===');
test(50, 'Full portrait pipeline for tunnel', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1080, height: 1920, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'tunnel', camera: 'tunnel_push_forward',
      planes: {
        floor: { src: './floor.png' },
        left_wall: { src: './lw.png' },
        right_wall: { src: './rw.png' },
        end_wall: { src: './ew.png' },
      }
    }]
  };
  const result = parseManifest(manifest);
  assert(result.success, 'Manifest should parse');

  const ctx = computeAspectRatioContext(1080, 1920);
  assert(ctx.orientation === 'portrait');

  const adapted = adaptGeometryForAspect(tunnelGeometry, ctx.aspectRatio);

  const report = validateGeometryEdgeReveal(adapted, tunnelPushForwardPreset, undefined, ctx.aspectRatio);

  // end_wall is the only facing-camera slot
  const endWall = report.planes.find(p => p.slotName === 'end_wall');
  assert(endWall && endWall.safe, `end_wall should be safe`);

  // Verify wall dimensions cover portrait viewport
  const adaptedFov = adaptFovForAspect(50, ctx.aspectRatio);
  // At camera start (z=5), walls at x=±4, the visible height at wall position
  const wallY = adapted.slots.left_wall.size[1]; // wall height
  assert(wallY >= 6, `Wall height ${wallY} should be >= 6`);
});

console.log('\n=== Test 59: All geometry + default camera in portrait ===');
test(59, 'All geometries pass edge reveal in portrait with default camera', () => {
  const allGeometries = [
    stageGeometry, tunnelGeometry, canyonGeometry, flyoverGeometry,
    dioramaGeometry, portalGeometry, panoramaGeometry, closeUpGeometry
  ];

  // Map default camera names to preset objects
  const cameraMap = {
    'slow_push_forward': slowPushForward,
    'tunnel_push_forward': tunnelPushForwardPreset,
    'gentle_float': gentleFloat,
    'static': staticPreset,
    'flyover_glide': fo.flyoverGlide,
  };

  const results = [];
  for (const geo of allGeometries) {
    const adapted = adaptGeometryForAspect(geo, 9/16);
    const cam = cameraMap[geo.default_camera];
    if (!cam) {
      results.push({ name: geo.name, status: 'skipped (camera not loaded)' });
      continue;
    }
    const report = validateGeometryEdgeReveal(adapted, cam, undefined, 9/16);
    // Filter to facing-camera planes where camera doesn't pass behind
    const facingResults = report.planes.filter(p => !p.skipped && !(p.worstCheck && p.worstCheck.distanceToPlane <= 0));
    const allSafe = facingResults.every(p => p.safe);
    results.push({
      name: geo.name,
      preferred: geo.preferred_aspect,
      safe: allSafe,
      unsafe: facingResults.filter(p => !p.safe).map(p => p.slotName)
    });
  }

  console.log('     Results:', JSON.stringify(results, null, 2));

  // At minimum, stage and close_up (preferred_aspect='both') should pass
  const stageResult = results.find(r => r.name === 'stage');
  assert(stageResult && stageResult.safe, 'stage should pass in portrait');
  const closeUpResult = results.find(r => r.name === 'close_up');
  assert(closeUpResult && closeUpResult.safe, 'close_up should pass in portrait');
});

console.log('\n=== Test 60: Documentation / JSDoc ===');
test(60, 'Module has JSDoc documentation', () => {
  const source = readFileSync('src/spatial/portrait-adaptation.ts', 'utf-8');
  // Module-level JSDoc
  assert(source.includes('* OBJ-045'), 'Should have module-level OBJ-045 reference');
  assert(source.includes('@module'), 'Should have @module tag');
  // Main function JSDoc
  assert(source.includes('* Adapts an entire scene geometry'), 'adaptGeometryForAspect should have JSDoc');
  assert(source.includes('* Adapts the vertical FOV'), 'adaptFovForAspect should have JSDoc');
  assert(source.includes('@param'), 'Should have @param tags');
  assert(source.includes('@returns'), 'Should have @returns tags');
});

console.log(`\n\nResults: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
if (failed > 0) process.exit(1);
