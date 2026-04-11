import { FPV_PRESETS, getFPVPreset, listFPVPresets, getPresetsForGeometry } from './dist/scenes/cameras/fpv-presets.js';
import { isPhysicsProfileName, getPhysicsProfile } from './dist/scenes/cameras/physics-profiles.js';
import { PhysicsCamera } from './dist/scenes/cameras/physics-camera.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.log('  FAIL:', msg); }
}

function assertThrows(fn, msg) {
  try { fn(); failed++; console.log('  FAIL (no throw):', msg); }
  catch(e) { passed++; console.log('  PASS (threw):', msg); return e; }
}

// === Test 1: file exists and imports ===
console.log('\n--- Test 1: Module exists ---');
assert(typeof FPV_PRESETS === 'object', 'FPV_PRESETS is an object');

// === Test 3: FPV_PRESETS has exactly 5 keys ===
console.log('\n--- Test 3: FPV_PRESETS has 5 keys ---');
const keys = Object.keys(FPV_PRESETS);
assert(keys.length === 5, `Has 5 keys (got ${keys.length})`);
assert(keys.includes('fpv_tunnel_chase'), 'Has fpv_tunnel_chase');
assert(keys.includes('fpv_stage_orbit'), 'Has fpv_stage_orbit');
assert(keys.includes('fpv_canyon_threading'), 'Has fpv_canyon_threading');
assert(keys.includes('fpv_cavern_explore'), 'Has fpv_cavern_explore');
assert(keys.includes('fpv_shaft_spiral'), 'Has fpv_shaft_spiral');

// === Test 4: getFPVPreset function ===
console.log('\n--- Test 4: getFPVPreset ---');
assert(typeof getFPVPreset === 'function', 'getFPVPreset is a function');
const tc = getFPVPreset('fpv_tunnel_chase');
assert(typeof tc === 'object' && tc !== null, 'Returns object for valid name');

// === Test 5: listFPVPresets function ===
console.log('\n--- Test 5: listFPVPresets ---');
assert(typeof listFPVPresets === 'function', 'listFPVPresets is a function');
assert(Array.isArray(listFPVPresets()), 'Returns array');

// === Test 6: getPresetsForGeometry ===
console.log('\n--- Test 6: getPresetsForGeometry ---');
assert(typeof getPresetsForGeometry === 'function', 'getPresetsForGeometry is a function');
assert(Array.isArray(getPresetsForGeometry('tunnel')), 'Returns array for tunnel');

// === Test 7: Each preset has all required fields ===
console.log('\n--- Test 7: Required fields ---');
for (const [k, p] of Object.entries(FPV_PRESETS)) {
  assert(typeof p.name === 'string', `${k}.name is string`);
  assert(typeof p.basePath === 'string', `${k}.basePath is string`);
  assert(typeof p.physicsProfile === 'string', `${k}.physicsProfile is string`);
  assert(typeof p.overrides === 'object' && p.overrides !== null, `${k}.overrides is object`);
  assert(Array.isArray(p.compatibleGeometries) && p.compatibleGeometries.length > 0, `${k}.compatibleGeometries is non-empty array`);
  assert(typeof p.description === 'string' && p.description.length > 0, `${k}.description is non-empty string`);
}

// === Test 8: name matches key ===
console.log('\n--- Test 8: name matches key ---');
for (const [k, p] of Object.entries(FPV_PRESETS)) {
  assert(p.name === k, `${k}.name === key`);
}

// === Test 9: fpv_tunnel_chase basePath and profile ===
console.log('\n--- Test 9: fpv_tunnel_chase basePath/profile ---');
const ttc = getFPVPreset('fpv_tunnel_chase');
assert(ttc.basePath === 'tunnel_push_forward', 'basePath === tunnel_push_forward');
assert(ttc.physicsProfile === 'fpv_aggressive', 'physicsProfile === fpv_aggressive');

// === Test 10: fpv_tunnel_chase overrides ===
console.log('\n--- Test 10: fpv_tunnel_chase overrides ---');
assert(ttc.overrides.attractorLeadTime === 0.10, 'attractorLeadTime === 0.10');
const oKeys10 = Object.keys(ttc.overrides);
assert(oKeys10.length === 1, `Only 1 override key (got ${oKeys10.length}: ${oKeys10})`);
assert(!('mass' in ttc.overrides), 'No mass override');
assert(!('stiffness' in ttc.overrides), 'No stiffness override');

// === Test 11: fpv_tunnel_chase compatibleGeometries ===
console.log('\n--- Test 11: fpv_tunnel_chase compatibleGeometries ---');
assert(ttc.compatibleGeometries.includes('tunnel'), 'Includes tunnel');
assert(ttc.compatibleGeometries.length === 1, 'Exactly 1 geometry');

// === Test 12: fpv_tunnel_chase no lateralOverlay ===
console.log('\n--- Test 12: fpv_tunnel_chase lateralOverlay ---');
assert(!ttc.lateralOverlay, 'No lateralOverlay');

// === Test 13: fpv_tunnel_chase description ===
console.log('\n--- Test 13: fpv_tunnel_chase description ---');
assert(ttc.description.length > 0, 'Non-empty description');
const descLower = ttc.description.toLowerCase();
assert(descLower.includes('tunnel') || descLower.includes('chase') || descLower.includes('aggressive'), 'Description is contextually relevant');

// === Test 14: fpv_stage_orbit basePath/profile ===
console.log('\n--- Test 14: fpv_stage_orbit ---');
const so = getFPVPreset('fpv_stage_orbit');
assert(so.basePath === 'orbit', 'basePath === orbit');
assert(so.physicsProfile === 'fpv_cinematic', 'physicsProfile === fpv_cinematic');

// === Test 15: fpv_stage_orbit overrides ===
console.log('\n--- Test 15: fpv_stage_orbit overrides ---');
assert(so.overrides.lookAtSmoothing === 0.05, 'lookAtSmoothing === 0.05');
const oKeys15 = Object.keys(so.overrides);
assert(oKeys15.length === 1, `Only 1 override key (got ${oKeys15.length})`);

// === Test 16: fpv_stage_orbit compatibleGeometries ===
console.log('\n--- Test 16: fpv_stage_orbit compatibleGeometries ---');
assert(so.compatibleGeometries.includes('stage'), 'Includes stage');
assert(so.compatibleGeometries.includes('cylindrical_backdrop'), 'Includes cylindrical_backdrop');
assert(so.compatibleGeometries.length === 2, 'Exactly 2 geometries');

// === Test 17: fpv_stage_orbit no lateralOverlay ===
console.log('\n--- Test 17: ---');
assert(!so.lateralOverlay, 'No lateralOverlay');

// === Test 18: fpv_canyon_threading basePath/profile ===
console.log('\n--- Test 18: fpv_canyon_threading ---');
const ct = getFPVPreset('fpv_canyon_threading');
assert(ct.basePath === 'slow_push_forward', 'basePath === slow_push_forward');
assert(ct.physicsProfile === 'drone_whip', 'physicsProfile === drone_whip');

// === Test 19: fpv_canyon_threading overrides ===
console.log('\n--- Test 19: fpv_canyon_threading overrides ---');
assert(ct.overrides.mass === 0.6, 'mass === 0.6');
assert(ct.overrides.maxSpeed === 60, 'maxSpeed === 60');
assert(Object.keys(ct.overrides).length === 2, 'Exactly 2 keys');

// === Test 20: fpv_canyon_threading compatibleGeometries ===
console.log('\n--- Test 20: ---');
assert(ct.compatibleGeometries.includes('canyon'), 'Includes canyon');
assert(ct.compatibleGeometries.length === 1, 'Exactly 1');

// === Test 21: fpv_canyon_threading lateralOverlay ===
console.log('\n--- Test 21: ---');
assert(ct.lateralOverlay !== undefined, 'lateralOverlay defined');
assert(ct.lateralOverlay.amplitude === 2.0, 'amplitude === 2.0');
assert(ct.lateralOverlay.frequency === 2.0, 'frequency === 2.0');
assert(ct.lateralOverlay.axis === 'x', 'axis === x');

// === Test 22: fpv_cavern_explore basePath/profile ===
console.log('\n--- Test 22: fpv_cavern_explore ---');
const ce = getFPVPreset('fpv_cavern_explore');
assert(ce.basePath === 'slow_push_forward', 'basePath === slow_push_forward');
assert(ce.physicsProfile === 'fpv_gentle', 'physicsProfile === fpv_gentle');

// === Test 23: fpv_cavern_explore overrides ===
console.log('\n--- Test 23: ---');
assert(ce.overrides.mass === 2.0, 'mass === 2.0');
assert(ce.overrides.lookAtSmoothing === 0.10, 'lookAtSmoothing === 0.10');
assert(Object.keys(ce.overrides).length === 2, 'Exactly 2 keys');

// === Test 24: fpv_cavern_explore compatibleGeometries ===
console.log('\n--- Test 24: ---');
assert(ce.compatibleGeometries.includes('cavern'), 'Includes cavern');
assert(ce.compatibleGeometries.length === 1, 'Exactly 1');

// === Test 25: fpv_cavern_explore no lateralOverlay ===
console.log('\n--- Test 25: ---');
assert(!ce.lateralOverlay, 'No lateralOverlay');

// === Test 26: fpv_shaft_spiral basePath/profile ===
console.log('\n--- Test 26: fpv_shaft_spiral ---');
const ss = getFPVPreset('fpv_shaft_spiral');
assert(ss.basePath === 'spiral_descent', 'basePath === spiral_descent');
assert(ss.physicsProfile === 'fpv_cinematic', 'physicsProfile === fpv_cinematic');

// === Test 27: fpv_shaft_spiral overrides ===
console.log('\n--- Test 27: ---');
assert(ss.overrides.drag === 0.20, 'drag === 0.20');
assert(Object.keys(ss.overrides).length === 1, 'Exactly 1 key');

// === Test 28: fpv_shaft_spiral compatibleGeometries ===
console.log('\n--- Test 28: ---');
assert(ss.compatibleGeometries.includes('vertical_shaft'), 'Includes vertical_shaft');
assert(ss.compatibleGeometries.length === 1, 'Exactly 1');

// === Test 29: getFPVPreset returns correct preset for each name ===
console.log('\n--- Test 29: getFPVPreset for all 5 ---');
for (const name of ['fpv_tunnel_chase', 'fpv_stage_orbit', 'fpv_canyon_threading', 'fpv_cavern_explore', 'fpv_shaft_spiral']) {
  assert(getFPVPreset(name).name === name, `${name} returns correct preset`);
}

// === Test 30: getFPVPreset returns fresh copy ===
console.log('\n--- Test 30: Fresh copy ---');
const copy1 = getFPVPreset('fpv_tunnel_chase');
copy1.overrides.mass = 999;
const copy2 = getFPVPreset('fpv_tunnel_chase');
assert(copy2.overrides.mass !== 999, 'Mutation did not affect canonical');
assert(copy1 !== copy2, 'Different object references');

// === Test 31: listFPVPresets returns 5 names ===
console.log('\n--- Test 31: listFPVPresets ---');
const names = listFPVPresets();
assert(names.length === 5, 'Exactly 5 names');
for (const n of ['fpv_tunnel_chase', 'fpv_stage_orbit', 'fpv_canyon_threading', 'fpv_cavern_explore', 'fpv_shaft_spiral']) {
  assert(names.includes(n), `Contains ${n}`);
}

// === Test 32-37: getPresetsForGeometry ===
console.log('\n--- Tests 32-37: getPresetsForGeometry ---');
const tun = getPresetsForGeometry('tunnel');
assert(tun.length === 1, 'tunnel: 1 result');
assert(tun[0].name === 'fpv_tunnel_chase', 'tunnel: fpv_tunnel_chase');

const stg = getPresetsForGeometry('stage');
assert(stg.length === 1, 'stage: 1 result');
assert(stg[0].name === 'fpv_stage_orbit', 'stage: fpv_stage_orbit');

const cb = getPresetsForGeometry('cylindrical_backdrop');
assert(cb.length === 1, 'cylindrical_backdrop: 1 result');
assert(cb[0].name === 'fpv_stage_orbit', 'cylindrical_backdrop: fpv_stage_orbit');

const can = getPresetsForGeometry('canyon');
assert(can.length === 1, 'canyon: 1 result');
assert(can[0].name === 'fpv_canyon_threading', 'canyon: fpv_canyon_threading');

const cav = getPresetsForGeometry('cavern');
assert(cav.length === 1, 'cavern: 1 result');
assert(cav[0].name === 'fpv_cavern_explore', 'cavern: fpv_cavern_explore');

const vs = getPresetsForGeometry('vertical_shaft');
assert(vs.length === 1, 'vertical_shaft: 1 result');
assert(vs[0].name === 'fpv_shaft_spiral', 'vertical_shaft: fpv_shaft_spiral');

// === Test 38: getFPVPreset throws for invalid name ===
console.log('\n--- Test 38: Invalid name throws ---');
const err = assertThrows(() => getFPVPreset('nonexistent_preset'), 'Throws for invalid name');
if (err) {
  assert(err.message.includes('nonexistent_preset'), 'Error mentions invalid name');
  assert(err.message.includes('fpv_tunnel_chase'), 'Error lists valid names');
  assert(err.message.includes('fpv_stage_orbit'), 'Error lists fpv_stage_orbit');
  assert(err.message.includes('fpv_canyon_threading'), 'Error lists fpv_canyon_threading');
  assert(err.message.includes('fpv_cavern_explore'), 'Error lists fpv_cavern_explore');
  assert(err.message.includes('fpv_shaft_spiral'), 'Error lists fpv_shaft_spiral');
}

// === Test 39: throws for empty string ===
console.log('\n--- Test 39: Empty string throws ---');
const err39 = assertThrows(() => getFPVPreset(''), 'Throws for empty string');
if (err39) assert(err39.message.includes('fpv_'), 'Error lists valid names');

// === Test 40: empty array for non-existent geometry ===
console.log('\n--- Test 40: Non-existent geometry ---');
const nex = getPresetsForGeometry('nonexistent_geometry');
assert(nex.length === 0, 'Empty array for nonexistent');
const fly = getPresetsForGeometry('flyover');
assert(fly.length === 0, 'Empty array for flyover');

// === Test 41: empty array for empty string ===
console.log('\n--- Test 41: ---');
assert(getPresetsForGeometry('').length === 0, 'Empty array for empty string');

// === Test 42: FPV_PRESETS is frozen ===
console.log('\n--- Test 42: FPV_PRESETS frozen ---');
assert(Object.isFrozen(FPV_PRESETS), 'Object.isFrozen(FPV_PRESETS) is true');
try {
  FPV_PRESETS['new_preset'] = {};
  assert(Object.keys(FPV_PRESETS).length === 5, 'Still has 5 keys after attempted mutation');
} catch(e) {
  assert(true, 'Threw on mutation attempt');
  assert(Object.keys(FPV_PRESETS).length === 5, 'Still has 5 keys');
}

// === Test 43: Each preset references valid physics profile ===
console.log('\n--- Test 43: Valid physics profiles ---');
for (const [k, p] of Object.entries(FPV_PRESETS)) {
  assert(isPhysicsProfileName(p.physicsProfile), `${k}: ${p.physicsProfile} is valid profile`);
}

// === Tests 44-48: Merge tests ===
console.log('\n--- Tests 44-48: Merge with base profiles ---');

// Test 44: fpv_tunnel_chase + fpv_aggressive
const base44 = getPhysicsProfile('fpv_aggressive');
const preset44 = getFPVPreset('fpv_tunnel_chase');
const merged44 = { ...base44, ...preset44.overrides };
assert(merged44.attractorLeadTime === 0.10, 'T44: attractorLeadTime overridden to 0.10');
assert(merged44.mass === 0.5, 'T44: mass from base 0.5');
assert(merged44.stiffness === 250, 'T44: stiffness from base 250');
assert(merged44.drag === 0.08, 'T44: drag from base 0.08');
assert(merged44.maxSpeed === 80, 'T44: maxSpeed from base 80');

// Test 45: fpv_stage_orbit + fpv_cinematic
const base45 = getPhysicsProfile('fpv_cinematic');
const preset45 = getFPVPreset('fpv_stage_orbit');
const merged45 = { ...base45, ...preset45.overrides };
assert(merged45.lookAtSmoothing === 0.05, 'T45: lookAtSmoothing overridden to 0.05');
assert(merged45.mass === 1.0, 'T45: mass from base 1.0');
assert(merged45.stiffness === 180, 'T45: stiffness from base 180');
assert(merged45.drag === 0.15, 'T45: drag from base 0.15');

// Test 46: fpv_canyon_threading + drone_whip
const base46 = getPhysicsProfile('drone_whip');
const preset46 = getFPVPreset('fpv_canyon_threading');
const merged46 = { ...base46, ...preset46.overrides };
assert(merged46.mass === 0.6, 'T46: mass overridden to 0.6');
assert(merged46.maxSpeed === 60, 'T46: maxSpeed overridden to 60');
assert(merged46.stiffness === 300, 'T46: stiffness from base 300');
assert(merged46.drag === 0.03, 'T46: drag from base 0.03');
assert(merged46.lookAtSmoothing === 0.03, 'T46: lookAtSmoothing from base 0.03');

// Test 47: fpv_cavern_explore + fpv_gentle
const base47 = getPhysicsProfile('fpv_gentle');
const preset47 = getFPVPreset('fpv_cavern_explore');
const merged47 = { ...base47, ...preset47.overrides };
assert(merged47.mass === 2.0, 'T47: mass overridden to 2.0');
assert(merged47.lookAtSmoothing === 0.10, 'T47: lookAtSmoothing overridden to 0.10');
assert(merged47.stiffness === 100, 'T47: stiffness from base 100');
assert(merged47.drag === 0.25, 'T47: drag from base 0.25');
assert(merged47.maxSpeed === 20, 'T47: maxSpeed from base 20');

// Test 48: fpv_shaft_spiral + fpv_cinematic
const base48 = getPhysicsProfile('fpv_cinematic');
const preset48 = getFPVPreset('fpv_shaft_spiral');
const merged48 = { ...base48, ...preset48.overrides };
assert(merged48.drag === 0.20, 'T48: drag overridden to 0.20');
assert(merged48.mass === 1.0, 'T48: mass from base 1.0');
assert(merged48.stiffness === 180, 'T48: stiffness from base 180');
assert(merged48.maxSpeed === 50, 'T48: maxSpeed from base 50');

// === Test 49: PhysicsCamera with merged configs ===
console.log('\n--- Test 49: PhysicsCamera instantiation ---');
for (const presetName of listFPVPresets()) {
  const preset = getFPVPreset(presetName);
  const base = getPhysicsProfile(preset.physicsProfile);
  const config = { ...base, ...preset.overrides };
  const cam = new PhysicsCamera(config);
  cam.reset([0, 0, 5], [0, 0, -15]);
  const state = cam.step([0, 0, 4], [0, 0, -15], 1/30);
  assert(
    Array.isArray(state.position) && state.position.length === 3 &&
    Array.isArray(state.velocity) && Array.isArray(state.lookAt) &&
    Array.isArray(state.attractorPosition) && typeof state.frame === 'number',
    `${presetName}: PhysicsCamera works`
  );
}

// === Test 54: Distinct behaviors ===
console.log('\n--- Test 54: Distinct behaviors ---');
function simulateCamera(presetName, steps) {
  const preset = getFPVPreset(presetName);
  const base = getPhysicsProfile(preset.physicsProfile);
  const config = { ...base, ...preset.overrides };
  const cam = new PhysicsCamera(config);
  cam.reset([0, 0, 5], [0, 0, -15]);
  let state;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    state = cam.step([0, 0, 5 - t], [0, 0, -15], 1/30);
  }
  return state;
}
const fast = simulateCamera('fpv_tunnel_chase', 30);
const slow = simulateCamera('fpv_cavern_explore', 30);
assert(fast.position[2] !== slow.position[2], 'Different final positions');
const fastDist = Math.abs(fast.position[2] - 5);
const slowDist = Math.abs(slow.position[2] - 5);
assert(fastDist > slowDist, 'Tunnel chase moved further than cavern explore');

// === Test 55: Lateral overlay S-curve ===
console.log('\n--- Test 55: Lateral S-curve ---');
const lp = getFPVPreset('fpv_canyon_threading');
const lo = lp.lateralOverlay;
const xt0 = lo.amplitude * Math.sin(lo.frequency * 0 * 2 * Math.PI);
assert(Math.abs(xt0) < 0.001, 'x(0) ≈ 0');
const xt125 = lo.amplitude * Math.sin(lo.frequency * 0.125 * 2 * Math.PI);
assert(Math.abs(xt125 - 2.0) < 0.001, 'x(0.125) = 2.0');
const xt375 = lo.amplitude * Math.sin(lo.frequency * 0.375 * 2 * Math.PI);
assert(Math.abs(xt375 - (-2.0)) < 0.001, 'x(0.375) = -2.0');

// === Test 57: Only fpv_canyon_threading has lateralOverlay ===
console.log('\n--- Test 57: Only canyon has lateralOverlay ---');
let loCount = 0;
let loName = '';
for (const [k, p] of Object.entries(FPV_PRESETS)) {
  if (p.lateralOverlay) { loCount++; loName = k; }
}
assert(loCount === 1, 'Exactly 1 preset has lateralOverlay');
assert(loName === 'fpv_canyon_threading', 'It is fpv_canyon_threading');

// === Test 58: Snake case naming ===
console.log('\n--- Test 58: Snake case ---');
for (const name of listFPVPresets()) {
  assert(/^[a-z][a-z0-9_]*$/.test(name), `${name} is snake_case`);
}

// === Test 59: fpv_ prefix ===
console.log('\n--- Test 59: fpv_ prefix ---');
for (const name of listFPVPresets()) {
  assert(name.startsWith('fpv_'), `${name} starts with fpv_`);
}

// === Test 60: No duplicate basePath+profile+overrides ===
console.log('\n--- Test 60: Unique combinations ---');
const combos = new Set();
for (const p of Object.values(FPV_PRESETS)) {
  const combo = p.basePath + '|' + p.physicsProfile + '|' + JSON.stringify(p.overrides);
  assert(!combos.has(combo), `${p.name} has unique combo`);
  combos.add(combo);
}

// === Test 61: Override keys are valid PhysicsCameraConfig fields ===
console.log('\n--- Test 61: Valid override keys ---');
const validKeys = new Set(['mass', 'attractorStrength', 'drag', 'lookAtSmoothing', 'maxSpeed', 'attractorLeadTime', 'springMode', 'stiffness']);
for (const [k, p] of Object.entries(FPV_PRESETS)) {
  for (const oKey of Object.keys(p.overrides)) {
    assert(validKeys.has(oKey), `${k}: override key '${oKey}' is valid`);
  }
}

// === Test 69: Override values in valid ranges ===
console.log('\n--- Test 69: Valid override ranges ---');
assert(ttc.overrides.attractorLeadTime >= 0 && ttc.overrides.attractorLeadTime <= 0.5, 'T69: attractorLeadTime in range');
assert(so.overrides.lookAtSmoothing >= 0 && so.overrides.lookAtSmoothing <= 1, 'T69: lookAtSmoothing in range');
assert(ct.overrides.mass > 0, 'T69: mass > 0');
assert(ct.overrides.maxSpeed > 0, 'T69: maxSpeed > 0');
assert(ce.overrides.mass > 0, 'T69: cavern mass > 0');
assert(ce.overrides.lookAtSmoothing >= 0 && ce.overrides.lookAtSmoothing <= 1, 'T69: cavern lookAtSmoothing in range');
assert(ss.overrides.drag >= 0, 'T69: shaft drag >= 0');

// === Test 71: getPresetsForGeometry returns full objects ===
console.log('\n--- Test 71: Full objects from getPresetsForGeometry ---');
const tunResult = getPresetsForGeometry('tunnel');
assert(typeof tunResult[0] === 'object' && typeof tunResult[0].name === 'string', 'Returns full object');
assert(tunResult[0].name === 'fpv_tunnel_chase', 'Has correct name');
assert(typeof tunResult[0].basePath === 'string', 'Has basePath');
assert(typeof tunResult[0].physicsProfile === 'string', 'Has physicsProfile');
assert(typeof tunResult[0].overrides === 'object', 'Has overrides');
assert(Array.isArray(tunResult[0].compatibleGeometries), 'Has compatibleGeometries');
assert(typeof tunResult[0].description === 'string', 'Has description');

// === Test 72: Unique contextual descriptions ===
console.log('\n--- Test 72: Unique descriptions ---');
const descs = Object.values(FPV_PRESETS).map(p => p.description);
const uniqueDescs = new Set(descs);
assert(uniqueDescs.size === 5, 'All 5 descriptions are unique');
const d_tc = FPV_PRESETS['fpv_tunnel_chase'].description.toLowerCase();
assert(d_tc.includes('tunnel') || d_tc.includes('chase') || d_tc.includes('aggressive'), 'tunnel_chase desc relevant');
const d_so2 = FPV_PRESETS['fpv_stage_orbit'].description.toLowerCase();
assert(d_so2.includes('orbit') || d_so2.includes('stage') || d_so2.includes('sweeping'), 'stage_orbit desc relevant');
const d_ct2 = FPV_PRESETS['fpv_canyon_threading'].description.toLowerCase();
assert(d_ct2.includes('canyon') || d_ct2.includes('weav') || d_ct2.includes('threading') || d_ct2.includes('s-curve'), 'canyon_threading desc relevant');
const d_ce2 = FPV_PRESETS['fpv_cavern_explore'].description.toLowerCase();
assert(d_ce2.includes('cavern') || d_ce2.includes('heavy') || d_ce2.includes('slow') || d_ce2.includes('explor'), 'cavern_explore desc relevant');
const d_ss2 = FPV_PRESETS['fpv_shaft_spiral'].description.toLowerCase();
assert(d_ss2.includes('shaft') || d_ss2.includes('spiral') || d_ss2.includes('descent') || d_ss2.includes('helical'), 'shaft_spiral desc relevant');

// === Test 74: No springMode in overrides ===
console.log('\n--- Test 74: No springMode in overrides ---');
for (const [k, p] of Object.entries(FPV_PRESETS)) {
  assert(!('springMode' in p.overrides), `${k}: no springMode override`);
}

// === Test 75: Determinism ===
console.log('\n--- Test 75: Determinism ---');
function runSim(presetName) {
  const preset = getFPVPreset(presetName);
  const base = getPhysicsProfile(preset.physicsProfile);
  const config = { ...base, ...preset.overrides };
  const cam = new PhysicsCamera(config);
  cam.reset([0, 0, 5], [0, 0, -30]);
  let state;
  for (let i = 0; i < 30; i++) {
    state = cam.step([0, 0, 3], [0, 0, -30], 1/30);
  }
  return state;
}
const run1 = runSim('fpv_tunnel_chase');
const run2 = runSim('fpv_tunnel_chase');
assert(run1.position[0] === run2.position[0] && run1.position[1] === run2.position[1] && run1.position[2] === run2.position[2], 'Positions identical');
assert(run1.velocity[0] === run2.velocity[0] && run1.velocity[1] === run2.velocity[1] && run1.velocity[2] === run2.velocity[2], 'Velocities identical');
assert(run1.lookAt[0] === run2.lookAt[0] && run1.lookAt[1] === run2.lookAt[1] && run1.lookAt[2] === run2.lookAt[2], 'LookAts identical');

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
