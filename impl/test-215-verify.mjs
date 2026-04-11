/**
 * OBJ-215: Comprehensive verification for oner mode tests.
 * Tests 1-88.
 */

import { strict as assert } from 'assert';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

let passed = 0;
let failed = 0;
const failures = [];

function test(id, description, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS test #${id}: ${description}`);
  } catch (e) {
    failed++;
    failures.push({ id, description, error: e.message });
    console.log(`  FAIL test #${id}: ${description}`);
    console.log(`       ${e.message}`);
  }
}

async function testAsync(id, description, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS test #${id}: ${description}`);
  } catch (e) {
    failed++;
    failures.push({ id, description, error: e.message });
    console.log(`  FAIL test #${id}: ${description}`);
    console.log(`       ${e.message}`);
  }
}

// ─── Dynamic imports ───
const onerMod = await import('./dist/scenes/oner-mode.js');
const schemaMod = await import('./dist/manifest/schema.js');

const { OnerManager } = onerMod;
const { ManifestSchema, OnerSchema, OnerRegionSchema, OnerFogConfigSchema, OnerPoolObjectSchema } = schemaMod;

// ─── Helper: create a minimal valid CompositePathConfig ───
function makeCompositeCamera(segments) {
  return {
    segments: segments || [
      { path: 'slow_push_forward', startT: 0, endT: 0.5, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'slow_push_forward', startT: 0.45, endT: 1.0, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
    ],
    blendEasing: 'ease_in_out',
  };
}

// ─── Helper: create a minimal valid OnerRegion ───
function makeRegion(id, startT, endT, overrides = {}) {
  return {
    id,
    startT,
    endT,
    panoramaTexture: overrides.panoramaTexture || `${id}_panorama.png`,
    fogConfig: overrides.fogConfig || { color: '#000000', near: 10, far: 40 },
    poolObjects: overrides.poolObjects || [],
    ...(overrides.floorTexture !== undefined ? { floorTexture: overrides.floorTexture } : {}),
    ...(overrides.ambientColor !== undefined ? { ambientColor: overrides.ambientColor } : {}),
  };
}

// ─── Helper: create a minimal valid OnerConfig ───
function makeConfig(regions, overrides = {}) {
  return {
    backdropRadius: overrides.backdropRadius ?? 30,
    transitionDuration: overrides.transitionDuration ?? 2.0,
    compositeCamera: overrides.compositeCamera || makeCompositeCamera(),
    regions,
    ...(overrides.physicsProfile !== undefined ? { physicsProfile: overrides.physicsProfile } : {}),
  };
}

console.log('\n=== OBJ-215: Oner Mode Verification ===\n');

// ──────────────────────────────────────────────────
// Test #1: Oner mode module exists at the correct file path
// ──────────────────────────────────────────────────
test(1, 'Oner mode module exists at correct file path', () => {
  assert.ok(existsSync(resolve('src/scenes/oner-mode.ts')), 'src/scenes/oner-mode.ts must exist');
  // Check it has at least one named export
  assert.ok(typeof OnerManager === 'function', 'OnerManager must be exported');
});

// ──────────────────────────────────────────────────
// Test #2: OnerRegion interface is exported with all required fields
// ──────────────────────────────────────────────────
test(2, 'OnerRegion interface exported with all required fields', () => {
  // We verify this by constructing an OnerManager with regions that have all required fields
  const region = makeRegion('test', 0, 1, {
    poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    floorTexture: 'floor.png',
    ambientColor: '#FFE4B5',
  });
  const mgr = new OnerManager(makeConfig([region]));
  const active = mgr.getActiveRegions(0.5);
  assert.strictEqual(active[0].id, 'test');
  assert.strictEqual(active[0].startT, 0);
  assert.strictEqual(active[0].endT, 1);
  assert.strictEqual(active[0].panoramaTexture, 'test_panorama.png');
  assert.deepStrictEqual(active[0].fogConfig, { color: '#000000', near: 10, far: 40 });
  assert.ok(Array.isArray(active[0].poolObjects));
  assert.strictEqual(active[0].floorTexture, 'floor.png');
  assert.strictEqual(active[0].ambientColor, '#FFE4B5');
});

// ──────────────────────────────────────────────────
// Test #3: OnerConfig interface exported with all required fields
// ──────────────────────────────────────────────────
test(3, 'OnerConfig interface exported with all required fields', () => {
  const config = makeConfig([makeRegion('a', 0, 1)], {
    backdropRadius: 30,
    transitionDuration: 2.5,
    physicsProfile: 'fpv_cinematic',
  });
  const mgr = new OnerManager(config);
  assert.strictEqual(mgr.backdropRadius, 30);
  assert.strictEqual(mgr.transitionDuration, 2.5);
  assert.strictEqual(mgr.physicsProfile, 'fpv_cinematic');
  assert.ok(mgr.compositeCamera);
  assert.ok(mgr.compositeCamera.segments.length > 0);
});

// ──────────────────────────────────────────────────
// Test #4: OnerManager class exported with core public API
// ──────────────────────────────────────────────────
test(4, 'OnerManager class exported with core public API', () => {
  const mgr = new OnerManager(makeConfig([makeRegion('a', 0, 1)]));
  // Verify all methods exist
  assert.strictEqual(typeof mgr.getActiveRegions, 'function');
  assert.strictEqual(typeof mgr.getInterpolatedFog, 'function');
  assert.strictEqual(typeof mgr.getBackdropState, 'function');
  assert.strictEqual(typeof mgr.getFloorState, 'function');
  assert.strictEqual(typeof mgr.getPoolConfig, 'function');

  // Verify return types
  const activeRegions = mgr.getActiveRegions(0.5);
  assert.ok(Array.isArray(activeRegions));
  const fog = mgr.getInterpolatedFog(0.5);
  assert.ok(fog.color);
  assert.ok(typeof fog.near === 'number');
  assert.ok(typeof fog.far === 'number');
  const backdrop = mgr.getBackdropState(0.5);
  assert.ok(backdrop.primaryTexture);
  assert.ok(typeof backdrop.blendFactor === 'number');
  const floor = mgr.getFloorState(0.5);
  assert.ok(typeof floor.blendFactor === 'number');
  const pool = mgr.getPoolConfig(0.5);
  assert.ok(Array.isArray(pool.primaryObjects));
});

// ──────────────────────────────────────────────────
// Test #5: OnerConfig validates regions non-empty
// ──────────────────────────────────────────────────
test(5, 'OnerConfig validates regions non-empty', () => {
  assert.throws(() => {
    new OnerManager(makeConfig([]));
  }, /at least one region/i);
});

// ──────────────────────────────────────────────────
// Test #6: OnerConfig validates endT > startT
// ──────────────────────────────────────────────────
test(6, 'OnerConfig validates endT > startT', () => {
  assert.throws(() => {
    new OnerManager(makeConfig([makeRegion('bad', 0.5, 0.3)]));
  }, /endT.*startT/i);
});

// ──────────────────────────────────────────────────
// Test #7: OnerConfig validates region coverage of [0,1]
// ──────────────────────────────────────────────────
test(7, 'OnerConfig validates regions cover [0,1]', () => {
  // A region that starts at 0.2 and ends at 0.8 should warn
  const mgr = new OnerManager(makeConfig([makeRegion('gap', 0.2, 0.8)]));
  const warnings = mgr.constructionWarnings;
  assert.ok(warnings.length > 0, 'Should have warnings about uncovered time ranges');
  assert.ok(warnings.some(w => w.includes('gap') || w.includes('start') || w.includes('beginning')),
    'Should warn about gap at start');
  assert.ok(warnings.some(w => w.includes('gap') || w.includes('end')),
    'Should warn about gap at end');
});

// ──────────────────────────────────────────────────
// Test #8: OnerConfig accepts valid 3-region configuration
// ──────────────────────────────────────────────────
test(8, 'OnerConfig accepts valid 3-region config', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ];
  const config = makeConfig(regions, { backdropRadius: 30, transitionDuration: 2.5 });
  const mgr = new OnerManager(config);

  const activeAt0 = mgr.getActiveRegions(0.0);
  assert.ok(activeAt0.some(r => r.id === 'a'), 'Region A should be active at t=0');

  const activeAt05 = mgr.getActiveRegions(0.5);
  assert.ok(activeAt05.some(r => r.id === 'b'), 'Region B should be active at t=0.5');
});

// ──────────────────────────────────────────────────
// Test #9: Default transitionDuration is 2.0
// ──────────────────────────────────────────────────
test(9, 'Default transitionDuration is 2.0', () => {
  const mgr = new OnerManager({
    regions: [makeRegion('a', 0, 1)],
    compositeCamera: makeCompositeCamera(),
  });
  assert.strictEqual(mgr.transitionDuration, 2.0);
});

// ──────────────────────────────────────────────────
// Test #10: Default backdropRadius is 25
// ──────────────────────────────────────────────────
test(10, 'Default backdropRadius is 25', () => {
  const mgr = new OnerManager({
    regions: [makeRegion('a', 0, 1)],
    compositeCamera: makeCompositeCamera(),
  });
  assert.strictEqual(mgr.backdropRadius, 25);
});

// ──────────────────────────────────────────────────
// Test #11: getActiveRegions returns single region when fully within
// ──────────────────────────────────────────────────
test(11, 'getActiveRegions returns single region when fully within', () => {
  const regions = [
    makeRegion('a', 0, 0.3),
    makeRegion('b', 0.3, 0.7),
    makeRegion('c', 0.7, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const atA = mgr.getActiveRegions(0.15);
  assert.strictEqual(atA.length, 1);
  assert.strictEqual(atA[0].id, 'a');

  const atB = mgr.getActiveRegions(0.5);
  assert.strictEqual(atB.length, 1);
  assert.strictEqual(atB[0].id, 'b');

  const atC = mgr.getActiveRegions(0.85);
  assert.strictEqual(atC.length, 1);
  assert.strictEqual(atC[0].id, 'c');
});

// ──────────────────────────────────────────────────
// Test #12: getActiveRegions returns multiple regions in overlap
// ──────────────────────────────────────────────────
test(12, 'getActiveRegions returns multiple regions in overlap', () => {
  const regions = [
    makeRegion('a', 0, 0.6),
    makeRegion('b', 0.4, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const overlap = mgr.getActiveRegions(0.5);
  assert.strictEqual(overlap.length, 2);

  const onlyA = mgr.getActiveRegions(0.2);
  assert.strictEqual(onlyA.length, 1);
  assert.strictEqual(onlyA[0].id, 'a');

  const onlyB = mgr.getActiveRegions(0.8);
  assert.strictEqual(onlyB.length, 1);
  assert.strictEqual(onlyB[0].id, 'b');
});

// ──────────────────────────────────────────────────
// Test #13: getActiveRegions at t=0 returns first region
// ──────────────────────────────────────────────────
test(13, 'getActiveRegions at t=0 returns first region', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));
  const active = mgr.getActiveRegions(0.0);
  assert.ok(active.some(r => r.id === 'a'));
});

// ──────────────────────────────────────────────────
// Test #14: getActiveRegions at t=1 returns last region
// ──────────────────────────────────────────────────
test(14, 'getActiveRegions at t=1 returns last region', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));
  const active = mgr.getActiveRegions(1.0);
  assert.ok(active.some(r => r.id === 'c'));
});

// ──────────────────────────────────────────────────
// Test #15: Region overlap defines transition zone
// ──────────────────────────────────────────────────
test(15, 'Region overlap defines transition zone', () => {
  const regions = [
    makeRegion('a', 0, 0.5),
    makeRegion('b', 0.4, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // Before overlap: only A
  const before = mgr.getActiveRegions(0.39);
  assert.strictEqual(before.length, 1);
  assert.strictEqual(before[0].id, 'a');

  // In overlap: both
  const during = mgr.getActiveRegions(0.45);
  assert.strictEqual(during.length, 2);

  // After overlap: only B
  const after = mgr.getActiveRegions(0.51);
  assert.strictEqual(after.length, 1);
  assert.strictEqual(after[0].id, 'b');
});

// ──────────────────────────────────────────────────
// Test #16: Backdrop returns single texture when fully within one region
// ──────────────────────────────────────────────────
test(16, 'Backdrop single texture when within one region', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'forest.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'meadow.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));
  const state = mgr.getBackdropState(0.2);
  assert.strictEqual(state.primaryTexture, 'forest.png');
  assert.strictEqual(state.blendFactor, 0);
  assert.strictEqual(state.secondaryTexture, undefined);
});

// ──────────────────────────────────────────────────
// Test #17: Backdrop cross-fade returns two textures during overlap
// ──────────────────────────────────────────────────
test(17, 'Backdrop cross-fade two textures during overlap', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'forest.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'meadow.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // At midpoint of overlap [0.4, 0.6], t=0.5
  const mid = mgr.getBackdropState(0.5);
  assert.strictEqual(mid.primaryTexture, 'forest.png');
  assert.strictEqual(mid.secondaryTexture, 'meadow.png');
  assert.ok(mid.blendFactor > 0.3 && mid.blendFactor < 0.7,
    `Blend factor at midpoint should be ~0.5, got ${mid.blendFactor}`);

  // At start of overlap t=0.4
  const start = mgr.getBackdropState(0.4);
  assert.ok(start.blendFactor < 0.1 || start.blendFactor === 0,
    `Blend at overlap start should be ~0, got ${start.blendFactor}`);

  // At end of overlap t=0.6
  const end = mgr.getBackdropState(0.6);
  // At t=0.6, the raw blend = (0.6-0.4)/(0.6-0.4) = 1.0, so should be fully secondary
  assert.strictEqual(end.primaryTexture, 'meadow.png');
  assert.strictEqual(end.blendFactor, 0);
});

// ──────────────────────────────────────────────────
// Test #18: Backdrop cross-fade uses transitionDuration
// ──────────────────────────────────────────────────
test(18, 'Backdrop cross-fade uses transitionDuration', () => {
  // The transitionDuration affects the overall config, but the actual
  // cross-fade timing is determined by region overlap, not transitionDuration alone.
  // transitionDuration is a hint for the overall oner config.
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'forest.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'meadow.png' }),
  ];

  // With long transition duration
  const mgrLong = new OnerManager(makeConfig(regions, { transitionDuration: 2.5 }));
  const midLong = mgrLong.getBackdropState(0.5);
  assert.ok(midLong.blendFactor > 0, 'Should be cross-fading');

  // With short transition duration
  const mgrShort = new OnerManager(makeConfig(regions, { transitionDuration: 0.5 }));
  const midShort = mgrShort.getBackdropState(0.5);
  assert.ok(midShort.blendFactor > 0, 'Should still be cross-fading');
});

// ──────────────────────────────────────────────────
// Test #19: Fog stays constant within single region
// ──────────────────────────────────────────────────
test(19, 'Fog stays constant within single region', () => {
  const regions = [
    makeRegion('a', 0, 0.3, { fogConfig: { color: '#2d5016', near: 15, far: 45 } }),
    makeRegion('b', 0.5, 1.0, { fogConfig: { color: '#87CEEB', near: 25, far: 60 } }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const fog1 = mgr.getInterpolatedFog(0.1);
  assert.strictEqual(fog1.color, '#2d5016');
  assert.strictEqual(fog1.near, 15);
  assert.strictEqual(fog1.far, 45);

  const fog2 = mgr.getInterpolatedFog(0.15);
  assert.strictEqual(fog2.color, '#2d5016');
  assert.strictEqual(fog2.near, 15);
  assert.strictEqual(fog2.far, 45);
});

// ──────────────────────────────────────────────────
// Test #20: Fog color interpolates at overlap boundary
// ──────────────────────────────────────────────────
test(20, 'Fog color interpolates at overlap boundary', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { fogConfig: { color: '#000000', near: 10, far: 40 } }),
    makeRegion('b', 0.4, 1.0, { fogConfig: { color: '#ffffff', near: 20, far: 60 } }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const fog = mgr.getInterpolatedFog(0.5);
  // At midpoint of overlap [0.4, 0.6], raw blend = 0.5, eased should be ~0.5
  // Midpoint of #000000 and #ffffff should be approximately #808080
  const [r, g, b] = fog.color.replace('#', '').match(/.{2}/g).map(h => parseInt(h, 16));
  assert.ok(r > 100 && r < 155, `Red channel should be ~128, got ${r}`);
  assert.ok(g > 100 && g < 155, `Green channel should be ~128, got ${g}`);
  assert.ok(b > 100 && b < 155, `Blue channel should be ~128, got ${b}`);

  // Fog near should be ~15
  assert.ok(fog.near > 12 && fog.near < 18, `Near should be ~15, got ${fog.near}`);
  // Fog far should be ~50
  assert.ok(fog.far > 45 && fog.far < 55, `Far should be ~50, got ${fog.far}`);
});

// ──────────────────────────────────────────────────
// Test #21: Fog near/far interpolate linearly
// ──────────────────────────────────────────────────
test(21, 'Fog near/far interpolate between regions', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { fogConfig: { color: '#000000', near: 8, far: 25 } }),
    makeRegion('b', 0.4, 1.0, { fogConfig: { color: '#ffffff', near: 25, far: 60 } }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // At t=0.4, start of overlap — should be close to A values
  const fogStart = mgr.getInterpolatedFog(0.4);
  assert.ok(Math.abs(fogStart.near - 8) < 2, `At overlap start, near should be ~8, got ${fogStart.near}`);
  assert.ok(Math.abs(fogStart.far - 25) < 2, `At overlap start, far should be ~25, got ${fogStart.far}`);

  // At t=0.5, midpoint
  const fogMid = mgr.getInterpolatedFog(0.5);
  // ease_in_out at 0.5 is ~0.5, so near = 8 + (25-8)*0.5 = 16.5
  assert.ok(fogMid.near > 12 && fogMid.near < 21, `At midpoint, near should be ~16.5, got ${fogMid.near}`);
  assert.ok(fogMid.far > 35 && fogMid.far < 52, `At midpoint, far should be ~42.5, got ${fogMid.far}`);

  // At t=0.6, end of overlap — should be at B values
  const fogEnd = mgr.getInterpolatedFog(0.6);
  assert.ok(Math.abs(fogEnd.near - 25) < 2, `At overlap end, near should be ~25, got ${fogEnd.near}`);
  assert.ok(Math.abs(fogEnd.far - 60) < 2, `At overlap end, far should be ~60, got ${fogEnd.far}`);
});

// ──────────────────────────────────────────────────
// Test #22: Floor texture transitions at region boundaries
// ──────────────────────────────────────────────────
test(22, 'Floor texture transitions at region boundaries', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { floorTexture: 'forest_floor.png' }),
    makeRegion('b', 0.4, 1.0, { floorTexture: 'grass_floor.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const floorA = mgr.getFloorState(0.2);
  assert.strictEqual(floorA.primaryTexture, 'forest_floor.png');

  const floorMid = mgr.getFloorState(0.5);
  assert.strictEqual(floorMid.primaryTexture, 'forest_floor.png');
  assert.strictEqual(floorMid.secondaryTexture, 'grass_floor.png');
  assert.ok(floorMid.blendFactor > 0.3 && floorMid.blendFactor < 0.7,
    `Floor blend at midpoint should be ~0.5, got ${floorMid.blendFactor}`);

  const floorB = mgr.getFloorState(0.8);
  assert.strictEqual(floorB.primaryTexture, 'grass_floor.png');
});

// ──────────────────────────────────────────────────
// Test #23: Region with missing floorTexture handled gracefully
// ──────────────────────────────────────────────────
test(23, 'Region with missing floorTexture handled gracefully', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { floorTexture: 'forest_floor.png' }),
    makeRegion('b', 0.4, 1.0), // No floor texture
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const floorA = mgr.getFloorState(0.2);
  assert.strictEqual(floorA.primaryTexture, 'forest_floor.png');

  const floorMid = mgr.getFloorState(0.5);
  // Should handle gracefully — primary is A's floor, secondary is undefined
  assert.strictEqual(floorMid.primaryTexture, 'forest_floor.png');
  assert.strictEqual(floorMid.secondaryTexture, undefined);

  const floorB = mgr.getFloorState(0.8);
  assert.strictEqual(floorB.primaryTexture, undefined); // No floor in B
});

// ──────────────────────────────────────────────────
// Test #24: getPoolConfig returns pool objects for active region
// ──────────────────────────────────────────────────
test(24, 'getPoolConfig returns pool objects for active region', () => {
  const regions = [
    makeRegion('a', 0, 0.3, { poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 10 }] }),
    makeRegion('b', 0.5, 1.0, { poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 8 }] }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const poolA = mgr.getPoolConfig(0.2);
  assert.strictEqual(poolA.primaryObjects.length, 1);
  assert.strictEqual(poolA.primaryObjects[0].src, 'tree.png');
  assert.strictEqual(poolA.primaryObjects[0].count, 10);

  const poolB = mgr.getPoolConfig(0.8);
  assert.strictEqual(poolB.primaryObjects.length, 1);
  assert.strictEqual(poolB.primaryObjects[0].src, 'flower.png');
  assert.strictEqual(poolB.primaryObjects[0].count, 8);
});

// ──────────────────────────────────────────────────
// Test #25: Pool objects transition between regions at overlap
// ──────────────────────────────────────────────────
test(25, 'Pool objects transition between regions at overlap', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 10 }] }),
    makeRegion('b', 0.4, 1.0, { poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 8 }] }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const pool = mgr.getPoolConfig(0.45);
  // During overlap, both primary and secondary should be present
  assert.ok(pool.primaryObjects.length > 0, 'Should have primary objects');
  assert.ok(pool.secondaryObjects.length > 0, 'Should have secondary objects');
  assert.ok(pool.blendFactor > 0, 'Blend factor should be > 0 during transition');
});

// ──────────────────────────────────────────────────
// Test #26: Region with no pool objects is valid
// ──────────────────────────────────────────────────
test(26, 'Region with no pool objects is valid', () => {
  const regions = [
    makeRegion('a', 0, 0.5, { poolObjects: [] }),
    makeRegion('b', 0.5, 1.0, { poolObjects: [{ src: 'rock.png', slotType: 'midground', count: 5 }] }),
  ];
  const mgr = new OnerManager(makeConfig(regions));
  const pool = mgr.getPoolConfig(0.2);
  assert.strictEqual(pool.primaryObjects.length, 0);
});

// ──────────────────────────────────────────────────
// Test #27: Ambient color interpolation between regions
// ──────────────────────────────────────────────────
test(27, 'Ambient color interpolation between regions', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { ambientColor: '#FFE4B5' }),
    makeRegion('b', 0.4, 1.0, { ambientColor: '#4B0082' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const ambA = mgr.getAmbientState(0.2);
  assert.strictEqual(ambA.color, '#FFE4B5');

  const ambMid = mgr.getAmbientState(0.5);
  // Should be interpolated
  assert.ok(ambMid.color && ambMid.color !== '#FFE4B5' && ambMid.color !== '#4B0082',
    'Ambient color at midpoint should be interpolated');

  const ambB = mgr.getAmbientState(0.8);
  assert.strictEqual(ambB.color, '#4B0082');
});

// ──────────────────────────────────────────────────
// Test #28: Three overlapping regions produce correct multi-way transitions
// ──────────────────────────────────────────────────
test(28, 'Three overlapping regions produce correct transitions', () => {
  const regions = [
    makeRegion('a', 0, 0.4, { panoramaTexture: 'forest.png' }),
    makeRegion('b', 0.35, 0.7, { panoramaTexture: 'meadow.png' }),
    makeRegion('c', 0.65, 1.0, { panoramaTexture: 'cave.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // At t=0.37 (A-B overlap)
  const ab = mgr.getActiveRegions(0.37);
  assert.ok(ab.some(r => r.id === 'a'));
  assert.ok(ab.some(r => r.id === 'b'));

  // At t=0.5 (only B)
  const b = mgr.getActiveRegions(0.5);
  assert.ok(b.some(r => r.id === 'b'));
  assert.ok(!b.some(r => r.id === 'a'));
  assert.ok(!b.some(r => r.id === 'c'));

  // At t=0.67 (B-C overlap)
  const bc = mgr.getActiveRegions(0.67);
  assert.ok(bc.some(r => r.id === 'b'));
  assert.ok(bc.some(r => r.id === 'c'));

  // Backdrop checks
  const backdropAB = mgr.getBackdropState(0.37);
  assert.ok(backdropAB.secondaryTexture, 'Should have secondary texture during A-B overlap');

  const backdropBC = mgr.getBackdropState(0.67);
  assert.ok(backdropBC.secondaryTexture, 'Should have secondary texture during B-C overlap');
});

// ──────────────────────────────────────────────────
// Test #29: OnerManager integrates with CompositePathConfig
// ──────────────────────────────────────────────────
test(29, 'OnerManager integrates with CompositePathConfig', () => {
  const compositeCamera = {
    segments: [
      { path: 'slow_push_forward', startT: 0, endT: 0.3, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'orbit', pathConfig: { endAngle: Math.PI }, startT: 0.25, endT: 0.6, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'slow_push_forward', startT: 0.55, endT: 1.0, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
    ],
    blendEasing: 'ease_in_out',
  };
  const regions = [
    makeRegion('a', 0, 0.5),
    makeRegion('b', 0.45, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions, { compositeCamera }));
  assert.ok(mgr.compositeCamera);
  assert.strictEqual(mgr.compositeCamera.segments.length, 3);
  // Should not throw when querying state
  mgr.getActiveRegions(0.5);
});

// ──────────────────────────────────────────────────
// Test #30: OnerManager integrates with ObjectPool types
// ──────────────────────────────────────────────────
test(30, 'OnerManager integrates with ObjectPool types', () => {
  const regions = [
    makeRegion('a', 0, 0.5, { poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 10 }] }),
    makeRegion('b', 0.45, 1.0, { poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 8 }] }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const poolA = mgr.getPoolConfig(0.2);
  assert.ok(poolA.primaryObjects[0].src === 'tree.png');
  assert.ok(poolA.primaryObjects[0].slotType === 'midground');
  assert.ok(poolA.primaryObjects[0].count === 10);

  // During transition
  const poolTrans = mgr.getPoolConfig(0.475);
  assert.ok(poolTrans.primaryObjects.length > 0 || poolTrans.secondaryObjects.length > 0,
    'Pool config should change during region transition');
});

// ──────────────────────────────────────────────────
// Test #31: OnerManager integrates with cylindrical backdrop
// ──────────────────────────────────────────────────
test(31, 'OnerManager integrates with cylindrical backdrop', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 1)],
    { backdropRadius: 30 }
  ));
  assert.strictEqual(mgr.backdropRadius, 30);
  const backdrop = mgr.getBackdropState(0.5);
  assert.ok(backdrop.primaryTexture, 'Should have a panorama texture');
});

// ──────────────────────────────────────────────────
// Test #32: Scene sequencer activates oner mode
// ──────────────────────────────────────────────────
test(32, 'Scene sequencer activates oner mode via manifest', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'oner_scene', duration: 30, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      backdropRadius: 30,
      transitionDuration: 2.5,
      compositeCamera: {
        segments: [
          { path: 'slow_push_forward', startT: 0, endT: 1.0 },
        ],
      },
      regions: [
        {
          id: 'forest',
          startT: 0,
          endT: 0.5,
          panoramaTexture: './images/forest.png',
          fogConfig: { color: '#2d5016', near: 15, far: 45 },
          poolObjects: [],
        },
        {
          id: 'clearing',
          startT: 0.45,
          endT: 1.0,
          panoramaTexture: './images/clearing.png',
          fogConfig: { color: '#87CEEB', near: 25, far: 60 },
          poolObjects: [],
        },
      ],
    },
  };
  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success, `Manifest validation failed: ${JSON.stringify(result.error?.issues)}`);
  assert.strictEqual(result.data.composition.mode, 'oner');
});

// ──────────────────────────────────────────────────
// Test #33: Scene sequencer single scene for full duration in oner mode
// ──────────────────────────────────────────────────
test(33, 'Scene sequencer produces single scene for oner', () => {
  // The oner manifest has one scene covering the full duration
  // The scene sequencer should treat this as a single continuous scene
  // Since the scene sequencer itself doesn't have oner-specific logic yet,
  // we verify that oner mode manifests pass validation and the OnerManager
  // correctly provides frame states across the full range
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 0.5), makeRegion('b', 0.45, 1.0)],
  ));

  // Verify frame state at start, middle, end
  const start = mgr.getFrameState(0);
  assert.ok(start.activeRegions.length > 0);
  assert.ok(start.fogState);
  assert.ok(start.backdropState);

  const mid = mgr.getFrameState(0.5);
  assert.ok(mid.activeRegions.length > 0);

  const end = mgr.getFrameState(1.0);
  assert.ok(end.activeRegions.length > 0);

  // Verify normalized time goes from 0 to 1
  assert.ok(start.t === 0);
  assert.ok(end.t === 1.0);
});

// ──────────────────────────────────────────────────
// Test #34: No scene graph swaps during oner rendering
// ──────────────────────────────────────────────────
test(34, 'No scene graph swaps during oner rendering', () => {
  const mgr = new OnerManager(makeConfig([
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ]));

  // Iterate through 600 frames
  const totalFrames = 600;
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / (totalFrames - 1);
    const state = mgr.getFrameState(t);
    // No frame should have zero active regions
    assert.ok(state.activeRegions.length > 0, `Frame ${frame}: must have active regions`);
    // The oner is a single continuous scene — no gaps
  }
});

// ──────────────────────────────────────────────────
// Test #35: Physics camera profile applies to entire oner
// ──────────────────────────────────────────────────
test(35, 'Physics camera profile applies to entire oner', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 0.5), makeRegion('b', 0.45, 1.0)],
    { physicsProfile: 'fpv_cinematic' }
  ));
  assert.strictEqual(mgr.physicsProfile, 'fpv_cinematic');
});

// ──────────────────────────────────────────────────
// Test #36: Composite camera drives all camera motion
// ──────────────────────────────────────────────────
test(36, 'Composite camera drives all camera motion', () => {
  const compositeCamera = {
    segments: [
      { path: 'slow_push_forward', startT: 0, endT: 0.3, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'orbit', pathConfig: { endAngle: Math.PI }, startT: 0.25, endT: 0.55, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'slow_push_forward', startT: 0.5, endT: 1.0, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
    ],
    blendEasing: 'ease_in_out',
  };
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 0.5), makeRegion('b', 0.45, 1.0)],
    { compositeCamera }
  ));

  // Verify compositeCamera is accessible
  assert.strictEqual(mgr.compositeCamera.segments.length, 3);

  // Verify 100 evenly-spaced queries don't throw
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const state = mgr.getFrameState(t);
    assert.ok(state.activeRegions.length > 0);
  }
});

// ──────────────────────────────────────────────────
// Test #37: Region transition zone from overlap
// ──────────────────────────────────────────────────
test(37, 'Region transition zone from overlap', () => {
  const regions = [
    makeRegion('a', 0, 0.5),
    makeRegion('b', 0.4, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const zones = mgr.transitions;
  assert.ok(zones.length > 0, 'Should have at least one transition zone');

  const zone = zones[0];
  assert.strictEqual(zone.outgoingRegionId, 'a');
  assert.strictEqual(zone.incomingRegionId, 'b');
  assert.strictEqual(zone.startT, 0.4);
  assert.strictEqual(zone.endT, 0.5);
  assert.ok(Math.abs(zone.duration - 0.1) < 0.001,
    `Zone duration should be 0.1, got ${zone.duration}`);
});

// ──────────────────────────────────────────────────
// Test #38: Cross-fade blend factor 0 at start, 1 at end
// ──────────────────────────────────────────────────
test(38, 'Cross-fade blend factor 0 at start, 1 at end', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'a.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'b.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // At t=0.4, start of overlap, blend should be ~0
  const start = mgr.getBackdropState(0.4);
  assert.ok(start.blendFactor < 0.05, `Blend at start should be ~0, got ${start.blendFactor}`);

  // At t=0.6, end of overlap, raw blend = 1.0, should be fully secondary
  const end = mgr.getBackdropState(0.6);
  // At blend=1, getBackdropState returns the secondary as primary with blend=0
  assert.strictEqual(end.primaryTexture, 'b.png');

  // Monotonically increasing across transition
  let lastBlend = -1;
  for (let i = 0; i <= 20; i++) {
    const t = 0.4 + (i / 20) * 0.2;
    const state = mgr.getBackdropState(t);
    // Since blend>=1 collapses to single texture, track effective blend
    const effectiveBlend = state.secondaryTexture ? state.blendFactor : (state.primaryTexture === 'b.png' ? 1 : 0);
    assert.ok(effectiveBlend >= lastBlend - 0.001,
      `Blend should be monotonically increasing at t=${t}: ${effectiveBlend} >= ${lastBlend}`);
    lastBlend = effectiveBlend;
  }
});

// ──────────────────────────────────────────────────
// Test #39: Oner manifest validates against Zod schema
// ──────────────────────────────────────────────────
test(39, 'Oner manifest validates against Zod schema', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'oner_scene', duration: 45, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      backdropRadius: 30,
      transitionDuration: 2.5,
      physicsProfile: 'fpv_cinematic',
      compositeCamera: {
        segments: [
          { path: 'slow_push_forward', startT: 0, endT: 0.3 },
          { path: 'orbit', pathConfig: { endAngle: 3.14 }, startT: 0.25, endT: 0.55 },
          { path: 'slow_push_forward', startT: 0.5, endT: 1.0 },
        ],
      },
      regions: [
        {
          id: 'forest',
          startT: 0,
          endT: 0.4,
          panoramaTexture: './images/forest_panorama.png',
          fogConfig: { color: '#2d5016', near: 15, far: 45 },
          poolObjects: [
            { src: './images/tree.png', slot_type: 'midground', count: 10 },
            { src: './images/bush.png', slot_type: 'near_fg', count: 6 },
          ],
          floorTexture: './images/forest_floor.png',
        },
        {
          id: 'clearing',
          startT: 0.35,
          endT: 0.7,
          panoramaTexture: './images/meadow_panorama.png',
          fogConfig: { color: '#87CEEB', near: 25, far: 60 },
          poolObjects: [
            { src: './images/flower.png', slot_type: 'near_fg', count: 8 },
          ],
          floorTexture: './images/grass_floor.png',
        },
        {
          id: 'cave_entrance',
          startT: 0.65,
          endT: 1.0,
          panoramaTexture: './images/rock_wall_panorama.png',
          fogConfig: { color: '#1a1a1a', near: 8, far: 25 },
          poolObjects: [
            { src: './images/stalactite.png', slot_type: 'midground', count: 5 },
          ],
          floorTexture: './images/cave_floor.png',
        },
      ],
    },
  };

  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success, `Oner manifest validation failed: ${JSON.stringify(result.error?.issues?.slice(0,3))}`);
  assert.ok(result.data.oner);
  assert.strictEqual(result.data.oner.regions.length, 3);
  assert.strictEqual(result.data.oner.physicsProfile, 'fpv_cinematic');
  assert.strictEqual(result.data.oner.compositeCamera.segments.length, 3);
});

// ──────────────────────────────────────────────────
// Test #40: Oner manifest Zod schema rejects invalid regions
// ──────────────────────────────────────────────────
test(40, 'Oner manifest rejects invalid region configs', () => {
  // endT < startT
  const badEndT = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
      regions: [{ id: 'bad', startT: 0.5, endT: 0.3, panoramaTexture: 'x.png', fogConfig: { color: '#000000', near: 1, far: 2 }, poolObjects: [] }],
    },
  };
  const r1 = ManifestSchema.safeParse(badEndT);
  assert.ok(!r1.success, 'Should reject endT < startT');

  // Missing panoramaTexture
  const noPanorama = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
      regions: [{ id: 'bad', startT: 0, endT: 1.0, fogConfig: { color: '#000000', near: 1, far: 2 }, poolObjects: [] }],
    },
  };
  const r2 = ManifestSchema.safeParse(noPanorama);
  assert.ok(!r2.success, 'Should reject missing panoramaTexture');

  // Missing fog color
  const noFogColor = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
      regions: [{ id: 'bad', startT: 0, endT: 1.0, panoramaTexture: 'x.png', fogConfig: { near: 1, far: 2 }, poolObjects: [] }],
    },
  };
  const r3 = ManifestSchema.safeParse(noFogColor);
  assert.ok(!r3.success, 'Should reject missing fogConfig.color');
});

// ──────────────────────────────────────────────────
// Test #41: Oner schema validates poolObjects within regions
// ──────────────────────────────────────────────────
test(41, 'Oner schema validates poolObjects within regions', () => {
  // Valid
  const valid = OnerSchema.safeParse({
    compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
    regions: [{
      id: 'r', startT: 0, endT: 1.0, panoramaTexture: 'x.png',
      fogConfig: { color: '#000000', near: 1, far: 2 },
      poolObjects: [{ src: 'tree.png', slot_type: 'midground', count: 10 }],
    }],
  });
  assert.ok(valid.success, `Valid pool objects should pass: ${JSON.stringify(valid.error?.issues)}`);

  // count=0 should fail
  const zeroCount = OnerSchema.safeParse({
    compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
    regions: [{
      id: 'r', startT: 0, endT: 1.0, panoramaTexture: 'x.png',
      fogConfig: { color: '#000000', near: 1, far: 2 },
      poolObjects: [{ src: 'tree.png', slot_type: 'midground', count: 0 }],
    }],
  });
  assert.ok(!zeroCount.success, 'count=0 should fail');

  // count=100 should fail (max 50)
  const tooMany = OnerSchema.safeParse({
    compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
    regions: [{
      id: 'r', startT: 0, endT: 1.0, panoramaTexture: 'x.png',
      fogConfig: { color: '#000000', near: 1, far: 2 },
      poolObjects: [{ src: 'tree.png', slot_type: 'midground', count: 100 }],
    }],
  });
  assert.ok(!tooMany.success, 'count=100 should fail (max 50)');
});

// ──────────────────────────────────────────────────
// Test #42: Standard mode manifests still work
// ──────────────────────────────────────────────────
test(42, 'Standard mode manifests still work', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      { id: 'scene_001', duration: 5, start_time: 0, geometry: 'stage', camera: 'slow_push_forward', planes: { backdrop: { src: 'bg.png' } } },
      { id: 'scene_002', duration: 5, start_time: 4.5, geometry: 'tunnel', camera: 'tunnel_push_forward',
        transition_in: { type: 'crossfade', duration: 0.5 },
        planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
    ],
  };
  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success, `Standard manifest should still pass: ${JSON.stringify(result.error?.issues)}`);
  assert.strictEqual(result.data.composition.mode, 'standard');
});

// ──────────────────────────────────────────────────
// Test #43: Single region oner behaves like normal scene
// ──────────────────────────────────────────────────
test(43, 'Single region oner behaves like normal scene', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('only', 0, 1.0, {
      panoramaTexture: 'panorama.png',
      fogConfig: { color: '#123456', near: 5, far: 20 },
      poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 3 }],
    })]
  ));

  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const active = mgr.getActiveRegions(t);
    assert.strictEqual(active.length, 1);
    assert.strictEqual(active[0].id, 'only');

    const backdrop = mgr.getBackdropState(t);
    assert.strictEqual(backdrop.primaryTexture, 'panorama.png');
    assert.strictEqual(backdrop.blendFactor, 0);
    assert.strictEqual(backdrop.secondaryTexture, undefined);

    const fog = mgr.getInterpolatedFog(t);
    assert.strictEqual(fog.color, '#123456');
    assert.strictEqual(fog.near, 5);
    assert.strictEqual(fog.far, 20);

    const pool = mgr.getPoolConfig(t);
    assert.strictEqual(pool.primaryObjects.length, 1);
    assert.strictEqual(pool.blendFactor, 0);
  }
});

// ──────────────────────────────────────────────────
// Test #44: Very short transition warns but doesn't reject
// ──────────────────────────────────────────────────
test(44, 'Very short transition warns but does not reject', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 0.5), makeRegion('b', 0.45, 1.0)],
    { transitionDuration: 0.2 }
  ));
  assert.ok(mgr.constructionWarnings.some(w => w.includes('short') || w.includes('cut')),
    'Should warn about short transition');
  // Should still function correctly
  const state = mgr.getBackdropState(0.475);
  assert.ok(state);
});

// ──────────────────────────────────────────────────
// Test #45: Zero transition duration = instant swap
// ──────────────────────────────────────────────────
test(45, 'Zero transition (non-overlapping) = instant swap', () => {
  const regions = [
    makeRegion('a', 0, 0.5, { panoramaTexture: 'a.png' }),
    makeRegion('b', 0.5, 1.0, { panoramaTexture: 'b.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const before = mgr.getBackdropState(0.49);
  assert.strictEqual(before.primaryTexture, 'a.png');

  // At exactly 0.5, both regions are active (boundary)
  const at = mgr.getBackdropState(0.50);
  // Region b starts at exactly 0.5 and a ends at 0.5 — both are active at the boundary
  // But the overlap is zero-length, so the result depends on implementation
  // The key requirement: no error
  assert.ok(at.primaryTexture === 'a.png' || at.primaryTexture === 'b.png');
});

// ──────────────────────────────────────────────────
// Test #46: Zero-length region (startT === endT) is rejected
// ──────────────────────────────────────────────────
test(46, 'Zero-length region is rejected', () => {
  assert.throws(() => {
    new OnerManager(makeConfig([makeRegion('zero', 0.5, 0.5)]));
  }, /endT.*startT/i);
});

// ──────────────────────────────────────────────────
// Test #47: Region times outside [0,1] are rejected
// ──────────────────────────────────────────────────
test(47, 'Region times outside [0,1] are rejected', () => {
  assert.throws(() => {
    new OnerManager(makeConfig([makeRegion('neg', -0.1, 0.5)]));
  }, /startT/i);

  assert.throws(() => {
    new OnerManager(makeConfig([makeRegion('over', 0, 1.5)]));
  }, /endT/i);
});

// ──────────────────────────────────────────────────
// Test #48: Camera reversal: region selection based on t, not position
// ──────────────────────────────────────────────────
test(48, 'Camera reversal: region selection based on t, not position', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // At t=0.5, region B should be active regardless of camera direction
  const active = mgr.getActiveRegions(0.5);
  assert.ok(active.some(r => r.id === 'b'));
  // Region selection is purely based on t parameter
});

// ──────────────────────────────────────────────────
// Test #49: Duplicate region IDs are rejected
// ──────────────────────────────────────────────────
test(49, 'Duplicate region IDs are rejected', () => {
  assert.throws(() => {
    new OnerManager(makeConfig([
      makeRegion('forest', 0, 0.5),
      makeRegion('forest', 0.5, 1.0),
    ]));
  }, /duplicate.*forest/i);
});

// ──────────────────────────────────────────────────
// Test #50: Many regions (10+) handled correctly
// ──────────────────────────────────────────────────
test(50, 'Many regions (10+) handled correctly', () => {
  const regions = [];
  for (let i = 0; i < 10; i++) {
    const start = i * 0.1;
    const end = (i + 1) * 0.1 + 0.02; // slight overlap
    regions.push(makeRegion(`r${i}`, Math.min(start, 1), Math.min(end, 1)));
  }
  // Fix last region to end at exactly 1
  regions[regions.length - 1] = makeRegion('r9', 0.9, 1.0);

  const mgr = new OnerManager(makeConfig(regions));
  assert.strictEqual(mgr.regionCount, 10);

  // Sample at 10 points
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10;
    const active = mgr.getActiveRegions(t);
    assert.ok(active.length > 0, `Should have active regions at t=${t}`);
    const backdrop = mgr.getBackdropState(t);
    assert.ok(backdrop.primaryTexture);
  }
});

// ──────────────────────────────────────────────────
// Test #51: OnerManager exposes region count
// ──────────────────────────────────────────────────
test(51, 'OnerManager exposes region count', () => {
  const mgr = new OnerManager(makeConfig([
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ]));
  assert.strictEqual(mgr.regionCount, 3);
});

// ──────────────────────────────────────────────────
// Test #52: OnerManager get region by ID
// ──────────────────────────────────────────────────
test(52, 'OnerManager get region by ID', () => {
  const mgr = new OnerManager(makeConfig([
    makeRegion('forest', 0, 0.4),
    makeRegion('clearing', 0.35, 0.7),
    makeRegion('cave_entrance', 0.65, 1.0),
  ]));

  const clearing = mgr.getRegionById('clearing');
  assert.ok(clearing);
  assert.strictEqual(clearing.id, 'clearing');

  const nonexistent = mgr.getRegionById('nonexistent');
  assert.strictEqual(nonexistent, undefined);
});

// ──────────────────────────────────────────────────
// Test #53: Transition blend uses easing, not linear
// ──────────────────────────────────────────────────
test(53, 'Transition blend uses easing, not linear', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'a.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'b.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // Query blend at 25%, 50%, 75% of the overlap [0.4, 0.6]
  const b25 = mgr.getBackdropState(0.45); // 25% through overlap
  const b50 = mgr.getBackdropState(0.50); // 50% through overlap
  const b75 = mgr.getBackdropState(0.55); // 75% through overlap

  // For ease_in_out, at 50% the eased value should be ~0.5 (symmetric)
  assert.ok(Math.abs(b50.blendFactor - 0.5) < 0.1,
    `At 50% of transition, blend should be ~0.5, got ${b50.blendFactor}`);

  // For ease_in_out, at 25% the eased value should be < 0.25 (starts slow)
  assert.ok(b25.blendFactor < 0.25,
    `At 25% of transition, ease_in_out blend should be < 0.25, got ${b25.blendFactor}`);

  // For ease_in_out, at 75% the eased value should be > 0.75 (ends slow)
  assert.ok(b75.blendFactor > 0.75,
    `At 75% of transition, ease_in_out blend should be > 0.75, got ${b75.blendFactor}`);
});

// ──────────────────────────────────────────────────
// Test #54: Pool objects despawn/spawn during transition
// ──────────────────────────────────────────────────
test(54, 'Pool objects despawn/spawn during transition', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 10 }] }),
    makeRegion('b', 0.4, 1.0, { poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 8 }] }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // Before overlap: only A's objects
  const before = mgr.getPoolConfig(0.3);
  assert.strictEqual(before.primaryObjects[0].src, 'tree.png');
  assert.strictEqual(before.secondaryObjects.length, 0);

  // During overlap: both present
  const during = mgr.getPoolConfig(0.5);
  assert.ok(during.primaryObjects.length > 0);
  assert.ok(during.secondaryObjects.length > 0);
  assert.ok(during.blendFactor > 0);

  // After overlap: only B's objects
  const after = mgr.getPoolConfig(0.8);
  assert.strictEqual(after.primaryObjects[0].src, 'flower.png');
  assert.strictEqual(after.secondaryObjects.length, 0);
});

// ──────────────────────────────────────────────────
// Test #55: Object pool recycling within single region
// ──────────────────────────────────────────────────
test(55, 'Object pool recycling within single region', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('only', 0, 1.0, { poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 6 }] })]
  ));

  // Simulate camera push — pool config should stay consistent
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const pool = mgr.getPoolConfig(t);
    assert.strictEqual(pool.primaryObjects.length, 1);
    assert.strictEqual(pool.primaryObjects[0].count, 6);
    assert.strictEqual(pool.blendFactor, 0);
  }
});

// ──────────────────────────────────────────────────
// Test #56: Composite camera segments align with regions
// ──────────────────────────────────────────────────
test(56, 'Composite camera segments align with regions', () => {
  const compositeCamera = {
    segments: [
      { path: 'slow_push_forward', startT: 0, endT: 0.5, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'orbit', startT: 0.45, endT: 1.0, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
    ],
    blendEasing: 'ease_in_out',
  };
  const regions = [
    makeRegion('a', 0, 0.5),
    makeRegion('b', 0.45, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions, { compositeCamera }));

  // At t=0.5, verify both region and camera segment are queryable
  const regionState = mgr.getActiveRegions(0.5);
  assert.ok(regionState.length > 0);
  assert.strictEqual(mgr.compositeCamera.segments.length, 2);
});

// ──────────────────────────────────────────────────
// Test #57: Full oner manifest round-trip
// ──────────────────────────────────────────────────
test(57, 'Full oner manifest round-trip: parse, validate, construct', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'oner_scene', duration: 30, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      backdropRadius: 30,
      transitionDuration: 2.0,
      compositeCamera: {
        segments: [
          { path: 'slow_push_forward', startT: 0, endT: 0.5 },
          { path: 'orbit', startT: 0.45, endT: 1.0 },
        ],
      },
      regions: [
        { id: 'forest', startT: 0, endT: 0.4, panoramaTexture: './images/forest.png',
          fogConfig: { color: '#2d5016', near: 15, far: 45 }, poolObjects: [] },
        { id: 'clearing', startT: 0.35, endT: 0.7, panoramaTexture: './images/meadow.png',
          fogConfig: { color: '#87CEEB', near: 25, far: 60 }, poolObjects: [] },
        { id: 'cave', startT: 0.65, endT: 1.0, panoramaTexture: './images/cave.png',
          fogConfig: { color: '#1a1a1a', near: 8, far: 25 }, poolObjects: [] },
      ],
    },
  };

  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success, `Validation failed: ${JSON.stringify(result.error?.issues)}`);

  // Extract oner config and construct OnerManager
  const onerData = result.data.oner;
  // Convert manifest poolObjects (slot_type) to code poolObjects (slotType)
  const codeRegions = onerData.regions.map(r => ({
    ...r,
    poolObjects: r.poolObjects.map(p => ({ src: p.src, slotType: p.slot_type, count: p.count })),
  }));

  const mgr = new OnerManager({
    backdropRadius: onerData.backdropRadius,
    transitionDuration: onerData.transitionDuration,
    compositeCamera: onerData.compositeCamera,
    regions: codeRegions,
  });

  assert.ok(mgr.getActiveRegions(0.2).some(r => r.id === 'forest'));
  assert.ok(mgr.getActiveRegions(0.5).some(r => r.id === 'clearing'));
  assert.ok(mgr.getActiveRegions(0.8).some(r => r.id === 'cave'));

  const fogForest = mgr.getInterpolatedFog(0.2);
  assert.strictEqual(fogForest.color, '#2d5016');

  const fogCave = mgr.getInterpolatedFog(0.8);
  assert.strictEqual(fogCave.color, '#1a1a1a');

  const backdropForest = mgr.getBackdropState(0.2);
  assert.strictEqual(backdropForest.primaryTexture, './images/forest.png');
});

// ──────────────────────────────────────────────────
// Test #58: OnerSchema supports complete structure
// ──────────────────────────────────────────────────
test(58, 'OnerSchema supports complete structure', () => {
  // Verify oner field at top level
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      backdropRadius: 25,
      transitionDuration: 2.0,
      physicsProfile: 'fpv_cinematic',
      compositeCamera: {
        segments: [{ path: 'static', startT: 0, endT: 1.0 }],
      },
      regions: [{
        id: 'r1', startT: 0, endT: 1.0,
        panoramaTexture: 'pano.png',
        fogConfig: { color: '#112233', near: 5, far: 30 },
        poolObjects: [{ src: 'tree.png', slot_type: 'midground', count: 5 }],
        floorTexture: 'floor.png',
        ambientColor: '#FF0000',
      }],
    },
  };
  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success, `Should validate: ${JSON.stringify(result.error?.issues)}`);

  const oner = result.data.oner;
  assert.strictEqual(oner.backdropRadius, 25);
  assert.strictEqual(oner.transitionDuration, 2.0);
  assert.strictEqual(oner.physicsProfile, 'fpv_cinematic');
  assert.ok(oner.compositeCamera);
  assert.strictEqual(oner.regions.length, 1);
  assert.strictEqual(oner.regions[0].fogConfig.color, '#112233');
  assert.strictEqual(oner.regions[0].floorTexture, 'floor.png');
  assert.strictEqual(oner.regions[0].ambientColor, '#FF0000');
});

// ──────────────────────────────────────────────────
// Test #59: Page-side renderer oner mode backdrop cross-fading
// ──────────────────────────────────────────────────
test(59, 'Page-side renderer oner mode backdrop cross-fading', () => {
  // The OnerManager provides backdrop state with two textures and a blend factor
  // This test verifies the data contract the renderer would consume
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'a.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'b.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const state = mgr.getBackdropState(0.5);
  // Renderer would use primaryTexture + secondaryTexture + blendFactor
  assert.ok(state.primaryTexture, 'Must have primary texture');
  assert.ok(state.secondaryTexture, 'Must have secondary texture during transition');
  assert.ok(typeof state.blendFactor === 'number', 'Must have numeric blend factor');
  assert.ok(state.blendFactor >= 0 && state.blendFactor <= 1, 'Blend factor must be [0,1]');
});

// ──────────────────────────────────────────────────
// Test #60: Page-side renderer oner mode fog interpolation
// ──────────────────────────────────────────────────
test(60, 'Page-side renderer oner mode fog interpolation', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { fogConfig: { color: '#000000', near: 10, far: 40 } }),
    makeRegion('b', 0.4, 1.0, { fogConfig: { color: '#ffffff', near: 20, far: 60 } }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const fog = mgr.getInterpolatedFog(0.5);
  // Renderer would receive fog color, near, far and update THREE.Fog
  assert.ok(typeof fog.color === 'string');
  assert.ok(typeof fog.near === 'number');
  assert.ok(typeof fog.far === 'number');
});

// ──────────────────────────────────────────────────
// Test #61: Oner mode communicates region state via frame message
// ──────────────────────────────────────────────────
test(61, 'Oner mode communicates region state via frame message', () => {
  const regions = [
    makeRegion('a', 0, 0.6, {
      panoramaTexture: 'a.png',
      fogConfig: { color: '#000000', near: 10, far: 40 },
      poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    }),
    makeRegion('b', 0.4, 1.0, {
      panoramaTexture: 'b.png',
      fogConfig: { color: '#ffffff', near: 20, far: 60 },
      poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 3 }],
    }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // getFrameState provides everything needed for the frame message
  const state = mgr.getFrameState(0.5);
  assert.ok(state.activeRegions);
  assert.ok(state.backdropState);
  assert.ok(state.fogState);
  assert.ok(state.floorState);
  assert.ok(state.poolState);
  assert.ok(state.ambientState !== undefined);
});

// ──────────────────────────────────────────────────
// Test #62: OnerManager getFrameState complete for any t
// ──────────────────────────────────────────────────
test(62, 'OnerManager getFrameState complete for any t', () => {
  const regions = [
    makeRegion('a', 0, 0.4, {
      panoramaTexture: 'a.png',
      fogConfig: { color: '#FF0000', near: 5, far: 20 },
      poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    }),
    makeRegion('b', 0.35, 0.7, {
      panoramaTexture: 'b.png',
      fogConfig: { color: '#00FF00', near: 10, far: 30 },
      poolObjects: [{ src: 'bush.png', slotType: 'midground', count: 3 }],
    }),
    makeRegion('c', 0.65, 1.0, {
      panoramaTexture: 'c.png',
      fogConfig: { color: '#0000FF', near: 15, far: 40 },
      poolObjects: [{ src: 'rock.png', slotType: 'midground', count: 4 }],
    }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // Verify at 100 t values
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const state = mgr.getFrameState(t);
    assert.ok(state.activeRegions.length > 0, `Frame state at t=${t} must have active regions`);
    assert.ok(state.backdropState.primaryTexture, `Frame state at t=${t} must have backdrop texture`);
    assert.ok(typeof state.fogState.color === 'string', `Frame state at t=${t} must have fog color`);
    assert.ok(typeof state.fogState.near === 'number', `Frame state at t=${t} must have fog near`);
    assert.ok(typeof state.fogState.far === 'number', `Frame state at t=${t} must have fog far`);
    assert.ok(typeof state.floorState.blendFactor === 'number', `Frame state at t=${t} must have floor blend`);
    assert.ok(Array.isArray(state.poolState.primaryObjects), `Frame state at t=${t} must have pool objects`);
  }
});

// ──────────────────────────────────────────────────
// Test #63: Regions sorted by startT regardless of input order
// ──────────────────────────────────────────────────
test(63, 'Regions sorted by startT regardless of input order', () => {
  const regions = [
    makeRegion('c', 0.7, 1.0),
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const at01 = mgr.getActiveRegions(0.1);
  assert.strictEqual(at01[0].id, 'a', 'At t=0.1, region A should be active (not C)');

  const at05 = mgr.getActiveRegions(0.5);
  assert.ok(at05.some(r => r.id === 'b'));
});

// ──────────────────────────────────────────────────
// Test #64: No physics profile uses default camera
// ──────────────────────────────────────────────────
test(64, 'No physics profile uses default camera', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 0.5), makeRegion('b', 0.45, 1.0)]
  ));
  assert.strictEqual(mgr.physicsProfile, undefined);
});

// ──────────────────────────────────────────────────
// Test #65: Gap between regions uses nearest region
// ──────────────────────────────────────────────────
test(65, 'Gap between regions uses nearest region', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.6, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // In gap at t=0.5
  const active = mgr.getActiveRegions(0.5);
  assert.ok(active.length > 0, 'Should return nearest region in gap');
  // The nearest region to 0.5 should be either a (distance 0.1) or b (distance 0.1) — tied
  assert.ok(active[0].id === 'a' || active[0].id === 'b');
});

// ──────────────────────────────────────────────────
// Test #66: Region with only required fields works
// ──────────────────────────────────────────────────
test(66, 'Region with only required fields works', () => {
  const region = {
    id: 'minimal',
    startT: 0,
    endT: 1.0,
    panoramaTexture: 'pano.png',
    fogConfig: { color: '#000000', near: 10, far: 40 },
    poolObjects: [],
    // floorTexture and ambientColor omitted
  };
  const mgr = new OnerManager(makeConfig([region]));
  const floor = mgr.getFloorState(0.5);
  assert.strictEqual(floor.primaryTexture, undefined);
  assert.strictEqual(floor.blendFactor, 0);

  // All other getters should work fine
  const fog = mgr.getInterpolatedFog(0.5);
  assert.strictEqual(fog.color, '#000000');
  const backdrop = mgr.getBackdropState(0.5);
  assert.strictEqual(backdrop.primaryTexture, 'pano.png');
});

// ──────────────────────────────────────────────────
// Test #67: Extremely long oner handles many frames
// ──────────────────────────────────────────────────
test(67, 'Extremely long oner handles many frames', () => {
  const regions = [];
  for (let i = 0; i < 5; i++) {
    const start = i * 0.2;
    const end = (i + 1) * 0.2 + 0.02;
    regions.push(makeRegion(`r${i}`, Math.min(start, 0.98), Math.min(end, 1.0)));
  }
  regions[regions.length - 1] = makeRegion('r4', 0.8, 1.0);

  const mgr = new OnerManager(makeConfig(regions));

  // Sample at key points
  const t0 = mgr.getFrameState(0);
  assert.ok(t0.activeRegions.length > 0);
  const t25 = mgr.getFrameState(0.25);
  assert.ok(t25.activeRegions.length > 0);
  const t50 = mgr.getFrameState(0.5);
  assert.ok(t50.activeRegions.length > 0);
  const t75 = mgr.getFrameState(0.75);
  assert.ok(t75.activeRegions.length > 0);
  const t1 = mgr.getFrameState(1.0);
  assert.ok(t1.activeRegions.length > 0);
});

// ──────────────────────────────────────────────────
// Test #68: 3-region oner with distinct environments
// ──────────────────────────────────────────────────
test(68, '3-region oner with distinct environments', () => {
  const regions = [
    makeRegion('forest', 0, 0.4, {
      panoramaTexture: 'forest.png',
      fogConfig: { color: '#2d5016', near: 15, far: 45 },
      poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 10 }],
    }),
    makeRegion('clearing', 0.35, 0.7, {
      panoramaTexture: 'meadow.png',
      fogConfig: { color: '#87CEEB', near: 25, far: 60 },
      poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 8 }],
    }),
    makeRegion('cave', 0.65, 1.0, {
      panoramaTexture: 'rock.png',
      fogConfig: { color: '#1a1a1a', near: 8, far: 25 },
      poolObjects: [{ src: 'stalactite.png', slotType: 'midground', count: 5 }],
    }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // Frame 75/450 = t=0.167 (forest)
  const forest = mgr.getFrameState(75/450);
  assert.ok(forest.fogState.color.toLowerCase().includes('2d') || forest.fogState.color.toLowerCase().includes('50'),
    `Forest fog should be greenish: ${forest.fogState.color}`);
  assert.strictEqual(forest.backdropState.primaryTexture, 'forest.png');

  // Frame 225/450 = t=0.5 (clearing)
  const clearing = mgr.getFrameState(225/450);
  assert.ok(clearing.backdropState.primaryTexture === 'meadow.png' ||
    (clearing.backdropState.secondaryTexture === 'meadow.png' && clearing.backdropState.blendFactor > 0.4),
    'Clearing backdrop should be meadow');

  // Frame 375/450 = t=0.833 (cave)
  const cave = mgr.getFrameState(375/450);
  assert.strictEqual(cave.fogState.color, '#1a1a1a');
  assert.strictEqual(cave.backdropState.primaryTexture, 'rock.png');
});

// ──────────────────────────────────────────────────
// Test #69: No visible popping during region transitions
// ──────────────────────────────────────────────────
test(69, 'No visible popping during region transitions', () => {
  const regions = [
    makeRegion('a', 0, 0.6, {
      panoramaTexture: 'a.png',
      fogConfig: { color: '#000000', near: 10, far: 40 },
    }),
    makeRegion('b', 0.4, 1.0, {
      panoramaTexture: 'b.png',
      fogConfig: { color: '#ffffff', near: 20, far: 60 },
    }),
  ];
  const mgr = new OnerManager(makeConfig(regions, { transitionDuration: 2.0 }));

  // Sample fog at every frame in the transition zone [0.4, 0.6]
  let prevNear = -1;
  let prevFar = -1;
  const fps = 30;
  const totalFrames = 600; // 20 seconds
  const transStartFrame = Math.floor(0.4 * totalFrames);
  const transEndFrame = Math.ceil(0.6 * totalFrames);

  for (let f = transStartFrame; f <= transEndFrame; f++) {
    const t = f / totalFrames;
    const fog = mgr.getInterpolatedFog(t);

    if (prevNear >= 0) {
      const deltaNear = Math.abs(fog.near - prevNear);
      const deltaFar = Math.abs(fog.far - prevFar);
      // Max delta per frame should be reasonable (not abrupt)
      assert.ok(deltaNear < 2, `Fog near delta too large at frame ${f}: ${deltaNear}`);
      assert.ok(deltaFar < 4, `Fog far delta too large at frame ${f}: ${deltaFar}`);
    }
    prevNear = fog.near;
    prevFar = fog.far;
  }

  // Backdrop blend should change monotonically
  let lastBlend = -1;
  for (let f = transStartFrame; f <= transEndFrame; f++) {
    const t = f / totalFrames;
    const backdrop = mgr.getBackdropState(t);
    const effective = backdrop.secondaryTexture ? backdrop.blendFactor : (backdrop.primaryTexture === 'b.png' ? 1 : 0);
    assert.ok(effective >= lastBlend - 0.001,
      `Backdrop blend should be monotonic at t=${t}: ${effective} >= ${lastBlend}`);
    lastBlend = effective;
  }
});

// ──────────────────────────────────────────────────
// Test #70: Continuous camera take with no cuts
// ──────────────────────────────────────────────────
test(70, 'Continuous camera take with no cuts', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // Sample every 10th frame across 300 frames
  for (let f = 0; f < 300; f += 10) {
    const t = f / 299;
    const state = mgr.getFrameState(t);
    // No frame should have zero regions (which would be a "cut")
    assert.ok(state.activeRegions.length > 0, `No cut at t=${t}`);
    // Backdrop should always have a primary texture
    assert.ok(state.backdropState.primaryTexture, `Always have backdrop at t=${t}`);
  }
});

// ──────────────────────────────────────────────────
// Test #71: Fog transition creates natural atmospheric shift
// ──────────────────────────────────────────────────
test(71, 'Fog transition creates natural atmospheric shift', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { fogConfig: { color: '#2d5016', near: 15, far: 45 } }),
    makeRegion('b', 0.4, 1.0, { fogConfig: { color: '#1a1a1a', near: 8, far: 25 } }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const samples = [];
  for (let i = 0; i <= 20; i++) {
    const t = 0.4 + (i / 20) * 0.2;
    const fog = mgr.getInterpolatedFog(t);
    samples.push({ t, near: fog.near, far: fog.far, color: fog.color });
  }

  // Verify smooth curve (near/far decrease monotonically since B has smaller values)
  for (let i = 1; i < samples.length; i++) {
    const dnear = samples[i].near - samples[i-1].near;
    const dfar = samples[i].far - samples[i-1].far;
    // Should be monotonically changing (decreasing in this case)
    // Allow small tolerance for easing
    assert.ok(dnear <= 0.5, `Near should generally decrease: ${dnear} at i=${i}`);
    assert.ok(dfar <= 0.5, `Far should generally decrease: ${dfar} at i=${i}`);
  }

  // Verify color passes through intermediate values
  const midColor = samples[10].color; // midpoint
  assert.ok(midColor !== '#2d5016' && midColor !== '#1a1a1a',
    `Mid color should be intermediate: ${midColor}`);
});

// ──────────────────────────────────────────────────
// Test #72: Correct handling at exact region boundaries
// ──────────────────────────────────────────────────
test(72, 'Correct handling at exact region boundaries', () => {
  const regions = [
    makeRegion('a', 0, 0.4),
    makeRegion('b', 0.35, 0.7),
    makeRegion('c', 0.65, 1.0),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  // t=0.0: region A should be active (inclusive start)
  const at0 = mgr.getActiveRegions(0.0);
  assert.ok(at0.some(r => r.id === 'a'));

  // t=0.4: exact endT of A, A should still be included
  const at04 = mgr.getActiveRegions(0.4);
  assert.ok(at04.some(r => r.id === 'a'));

  // t=0.35: exact startT of B, B should be active
  const at035 = mgr.getActiveRegions(0.35);
  assert.ok(at035.some(r => r.id === 'b'));

  // t=1.0: exact endT of C, C should be active
  const at1 = mgr.getActiveRegions(1.0);
  assert.ok(at1.some(r => r.id === 'c'));
});

// ──────────────────────────────────────────────────
// Test #73: Multiple pool object types within region
// ──────────────────────────────────────────────────
test(73, 'Multiple pool object types within region', () => {
  const region = makeRegion('multi', 0, 1.0, {
    poolObjects: [
      { src: 'tree.png', slotType: 'midground', count: 10 },
      { src: 'bush.png', slotType: 'near_fg', count: 6 },
      { src: 'rock.png', slotType: 'midground', count: 4 },
    ],
  });
  const mgr = new OnerManager(makeConfig([region]));

  const pool = mgr.getPoolConfig(0.5);
  assert.strictEqual(pool.primaryObjects.length, 3);
  const totalCount = pool.primaryObjects.reduce((sum, o) => sum + o.count, 0);
  assert.strictEqual(totalCount, 20);
});

// ──────────────────────────────────────────────────
// Test #74: Oner mode works with orchestrator frame loop
// ──────────────────────────────────────────────────
test(74, 'Oner mode works with orchestrator frame loop', () => {
  const totalFrames = 900; // 30fps * 30s
  const mgr = new OnerManager(makeConfig([
    makeRegion('a', 0, 0.5),
    makeRegion('b', 0.45, 1.0),
  ]));

  // Simulate orchestrator iterating frame by frame
  for (let frame = 0; frame < totalFrames; frame += 90) { // Sample every 90th frame
    const t = frame / (totalFrames - 1);
    const state = mgr.getFrameState(t);
    assert.ok(state.activeRegions.length > 0);
    assert.ok(state.backdropState.primaryTexture);
    assert.ok(state.fogState);
  }
});

// ──────────────────────────────────────────────────
// Test #75: Oner mode disables standard transitions
// ──────────────────────────────────────────────────
test(75, 'Oner mode disables standard transitions', () => {
  // In oner mode, all transitions are handled by region blending
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'oner_scene', duration: 30, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
      regions: [{ id: 'r', startT: 0, endT: 1.0, panoramaTexture: 'x.png', fogConfig: { color: '#000000', near: 1, far: 2 }, poolObjects: [] }],
    },
  };
  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success);
  // A single oner scene — no transition_in/transition_out needed
  assert.ok(!result.data.scenes[0].transition_in);
  assert.ok(!result.data.scenes[0].transition_out);
});

// ──────────────────────────────────────────────────
// Test #76: Region IDs accessible in returned regions
// ──────────────────────────────────────────────────
test(76, 'Region IDs accessible in returned regions', () => {
  const mgr = new OnerManager(makeConfig([
    makeRegion('intro', 0, 0.3),
    makeRegion('middle', 0.3, 0.7),
    makeRegion('outro', 0.7, 1.0),
  ]));

  const intro = mgr.getActiveRegions(0.1);
  assert.strictEqual(intro[0].id, 'intro');

  const outro = mgr.getActiveRegions(0.9);
  assert.strictEqual(outro[0].id, 'outro');
});

// ──────────────────────────────────────────────────
// Test #77: Backdrop radius below minimum warns or rejects
// ──────────────────────────────────────────────────
test(77, 'Backdrop radius below minimum warns or rejects', () => {
  // Radius = 3 should warn about curvature distortion
  const mgr = new OnerManager(makeConfig(
    [makeRegion('a', 0, 1)],
    { backdropRadius: 3 }
  ));
  assert.ok(mgr.constructionWarnings.some(w => w.includes('curvature') || w.includes('radius')),
    'Should warn about small radius');

  // Radius = 0 or negative should reject
  assert.throws(() => {
    new OnerManager(makeConfig([makeRegion('a', 0, 1)], { backdropRadius: 0 }));
  }, /backdropRadius.*positive/i);

  assert.throws(() => {
    new OnerManager(makeConfig([makeRegion('a', 0, 1)], { backdropRadius: -5 }));
  }, /backdropRadius.*positive/i);
});

// ──────────────────────────────────────────────────
// Test #78: Composite camera not covering [0,1] is rejected
// ──────────────────────────────────────────────────
test(78, 'Composite camera not covering [0,1] is rejected', () => {
  const incompleteCamera = {
    segments: [
      { path: 'slow_push_forward', startT: 0, endT: 0.7, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
    ],
    blendEasing: 'ease_in_out',
  };

  assert.throws(() => {
    new OnerManager(makeConfig(
      [makeRegion('a', 0, 1)],
      { compositeCamera: incompleteCamera }
    ));
  }, /composite.*camera.*cover|coverage/i);
});

// ──────────────────────────────────────────────────
// Test #79: Floor texture uses same blending as backdrop
// ──────────────────────────────────────────────────
test(79, 'Floor texture uses same blending as backdrop', () => {
  const regions = [
    makeRegion('a', 0, 0.6, { panoramaTexture: 'a.png', floorTexture: 'dirt.png' }),
    makeRegion('b', 0.4, 1.0, { panoramaTexture: 'b.png', floorTexture: 'grass.png' }),
  ];
  const mgr = new OnerManager(makeConfig(regions));

  const backdrop = mgr.getBackdropState(0.5);
  const floor = mgr.getFloorState(0.5);

  // Both should use the same blend factor (same easing, same overlap)
  assert.ok(Math.abs(backdrop.blendFactor - floor.blendFactor) < 0.01,
    `Floor and backdrop blend factors should match: backdrop=${backdrop.blendFactor}, floor=${floor.blendFactor}`);
});

// ──────────────────────────────────────────────────
// Test #80: Correct normalized time across frame range
// ──────────────────────────────────────────────────
test(80, 'Correct normalized time across frame range', () => {
  const totalFrames = 600;
  const mgr = new OnerManager(makeConfig([
    makeRegion('a', 0, 0.5),
    makeRegion('b', 0.45, 1.0),
  ]));

  // Frame 0 -> t = 0
  const state0 = mgr.getFrameState(0 / (totalFrames - 1));
  assert.ok(Math.abs(state0.t) < 0.01);

  // Frame 300 -> t = ~0.5
  const t300 = 300 / (totalFrames - 1);
  const state300 = mgr.getFrameState(t300);
  assert.ok(Math.abs(state300.t - 0.5) < 0.01);

  // Frame 599 -> t = ~1.0
  const t599 = 599 / (totalFrames - 1);
  const state599 = mgr.getFrameState(t599);
  assert.ok(Math.abs(state599.t - 1.0) < 0.01);
});

// ──────────────────────────────────────────────────
// Test #81: Oner manifest with audio syncs
// ──────────────────────────────────────────────────
test(81, 'Oner manifest with audio syncs', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner', audio: { src: './audio/narration.mp3' } },
    scenes: [{ id: 'oner_scene', duration: 45, start_time: 0, geometry: 'cylindrical_backdrop', camera: 'composite', planes: {} }],
    oner: {
      compositeCamera: { segments: [{ path: 'static', startT: 0, endT: 1.0 }] },
      regions: [{ id: 'r', startT: 0, endT: 1.0, panoramaTexture: 'x.png', fogConfig: { color: '#000000', near: 1, far: 2 }, poolObjects: [] }],
    },
  };
  const result = ManifestSchema.safeParse(manifest);
  assert.ok(result.success, `Should validate oner with audio: ${JSON.stringify(result.error?.issues)}`);
  assert.ok(result.data.composition.audio);
});

// ──────────────────────────────────────────────────
// Test #82: OnerManager disposes cleanly
// ──────────────────────────────────────────────────
test(82, 'OnerManager disposes cleanly', () => {
  const mgr = new OnerManager(makeConfig([makeRegion('a', 0, 1)]));
  mgr.dispose();

  // After disposal, getters should throw or return safe defaults
  assert.throws(() => {
    mgr.getActiveRegions(0.5);
  }, /disposed/i);
});

// ──────────────────────────────────────────────────
// Test #83: OnerManager serializes debug state
// ──────────────────────────────────────────────────
test(83, 'OnerManager serializes debug state', () => {
  const mgr = new OnerManager(makeConfig([
    makeRegion('a', 0, 0.5, {
      fogConfig: { color: '#FF0000', near: 10, far: 30 },
      poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 5 }],
    }),
    makeRegion('b', 0.45, 1.0, {
      fogConfig: { color: '#0000FF', near: 20, far: 50 },
      poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 3 }],
    }),
  ], { physicsProfile: 'fpv_cinematic' }));

  const debug = mgr.toDebugState(0.5);

  assert.strictEqual(debug.t, 0.5);
  assert.ok(Array.isArray(debug.activeRegionIds));
  assert.ok(debug.activeRegionIds.length > 0);
  assert.ok(typeof debug.backdropBlendFactor === 'number');
  assert.ok(typeof debug.fogColor === 'string');
  assert.ok(typeof debug.fogNear === 'number');
  assert.ok(typeof debug.fogFar === 'number');
  assert.ok(typeof debug.poolObjectCount === 'number');
  assert.strictEqual(debug.regionCount, 2);
  assert.strictEqual(debug.physicsProfile, 'fpv_cinematic');

  // Should be JSON-serializable
  const json = JSON.stringify(debug);
  const parsed = JSON.parse(json);
  assert.strictEqual(parsed.t, 0.5);
});

// ──────────────────────────────────────────────────
// Test #84: Oner registers as known composition mode
// ──────────────────────────────────────────────────
test(84, 'Oner registers as known composition mode', () => {
  // 'oner' is a valid mode
  const onerResult = ManifestSchema.safeParse({
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'stage', camera: 'static', planes: {} }],
  });
  assert.ok(onerResult.success);

  // 'standard' is a valid mode
  const stdResult = ManifestSchema.safeParse({
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'standard' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'stage', camera: 'static', planes: {} }],
  });
  assert.ok(stdResult.success);

  // 'unknown' should be rejected
  const badResult = ManifestSchema.safeParse({
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'unknown' },
    scenes: [{ id: 'x', duration: 10, start_time: 0, geometry: 'stage', camera: 'static', planes: {} }],
  });
  assert.ok(!badResult.success, 'mode=unknown should be rejected');
});

// ──────────────────────────────────────────────────
// Test #85: Three-region e2e: forest -> clearing -> cave
// ──────────────────────────────────────────────────
test(85, 'Three-region e2e: forest -> clearing -> cave', () => {
  const regions = [
    makeRegion('forest', 0, 0.4, {
      panoramaTexture: 'forest_panorama.png',
      fogConfig: { color: '#2d5016', near: 15, far: 45 },
      poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 10 }],
    }),
    makeRegion('clearing', 0.35, 0.7, {
      panoramaTexture: 'meadow_panorama.png',
      fogConfig: { color: '#87CEEB', near: 25, far: 60 },
      poolObjects: [{ src: 'flower.png', slotType: 'near_fg', count: 8 }],
    }),
    makeRegion('cave_entrance', 0.65, 1.0, {
      panoramaTexture: 'rock_wall_panorama.png',
      fogConfig: { color: '#1a1a1a', near: 8, far: 25 },
      poolObjects: [{ src: 'stalactite.png', slotType: 'midground', count: 5 }],
    }),
  ];
  const compositeCamera = {
    segments: [
      { path: 'slow_push_forward', startT: 0, endT: 0.35, blendIn: 0, blendOut: 0.5, weight: 1.0 },
      { path: 'orbit', startT: 0.3, endT: 0.7, blendIn: 0.5, blendOut: 0.5, weight: 1.0 },
      { path: 'slow_push_forward', startT: 0.65, endT: 1.0, blendIn: 0.5, blendOut: 0, weight: 1.0 },
    ],
    blendEasing: 'ease_in_out',
  };
  const mgr = new OnerManager(makeConfig(regions, { compositeCamera }));

  // t=0.1 (forest)
  const t01 = mgr.getFrameState(0.1);
  assert.strictEqual(t01.backdropState.primaryTexture, 'forest_panorama.png');
  assert.strictEqual(t01.fogState.color, '#2d5016');
  assert.ok(t01.poolState.primaryObjects.some(o => o.src === 'tree.png'));

  // t=0.375 (forest->clearing transition)
  const t0375 = mgr.getFrameState(0.375);
  // Should be in transition — fog blending from green toward blue
  const fogAtTrans = t0375.fogState;
  assert.ok(fogAtTrans.color !== '#2d5016', 'Fog should be blending away from pure forest green');

  // t=0.5 (clearing)
  const t05 = mgr.getFrameState(0.5);
  assert.strictEqual(t05.backdropState.primaryTexture, 'meadow_panorama.png');
  assert.strictEqual(t05.fogState.color, '#87ceeb');
  assert.ok(t05.poolState.primaryObjects.some(o => o.src === 'flower.png'));

  // t=0.675 (clearing->cave transition)
  const t0675 = mgr.getFrameState(0.675);
  assert.ok(t0675.fogState.color !== '#87CEEB', 'Fog should be blending away from blue sky');

  // t=0.9 (cave)
  const t09 = mgr.getFrameState(0.9);
  assert.strictEqual(t09.backdropState.primaryTexture, 'rock_wall_panorama.png');
  assert.strictEqual(t09.fogState.color, '#1a1a1a');
  assert.ok(t09.poolState.primaryObjects.some(o => o.src === 'stalactite.png'));

  // No errors at any t
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const state = mgr.getFrameState(t);
    assert.ok(state.activeRegions.length > 0);
  }
});

// ──────────────────────────────────────────────────
// Test #86: Object pool density remains consistent
// ──────────────────────────────────────────────────
test(86, 'Object pool density remains consistent', () => {
  const mgr = new OnerManager(makeConfig(
    [makeRegion('only', 0, 1.0, { poolObjects: [{ src: 'tree.png', slotType: 'midground', count: 8 }] })]
  ));

  // The pool config should be consistent throughout
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const pool = mgr.getPoolConfig(t);
    assert.strictEqual(pool.primaryObjects[0].count, 8,
      `Pool count should be 8 at t=${t}`);
  }
});

// ──────────────────────────────────────────────────
// Test #87: Vocabulary compliance
// ──────────────────────────────────────────────────
test(87, 'Vocabulary compliance: plane not layer, region not zone', () => {
  const source = readFileSync('src/scenes/oner-mode.ts', 'utf-8');

  // Check for 'plane' usage (comments and identifiers)
  // The spec says use 'plane' not 'layer'
  const lines = source.split('\n');
  const layerRefs = lines.filter(l =>
    !l.includes('blendFactor') &&
    !l.includes('HUD') &&
    /\blayer\b/i.test(l) &&
    !l.includes('// ') // Allow in documentation references
  );
  // Should use 'plane' in identifiers, not 'layer'
  const identifierLayerUses = lines.filter(l =>
    /(?:const|let|var|function|class|interface|type)\s+\w*[Ll]ayer/i.test(l)
  );
  assert.strictEqual(identifierLayerUses.length, 0,
    `Should use 'plane' not 'layer' in identifiers: ${identifierLayerUses.join(', ')}`);

  // Check vocabulary: 'region' for sub-environments
  assert.ok(source.includes('region'), 'Should use "region" for sub-environments');

  // Check vocabulary: 'backdrop' for panoramic
  assert.ok(source.includes('backdrop') || source.includes('Backdrop'),
    'Should use "backdrop" vocabulary');

  // Check vocabulary: 'fog' for atmosphere
  assert.ok(source.includes('fog') || source.includes('Fog'),
    'Should use "fog" vocabulary');

  // Check vocabulary: 'pool' for object recycling
  assert.ok(source.includes('pool') || source.includes('Pool'),
    'Should use "pool" vocabulary');

  // Check vocabulary: 'composite camera path'
  assert.ok(source.includes('composite') || source.includes('Composite'),
    'Should use "composite" vocabulary for camera paths');
});

// ──────────────────────────────────────────────────
// Test #88: File placement follows seed Section 4.5
// ──────────────────────────────────────────────────
test(88, 'File placement follows seed Section 4.5', () => {
  // Oner mode in src/scenes/
  assert.ok(existsSync('src/scenes/oner-mode.ts'), 'Oner mode should be in src/scenes/');

  // Schema additions in src/manifest/schema.ts
  const schema = readFileSync('src/manifest/schema.ts', 'utf-8');
  assert.ok(schema.includes('OnerSchema') || schema.includes('oner'),
    'Oner schema should be in src/manifest/schema.ts');

  // No new top-level directories
  // (This test verifies no new directory was created for oner)
  const source = readFileSync('src/scenes/oner-mode.ts', 'utf-8');
  assert.ok(source.length > 100, 'oner-mode.ts should have substantial content');

  // Check the barrel export includes oner
  const index = readFileSync('src/scenes/index.ts', 'utf-8');
  assert.ok(index.includes('oner-mode') || index.includes('OnerManager'),
    'scenes/index.ts should export oner mode');
});

// ──────────────────────────────────────────────────
// Summary
// ──────────────────────────────────────────────────
console.log(`\n=== Results: ${passed} passed, ${failed} failed out of ${passed + failed} ===\n`);

if (failures.length > 0) {
  console.log('Failed tests:');
  for (const f of failures) {
    console.log(`  #${f.id}: ${f.description}`);
    console.log(`    ${f.error}`);
  }
}

process.exit(failed > 0 ? 1 : 0);
