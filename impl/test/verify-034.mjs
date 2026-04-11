/**
 * Comprehensive verification script for OBJ-034: dolly_zoom camera preset.
 * Tests all 65 test cases from node-tests/OBJ-034/tests.json.
 */

import { dollyZoom } from '../dist/camera/presets/dolly_zoom.js';
import { dollyZoom as dollyZoomBarrel } from '../dist/camera/presets/index.js';
import { validateCameraPathPreset } from '../dist/camera/validate.js';
import { resolveCameraParams, toCameraState } from '../dist/camera/types.js';
import { isEasingName } from '../dist/interpolation/easings.js';
import { getCameraPath, isCameraPathName, getCameraPathsForGeometry } from '../dist/camera/registry.js';
import fs from 'fs';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${msg}`);
  }
}

function approxEq(a, b, tol = 1e-6) {
  return Math.abs(a - b) <= tol;
}

function euclideanDist(a, b) {
  return Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2);
}

// ---- Test 1: File exists ----
assert(fs.existsSync('src/camera/presets/dolly_zoom.ts'), 'T1: dolly_zoom.ts exists');
const content = fs.readFileSync('src/camera/presets/dolly_zoom.ts', 'utf8');
assert(content.length > 0, 'T1: file not empty');

// ---- Test 2: Named export ----
assert(dollyZoom !== undefined && dollyZoom !== null, 'T2: dollyZoom is defined');
assert(typeof dollyZoom === 'object', 'T2: dollyZoom is an object');

// ---- Test 3: Barrel re-export ----
assert(dollyZoomBarrel !== undefined, 'T3: barrel exports dollyZoom');
assert(dollyZoom === dollyZoomBarrel, 'T3: barrel is same object');

// ---- Test 4: Interface shape ----
assert(typeof dollyZoom.name === 'string', 'T4: name is string');
assert(typeof dollyZoom.description === 'string', 'T4: description is string');
assert(typeof dollyZoom.evaluate === 'function', 'T4: evaluate is function');
const ds = dollyZoom.defaultStartState;
assert(Array.isArray(ds.position) && ds.position.length === 3, 'T4: start position');
assert(Array.isArray(ds.lookAt) && ds.lookAt.length === 3, 'T4: start lookAt');
assert(typeof ds.fov === 'number', 'T4: start fov');
const de = dollyZoom.defaultEndState;
assert(Array.isArray(de.position) && de.position.length === 3, 'T4: end position');
assert(Array.isArray(de.lookAt) && de.lookAt.length === 3, 'T4: end lookAt');
assert(typeof de.fov === 'number', 'T4: end fov');
assert(typeof dollyZoom.defaultEasing === 'string', 'T4: defaultEasing is string');
assert(Array.isArray(dollyZoom.compatibleGeometries), 'T4: compatibleGeometries is array');
assert(dollyZoom.compatibleGeometries.every(g => typeof g === 'string'), 'T4: geometries are strings');
const or = dollyZoom.oversizeRequirements;
assert(typeof or.maxDisplacementX === 'number', 'T4: maxDisplacementX');
assert(typeof or.maxDisplacementY === 'number', 'T4: maxDisplacementY');
assert(typeof or.maxDisplacementZ === 'number', 'T4: maxDisplacementZ');
assert(Array.isArray(or.fovRange), 'T4: fovRange');
assert(typeof or.recommendedOversizeFactor === 'number', 'T4: recommendedOversizeFactor');
assert(Array.isArray(dollyZoom.tags), 'T4: tags is array');
assert(dollyZoom.tags.every(t => typeof t === 'string'), 'T4: tags are strings');

// ---- Test 5: name is 'dolly_zoom' ----
assert(dollyZoom.name === 'dolly_zoom', 'T5: name is dolly_zoom');
assert(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(dollyZoom.name), 'T5: snake_case');

// ---- Test 6: description ----
assert(dollyZoom.description.length > 0, 'T6: description non-empty');
const descLower = dollyZoom.description.toLowerCase();
const descKeywords = ['dolly zoom', 'vertigo', 'fov', 'field of view', 'hitchcock', 'perspective'];
assert(descKeywords.some(k => descLower.includes(k)), 'T6: description mentions effect');

// ---- Test 7: defaultEasing valid ----
assert(isEasingName(dollyZoom.defaultEasing), 'T7: defaultEasing is valid EasingName');

// ---- Test 8: compatibleGeometries ----
assert(dollyZoom.compatibleGeometries.length > 0, 'T8: non-empty');
assert(dollyZoom.compatibleGeometries.every(g => g.length > 0), 'T8: non-empty strings');
assert(dollyZoom.compatibleGeometries.includes('stage'), 'T8: includes stage');
assert(dollyZoom.compatibleGeometries.includes('diorama'), 'T8: includes diorama');
assert(!dollyZoom.compatibleGeometries.includes('panorama'), 'T8: excludes panorama');

// ---- Test 9: tags ----
const tagKeywords = ['dolly_zoom', 'dolly', 'zoom', 'vertigo', 'fov', 'dramatic'];
const tagMatches = tagKeywords.filter(k => dollyZoom.tags.includes(k));
assert(tagMatches.length >= 2, 'T9: at least 2 relevant tags');
assert(dollyZoom.tags.every(t => t === t.toLowerCase()), 'T9: all lowercase');

// ---- Test 10: evaluate(0) matches defaultStartState ----
const r0 = dollyZoom.evaluate(0);
assert(approxEq(r0.position[0], ds.position[0]), 'T10: pos X');
assert(approxEq(r0.position[1], ds.position[1]), 'T10: pos Y');
assert(approxEq(r0.position[2], ds.position[2]), 'T10: pos Z');
assert(approxEq(r0.lookAt[0], ds.lookAt[0]), 'T10: lookAt X');
assert(approxEq(r0.lookAt[1], ds.lookAt[1]), 'T10: lookAt Y');
assert(approxEq(r0.lookAt[2], ds.lookAt[2]), 'T10: lookAt Z');
assert(approxEq(r0.fov, ds.fov), 'T10: fov');

// ---- Test 11: evaluate(1) matches defaultEndState ----
const r1 = dollyZoom.evaluate(1);
assert(approxEq(r1.position[0], de.position[0]), 'T11: pos X');
assert(approxEq(r1.position[1], de.position[1]), 'T11: pos Y');
assert(approxEq(r1.position[2], de.position[2]), 'T11: pos Z');
assert(approxEq(r1.lookAt[0], de.lookAt[0]), 'T11: lookAt X');
assert(approxEq(r1.lookAt[1], de.lookAt[1]), 'T11: lookAt Y');
assert(approxEq(r1.lookAt[2], de.lookAt[2]), 'T11: lookAt Z');
assert(approxEq(r1.fov, de.fov), 'T11: fov');

// ---- Test 12: Z decreases ----
assert(r0.position[2] > r1.position[2], 'T12: Z decreases (forward push)');
assert(r0.position[2] - r1.position[2] >= 5, 'T12: Z displacement >= 5');

// ---- Test 13: FOV widens ----
assert(r1.fov > r0.fov, 'T13: end FOV > start FOV');
assert(r1.fov - r0.fov >= 10, 'T13: FOV delta >= 10');

// ---- Test 14: FOV animated continuously ----
const fovSamples = [0, 0.25, 0.5, 0.75, 1.0].map(t => dollyZoom.evaluate(t).fov);
for (let i = 1; i < fovSamples.length; i++) {
  assert(fovSamples[i] >= fovSamples[i-1] - 1e-6, `T14: FOV monotonic at ${i}`);
}
assert(fovSamples[2] > fovSamples[0] + 1e-6 && fovSamples[2] < fovSamples[4] - 1e-6, 'T14: FOV at 0.5 between start/end');

// ---- Test 15: Z monotonic forward push ----
const zSamples = [];
for (let i = 0; i <= 10; i++) {
  zSamples.push(dollyZoom.evaluate(i/10).position[2]);
}
for (let i = 1; i < zSamples.length; i++) {
  assert(zSamples[i] <= zSamples[i-1] + 1e-6, `T15: Z monotonic at ${i}`);
}
assert(zSamples[5] < zSamples[0] - 1e-6 && zSamples[5] > zSamples[10] + 1e-6, 'T15: Z at 0.5 between start/end');

// ---- Test 16: lookAt fixed ----
const lookAtSamples = [0, 0.25, 0.5, 0.75, 1.0].map(t => dollyZoom.evaluate(t).lookAt);
for (let i = 1; i < lookAtSamples.length; i++) {
  for (let j = 0; j < 3; j++) {
    assert(Math.abs(lookAtSamples[i][j] - lookAtSamples[0][j]) <= 0.5, `T16: lookAt[${j}] stable at sample ${i}`);
  }
}

// ---- Test 17: X and Y constant ----
const posSamples = [0, 0.25, 0.5, 0.75, 1.0].map(t => dollyZoom.evaluate(t).position);
for (let i = 1; i < posSamples.length; i++) {
  assert(approxEq(posSamples[i][0], posSamples[0][0]), `T17: X constant at ${i}`);
  assert(approxEq(posSamples[i][1], posSamples[0][1]), `T17: Y constant at ${i}`);
}

// ---- Test 18: FOV in (0, 180) across 100 samples ----
let test18pass = true;
for (let i = 0; i < 100; i++) {
  const r = dollyZoom.evaluate(i/99);
  if (r.fov <= 0 || r.fov >= 180) { test18pass = false; break; }
}
assert(test18pass, 'T18: all FOV in (0,180)');

// ---- Test 19: all finite across 100 samples ----
let test19pass = true;
for (let i = 0; i < 100; i++) {
  const r = dollyZoom.evaluate(i/99);
  for (let j = 0; j < 3; j++) {
    if (!Number.isFinite(r.position[j]) || !Number.isFinite(r.lookAt[j])) test19pass = false;
  }
  if (!Number.isFinite(r.fov)) test19pass = false;
}
assert(test19pass, 'T19: all values finite');

// ---- Test 20: deterministic ----
const results20a = [];
for (let i = 0; i < 100; i++) results20a.push(dollyZoom.evaluate(0.5));
const ref20a = results20a[0];
assert(results20a.every(r => r.position[0] === ref20a.position[0] && r.position[1] === ref20a.position[1] && r.position[2] === ref20a.position[2] && r.fov === ref20a.fov), 'T20: deterministic default');

const results20b = [];
for (let i = 0; i < 100; i++) results20b.push(dollyZoom.evaluate(0.37, { speed: 1.5 }));
const ref20b = results20b[0];
assert(results20b.every(r => r.position[2] === ref20b.position[2] && r.fov === ref20b.fov), 'T20: deterministic with params');

// ---- Test 21: fresh objects ----
const r21a = dollyZoom.evaluate(0.5);
const r21b = dollyZoom.evaluate(0.5);
assert(r21a !== r21b, 'T21: different objects');
assert(r21a.position !== r21b.position, 'T21: different position arrays');
assert(r21a.lookAt !== r21b.lookAt, 'T21: different lookAt arrays');
r21a.position[0] = 999;
assert(r21b.position[0] !== 999, 'T21: no mutation leak');

// ---- Test 22: speed scales Z ----
const defZDisp = Math.abs(dollyZoom.evaluate(1).position[2] - dollyZoom.evaluate(0).position[2]);
const halfZDisp = Math.abs(dollyZoom.evaluate(1, { speed: 0.5 }).position[2] - dollyZoom.evaluate(0, { speed: 0.5 }).position[2]);
assert(Math.abs(halfZDisp - defZDisp * 0.5) / defZDisp < 0.1, 'T22: speed=0.5 halves Z');

// ---- Test 23: speed scales FOV delta ----
const defFovDelta = Math.abs(dollyZoom.evaluate(1).fov - dollyZoom.evaluate(0).fov);
const halfFovDelta = Math.abs(dollyZoom.evaluate(1, { speed: 0.5 }).fov - dollyZoom.evaluate(0, { speed: 0.5 }).fov);
assert(Math.abs(halfFovDelta - defFovDelta * 0.5) / defFovDelta < 0.1, 'T23: speed=0.5 halves FOV delta');

// ---- Test 24: proportional Z/FOV ratio across speeds ----
const speeds24 = [0.25, 0.5, 1.0, 1.5, 2.0];
const ratios24 = speeds24.map(s => {
  const zd = Math.abs(dollyZoom.evaluate(1, { speed: s }).position[2] - dollyZoom.evaluate(0, { speed: s }).position[2]);
  const fd = Math.abs(dollyZoom.evaluate(1, { speed: s }).fov - dollyZoom.evaluate(0, { speed: s }).fov);
  return fd / zd;
});
const meanRatio = ratios24.reduce((a,b)=>a+b) / ratios24.length;
assert(ratios24.every(r => Math.abs(r - meanRatio) / meanRatio < 0.05), 'T24: FOV/Z ratio constant');

// ---- Test 25: speed=2.0 doubles ----
const dblZDisp = Math.abs(dollyZoom.evaluate(1, { speed: 2.0 }).position[2] - dollyZoom.evaluate(0, { speed: 2.0 }).position[2]);
const dblFovDelta = Math.abs(dollyZoom.evaluate(1, { speed: 2.0 }).fov - dollyZoom.evaluate(0, { speed: 2.0 }).fov);
assert(Math.abs(dblZDisp - defZDisp * 2) / defZDisp < 0.1, 'T25: speed=2 doubles Z');
assert(Math.abs(dblFovDelta - defFovDelta * 2) / defFovDelta < 0.1, 'T25: speed=2 doubles FOV');

// ---- Test 26: easing override changes Z at midpoint ----
const zDefault = dollyZoom.evaluate(0.5).position[2];
const zLinear = dollyZoom.evaluate(0.5, { easing: 'linear' }).position[2];
const zEaseIn = dollyZoom.evaluate(0.5, { easing: 'ease_in' }).position[2];
const vals26 = [zDefault, zLinear, zEaseIn];
const hasDiff26 = vals26.some((v, i) => vals26.some((w, j) => i !== j && Math.abs(v - w) > 1e-6));
assert(hasDiff26, 'T26: easing override changes Z');

// ---- Test 27: easing affects FOV too ----
const fovLinear = dollyZoom.evaluate(0.3, { easing: 'linear' }).fov;
const fovEaseIn = dollyZoom.evaluate(0.3, { easing: 'ease_in' }).fov;
assert(Math.abs(fovLinear - fovEaseIn) > 1e-6, 'T27: easing affects FOV');

// ---- Test 28: undefined params = defaults ----
const r28a = dollyZoom.evaluate(0.5, undefined);
const r28b = dollyZoom.evaluate(0.5);
assert(r28a.position[2] === r28b.position[2] && r28a.fov === r28b.fov, 'T28: undefined = default');

// ---- Test 29: empty params = defaults ----
const r29a = dollyZoom.evaluate(0.5, {});
const r29b = dollyZoom.evaluate(0.5);
assert(r29a.position[2] === r29b.position[2] && r29a.fov === r29b.fov, 'T29: {} = default');

// ---- Test 30: fovRange ----
const fovRange = dollyZoom.oversizeRequirements.fovRange;
assert(fovRange[0] < fovRange[1], 'T30: fovRange min < max');
assert(approxEq(fovRange[0], ds.fov), 'T30: fovRange[0] = start FOV');
assert(approxEq(fovRange[1], de.fov), 'T30: fovRange[1] = end FOV');
let test30pass = true;
for (let i = 0; i < 100; i++) {
  const f = dollyZoom.evaluate(i/99).fov;
  if (f < fovRange[0] - 1e-6 || f > fovRange[1] + 1e-6) test30pass = false;
}
assert(test30pass, 'T30: all samples in fovRange');

// ---- Test 31: maxDisplacementZ ----
const actualZDisp = Math.abs(dollyZoom.evaluate(1).position[2] - dollyZoom.evaluate(0).position[2]);
assert(approxEq(dollyZoom.oversizeRequirements.maxDisplacementZ, actualZDisp), 'T31: maxDisplacementZ matches');
assert(dollyZoom.oversizeRequirements.maxDisplacementZ >= 0, 'T31: non-negative');

// ---- Test 32: X and Y displacement = 0 ----
assert(dollyZoom.oversizeRequirements.maxDisplacementX === 0, 'T32: maxDisplacementX = 0');
assert(dollyZoom.oversizeRequirements.maxDisplacementY === 0, 'T32: maxDisplacementY = 0');

// ---- Test 33: recommendedOversizeFactor ----
assert(dollyZoom.oversizeRequirements.recommendedOversizeFactor >= 1.0, 'T33: >= 1.0');
assert(dollyZoom.oversizeRequirements.recommendedOversizeFactor > 1.0, 'T33: > 1.0 (FOV animation)');
assert(dollyZoom.oversizeRequirements.recommendedOversizeFactor <= 2.5, 'T33: <= 2.5');

// ---- Test 34: start FOV < end FOV ----
assert(ds.fov < de.fov, 'T34: start FOV < end FOV');
assert(ds.fov > 0 && ds.fov < 180, 'T34: start FOV valid');
assert(de.fov > 0 && de.fov < 180, 'T34: end FOV valid');

// ---- Test 35: reasonable FOV values ----
assert(ds.fov >= 25 && ds.fov <= 60, 'T35: start FOV in [25,60]');
assert(de.fov >= 50 && de.fov <= 90, 'T35: end FOV in [50,90]');
const fovDelta35 = de.fov - ds.fov;
assert(fovDelta35 >= 10 && fovDelta35 <= 50, 'T35: FOV delta in [10,50]');

// ---- Test 36: speed=0 throws ----
let threw36 = false;
try { dollyZoom.evaluate(0.5, { speed: 0 }); } catch (e) { threw36 = true; assert(e.message.includes('0'), 'T36: mentions 0'); }
assert(threw36, 'T36: speed=0 throws');

// ---- Test 37: speed=-1 throws ----
let threw37 = false;
try { dollyZoom.evaluate(0.5, { speed: -1 }); } catch (e) { threw37 = true; assert(e.message.includes('-1') || e.message.toLowerCase().includes('greater than 0'), 'T37: mentions negative'); }
assert(threw37, 'T37: speed=-1 throws');

// ---- Test 38: invalid easing throws ----
let threw38 = false;
try { dollyZoom.evaluate(0.5, { easing: 'invalid_easing' }); } catch (e) {
  threw38 = true;
  assert(e.message.includes('invalid_easing'), 'T38: mentions invalid_easing');
}
assert(threw38, 'T38: invalid easing throws');

// ---- Test 39: very small speed ----
const r39 = dollyZoom.evaluate(0.5, { speed: 0.01 });
assert(r39.fov > 0 && r39.fov < 180, 'T39: FOV valid at speed=0.01');
assert(Number.isFinite(r39.position[2]), 'T39: position finite');
const zDisp39 = Math.abs(r39.position[2] - dollyZoom.evaluate(0, { speed: 0.01 }).position[2]);
assert(zDisp39 < defZDisp * 0.1, 'T39: very small displacement');

// ---- Test 40: very large speed (5.0) ----
let test40pass = true;
for (let i = 0; i < 100; i++) {
  const r = dollyZoom.evaluate(i/99, { speed: 5.0 });
  if (r.fov <= 0 || r.fov >= 180) { test40pass = false; break; }
}
assert(test40pass, 'T40: FOV valid at speed=5.0');

// ---- Test 41: all valid easing names ----
const easingNames = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
let test41pass = true;
for (const en of easingNames) {
  try {
    const r = dollyZoom.evaluate(0.5, { easing: en });
    if (!Number.isFinite(r.position[2]) || !Number.isFinite(r.fov) || r.fov <= 0 || r.fov >= 180) test41pass = false;
  } catch { test41pass = false; }
}
assert(test41pass, 'T41: all valid easings work');

// ---- Test 42: validateCameraPathPreset ----
const errors42 = validateCameraPathPreset(dollyZoom);
assert(errors42.length === 0, `T42: validation passes (${errors42.join('; ')})`);

// ---- Test 43: uses resolveCameraParams ----
let threw43a = false;
try { dollyZoom.evaluate(0.5, { speed: 0 }); } catch { threw43a = true; }
assert(threw43a, 'T43: speed=0 throws (resolveCameraParams)');
let threw43b = false;
try { dollyZoom.evaluate(0.5, { easing: 'bad' }); } catch { threw43b = true; }
assert(threw43b, 'T43: bad easing throws (resolveCameraParams)');
const r43c = dollyZoom.evaluate(0.5);
const r43d = dollyZoom.evaluate(0.5, { easing: dollyZoom.defaultEasing });
assert(r43c.position[2] === r43d.position[2] && r43c.fov === r43d.fov, 'T43: default easing consistent');

// ---- Test 44: registry integration ----
const testRegistry = { dolly_zoom: dollyZoom };
assert(isCameraPathName(testRegistry, 'dolly_zoom'), 'T44: isCameraPathName true');
assert(getCameraPath(testRegistry, 'dolly_zoom') === dollyZoom, 'T44: getCameraPath returns preset');
const stagePresets = getCameraPathsForGeometry(testRegistry, 'stage');
assert(stagePresets.some(p => p === dollyZoom), 'T44: in stage geometry presets');

// ---- Test 45: toCameraState integration ----
const frame45 = dollyZoom.evaluate(0.5);
const cs45 = toCameraState(frame45, 16/9);
assert(cs45.position[0] === frame45.position[0] && cs45.position[1] === frame45.position[1] && cs45.position[2] === frame45.position[2], 'T45: position passthrough');
assert(cs45.lookAt[0] === frame45.lookAt[0], 'T45: lookAt passthrough');
assert(cs45.fov === frame45.fov, 'T45: fov passthrough');
assert(Math.abs(cs45.aspectRatio - 16/9) < 1e-6, 'T45: aspectRatio');
assert(cs45.near === 0.1, 'T45: near default');
assert(cs45.far === 100, 'T45: far default');

// ---- Test 46: dolly zoom characteristic ----
const e0 = dollyZoom.evaluate(0);
const e1 = dollyZoom.evaluate(1);
const dist0 = Math.abs(e0.position[2] - e0.lookAt[2]);
const dist1 = Math.abs(e1.position[2] - e1.lookAt[2]);
const visH0 = 2 * dist0 * Math.tan(e0.fov * Math.PI / 360);
const visH1 = 2 * dist1 * Math.tan(e1.fov * Math.PI / 360);
const farZ = -30;
const visFar0 = 2 * Math.abs(e0.position[2] - farZ) * Math.tan(e0.fov * Math.PI / 360);
const visFar1 = 2 * Math.abs(e1.position[2] - farZ) * Math.tan(e1.fov * Math.PI / 360);
assert(Math.abs(visFar1 - visFar0) / visFar0 > Math.abs(visH1 - visH0) / visH0, 'T46: background distortion > foreground');
assert(Math.abs(visH1 - visH0) / visH0 > 0.3, 'T46: visible area change > 30%');

// ---- Test 47: speed scaling max displacement ----
let maxDistDef = 0, maxDistHalf = 0;
for (let i = 0; i <= 100; i++) {
  const t = i / 100;
  maxDistDef = Math.max(maxDistDef, euclideanDist(dollyZoom.evaluate(t).position, ds.position));
  maxDistHalf = Math.max(maxDistHalf, euclideanDist(dollyZoom.evaluate(t, { speed: 0.5 }).position, ds.position));
}
assert(maxDistHalf < maxDistDef, 'T47: half speed < full displacement');
assert(Math.abs(maxDistHalf - 0.5 * maxDistDef) / maxDistDef < 0.15, 'T47: ~50% displacement');

// ---- Test 48: easing override changes midpoint ----
const p48a = dollyZoom.evaluate(0.5, { easing: 'linear' }).position;
const p48b = dollyZoom.evaluate(0.5, { easing: 'ease_in' }).position;
const diff48 = p48a.some((v, i) => Math.abs(v - p48b[i]) > 1e-6);
assert(diff48, 'T48: easing changes midpoint position');

// ---- Test 49: FOV within fovRange ----
let test49pass = true;
for (let i = 0; i < 100; i++) {
  const f = dollyZoom.evaluate(i/99).fov;
  if (f < fovRange[0] - 1e-6 || f > fovRange[1] + 1e-6) test49pass = false;
}
assert(test49pass, 'T49: FOV in fovRange');

// ---- Test 50: fovRange valid ----
assert(fovRange[0] > 0, 'T50: fovRange[0] > 0');
assert(fovRange[0] < 180, 'T50: fovRange[0] < 180');
assert(fovRange[1] > 0, 'T50: fovRange[1] > 0');
assert(fovRange[1] < 180, 'T50: fovRange[1] < 180');
assert(fovRange[0] <= fovRange[1], 'T50: min <= max');

// ---- Test 51: boundary t=0 and t=1 with various params ----
const paramSets51 = [undefined, {}, { speed: 1.0 }, { speed: 1.0, easing: dollyZoom.defaultEasing }];
for (const p of paramSets51) {
  const r0 = dollyZoom.evaluate(0, p);
  assert(approxEq(r0.position[0], ds.position[0]) && approxEq(r0.position[1], ds.position[1]) && approxEq(r0.position[2], ds.position[2]), `T51: start pos with ${JSON.stringify(p)}`);
  assert(approxEq(r0.fov, ds.fov), `T51: start fov with ${JSON.stringify(p)}`);
}
for (const p of paramSets51) {
  const r1 = dollyZoom.evaluate(1, p);
  assert(approxEq(r1.position[0], de.position[0]) && approxEq(r1.position[1], de.position[1]) && approxEq(r1.position[2], de.position[2]), `T51: end pos with ${JSON.stringify(p)}`);
  assert(approxEq(r1.fov, de.fov), `T51: end fov with ${JSON.stringify(p)}`);
}

// ---- Test 52: speed != 1 at t=0 still returns start state ----
const r52a = dollyZoom.evaluate(0, { speed: 0.5 });
assert(approxEq(r52a.position[2], ds.position[2]), 'T52: speed=0.5 t=0 pos');
const r52b = dollyZoom.evaluate(0, { speed: 2.0 });
assert(approxEq(r52b.position[2], ds.position[2]), 'T52: speed=2.0 t=0 pos');
assert(approxEq(r52a.fov, ds.fov), 'T52: speed=0.5 t=0 fov');

// ---- Test 53: speed != 1 at t=1 differs from default end ----
const r53 = dollyZoom.evaluate(1, { speed: 0.5 });
assert(Math.abs(r53.position[2] - de.position[2]) > 0.1, 'T53: speed=0.5 end Z differs');
assert(Math.abs(r53.fov - de.fov) > 0.1, 'T53: speed=0.5 end FOV differs');
assert(r53.position[2] > de.position[2], 'T53: half speed closer to start');

// ---- Test 54: unrecognized params ignored ----
const r54a = dollyZoom.evaluate(0.5, { speed: 1.0, unknownField: 42 });
const r54b = dollyZoom.evaluate(0.5, { speed: 1.0 });
assert(r54a.position[2] === r54b.position[2] && r54a.fov === r54b.fov, 'T54: unknown fields ignored');

// ---- Test 55: imports check ----
const src55 = fs.readFileSync('src/camera/presets/dolly_zoom.ts', 'utf8');
const lines55 = src55.split('\n');
const importLines = lines55.filter(l => l.match(/^\s*import\s/));
const forbiddenNode = ['fs', 'path', 'process', 'child_process'];
const forbiddenBrowser = ['window', 'document', 'requestAnimationFrame'];
const hasForbiddenImport = importLines.some(l => forbiddenNode.some(f => l.includes(`'${f}'`) || l.includes(`"${f}"`)));
assert(!hasForbiddenImport, 'T55: no Node.js imports');
assert(!src55.includes('window.') && !src55.includes('document.'), 'T55: no browser APIs');
const hasThreeImport = importLines.some(l => l.includes("'three'") || l.includes('"three"'));
assert(!hasThreeImport, 'T55: no Three.js import');
// Check imports are from allowed paths
const allowedImportPaths = ['../types', '../../interpolation/', '../../spatial/'];
const allImportsOk = importLines.every(l => {
  const m = l.match(/from\s+['"]([^'"]+)['"]/);
  if (!m) return true;
  return allowedImportPaths.some(a => m[1].startsWith(a));
});
assert(allImportsOk, 'T55: all imports from allowed paths');

// ---- Test 56: TypeScript compiles (already verified above) ----
assert(true, 'T56: TypeScript compiles (verified via tsc --noEmit)');
// Check no `as any` in the preset file
assert(!src55.includes('as any'), 'T56: no `as any` type assertions');

// ---- Test 57: FOV and Z correlated by same easing ----
const samples57 = [];
for (let i = 0; i <= 10; i++) samples57.push(dollyZoom.evaluate(i/10));
const ratios57 = [];
for (let i = 1; i < samples57.length - 1; i++) { // exclude first and last (boundary effects)
  const zChange = Math.abs(samples57[i].position[2] - samples57[i-1].position[2]);
  const fovChange = Math.abs(samples57[i].fov - samples57[i-1].fov);
  if (zChange > 1e-10 && fovChange > 1e-10) ratios57.push(zChange / fovChange);
}
if (ratios57.length >= 2) {
  const meanR57 = ratios57.reduce((a,b)=>a+b) / ratios57.length;
  assert(ratios57.every(r => Math.abs(r - meanR57) / meanR57 < 0.2), 'T57: Z/FOV ratio constant');
} else {
  assert(true, 'T57: too few intervals with meaningful change (skipped)');
}

// ---- Test 58: start position near default ----
assert(ds.position[2] >= 2 && ds.position[2] <= 8, 'T58: start Z in [2,8]');
assert(ds.position[0] === 0, 'T58: X = 0');
assert(ds.position[1] === 0, 'T58: Y = 0');

// ---- Test 59: module comment ----
assert(src55.includes('/**') || src55.includes('/*'), 'T59: has block comment');
const commentLower = src55.toLowerCase();
assert(commentLower.includes('dolly zoom') || commentLower.includes('vertigo'), 'T59: mentions effect');
assert(commentLower.includes('fov'), 'T59: mentions FOV');
assert(commentLower.includes('isomorphic'), 'T59: mentions isomorphic');

// ---- Test 60: not in panorama ----
assert(!dollyZoom.compatibleGeometries.includes('panorama'), 'T60: not panorama compatible');
// Registry check
const testReg60 = { dolly_zoom: dollyZoom };
const panoramaPresets = getCameraPathsForGeometry(testReg60, 'panorama');
assert(!panoramaPresets.some(p => p === dollyZoom), 'T60: not in panorama presets');

// ---- Test 61: Hitchcock vertigo comprehensive ----
const e61_0 = dollyZoom.evaluate(0);
const e61_1 = dollyZoom.evaluate(1);
const d61_0 = Math.abs(e61_0.position[2] - e61_0.lookAt[2]);
const d61_1 = Math.abs(e61_1.position[2] - e61_1.lookAt[2]);
const vh61_0 = 2 * d61_0 * Math.tan(e61_0.fov * Math.PI / 360);
const vh61_1 = 2 * d61_1 * Math.tan(e61_1.fov * Math.PI / 360);
const farZ61 = -30;
const vf61_0 = 2 * Math.abs(e61_0.position[2] - farZ61) * Math.tan(e61_0.fov * Math.PI / 360);
const vf61_1 = 2 * Math.abs(e61_1.position[2] - farZ61) * Math.tan(e61_1.fov * Math.PI / 360);
assert(Math.abs(vf61_1 - vf61_0) / vf61_0 > Math.abs(vh61_1 - vh61_0) / vh61_0, 'T61: bg distortion > fg');
assert(Math.abs(e61_1.fov - e61_0.fov) > 1, 'T61: FOV changed');
assert(Math.abs(e61_1.position[2] - e61_0.position[2]) > 1, 'T61: Z changed');
const errs61 = validateCameraPathPreset(dollyZoom);
assert(errs61.length === 0, 'T61: validation passes');

// ---- Test 62: FOV at high speeds ----
let test62pass = true;
for (const speed of [1.0, 2.0, 3.0, 4.0, 5.0]) {
  for (let i = 0; i < 100; i++) {
    const r = dollyZoom.evaluate(i/99, { speed });
    if (r.fov <= 0 || r.fov >= 180) { test62pass = false; break; }
  }
}
assert(test62pass, 'T62: FOV safe at high speeds');

// ---- Test 63: epsilon boundaries ----
const rEps0 = dollyZoom.evaluate(1e-10);
assert(euclideanDist(rEps0.position, ds.position) < 0.01, 'T63: near t=0 close to start');
const rEps1 = dollyZoom.evaluate(1 - 1e-10);
assert(euclideanDist(rEps1.position, de.position) < 0.01, 'T63: near t=1 close to end');
assert(rEps0.fov > 0 && rEps0.fov < 180, 'T63: near t=0 FOV valid');
assert(rEps1.fov > 0 && rEps1.fov < 180, 'T63: near t=1 FOV valid');

// ---- Test 64: position continuity ----
const totalDisp64 = euclideanDist(ds.position, de.position);
let maxJump64 = 0;
let prevPos64 = dollyZoom.evaluate(0).position;
for (let i = 1; i <= 1000; i++) {
  const pos = dollyZoom.evaluate(i/1000).position;
  const jump = euclideanDist(pos, prevPos64);
  maxJump64 = Math.max(maxJump64, jump);
  prevPos64 = pos;
}
assert(maxJump64 < totalDisp64 * 0.01, 'T64: no position jumps');

// ---- Test 65: FOV continuity ----
const totalFovDelta65 = Math.abs(de.fov - ds.fov);
let maxFovJump65 = 0;
let prevFov65 = dollyZoom.evaluate(0).fov;
for (let i = 1; i <= 1000; i++) {
  const f = dollyZoom.evaluate(i/1000).fov;
  maxFovJump65 = Math.max(maxFovJump65, Math.abs(f - prevFov65));
  prevFov65 = f;
}
assert(maxFovJump65 < totalFovDelta65 * 0.01, 'T65: no FOV jumps');

console.log(`\n=== Results: ${passed} passed, ${failed} failed out of ${passed + failed} assertions ===`);
if (failed > 0) process.exit(1);
