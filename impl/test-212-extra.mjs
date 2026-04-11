/**
 * Extra verification for edge cases
 */
import { CompositePath, registerPresetFactory } from './dist/scenes/cameras/composite-path.js';
import { slowPushForward } from './dist/camera/presets/push_pull.js';
import { gentleFloat } from './dist/camera/presets/gentle_float.js';
import { orbit, createOrbitPreset } from './dist/camera/presets/orbit.js';
import { PathSegmentSchema, CameraParamsSchema } from './dist/manifest/schema.js';
import { initRegistries } from './dist/registry.js';

registerPresetFactory('orbit', (config, name) => createOrbitPreset(config, name));

const PASS = '\x1b[32mPASS\x1b[0m';
const FAIL = '\x1b[31mFAIL\x1b[0m';
let pass = 0, fail = 0;
function assert(c, m) { if (c) { pass++; console.log(`  ${PASS}: ${m}`); } else { fail++; console.log(`  ${FAIL}: ${m}`); } }

function makeRegistry(...p) { const m = new Map(); for (const x of p) m.set(x.name, x); return m; }
function isValid(p) { return Array.isArray(p) && p.length===3 && p.every(v => typeof v==='number' && isFinite(v)); }

// Test 23: Verify blendIn defaults to 0.5 through Zod schema
console.log('Test 23: blendIn default');
{
  const parsed = PathSegmentSchema.parse({ path: 'test', startT: 0, endT: 0.5, blendOut: 0.2 });
  assert(parsed.blendIn === 0.5, `blendIn defaults to 0.5 (got ${parsed.blendIn})`);
}

// Test 24: Verify blendOut defaults to 0.5 through Zod schema
console.log('Test 24: blendOut default');
{
  const parsed = PathSegmentSchema.parse({ path: 'test', startT: 0.5, endT: 1.0, blendIn: 0.2 });
  assert(parsed.blendOut === 0.5, `blendOut defaults to 0.5 (got ${parsed.blendOut})`);
}

// Test 25: weight default (CompositePath applies 1.0 internally)
console.log('Test 25: weight default');
{
  const r = makeRegistry(slowPushForward);
  // No weight specified, should default to 1.0 internally
  const cp = new CompositePath({
    segments: [{ path: 'slow_push_forward', startT: 0, endT: 1, blendIn: 0, blendOut: 0 }],
    blendEasing: 'ease_in_out',
  }, r);
  assert(isValid(cp.getPosition(0.5)), 'Weight 1.0 default works');
}

// Test 26: blendEasing defaults to ease_in_out
console.log('Test 26: blendEasing default');
{
  const r = makeRegistry(slowPushForward, orbit);
  // Create with overlapping segments, no blendEasing specified
  const segs = [
    { path: 'slow_push_forward', startT: 0, endT: 0.6, blendIn: 0, blendOut: 0.5, weight: 1 },
    { path: 'orbit', startT: 0.4, endT: 1.0, blendIn: 0.5, blendOut: 0, weight: 1 },
  ];
  // Explicit ease_in_out
  const cpExplicit = new CompositePath({ segments: segs, blendEasing: 'ease_in_out' }, r);
  // Default (undefined)
  const cpDefault = new CompositePath({ segments: segs, blendEasing: undefined }, r);

  // They should produce the same positions
  let match = true;
  for (const t of [0.45, 0.5, 0.55]) {
    const pE = cpExplicit.getPosition(t);
    const pD = cpDefault.getPosition(t);
    for (let i = 0; i < 3; i++) {
      if (Math.abs(pE[i] - pD[i]) > 1e-6) match = false;
    }
  }
  assert(match, 'Default blendEasing matches explicit ease_in_out');
}

// Test 28: endT > startT validation through schema
console.log('Test 28: endT > startT validation');
{
  const r1 = PathSegmentSchema.safeParse({ path: 'x', startT: 0.5, endT: 0.3 });
  assert(!r1.success, 'endT < startT rejected');
  if (!r1.success) {
    const msg = r1.error.issues.map(i => i.message).join(', ');
    assert(msg.includes('endT must be greater than startT'), `Error: ${msg}`);
  }

  const r2 = PathSegmentSchema.safeParse({ path: 'x', startT: 0.5, endT: 0.5 });
  assert(!r2.success, 'endT === startT rejected');
}

// Test 29: Range validation
console.log('Test 29: startT/endT range');
{
  assert(!PathSegmentSchema.safeParse({ path: 'x', startT: -0.1, endT: 0.5 }).success, 'startT < 0 rejected');
  assert(!PathSegmentSchema.safeParse({ path: 'x', startT: 0, endT: 1.5 }).success, 'endT > 1 rejected');
  assert(PathSegmentSchema.safeParse({ path: 'x', startT: 0, endT: 1 }).success, '0-1 accepted');
}

// Test 30: blend non-negative
console.log('Test 30: blend non-negative');
{
  assert(!PathSegmentSchema.safeParse({ path: 'x', startT: 0, endT: 1, blendIn: -0.5 }).success, 'blendIn < 0 rejected');
  assert(!PathSegmentSchema.safeParse({ path: 'x', startT: 0, endT: 1, blendOut: -1 }).success, 'blendOut < 0 rejected');
  assert(PathSegmentSchema.safeParse({ path: 'x', startT: 0, endT: 1, blendIn: 0, blendOut: 0 }).success, '0 accepted');
}

// Test 31: composite_path min 1
console.log('Test 31: composite_path min 1 segment');
{
  assert(!CameraParamsSchema.safeParse({ composite_path: [] }).success, 'Empty rejected');
  assert(CameraParamsSchema.safeParse({ composite_path: [{ path: 'orbit', startT: 0, endT: 1 }] }).success, 'Single accepted');
}

// Test 18: pathConfig overrides per segment (orbit)
console.log('Test 18: pathConfig overrides');
{
  const r = makeRegistry(orbit);
  const cp = new CompositePath({
    segments: [
      { path: 'orbit', startT: 0, endT: 0.5, blendIn: 0, blendOut: 0, weight: 1, pathConfig: { endAngle: Math.PI } },
      { path: 'orbit', startT: 0.5, endT: 1.0, blendIn: 0, blendOut: 0, weight: 1 },
    ],
    blendEasing: 'ease_in_out',
  }, r);

  const posA = cp.getPosition(0.25);
  const posB = cp.getPosition(0.75);
  const diff = Math.sqrt((posA[0]-posB[0])**2 + (posA[1]-posB[1])**2 + (posA[2]-posB[2])**2);
  assert(diff > 0.5, `pathConfig override produces different positions (diff=${diff.toFixed(2)})`);
}

// Test 19: Blend easing applied
console.log('Test 19: Blend easing effect');
{
  const r = makeRegistry(slowPushForward, orbit);
  const segs = [
    { path: 'slow_push_forward', startT: 0, endT: 0.6, blendIn: 0, blendOut: 0.5, weight: 1 },
    { path: 'orbit', startT: 0.4, endT: 1.0, blendIn: 0.5, blendOut: 0, weight: 1 },
  ];
  const cpEIO = new CompositePath({ segments: segs, blendEasing: 'ease_in_out' }, r);
  const cpLin = new CompositePath({ segments: segs, blendEasing: 'linear' }, r);

  let differ = false;
  for (let i = 1; i <= 4; i++) {
    const t = 0.4 + 0.2 * i / 5;
    const pEIO = cpEIO.getPosition(t);
    const pLin = cpLin.getPosition(t);
    const d = Math.sqrt((pEIO[0]-pLin[0])**2 + (pEIO[1]-pLin[1])**2 + (pEIO[2]-pLin[2])**2);
    if (d > 0.01) differ = true;
  }
  assert(differ, 'Different easings produce different blend positions');

  // At boundaries, should be similar
  const s1 = cpEIO.getPosition(0.4);
  const s2 = cpLin.getPosition(0.4);
  const d1 = Math.sqrt((s1[0]-s2[0])**2 + (s1[1]-s2[1])**2 + (s1[2]-s2[2])**2);
  assert(d1 < 1, `Blend start similar (diff=${d1.toFixed(3)})`);
}

// Test 49/50: Blend boundary values
console.log('Tests 49/50: Blend boundaries');
{
  const r = makeRegistry(slowPushForward, orbit);
  const cp = new CompositePath({
    segments: [
      { path: 'slow_push_forward', startT: 0, endT: 0.6, blendIn: 0, blendOut: 0.5, weight: 1 },
      { path: 'orbit', startT: 0.4, endT: 1.0, blendIn: 0.5, blendOut: 0, weight: 1 },
    ],
    blendEasing: 'linear',
  }, r);

  // At blend start (t=0.4), position should be close to push_forward's value
  const pushAt04 = slowPushForward.evaluate(0.4 / 0.6);
  const cpAt04 = cp.getPosition(0.4);
  const d1 = Math.sqrt((cpAt04[0]-pushAt04.position[0])**2 + (cpAt04[1]-pushAt04.position[1])**2 + (cpAt04[2]-pushAt04.position[2])**2);
  assert(d1 < 1, `Blend start ≈ outgoing (diff=${d1.toFixed(3)})`);

  // At blend end (t=0.6), position should be close to orbit's value
  const orbitAt06 = orbit.evaluate((0.6 - 0.4) / 0.6);
  const cpAt06 = cp.getPosition(0.6);
  const d2 = Math.sqrt((cpAt06[0]-orbitAt06.position[0])**2 + (cpAt06[1]-orbitAt06.position[1])**2 + (cpAt06[2]-orbitAt06.position[2])**2);
  assert(d2 < 1, `Blend end ≈ incoming (diff=${d2.toFixed(3)})`);
}

// Test 57/58: Aggregation functions
console.log('Test 57/58: Aggregation');
{
  const { aggregateOversizeRequirements, intersectCompatibleGeometries } = await import('./dist/scenes/cameras/composite-path.js');

  const agg = aggregateOversizeRequirements([slowPushForward, orbit]);
  assert(agg.maxDisplacementX >= 15, `maxX >= 15 (got ${agg.maxDisplacementX})`);
  assert(agg.maxDisplacementZ >= 15, `maxZ >= 15 (got ${agg.maxDisplacementZ})`);
  assert(agg.recommendedOversizeFactor >= 1.5, `factor >= 1.5 (got ${agg.recommendedOversizeFactor})`);

  const inter = intersectCompatibleGeometries([slowPushForward, orbit]);
  assert(inter.includes('stage'), 'Intersection includes stage');
  assert(inter.includes('diorama'), 'Intersection includes diorama');
  assert(inter.includes('close_up'), 'Intersection includes close_up');
  assert(!inter.includes('tunnel'), 'Intersection excludes tunnel');
  assert(!inter.includes('cylindrical_backdrop'), 'Intersection excludes cylindrical_backdrop');
}

// Summary
console.log(`\nResults: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
