import { PHYSICS_PROFILES, getPhysicsProfile, isPhysicsProfileName, listPhysicsProfiles } from './dist/scenes/cameras/physics-profiles.js';
import { PhysicsCamera } from './dist/scenes/cameras/physics-camera.js';

let pass = 0, fail = 0;
function assert(cond, msg) { if (cond) { pass++; console.log('PASS:', msg); } else { fail++; console.log('FAIL:', msg); } }

// Test 1: Module imports
assert(typeof PHYSICS_PROFILES === 'object', 'T1: PHYSICS_PROFILES is object');

// Test 2: PhysicsProfileName via isPhysicsProfileName
assert(['fpv_aggressive','fpv_cinematic','fpv_gentle','drone_whip','crane_heavy'].every(n => isPhysicsProfileName(n)), 'T2: all 5 names valid');
assert(!isPhysicsProfileName('nonexistent'), 'T2b: nonexistent is invalid');

// Test 3: PHYSICS_PROFILES has 5 keys
const keys = Object.keys(PHYSICS_PROFILES);
assert(keys.length === 5, 'T3: 5 keys');
assert(keys.includes('fpv_aggressive') && keys.includes('crane_heavy'), 'T3b: correct key names');

// Test 4: getPhysicsProfile
assert(typeof getPhysicsProfile('fpv_cinematic') === 'object', 'T4: returns object');

// Test 5: isPhysicsProfileName
assert(isPhysicsProfileName('fpv_aggressive') === true, 'T5a');
assert(isPhysicsProfileName('nonexistent') === false, 'T5b');

// Test 6: listPhysicsProfiles
const list = listPhysicsProfiles();
assert(list.length === 5, 'T6: 5 items');
assert(list.includes('fpv_aggressive') && list.includes('crane_heavy'), 'T6b: contains all names');

// Test 7: fpv_aggressive values
const agg = getPhysicsProfile('fpv_aggressive');
assert(agg.mass === 0.5, 'T7: mass');
assert(agg.stiffness === 250, 'T7: stiffness');
assert(agg.springMode === 'underdamped', 'T7: springMode');
assert(agg.drag === 0.08, 'T7: drag');
assert(agg.lookAtSmoothing === 0.04, 'T7: lookAtSmoothing');
assert(agg.maxSpeed === 80, 'T7: maxSpeed');
assert(agg.attractorLeadTime === 0.08, 'T7: attractorLeadTime');

// Test 8: fpv_cinematic values
const cin = getPhysicsProfile('fpv_cinematic');
assert(cin.mass === 1.0, 'T8: mass');
assert(cin.stiffness === 180, 'T8: stiffness');
assert(cin.springMode === 'critical', 'T8: springMode');
assert(cin.drag === 0.15, 'T8: drag');
assert(cin.lookAtSmoothing === 0.07, 'T8: lookAtSmoothing');
assert(cin.maxSpeed === 50, 'T8: maxSpeed');
assert(cin.attractorLeadTime === 0.05, 'T8: attractorLeadTime');

// Test 9: fpv_gentle values
const gen = getPhysicsProfile('fpv_gentle');
assert(gen.mass === 3.0, 'T9: mass');
assert(gen.stiffness === 100, 'T9: stiffness');
assert(gen.springMode === 'overdamped', 'T9: springMode');
assert(gen.drag === 0.25, 'T9: drag');
assert(gen.lookAtSmoothing === 0.12, 'T9: lookAtSmoothing');
assert(gen.maxSpeed === 20, 'T9: maxSpeed');
assert(gen.attractorLeadTime === 0.03, 'T9: attractorLeadTime');

// Test 10: drone_whip values
const whip = getPhysicsProfile('drone_whip');
assert(whip.mass === 0.8, 'T10: mass');
assert(whip.stiffness === 300, 'T10: stiffness');
assert(whip.springMode === 'underdamped', 'T10: springMode');
assert(whip.drag === 0.03, 'T10: drag');
assert(whip.lookAtSmoothing === 0.03, 'T10: lookAtSmoothing');
assert(whip.maxSpeed === 100, 'T10: maxSpeed');
assert(whip.attractorLeadTime === 0.10, 'T10: attractorLeadTime');

// Test 11: crane_heavy values
const crane = getPhysicsProfile('crane_heavy');
assert(crane.mass === 5.0, 'T11: mass');
assert(crane.stiffness === 60, 'T11: stiffness');
assert(crane.springMode === 'overdamped', 'T11: springMode');
assert(crane.drag === 0.30, 'T11: drag');
assert(crane.lookAtSmoothing === 0.15, 'T11: lookAtSmoothing');
assert(crane.maxSpeed === 15, 'T11: maxSpeed');
assert(crane.attractorLeadTime === 0.02, 'T11: attractorLeadTime');

// Test 12: PhysicsCameraConfig compatible
assert('mass' in agg && 'attractorStrength' in agg && 'drag' in agg && 'lookAtSmoothing' in agg && 'maxSpeed' in agg && 'attractorLeadTime' in agg, 'T12: all PhysicsCameraConfig fields');
assert(agg.springMode !== undefined && agg.stiffness !== undefined, 'T12b: springMode + stiffness present');
const cam = new PhysicsCamera(agg);
cam.reset([0,0,5], [0,0,0]);
const st = cam.step([0,0,0], [0,0,-10], 1/30);
assert(!isNaN(st.position[0]) && !isNaN(st.position[1]) && !isNaN(st.position[2]), 'T12c: PhysicsCamera works with profile');

// Test 13: Returns new copy each time
const c1 = getPhysicsProfile('fpv_aggressive');
const c2 = getPhysicsProfile('fpv_aggressive');
assert(c1.mass === c2.mass && c1.drag === c2.drag, 'T13: equal values');
c1.mass = 999;
const c3 = getPhysicsProfile('fpv_aggressive');
assert(c3.mass === 0.5, 'T13: mutation does not affect future calls');

// Test 14: Throws for invalid name
try { getPhysicsProfile('nonexistent_profile'); assert(false, 'T14: should throw'); } catch(e) {
  assert(e.message.includes('nonexistent_profile'), 'T14: error contains invalid name');
  assert(e.message.includes('fpv_aggressive') && e.message.includes('crane_heavy'), 'T14b: lists valid names');
}

// Test 15: Throws for empty string
try { getPhysicsProfile(''); assert(false, 'T15: should throw'); } catch(e) {
  assert(e.message.includes('fpv_aggressive'), 'T15: lists valid names');
}

// Test 16: isPhysicsProfileName for all valid
assert(['fpv_aggressive','fpv_cinematic','fpv_gentle','drone_whip','crane_heavy'].every(n => isPhysicsProfileName(n) === true), 'T16: all valid');

// Test 17: isPhysicsProfileName for invalid
assert(isPhysicsProfileName('') === false, 'T17a');
assert(isPhysicsProfileName('FPV_AGGRESSIVE') === false, 'T17b');
assert(isPhysicsProfileName('fpv-aggressive') === false, 'T17c');
assert(isPhysicsProfileName('fpv_') === false, 'T17d');
assert(isPhysicsProfileName('slow_push_forward') === false, 'T17e');

// Test 18: All profiles valid for PhysicsCamera
const names = listPhysicsProfiles();
let allOk = true;
for (const name of names) {
  const cfg = getPhysicsProfile(name);
  const cam2 = new PhysicsCamera(cfg);
  cam2.reset([0,0,5], [0,0,0]);
  const s = cam2.step([0,0,0], [0,0,-10], 1/30);
  if (isNaN(s.position[0]) || isNaN(s.position[1]) || isNaN(s.position[2])) allOk = false;
}
assert(allOk, 'T18: all 5 profiles create valid PhysicsCameras');

// Test 19: 100 steps no NaN
let noNaN = true;
for (const name of names) {
  const cam3 = new PhysicsCamera(getPhysicsProfile(name));
  cam3.reset([0,0,5], [0,0,0]);
  for (let i = 0; i < 100; i++) {
    const t = i / 100;
    const attrZ = 5 + (-25 - 5) * t;
    const s = cam3.step([0,0,attrZ], [0,0,-10], 1/30);
    if ([...s.position, ...s.velocity, ...s.lookAt].some(v => !isFinite(v))) { noNaN = false; break; }
  }
}
assert(noNaN, 'T19: 100 steps all finite');

// Test 34: non-string inputs
assert(isPhysicsProfileName(null) === false, 'T34a: null');
assert(isPhysicsProfileName(undefined) === false, 'T34b: undefined');
assert(isPhysicsProfileName(42) === false, 'T34c: number');
assert(isPhysicsProfileName({}) === false, 'T34d: object');

// Test 49: vocabulary check
import { readFileSync } from 'fs';
const src = readFileSync('./src/scenes/cameras/physics-profiles.ts', 'utf8');
assert(!src.match(/\blayer\b/i) || src.match(/\blayer\b/i).every(m => m === 'Layer'), 'T49: no "layer" in code');

// Test 51: imports from physics-camera.js
assert(src.includes('./physics-camera.js'), 'T51: imports from ./physics-camera.js');
assert(!src.includes("from './physics-profiles"), 'T51b: no circular import');

// Test 52: frozen or copies
let frozenOrCopy = false;
try { PHYSICS_PROFILES['fpv_aggressive'].mass = 999; } catch(e) { frozenOrCopy = true; }
if (!frozenOrCopy) { frozenOrCopy = getPhysicsProfile('fpv_aggressive').mass === 0.5; }
assert(frozenOrCopy, 'T52: getPhysicsProfile returns correct value despite external mutation attempt');

// Test 53: attractorLeadTime ordering
assert(whip.attractorLeadTime > agg.attractorLeadTime, 'T53a: drone_whip > fpv_aggressive');
assert(agg.attractorLeadTime > cin.attractorLeadTime, 'T53b: fpv_aggressive > fpv_cinematic');
assert(cin.attractorLeadTime > gen.attractorLeadTime, 'T53c: fpv_cinematic > fpv_gentle');
assert(gen.attractorLeadTime > crane.attractorLeadTime, 'T53d: fpv_gentle > crane_heavy');

console.log(`\nResults: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
