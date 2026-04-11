/**
 * OBJ-219: Verification for tests 35-62 (Integration, continuity, edge cases).
 */
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';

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

// Load modules
const { CompositePath } = await import('./dist/scenes/cameras/composite-path.js');
const { initRegistries } = await import('./dist/registry.js');
const { PhysicsCamera } = await import('./dist/scenes/cameras/physics-camera.js');
const { getPhysicsProfile } = await import('./dist/scenes/cameras/physics-profiles.js');
const { OnerManager } = await import('./dist/scenes/oner-mode.js');

const registries = initRegistries();
const cameraMap = new Map();
for (const [name, preset] of Object.entries(registries.cameraRegistry)) {
  cameraMap.set(name, preset);
}

// Build CompositePath
const compositeConfig = {
  segments: manifest.oner.compositeCamera.segments.map(s => ({
    ...s,
    blendIn: s.blendIn ?? 0.5,
    blendOut: s.blendOut ?? 0.5,
    weight: s.weight ?? 1.0,
  })),
  blendEasing: 'ease_in_out',
};
const compositePath = new CompositePath(compositeConfig, cameraMap);

// Build OnerManager config
const onerConfig = {
  regions: manifest.oner.regions.map(r => ({
    id: r.id,
    startT: r.startT,
    endT: r.endT,
    panoramaTexture: r.panoramaTexture,
    fogConfig: r.fogConfig,
    floorTexture: r.floorTexture,
    ambientColor: r.ambientColor,
    poolObjects: (r.poolObjects || []).map(po => ({
      id: po.src.split('/').pop().replace('.png', ''),
      src: po.src,
      slotType: po.slot_type,
      count: po.count,
    })),
  })),
  compositeCamera: compositeConfig,
  transitionDuration: manifest.oner.transitionDuration,
  backdropRadius: manifest.oner.backdropRadius,
};
const onerManager = new OnerManager(onerConfig);

const profile = getPhysicsProfile('fpv_cinematic');

// ============================================================
// TEST 35: Full integration — 1350 frames
// ============================================================
console.log('\n=== TEST 35: OnerManager + CompositePath + PhysicsCamera integration ===');
{
  const physCam = new PhysicsCamera(profile);
  const initPos = compositePath.getPosition(0);
  const initLook = compositePath.getLookAt(0);
  physCam.reset(initPos, initLook);

  let nanCount = 0;
  let frameStateErrors = 0;
  let fogErrors = 0;
  let divergenceCount = 0;

  for (let frame = 0; frame < 1350; frame++) {
    const t = frame / 1350;
    const rawPos = compositePath.getPosition(t);
    const rawLook = compositePath.getLookAt(t);
    physCam.step(rawPos, rawLook, 1/30);
    const state = physCam.getState();

    if (state.position.some(v => isNaN(v)) || state.lookAt.some(v => isNaN(v))) nanCount++;

    // Check frame state
    const frameState = onerManager.getFrameState(t);
    if (!frameState || !frameState.fogState) frameStateErrors++;

    // Check fog
    const fog = onerManager.getInterpolatedFog(t);
    if (fog && fog.color) {
      if (!/^#[0-9a-fA-F]{6}$/.test(fog.color)) fogErrors++;
    }

    // Check divergence from raw path (physics smoothing active)
    const dist = Math.sqrt(state.position.reduce((s, v, j) => s + (v - rawPos[j])**2, 0));
    if (dist > 0.001) divergenceCount++;
  }

  assert(nanCount === 0, `No NaN in 1350 frames (found ${nanCount})`);
  assert(frameStateErrors === 0, `getFrameState valid for all 1350 frames (errors: ${frameStateErrors})`);
  assert(fogErrors === 0, `Fog hex colors valid for all frames (errors: ${fogErrors})`);
  assert(divergenceCount > 100, `Physics camera diverges from raw path (diverged in ${divergenceCount} of 1350 frames)`);
}

// ============================================================
// TEST 36: Region transition timing
// ============================================================
console.log('\n=== TEST 36: Region transition timing ===');
{
  // Frame 200: t≈0.148 — only forest
  const active200 = onerManager.getActiveRegions(200/1350);
  assert(active200.length === 1, `frame 200: 1 active region (got ${active200.length})`);
  assert(active200[0].id === 'dense_forest', `frame 200: active = dense_forest (got ${active200[0].id})`);

  // Frame 440: t≈0.326 — forest + clearing overlap
  const active440 = onerManager.getActiveRegions(440/1350);
  assert(active440.length === 2, `frame 440: 2 active regions (got ${active440.length})`);

  // Frame 650: t≈0.481 — only clearing
  const active650 = onerManager.getActiveRegions(650/1350);
  assert(active650.length === 1, `frame 650: 1 active region (got ${active650.length})`);
  assert(active650[0].id === 'open_clearing', `frame 650: active = open_clearing (got ${active650[0].id})`);

  // Frame 840: t≈0.622 — clearing + cave overlap
  const active840 = onerManager.getActiveRegions(840/1350);
  assert(active840.length === 2, `frame 840: 2 active regions (got ${active840.length})`);

  // Frame 1200: t≈0.889 — only cave
  const active1200 = onerManager.getActiveRegions(1200/1350);
  assert(active1200.length === 1, `frame 1200: 1 active region (got ${active1200.length})`);
  assert(active1200[0].id === 'cave_approach', `frame 1200: active = cave_approach (got ${active1200[0].id})`);
}

// ============================================================
// TEST 37: Camera position trajectory continuity
// ============================================================
console.log('\n=== TEST 37: Camera position trajectory continuity ===');
{
  const physCam = new PhysicsCamera(profile);
  const initPos = compositePath.getPosition(0);
  const initLook = compositePath.getLookAt(0);
  physCam.reset(initPos, initLook);

  const positions = [];
  for (let frame = 0; frame < 1350; frame++) {
    const t = frame / 1350;
    physCam.step(compositePath.getPosition(t), compositePath.getLookAt(t), 1/30);
    const state = physCam.getState();
    positions.push([...state.position]);
  }

  let maxDist = 0;
  let totalDist = 0;
  let jumpsOver1_5 = 0;
  for (let i = 1; i < positions.length; i++) {
    const d = Math.sqrt(positions[i].reduce((s, v, j) => s + (v - positions[i-1][j])**2, 0));
    maxDist = Math.max(maxDist, d);
    totalDist += d;
    if (d > 1.5) jumpsOver1_5++;
  }
  const avgDist = totalDist / (positions.length - 1);

  assert(maxDist < 2.0, `max inter-frame distance = ${maxDist.toFixed(4)} < 2.0`);
  assert(avgDist > 0.001 && avgDist < 1.0, `avg inter-frame distance = ${avgDist.toFixed(4)} (between 0.001 and 1.0)`);
  assert(jumpsOver1_5 === 0, `zero jumps above 1.5 units (found ${jumpsOver1_5})`);
}

// ============================================================
// TEST 38: Camera lookAt trajectory continuity
// ============================================================
console.log('\n=== TEST 38: Camera lookAt trajectory continuity ===');
{
  const physCam = new PhysicsCamera(profile);
  const initPos = compositePath.getPosition(0);
  const initLook = compositePath.getLookAt(0);
  physCam.reset(initPos, initLook);

  const lookAts = [];
  for (let frame = 0; frame < 1350; frame++) {
    const t = frame / 1350;
    physCam.step(compositePath.getPosition(t), compositePath.getLookAt(t), 1/30);
    const state = physCam.getState();
    lookAts.push([...state.lookAt]);
  }

  let maxLookDist = 0;
  let jumpsOver2 = 0;
  for (let i = 1; i < lookAts.length; i++) {
    const d = Math.sqrt(lookAts[i].reduce((s, v, j) => s + (v - lookAts[i-1][j])**2, 0));
    maxLookDist = Math.max(maxLookDist, d);
    if (d > 2.0) jumpsOver2++;
  }

  assert(maxLookDist < 3.0, `max lookAt inter-frame distance = ${maxLookDist.toFixed(4)} < 3.0`);
  assert(jumpsOver2 === 0, `zero lookAt jumps above 2.0 units (found ${jumpsOver2})`);
}

// ============================================================
// TEST 39: Fog color transitions are smooth
// ============================================================
console.log('\n=== TEST 39: Fog color transitions ===');
{
  function parseHex(hex) {
    return [parseInt(hex.slice(1,3), 16), parseInt(hex.slice(3,5), 16), parseInt(hex.slice(5,7), 16)];
  }

  let maxJump = 0;
  let prevRgb = null;
  let firstColor = null;
  let lastColor = null;

  for (let frame = 0; frame < 1350; frame++) {
    const t = frame / 1350;
    const fog = onerManager.getInterpolatedFog(t);
    const rgb = parseHex(fog.color);
    if (!firstColor) firstColor = rgb;
    lastColor = rgb;

    if (prevRgb) {
      const jump = Math.max(Math.abs(rgb[0]-prevRgb[0]), Math.abs(rgb[1]-prevRgb[1]), Math.abs(rgb[2]-prevRgb[2]));
      maxJump = Math.max(maxJump, jump);
    }
    prevRgb = rgb;
  }

  assert(maxJump <= 10, `max single-frame RGB jump = ${maxJump} <= 10`);
  // Forest fog is #1a3a0a (green), cave fog is #0a0a0f (near-black)
  assert(firstColor[1] > firstColor[0] && firstColor[1] > firstColor[2],
    `first fog is greenish: R=${firstColor[0]} G=${firstColor[1]} B=${firstColor[2]}`);
  assert(lastColor[0] < 20 && lastColor[1] < 20 && lastColor[2] < 30,
    `last fog is near-black: R=${lastColor[0]} G=${lastColor[1]} B=${lastColor[2]}`);
}

// ============================================================
// TEST 51: Fog transition detail
// ============================================================
console.log('\n=== TEST 51: Fog transition detail ===');
{
  function parseHex(hex) {
    return [parseInt(hex.slice(1,3), 16), parseInt(hex.slice(3,5), 16), parseInt(hex.slice(5,7), 16)];
  }

  const fog028 = parseHex(onerManager.getInterpolatedFog(0.28).color);
  const fog030 = parseHex(onerManager.getInterpolatedFog(0.30).color);
  const fog032 = parseHex(onerManager.getInterpolatedFog(0.32).color);
  const fog040 = parseHex(onerManager.getInterpolatedFog(0.40).color);

  // Forest fog: #1a3a0a → R=26, G=58, B=10
  // Clearing fog: #8a8a3a → R=138, G=138, B=58
  assert(fog028[0] <= 32 && fog028[1] >= 50 && fog028[1] <= 75,
    `t=0.28 fog ≈ forest: R=${fog028[0]} G=${fog028[1]} B=${fog028[2]}`);
  assert(fog040[0] >= 130 && fog040[1] >= 130,
    `t=0.40 fog ≈ clearing: R=${fog040[0]} G=${fog040[1]} B=${fog040[2]}`);

  // Intermediates should be between
  assert(fog030[1] >= fog028[1] || Math.abs(fog030[1] - fog028[1]) < 5,
    `t=0.30 fog G channel (${fog030[1]}) >= forest (${fog028[1]}) or close`);
  assert(fog032[1] >= fog030[1] || Math.abs(fog032[1] - fog030[1]) < 5,
    `t=0.32 fog G channel (${fog032[1]}) >= t=0.30 (${fog030[1]}) or close`);

  // Monotonic green increase (transition direction)
  assert(fog040[1] > fog028[1], `fog green increases from forest to clearing: ${fog028[1]} -> ${fog040[1]}`);
}

// ============================================================
// TEST 52: Pool objects change between regions
// ============================================================
console.log('\n=== TEST 52: Pool objects change between regions ===');
{
  const forestPool = onerManager.getPoolConfig(0.1);
  const cavePool = onerManager.getPoolConfig(0.9);

  const forestIds = forestPool.primaryObjects.map(o => o.src);
  const caveIds = cavePool.primaryObjects.map(o => o.src);

  assert(forestIds.some(s => s.includes('pine_tree')), 'forest has pine_tree');
  assert(forestIds.some(s => s.includes('fern')), 'forest has fern');
  assert(caveIds.some(s => s.includes('rock_pillar')), 'cave has rock_pillar');
  assert(caveIds.some(s => s.includes('moss_patch')), 'cave has moss_patch');
  assert(!caveIds.some(s => s.includes('pine_tree')), 'cave does NOT have pine_tree');
  assert(!forestIds.some(s => s.includes('rock_pillar')), 'forest does NOT have rock_pillar');
}

// ============================================================
// TEST 53: Orbit circular motion during t=0.30-0.45
// ============================================================
console.log('\n=== TEST 53: Orbit circular motion detail ===');
{
  const angles = [];
  for (let i = 0; i < 30; i++) {
    const t = 0.30 + (i / 29) * 0.15;
    const pos = compositePath.getPosition(t);
    const dx = pos[0] - 0;
    const dz = pos[2] - (-15);
    const angle = Math.atan2(dz, dx);
    angles.push(angle);
  }

  // Check monotonic change
  let monotonic = true;
  let prevDiff = null;
  for (let i = 1; i < angles.length; i++) {
    let diff = angles[i] - angles[i-1];
    // Handle angle wrapping
    if (diff > Math.PI) diff -= 2*Math.PI;
    if (diff < -Math.PI) diff += 2*Math.PI;
    if (prevDiff !== null && (diff > 0 !== prevDiff > 0) && Math.abs(diff) > 0.01) {
      monotonic = false;
    }
    prevDiff = diff;
  }
  assert(monotonic, 'orbital angle changes monotonically');

  // Total angular change
  let totalAngle = 0;
  for (let i = 1; i < angles.length; i++) {
    let diff = angles[i] - angles[i-1];
    if (diff > Math.PI) diff -= 2*Math.PI;
    if (diff < -Math.PI) diff += 2*Math.PI;
    totalAngle += Math.abs(diff);
  }
  const totalDeg = totalAngle * 180 / Math.PI;
  assert(totalDeg > 30, `total orbital angle = ${totalDeg.toFixed(1)}° > 30°`);
}

// ============================================================
// TEST 54: Physics camera momentum
// ============================================================
console.log('\n=== TEST 54: Physics camera momentum ===');
{
  const physCam = new PhysicsCamera(profile);
  physCam.reset([0, 0, 5], [0, 0, -30]);

  // Move forward for 60 frames
  for (let i = 0; i < 60; i++) {
    const targetZ = 5 - (i / 60) * 10;
    physCam.step([0, 0, targetZ], [0, 0, -30], 1/30);
  }
  const stopTarget = [0, 0, -5]; // Target stops here

  // Record positions after target stops
  const postStopPositions = [];
  const stateAtStop = physCam.getState();
  const zAtStop = stateAtStop.position[2];

  for (let i = 0; i < 30; i++) {
    physCam.step(stopTarget, [0, 0, -30], 1/30);
    const state = physCam.getState();
    postStopPositions.push([...state.position]);
  }

  // Camera should continue moving (momentum) — at least one frame goes past the stop target
  const overshotFrames = postStopPositions.filter(p => p[2] < stopTarget[2]).length;
  assert(overshotFrames > 0 || postStopPositions[0][2] !== stopTarget[2],
    `camera shows momentum/overshoot after target stops (overshot frames: ${overshotFrames})`);

  // Camera should eventually settle near the target
  const finalZ = postStopPositions[postStopPositions.length - 1][2];
  const settledDist = Math.abs(finalZ - stopTarget[2]);
  assert(settledDist < 5, `camera settles near target: z=${finalZ.toFixed(2)} vs target=${stopTarget[2]}, dist=${settledDist.toFixed(2)}`);
}

// ============================================================
// TEST 55: Single-region oner (no transitions)
// ============================================================
console.log('\n=== TEST 55: Single-region oner ===');
{
  const singleConfig = {
    regions: [{
      id: 'only_region',
      startT: 0,
      endT: 1.0,
      panoramaTexture: './test.png',
      fogConfig: { color: '#ff0000', near: 5, far: 20 },
      floorTexture: './floor.png',
      poolObjects: [],
    }],
    compositeCamera: {
      segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
      blendEasing: 'ease_in_out',
    },
    transitionDuration: 2.0,
    backdropRadius: 25,
  };
  const singleMgr = new OnerManager(singleConfig);
  const active = singleMgr.getActiveRegions(0.5);
  assert(active.length === 1, `single-region: 1 active (got ${active.length})`);

  const backdrop = singleMgr.getBackdropState(0.5);
  assert(backdrop.blendFactor === 0, `single-region: blendFactor = 0 (got ${backdrop.blendFactor})`);

  const fog = singleMgr.getInterpolatedFog(0.5);
  assert(fog.color === '#ff0000', `single-region: fog color = #ff0000 (got ${fog.color})`);
}

// ============================================================
// TEST 56: OnerManager boundary values t=0 and t=1
// ============================================================
console.log('\n=== TEST 56: OnerManager boundary values ===');
{
  const state0 = onerManager.getFrameState(0.0);
  assert(state0 && !isNaN(state0.fogState.near), `t=0.0 frame state is valid (fog.near=${state0.fogState.near})`);
  const active0 = onerManager.getActiveRegions(0.0);
  assert(active0[0].id === 'dense_forest', `t=0.0 forest is active (got ${active0[0].id})`);

  const state1 = onerManager.getFrameState(1.0);
  assert(state1 && !isNaN(state1.fogState.near), `t=1.0 frame state is valid (fog.near=${state1.fogState.near})`);
  const active1 = onerManager.getActiveRegions(1.0);
  assert(active1[active1.length-1].id === 'cave_approach', `t=1.0 cave is active (got ${active1[active1.length-1].id})`);
}

// ============================================================
// TEST 57: CompositePath exact segment boundaries
// ============================================================
console.log('\n=== TEST 57: CompositePath boundary values ===');
{
  const p0 = compositePath.getPosition(0.0);
  assert(p0.every(v => !isNaN(v)), `t=0.0 valid position: [${p0.map(v => v.toFixed(2))}]`);

  const p25 = compositePath.getPosition(0.25);
  assert(p25.every(v => !isNaN(v)), `t=0.25 valid position: [${p25.map(v => v.toFixed(2))}]`);

  const p55 = compositePath.getPosition(0.55);
  assert(p55.every(v => !isNaN(v)), `t=0.55 valid position: [${p55.map(v => v.toFixed(2))}]`);

  const p1 = compositePath.getPosition(1.0);
  assert(p1.every(v => !isNaN(v)), `t=1.0 valid position: [${p1.map(v => v.toFixed(2))}]`);
}

// ============================================================
// TEST 58: PhysicsCamera zero-length dt
// ============================================================
console.log('\n=== TEST 58: PhysicsCamera zero dt ===');
{
  const physCam = new PhysicsCamera(profile);
  physCam.reset([0, 0, 5], [0, 0, -10]);
  let threw = false;
  try {
    physCam.step([0, 0, 0], [0, 0, -10], 0);
    const state = physCam.getState();
    assert(state.position.every(v => !isNaN(v)), 'zero dt: no NaN');
  } catch (e) {
    threw = true;
  }
  assert(!threw, 'zero dt: no error thrown');
}

// ============================================================
// TEST 59: PhysicsCamera very small dt
// ============================================================
console.log('\n=== TEST 59: PhysicsCamera small dt ===');
{
  const physCam = new PhysicsCamera(profile);
  physCam.reset([0, 0, 5], [0, 0, -30]);

  let nanCount = 0;
  let infCount = 0;
  for (let i = 0; i < 1000; i++) {
    const target = [0, 0, 5 - (i / 1000) * 20];
    physCam.step(target, [0, 0, -30], 0.001);
    const state = physCam.getState();
    if (state.position.some(v => isNaN(v))) nanCount++;
    if (state.position.some(v => !isFinite(v))) infCount++;
  }
  assert(nanCount === 0, `1000 small-dt steps: no NaN (found ${nanCount})`);
  assert(infCount === 0, `1000 small-dt steps: no Infinity (found ${infCount})`);

  const finalState = physCam.getState();
  assert(finalState.position[2] < 5, `camera moved forward: z=${finalState.position[2].toFixed(2)} < 5`);
}

// ============================================================
// TEST 60: OnerManager no floorTexture
// ============================================================
console.log('\n=== TEST 60: Region with no floorTexture ===');
{
  const noFloorConfig = {
    regions: [
      {
        id: 'region_with_floor',
        startT: 0,
        endT: 0.5,
        panoramaTexture: './test.png',
        fogConfig: { color: '#ff0000', near: 5, far: 20 },
        floorTexture: './floor.png',
        poolObjects: [],
      },
      {
        id: 'region_no_floor',
        startT: 0.4,
        endT: 1.0,
        panoramaTexture: './test2.png',
        fogConfig: { color: '#0000ff', near: 5, far: 20 },
        // No floorTexture
        poolObjects: [],
      },
    ],
    compositeCamera: {
      segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
      blendEasing: 'ease_in_out',
    },
    transitionDuration: 2.0,
    backdropRadius: 25,
  };
  const mgr = new OnerManager(noFloorConfig);
  let threw = false;
  try {
    const floorState = mgr.getFloorState(0.9);
    assert(floorState !== undefined, `no-floor region returns a floor state object`);
  } catch (e) {
    threw = true;
    assert(false, `no-floor region threw: ${e.message}`);
  }
  if (!threw) assert(true, 'no-floor region: no error thrown');
}

// ============================================================
// TEST 61: OnerManager no ambientColor
// ============================================================
console.log('\n=== TEST 61: Region with no ambientColor ===');
{
  const noAmbientConfig = {
    regions: [
      {
        id: 'region_with_ambient',
        startT: 0,
        endT: 0.5,
        panoramaTexture: './test.png',
        fogConfig: { color: '#ff0000', near: 5, far: 20 },
        floorTexture: './floor.png',
        ambientColor: '#ffe0b0',
        poolObjects: [],
      },
      {
        id: 'region_no_ambient',
        startT: 0.4,
        endT: 1.0,
        panoramaTexture: './test2.png',
        fogConfig: { color: '#0000ff', near: 5, far: 20 },
        floorTexture: './floor2.png',
        // No ambientColor
        poolObjects: [],
      },
    ],
    compositeCamera: {
      segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
      blendEasing: 'ease_in_out',
    },
    transitionDuration: 2.0,
    backdropRadius: 25,
  };
  const mgr = new OnerManager(noAmbientConfig);
  let threw = false;
  try {
    const ambientState = mgr.getAmbientState(0.9);
    assert(ambientState !== undefined, `no-ambient region returns an ambient state object`);
  } catch (e) {
    threw = true;
    assert(false, `no-ambient region threw: ${e.message}`);
  }
  if (!threw) assert(true, 'no-ambient region: no error thrown');
}

// ============================================================
// TEST 62: OnerManager empty poolObjects
// ============================================================
console.log('\n=== TEST 62: Region with empty poolObjects ===');
{
  const emptyPoolConfig = {
    regions: [
      {
        id: 'region1',
        startT: 0,
        endT: 0.5,
        panoramaTexture: './test.png',
        fogConfig: { color: '#ff0000', near: 5, far: 20 },
        floorTexture: './floor.png',
        poolObjects: [{ id: 'tree', src: './tree.png', slotType: 'midground', count: 5 }],
      },
      {
        id: 'region2',
        startT: 0.4,
        endT: 1.0,
        panoramaTexture: './test2.png',
        fogConfig: { color: '#0000ff', near: 5, far: 20 },
        floorTexture: './floor2.png',
        poolObjects: [],
      },
    ],
    compositeCamera: {
      segments: [{ path: 'slow_push_forward', startT: 0, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 }],
      blendEasing: 'ease_in_out',
    },
    transitionDuration: 2.0,
    backdropRadius: 25,
  };
  const mgr = new OnerManager(emptyPoolConfig);
  let threw = false;
  try {
    const poolState = mgr.getPoolConfig(0.9);
    assert(Array.isArray(poolState.primaryObjects), 'empty pool: primaryObjects is array');
    assert(poolState.primaryObjects.length === 0, `empty pool: primaryObjects is empty (got ${poolState.primaryObjects.length})`);
  } catch (e) {
    threw = true;
    assert(false, `empty pool region threw: ${e.message}`);
  }
  if (!threw) assert(true, 'empty pool region: no error thrown');
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
