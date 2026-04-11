import { getFPVPreset, FPV_PRESETS, listFPVPresets } from './dist/scenes/cameras/fpv-presets.js';
import { getPhysicsProfile } from './dist/scenes/cameras/physics-profiles.js';
import { PhysicsCamera } from './dist/scenes/cameras/physics-camera.js';
import { readFileSync, existsSync } from 'fs';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.log('  FAIL:', msg); }
}

// === Test 50: tunnel_push_forward exists ===
console.log('\n--- Test 50: tunnel_push_forward preset exists ---');
try {
  const { tunnelPushForward } = await import('./dist/camera/presets/tunnel_push.js');
  assert(tunnelPushForward !== undefined, 'tunnelPushForward is defined');
  assert(tunnelPushForward.name === 'tunnel_push_forward', 'name === tunnel_push_forward');
  assert(typeof tunnelPushForward.evaluate === 'function', 'Has evaluate function');
  assert(tunnelPushForward.compatibleGeometries.includes('tunnel'), 'Compatible with tunnel');
} catch(e) {
  console.log('  ERROR:', e.message);
  failed += 4;
}

// === Test 51: slow_push_forward exists ===
console.log('\n--- Test 51: slow_push_forward preset exists ---');
try {
  const { slowPushForward } = await import('./dist/camera/presets/push_pull.js');
  assert(slowPushForward !== undefined, 'slowPushForward is defined');
  assert(slowPushForward.name === 'slow_push_forward', 'name === slow_push_forward');
  assert(typeof slowPushForward.evaluate === 'function', 'Has evaluate function');
} catch(e) {
  console.log('  ERROR:', e.message);
  failed += 3;
}

// === Test 52: spiral_descent exists ===
console.log('\n--- Test 52: spiral_descent preset exists ---');
try {
  const { spiralDescent } = await import('./dist/camera/presets/vertical_motion.js');
  assert(spiralDescent !== undefined, 'spiralDescent is defined');
  assert(spiralDescent.name === 'spiral_descent', 'name === spiral_descent');
  assert(typeof spiralDescent.evaluate === 'function', 'Has evaluate function');
  assert(spiralDescent.compatibleGeometries.includes('vertical_shaft'), 'Compatible with vertical_shaft');
} catch(e) {
  console.log('  ERROR:', e.message);
  failed += 4;
}

// === Test 53: slow_push_forward for cavern ===
console.log('\n--- Test 53: slow_push_forward for cavern ---');
try {
  const { slowPushForward } = await import('./dist/camera/presets/push_pull.js');
  assert(slowPushForward !== undefined, 'slowPushForward is defined');
  assert(typeof slowPushForward.evaluate === 'function', 'Has evaluate function');
  const preset = getFPVPreset('fpv_cavern_explore');
  assert(preset.basePath === 'slow_push_forward', 'fpv_cavern_explore basePath === slow_push_forward');
} catch(e) {
  console.log('  ERROR:', e.message);
  failed += 3;
}

// === Test 56: Manifest schema accepts profile values ===
console.log('\n--- Test 56: Manifest schema ---');
try {
  const schema = await import('./dist/manifest/schema.js');
  const PhysicsCameraSchema = schema.PhysicsCameraSchema;
  assert(PhysicsCameraSchema !== undefined, 'PhysicsCameraSchema exists');
  const r1 = PhysicsCameraSchema.safeParse({ enabled: true, profile: 'fpv_aggressive' });
  assert(r1.success, 'Accepts fpv_aggressive profile');
  const r2 = PhysicsCameraSchema.safeParse({ enabled: true, profile: 'drone_whip' });
  assert(r2.success, 'Accepts drone_whip profile');
} catch(e) {
  console.log('  ERROR:', e.message);
  failed += 3;
}

// === Test 62: Comprehensive fpv_tunnel_chase simulation ===
console.log('\n--- Test 62: fpv_tunnel_chase 60-frame simulation ---');
const preset62 = getFPVPreset('fpv_tunnel_chase');
const base62 = getPhysicsProfile(preset62.physicsProfile);
const config62 = { ...base62, ...preset62.overrides };
assert(config62.attractorLeadTime === 0.10, 'attractorLeadTime override applied');
assert(config62.mass === 0.5, 'mass from fpv_aggressive');
const cam62 = new PhysicsCamera(config62);
cam62.reset([0, 0, 5], [0, 0, -30]);
let finalState62;
for (let i = 0; i < 60; i++) {
  const z = 5 - (25 * i / 59);
  finalState62 = cam62.step([0, 0, z], [0, 0, -30], 1/30);
}
assert(finalState62.position[2] < 0, 'Final Z is negative (moved forward)');
assert(!isNaN(finalState62.position[0]) && !isNaN(finalState62.position[1]) && !isNaN(finalState62.position[2]), 'No NaN in position');
assert(!isNaN(finalState62.velocity[0]) && !isNaN(finalState62.velocity[1]) && !isNaN(finalState62.velocity[2]), 'No NaN in velocity');
const dist62 = Math.abs(finalState62.position[2] - 5);
assert(dist62 >= 5, `Moved at least 5 units on Z (moved ${dist62.toFixed(2)})`);

// === Test 63: Comprehensive fpv_cavern_explore vs fpv_tunnel_chase ===
console.log('\n--- Test 63: fpv_cavern_explore slow/heavy ---');
const preset63 = getFPVPreset('fpv_cavern_explore');
const config63 = { ...getPhysicsProfile(preset63.physicsProfile), ...preset63.overrides };
assert(config63.mass === 2.0, 'mass override 2.0');
assert(config63.lookAtSmoothing === 0.10, 'lookAtSmoothing override 0.10');
const cam63 = new PhysicsCamera(config63);
cam63.reset([0, 0, 5], [0, 0, -30]);
let state63_30 = null;
let finalState63;
for (let i = 0; i < 60; i++) {
  const t = i / 59;
  finalState63 = cam63.step([0, 0, 5 - 15 * t], [0, 0, -30], 1/30);
  if (i === 29) state63_30 = { ...finalState63, velocity: [...finalState63.velocity] };
  assert(!isNaN(finalState63.position[0]), `Frame ${i}: no NaN`);
}
// Compare with tunnel chase
const cam63b = new PhysicsCamera({ ...getPhysicsProfile('fpv_aggressive'), ...getFPVPreset('fpv_tunnel_chase').overrides });
cam63b.reset([0, 0, 5], [0, 0, -30]);
let state63b_30 = null;
let finalState63b;
for (let i = 0; i < 60; i++) {
  const t = i / 59;
  finalState63b = cam63b.step([0, 0, 5 - 15 * t], [0, 0, -30], 1/30);
  if (i === 29) state63b_30 = { ...finalState63b, velocity: [...finalState63b.velocity] };
}
const cavernDist = Math.abs(finalState63.position[2] - 5);
const chaseDist = Math.abs(finalState63b.position[2] - 5);
assert(cavernDist < chaseDist, `Cavern moved less (${cavernDist.toFixed(2)}) than chase (${chaseDist.toFixed(2)})`);
const cavernVel30 = Math.sqrt(state63_30.velocity[0]**2 + state63_30.velocity[1]**2 + state63_30.velocity[2]**2);
const chaseVel30 = Math.sqrt(state63b_30.velocity[0]**2 + state63b_30.velocity[1]**2 + state63b_30.velocity[2]**2);
assert(cavernVel30 < chaseVel30, `Cavern velocity at f30 (${cavernVel30.toFixed(2)}) < chase (${chaseVel30.toFixed(2)})`);

// === Test 64: Lateral sine overlay with PhysicsCamera ===
console.log('\n--- Test 64: Canyon threading lateral S-curve ---');
const preset64 = getFPVPreset('fpv_canyon_threading');
assert(preset64.lateralOverlay.amplitude === 2.0, 'amplitude === 2.0');
assert(preset64.lateralOverlay.frequency === 2.0, 'frequency === 2.0');
assert(preset64.lateralOverlay.axis === 'x', 'axis === x');
const config64 = { ...getPhysicsProfile(preset64.physicsProfile), ...preset64.overrides };
const cam64 = new PhysicsCamera(config64);
cam64.reset([0, 0, 5], [0, 0, -30]);
const xPositions = [];
for (let i = 0; i < 90; i++) {
  const t = i / 89;
  const baseZ = 5 - 15 * t;
  const xOffset = preset64.lateralOverlay.amplitude * Math.sin(preset64.lateralOverlay.frequency * t * 2 * Math.PI);
  const state = cam64.step([xOffset, 0, baseZ], [0, 0, -30], 1/30);
  xPositions.push(state.position[0]);
}
const nonZeroX = xPositions.some(x => Math.abs(x) > 0.01);
assert(nonZeroX, 'X positions are NOT all zero');
let signChanges = 0;
for (let i = 1; i < xPositions.length; i++) {
  if (xPositions[i] * xPositions[i-1] < 0) signChanges++;
}
assert(signChanges >= 2, `At least 2 sign changes (got ${signChanges})`);
const maxAbsX = Math.max(...xPositions.map(Math.abs));
assert(maxAbsX > 0.5, `Max |X| > 0.5 (got ${maxAbsX.toFixed(2)})`);

// === Test 65: Uses 'plane' vocabulary ===
console.log('\n--- Test 65: Plane vocabulary ---');
const src = readFileSync('src/scenes/cameras/fpv-presets.ts', 'utf-8');
const layerMatches = src.match(/\blayer\b/gi);
const hasLayer = layerMatches && layerMatches.some(m => {
  const idx = src.indexOf(m);
  const context = src.substring(Math.max(0, idx - 50), idx + 50).toLowerCase();
  return !context.includes('hud layer') && !context.includes('lateraloverlay');
});
assert(!hasLayer, 'No inappropriate use of "layer"');

// === Test 66: JSDoc documentation ===
console.log('\n--- Test 66: JSDoc documentation ---');
assert(src.includes('/**') && (src.includes('FPVPreset') || src.includes('FPV preset')), 'FPVPreset has JSDoc');
assert(src.includes('@param') || src.includes('@returns') || src.includes('@throws'), 'Functions have JSDoc annotations');
const hasFPVPresetDoc = /\/\*\*[^]*?FPV[^]*?\*\/\s*(export\s+)?interface\s+FPVPreset/s.test(src) ||
                         /\/\*\*[^]*?\*\/\s*(export\s+)?interface\s+FPVPreset/s.test(src);
assert(hasFPVPresetDoc, 'FPVPreset interface has JSDoc');

// === Test 67: Module header references OBJ-217 ===
console.log('\n--- Test 67: Header comment ---');
const first10Lines = src.split('\n').slice(0, 15).join('\n');
assert(first10Lines.includes('OBJ-217'), 'Header mentions OBJ-217');
assert(first10Lines.includes('FPV') || first10Lines.includes('fpv'), 'Header mentions FPV');

// === Test 68: Import of PhysicsCameraConfig ===
console.log('\n--- Test 68: Import PhysicsCameraConfig ---');
assert(src.includes('PhysicsCameraConfig'), 'Contains PhysicsCameraConfig');
assert(src.includes("from './physics-camera") || src.includes('from "./physics-camera'), 'Imports from physics-camera');
assert(src.includes('Partial<PhysicsCameraConfig>'), 'Uses Partial<PhysicsCameraConfig>');

// === Test 70: E2E workflow ===
console.log('\n--- Test 70: E2E workflow ---');
// Simulate manifest-like input
const manifestInput = { camera: 'tunnel_push_forward', camera_params: { physics: { profile: 'fpv_aggressive', attractorLeadTime: 0.10 } } };
const baseFromManifest = getPhysicsProfile(manifestInput.camera_params.physics.profile);
const configFromManifest = { ...baseFromManifest, attractorLeadTime: manifestInput.camera_params.physics.attractorLeadTime };
const camFromManifest = new PhysicsCamera(configFromManifest);
camFromManifest.reset([0, 0, 5], [0, 0, -15]);
const stateFromManifest = camFromManifest.step([0, 0, 4], [0, 0, -15], 1/30);
assert(stateFromManifest !== undefined, 'Manifest workflow works');

// Same from FPV preset
const presetFromFPV = getFPVPreset('fpv_tunnel_chase');
const baseFromFPV = getPhysicsProfile(presetFromFPV.physicsProfile);
const configFromFPV = { ...baseFromFPV, ...presetFromFPV.overrides };
const camFromFPV = new PhysicsCamera(configFromFPV);

// Compare configs
const cfgManifest = camFromManifest.getConfig();
const cfgFPV = camFromFPV.getConfig();
assert(cfgManifest.mass === cfgFPV.mass, 'Same mass');
assert(cfgManifest.attractorLeadTime === cfgFPV.attractorLeadTime, 'Same attractorLeadTime');
assert(cfgManifest.drag === cfgFPV.drag, 'Same drag');
assert(cfgManifest.maxSpeed === cfgFPV.maxSpeed, 'Same maxSpeed');

// === Test 73: Compatible geometries reference actual files ===
console.log('\n--- Test 73: Geometry files exist ---');
const allGeos = new Set();
for (const p of Object.values(FPV_PRESETS)) {
  for (const g of p.compatibleGeometries) allGeos.add(g);
}
console.log('  All referenced geometries:', [...allGeos].join(', '));
for (const geo of allGeos) {
  const path = `src/scenes/geometries/${geo}.ts`;
  assert(existsSync(path), `${path} exists`);
}

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
