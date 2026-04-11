const { gentleFloat } = require('../dist/camera/presets/gentle_float.js');
const { validateCameraPathPreset } = require('../dist/camera/validate.js');
const { resolveCameraParams, toCameraState } = require('../dist/camera/types.js');
const { getCameraPath, isCameraPathName, getCameraPathsForGeometry } = require('../dist/camera/registry.js');

let pass = 0, fail = 0;
function check(label, cond) {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label); }
}

// T1: File exists and exports
check('T1 gentleFloat exists', typeof gentleFloat === 'object' && gentleFloat !== null);

// T2: named export
check('T2 named export', gentleFloat !== undefined);

// T6: all required fields
check('T6 name is string', typeof gentleFloat.name === 'string');
check('T6 description is string', typeof gentleFloat.description === 'string');
check('T6 evaluate is function', typeof gentleFloat.evaluate === 'function');
check('T6 defaultStartState', gentleFloat.defaultStartState && gentleFloat.defaultStartState.position && gentleFloat.defaultStartState.lookAt && typeof gentleFloat.defaultStartState.fov === 'number');
check('T6 defaultEndState', gentleFloat.defaultEndState && gentleFloat.defaultEndState.position && gentleFloat.defaultEndState.lookAt && typeof gentleFloat.defaultEndState.fov === 'number');
check('T6 defaultEasing is string', typeof gentleFloat.defaultEasing === 'string');
check('T6 compatibleGeometries is array', Array.isArray(gentleFloat.compatibleGeometries));
check('T6 oversizeRequirements', gentleFloat.oversizeRequirements && typeof gentleFloat.oversizeRequirements.maxDisplacementX === 'number');
check('T6 tags is array', Array.isArray(gentleFloat.tags));

// T7: name
check('T7 name=gentle_float', gentleFloat.name === 'gentle_float');

// T8: defaultEasing
check('T8 defaultEasing=linear', gentleFloat.defaultEasing === 'linear');

// T9: evaluate(0) boundary
const s0 = gentleFloat.evaluate(0);
check('T9 eval(0).pos[0]~0', Math.abs(s0.position[0]) < 1e-6);
check('T9 eval(0).pos[1]~0', Math.abs(s0.position[1]) < 1e-6);
check('T9 eval(0).pos[2]~5', Math.abs(s0.position[2] - 5) < 1e-6);
check('T9 eval(0).lookAt[0]~0', Math.abs(s0.lookAt[0]) < 1e-6);
check('T9 eval(0).lookAt[1]~0', Math.abs(s0.lookAt[1]) < 1e-6);
check('T9 eval(0).lookAt[2]~0', Math.abs(s0.lookAt[2]) < 1e-6);
check('T9 eval(0).fov~50', Math.abs(s0.fov - 50) < 1e-6);

// T10: evaluate(1) boundary
const s1 = gentleFloat.evaluate(1);
check('T10 eval(1).pos[0]~0', Math.abs(s1.position[0]) < 1e-6);
check('T10 eval(1).pos[1]~0', Math.abs(s1.position[1]) < 1e-6);
check('T10 eval(1).pos[2]~5', Math.abs(s1.position[2] - 5) < 1e-6);
check('T10 eval(1).lookAt[0]~0', Math.abs(s1.lookAt[0]) < 1e-6);
check('T10 eval(1).lookAt[1]~0', Math.abs(s1.lookAt[1]) < 1e-6);
check('T10 eval(1).lookAt[2]~0', Math.abs(s1.lookAt[2]) < 1e-6);

// T11: FOV always 50
let allFov50 = true;
for (let i = 0; i <= 1000; i++) { if (gentleFloat.evaluate(i/1000).fov !== 50) allFov50 = false; }
check('T11 all fov=50', allFov50);

// T12: t=0.5 all axes active
const mid = gentleFloat.evaluate(0.5);
check('T12 pos[0]!=0', mid.position[0] !== 0);
check('T12 pos[1]!=0', mid.position[1] !== 0);
check('T12 pos[2]!=5', mid.position[2] !== 5);

// T13: max displacement <= sqrt(0.29)
let maxDist = 0;
for (let i = 0; i <= 1000; i++) {
  const r = gentleFloat.evaluate(i/1000);
  const dx = r.position[0], dy = r.position[1], dz = r.position[2] - 5;
  const d = Math.sqrt(dx*dx + dy*dy + dz*dz);
  if (d > maxDist) maxDist = d;
}
check('T13 maxDist<=0.5385', maxDist <= Math.sqrt(0.29) + 1e-9);
check('T13 maxDist>0', maxDist > 0);

// T14: no identical positions in 1000 samples (excluding boundaries)
const positions = [];
for (let i = 1; i <= 1000; i++) {
  const r = gentleFloat.evaluate(i/1001);
  positions.push(r.position.join(','));
}
const uniqueSet = new Set(positions);
check('T14 all unique', uniqueSet.size === 1000);

// T15: envelope growth
let maxEarly = 0, maxMid = 0;
for (let i = 0; i <= 250; i++) {
  const r = gentleFloat.evaluate(i/1000);
  const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  if (d > maxEarly) maxEarly = d;
}
for (let i = 250; i <= 500; i++) {
  const r = gentleFloat.evaluate(i/1000);
  const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  if (d > maxMid) maxMid = d;
}
check('T15 envelope growth', maxEarly < maxMid);

// T16: speed=0.5 < speed=1.0
let maxHalf = 0, maxFull = 0;
for (let i = 0; i <= 100; i++) {
  const t = i/100;
  const rH = gentleFloat.evaluate(t, {speed: 0.5});
  const rF = gentleFloat.evaluate(t, {speed: 1.0});
  const dH = Math.sqrt(rH.position[0]**2 + rH.position[1]**2 + (rH.position[2]-5)**2);
  const dF = Math.sqrt(rF.position[0]**2 + rF.position[1]**2 + (rF.position[2]-5)**2);
  if (dH > maxHalf) maxHalf = dH;
  if (dF > maxFull) maxFull = dF;
}
check('T16 speed0.5<speed1.0', maxHalf < maxFull);

// T17: speed=2.0 > speed=1.0
let maxDouble = 0;
for (let i = 0; i <= 100; i++) {
  const r = gentleFloat.evaluate(i/100, {speed: 2.0});
  const d = Math.sqrt(r.position[0]**2 + r.position[1]**2 + (r.position[2]-5)**2);
  if (d > maxDouble) maxDouble = d;
}
check('T17 speed2.0>speed1.0', maxDouble > maxFull);

// T18: lookAt speed-independent
let lookAtMatch = true;
for (let i = 0; i <= 100; i++) {
  const t = i/100;
  const rH = gentleFloat.evaluate(t, {speed: 0.5});
  const rF = gentleFloat.evaluate(t, {speed: 1.0});
  for (let j = 0; j < 3; j++) {
    if (Math.abs(rH.lookAt[j] - rF.lookAt[j]) > 1e-15) lookAtMatch = false;
  }
}
check('T18 lookAt speed-independent', lookAtMatch);

// T19: near-zero speed
const nearZero = gentleFloat.evaluate(0.5, {speed: 0.0001});
const posDist = Math.sqrt(nearZero.position[0]**2 + nearZero.position[1]**2 + (nearZero.position[2]-5)**2);
const lookDist = Math.sqrt(nearZero.lookAt[0]**2 + nearZero.lookAt[1]**2 + nearZero.lookAt[2]**2);
check('T19 pos nearly static', posDist < 0.001);
check('T19 lookAt drifts', lookDist > 0.01);

// T20: easing override affects position
const easeIn025 = gentleFloat.evaluate(0.25, {easing: 'ease_in'});
const linear025 = gentleFloat.evaluate(0.25, {easing: 'linear'});
const posDiff = easeIn025.position[0] !== linear025.position[0] || easeIn025.position[1] !== linear025.position[1] || easeIn025.position[2] !== linear025.position[2];
check('T20 easing affects position', posDiff);

// T21: lookAt easing-independent
const lookAtSame = Math.abs(easeIn025.lookAt[0] - linear025.lookAt[0]) < 1e-15 &&
  Math.abs(easeIn025.lookAt[1] - linear025.lookAt[1]) < 1e-15 &&
  Math.abs(easeIn025.lookAt[2] - linear025.lookAt[2]) < 1e-15;
check('T21 lookAt easing-independent', lookAtSame);

// T23: determinism
const det = gentleFloat.evaluate(0.3);
let allSame = true;
for (let i = 0; i < 1000; i++) {
  const r = gentleFloat.evaluate(0.3);
  if (r.position[0] !== det.position[0] || r.position[1] !== det.position[1] || r.position[2] !== det.position[2]) allSame = false;
  if (r.lookAt[0] !== det.lookAt[0] || r.lookAt[1] !== det.lookAt[1] || r.lookAt[2] !== det.lookAt[2]) allSame = false;
  if (r.fov !== det.fov) allSame = false;
}
check('T23 determinism', allSame);

// T25: validation passes
const errors = validateCameraPathPreset(gentleFloat);
check('T25 validation passes', errors.length === 0);
if (errors.length > 0) console.log('  errors:', errors);

// T26: compatible geometries
const geos = gentleFloat.compatibleGeometries;
check('T26 geos length=8', geos.length === 8);
check('T26 all present', ['stage','tunnel','canyon','flyover','diorama','portal','panorama','close_up'].every(g => geos.includes(g)));

// T27: oversize requirements
const o = gentleFloat.oversizeRequirements;
check('T27 dX=0.3', o.maxDisplacementX === 0.3);
check('T27 dY=0.2', o.maxDisplacementY === 0.2);
check('T27 dZ=0.4', o.maxDisplacementZ === 0.4);
check('T27 fovRange', o.fovRange[0] === 50 && o.fovRange[1] === 50);
check('T27 oversizeFactor=1.05', o.recommendedOversizeFactor === 1.05);

// T28: tags
check('T28 tags', ['ambient','subtle','float','drift','gentle','universal'].every(t => gentleFloat.tags.includes(t)));

// T30/T31: defaultStartState / defaultEndState
check('T30 startState pos', JSON.stringify(gentleFloat.defaultStartState.position) === '[0,0,5]');
check('T30 startState lookAt', JSON.stringify(gentleFloat.defaultStartState.lookAt) === '[0,0,0]');
check('T30 startState fov', gentleFloat.defaultStartState.fov === 50);
check('T31 endState pos', JSON.stringify(gentleFloat.defaultEndState.position) === '[0,0,5]');
check('T31 endState lookAt', JSON.stringify(gentleFloat.defaultEndState.lookAt) === '[0,0,0]');
check('T31 endState fov', gentleFloat.defaultEndState.fov === 50);

// T32: position amplitudes
let maxDx = 0, maxDy = 0, maxDz = 0;
for (let i = 0; i <= 1000; i++) {
  const r = gentleFloat.evaluate(i/1000);
  maxDx = Math.max(maxDx, Math.abs(r.position[0]));
  maxDy = Math.max(maxDy, Math.abs(r.position[1]));
  maxDz = Math.max(maxDz, Math.abs(r.position[2] - 5));
}
check('T32 ampX<=0.3,>0.2', maxDx <= 0.3 && maxDx > 0.2);
check('T32 ampY<=0.2,>0.13', maxDy <= 0.2 && maxDy > 0.13);
check('T32 ampZ<=0.4,>0.27', maxDz <= 0.4 && maxDz > 0.27);

// T33: lookAt amplitudes
let maxLx = 0, maxLy = 0, maxLz = 0;
for (let i = 0; i <= 1000; i++) {
  const r = gentleFloat.evaluate(i/1000);
  maxLx = Math.max(maxLx, Math.abs(r.lookAt[0]));
  maxLy = Math.max(maxLy, Math.abs(r.lookAt[1]));
  maxLz = Math.max(maxLz, Math.abs(r.lookAt[2]));
}
check('T33 lookAt ampX<=0.15,>0.1', maxLx <= 0.15 && maxLx > 0.1);
check('T33 lookAt ampY<=0.1,>0.06', maxLy <= 0.1 && maxLy > 0.06);
check('T33 lookAt ampZ<=0.2,>0.13', maxLz <= 0.2 && maxLz > 0.13);

// T36: speed scales linearly
const pos1 = gentleFloat.evaluate(0.5, {speed: 1.0});
const pos2 = gentleFloat.evaluate(0.5, {speed: 2.0});
const dx1 = pos1.position[0], dx2 = pos2.position[0];
check('T36 linear scale', Math.abs((dx2) / (dx1) - 2.0) < 1e-6);

// T37: fresh objects
const a = gentleFloat.evaluate(0.5);
const b = gentleFloat.evaluate(0.5);
check('T37 different refs', a !== b && a.position !== b.position && a.lookAt !== b.lookAt);
a.position[0] = 999;
check('T37 no mutation leak', b.position[0] !== 999);

// T39: continuity
let maxStep = 0, maxLookStep = 0;
for (let i = 0; i < 1001; i++) {
  const r1 = gentleFloat.evaluate(i/1001);
  const r2 = gentleFloat.evaluate((i+1)/1001);
  const d = Math.sqrt((r2.position[0]-r1.position[0])**2 + (r2.position[1]-r1.position[1])**2 + (r2.position[2]-r1.position[2])**2);
  const dl = Math.sqrt((r2.lookAt[0]-r1.lookAt[0])**2 + (r2.lookAt[1]-r1.lookAt[1])**2 + (r2.lookAt[2]-r1.lookAt[2])**2);
  if (d > maxStep) maxStep = d;
  if (dl > maxLookStep) maxLookStep = dl;
}
check('T39 continuity pos', maxStep < 0.01);
check('T39 continuity lookAt', maxLookStep < 0.01);

// T40: all finite
let allFinite = true;
for (let i = 0; i <= 100; i++) {
  const r = gentleFloat.evaluate(i/100);
  if (!Number.isFinite(r.position[0]) || !Number.isFinite(r.position[1]) || !Number.isFinite(r.position[2])) allFinite = false;
  if (!Number.isFinite(r.lookAt[0]) || !Number.isFinite(r.lookAt[1]) || !Number.isFinite(r.lookAt[2])) allFinite = false;
  if (!Number.isFinite(r.fov)) allFinite = false;
}
check('T40 all finite', allFinite);

// T43: speed=0 throws
let threw43 = false;
try { gentleFloat.evaluate(0.5, {speed: 0}); } catch(e) { threw43 = e.message.includes('speed') && e.message.includes('0'); }
check('T43 speed=0 throws', threw43);

// T44: speed=-1 throws
let threw44 = false;
try { gentleFloat.evaluate(0.5, {speed: -1}); } catch(e) { threw44 = true; }
check('T44 speed=-1 throws', threw44);

// T45: invalid easing throws
let threw45 = false;
try { gentleFloat.evaluate(0.5, {easing: 'nonexistent'}); } catch(e) { threw45 = e.message.includes('nonexistent'); }
check('T45 invalid easing throws', threw45);

// T54: ease_in slower at start
const easeIn015 = gentleFloat.evaluate(0.15, {easing: 'ease_in'});
const linear015 = gentleFloat.evaluate(0.15, {easing: 'linear'});
const dEaseIn = Math.sqrt(easeIn015.position[0]**2 + easeIn015.position[1]**2 + (easeIn015.position[2]-5)**2);
const dLinear = Math.sqrt(linear015.position[0]**2 + linear015.position[1]**2 + (linear015.position[2]-5)**2);
check('T54 ease_in slower at t=0.15', dEaseIn < dLinear);

// T55: ease_out faster at start
const easeOut015 = gentleFloat.evaluate(0.15, {easing: 'ease_out'});
const dEaseOut = Math.sqrt(easeOut015.position[0]**2 + easeOut015.position[1]**2 + (easeOut015.position[2]-5)**2);
check('T55 ease_out faster at t=0.15', dEaseOut > dLinear);

// T56: lookAt at t=0.5 all non-zero
check('T56 lookAt[0]!=0', mid.lookAt[0] !== 0);
check('T56 lookAt[1]!=0', mid.lookAt[1] !== 0);
check('T56 lookAt[2]!=0', mid.lookAt[2] !== 0);

// T68: registry integration
const registry = { gentle_float: gentleFloat };
check('T68 isCameraPathName', isCameraPathName(registry, 'gentle_float'));
check('T68 getCameraPath', getCameraPath(registry, 'gentle_float').name === 'gentle_float');

// T69: getCameraPathsForGeometry
for (const g of ['stage','tunnel','canyon','flyover','diorama','portal','panorama','close_up']) {
  const paths = getCameraPathsForGeometry(registry, g);
  check('T69 ' + g, paths.some(p => p.name === 'gentle_float'));
}

// T70: toCameraState
const cs = toCameraState(mid, 16/9);
check('T70 aspectRatio', cs.aspectRatio === 16/9);
check('T70 near', cs.near === 0.1);
check('T70 far', cs.far === 100);
check('T70 fov', cs.fov === 50);

// T71: resolveCameraParams
const rp = resolveCameraParams(undefined, 'linear');
check('T71 speed=1', rp.speed === 1.0);
check('T71 easing(0.5)=0.5', rp.easing(0.5) === 0.5);

// T38: incommensurate frequencies
const p25 = gentleFloat.evaluate(0.25);
const p75 = gentleFloat.evaluate(0.75);
const mirror = p25.position[0] === -p75.position[0] && p25.position[1] === -p75.position[1];
check('T38 not mirror', !mirror);

// T90: different frequency sets
const r03 = gentleFloat.evaluate(0.3);
const dx03 = r03.position[0];
const lx03 = r03.lookAt[0];
const dy03 = r03.position[1];
const ly03 = r03.lookAt[1];
check('T90 different ratios', Math.abs(dx03/lx03 - dy03/ly03) > 1e-6);

console.log('\n=== RESULTS ===');
console.log('PASS:', pass, 'FAIL:', fail, 'TOTAL:', pass+fail);
