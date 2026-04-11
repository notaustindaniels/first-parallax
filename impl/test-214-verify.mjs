import { EnvironmentTransition } from './dist/scenes/transitions/environment-transition.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

function assertApprox(a, b, tol, msg) {
  assert(Math.abs(a - b) <= tol, `${msg} (got ${a}, expected ~${b}, tol=${tol})`);
}

// === Test 1: Basic construction ===
console.log('\n--- Test 1: Basic construction ---');
const t1 = new EnvironmentTransition({
  type: 'descent',
  duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
assert(t1 instanceof EnvironmentTransition, 'EnvironmentTransition constructed');
assert(t1.type === 'descent', 'type is descent');
assert(t1.duration === 4, 'duration is 4');

// === Test 2: evaluate(0) returns fogFrom ===
console.log('\n--- Test 2: evaluate(0) returns fogFrom ---');
const r0 = t1.evaluate(0);
assert(r0.fogColor.toLowerCase() === '#87ceeb', 'fogColor at t=0 matches fogFrom');
assert(r0.fogNear === 20, 'fogNear at t=0 === 20');
assert(r0.fogFar === 60, 'fogFar at t=0 === 60');
assert(r0.outgoingSceneOpacity === 1, 'outgoing opacity at t=0 === 1');
assert(r0.incomingSceneOpacity === 0, 'incoming opacity at t=0 === 0');

// === Test 3: evaluate(1) returns fogTo ===
console.log('\n--- Test 3: evaluate(1) returns fogTo ---');
const r1 = t1.evaluate(1);
assert(r1.fogColor.toLowerCase() === '#0a0a0f', 'fogColor at t=1 matches fogTo');
assert(r1.fogNear === 3, 'fogNear at t=1 === 3');
assert(r1.fogFar === 20, 'fogFar at t=1 === 20');
assert(r1.outgoingSceneOpacity === 0, 'outgoing opacity at t=1 === 0');
assert(r1.incomingSceneOpacity === 1, 'incoming opacity at t=1 === 1');

// === Test 4: evaluate(0.5) midpoint ===
console.log('\n--- Test 4: evaluate(0.5) midpoint ---');
const t4 = new EnvironmentTransition({
  type: 'descent',
  duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 0, far: 20 },
});
const r5 = t4.evaluate(0.5);
assertApprox(r5.fogNear, 10, 0.5, 'fogNear at t=0.5 ~10');
assertApprox(r5.fogFar, 40, 2.0, 'fogFar at t=0.5 ~40');
assertApprox(r5.outgoingSceneOpacity + r5.incomingSceneOpacity, 1.0, 0.001, 'opacities sum to 1');

// === Test 5: Color interpolation red->blue ===
console.log('\n--- Test 5: Color interpolation ---');
const t5 = new EnvironmentTransition({
  type: 'descent',
  duration: 4,
  fogFrom: { color: '#FF0000', near: 10, far: 40 },
  fogTo: { color: '#0000FF', near: 10, far: 40 },
});
const r5_0 = t5.evaluate(0);
const r5_1 = t5.evaluate(1);
const r5_5 = t5.evaluate(0.5);
assert(/^#[0-9a-fA-F]{6}$/.test(r5_5.fogColor), 'fogColor at t=0.5 is valid hex');
// Parse RGB
const parseHex = (h) => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
const [r0r, r0g, r0b] = parseHex(r5_0.fogColor);
assert(r0r === 255 && r0b === 0, 'fogColor at t=0: red=255, blue=0');
const [r1r, r1g, r1b] = parseHex(r5_1.fogColor);
assert(r1r === 0 && r1b === 255, 'fogColor at t=1: red=0, blue=255');
const [r5r, r5g, r5b] = parseHex(r5_5.fogColor);
assertApprox(r5r, 128, 10, 'fogColor at t=0.5: red ~128');
assertApprox(r5b, 128, 10, 'fogColor at t=0.5: blue ~128');

// === Test 6: Ambient light interpolation ===
console.log('\n--- Test 6: Ambient light interpolation ---');
const t6 = new EnvironmentTransition({
  type: 'descent',
  duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  ambientLightFrom: '#FFFFFF',
  ambientLightTo: '#1a1a2e',
});
const r6_0 = t6.evaluate(0);
const r6_1 = t6.evaluate(1);
assert(r6_0.ambientLight.toLowerCase() === '#ffffff', 'ambientLight at t=0 matches from');
assert(r6_1.ambientLight.toLowerCase() === '#1a1a2e', 'ambientLight at t=1 matches to');
const r6_5 = t6.evaluate(0.5);
assert(/^#[0-9a-fA-F]{6}$/.test(r6_5.ambientLight), 'ambientLight at t=0.5 is valid hex');

// === Test 7: Default ambient light ===
console.log('\n--- Test 7: Default ambient light ---');
const t7 = new EnvironmentTransition({
  type: 'descent',
  duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
const r7 = t7.evaluate(0.5);
assert(/^#[0-9a-fA-F]{6}$/.test(r7.ambientLight), 'default ambientLight is valid hex');

// === Test 8: Ascent type ===
console.log('\n--- Test 8: Ascent type ---');
const t8 = new EnvironmentTransition({
  type: 'ascent',
  duration: 4,
  fogFrom: { color: '#0a0a0f', near: 3, far: 20 },
  fogTo: { color: '#87CEEB', near: 20, far: 60 },
});
assert(t8.type === 'ascent', 'type is ascent');
const r8_0 = t8.evaluate(0);
const r8_1 = t8.evaluate(1);
assert(r8_0.fogColor.toLowerCase() === '#0a0a0f', 'ascent fogColor at t=0 is dark');
assert(r8_1.fogColor.toLowerCase() === '#87ceeb', 'ascent fogColor at t=1 is light');

// === Test 9: Environment morph type ===
console.log('\n--- Test 9: Environment morph ---');
const t9 = new EnvironmentTransition({
  type: 'environment_morph',
  duration: 3,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#003366', near: 5, far: 30 },
});
assert(t9.type === 'environment_morph', 'type is environment_morph');
const r9 = t9.evaluate(0.5);
assert(r9.outgoingSceneOpacity > 0 && r9.outgoingSceneOpacity < 1, 'morph: outgoing between 0-1 at t=0.5');
assert(r9.incomingSceneOpacity > 0 && r9.incomingSceneOpacity < 1, 'morph: incoming between 0-1 at t=0.5');

// === Test 10: Negative duration throws ===
console.log('\n--- Test 10: Invalid config validation ---');
try {
  new EnvironmentTransition({ type: 'descent', duration: -2, fogFrom: { color: '#000000', near: 5, far: 30 }, fogTo: { color: '#ffffff', near: 5, far: 30 } });
  assert(false, 'Should throw for negative duration');
} catch (e) {
  assert(e.message.includes('duration'), 'Throws for negative duration with mention of duration');
}

try {
  new EnvironmentTransition({ type: 'descent', duration: 0, fogFrom: { color: '#000000', near: 5, far: 30 }, fogTo: { color: '#ffffff', near: 5, far: 30 } });
  assert(false, 'Should throw for zero duration');
} catch (e) {
  assert(e.message.includes('duration'), 'Throws for zero duration');
}

try {
  new EnvironmentTransition({ type: 'teleport', duration: 4, fogFrom: { color: '#000000', near: 5, far: 30 }, fogTo: { color: '#ffffff', near: 5, far: 30 } });
  assert(false, 'Should throw for invalid type');
} catch (e) {
  assert(e.message.includes('teleport'), 'Throws for invalid type with type name');
}

try {
  new EnvironmentTransition({ type: 'descent', duration: 4, fogFrom: { color: 'not-a-color', near: 5, far: 30 }, fogTo: { color: '#ffffff', near: 5, far: 30 } });
  assert(false, 'Should throw for invalid hex color');
} catch (e) {
  assert(e.message.includes('not-a-color'), 'Throws for invalid hex color');
}

// === Test 11: Clamping t ===
console.log('\n--- Test 11: Clamping t ---');
const tc = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
const rNeg = tc.evaluate(-0.1);
const rBig = tc.evaluate(1.5);
assert(rNeg.fogNear === 20, 'evaluate(-0.1) clamps to t=0');
assert(rBig.fogNear === 3, 'evaluate(1.5) clamps to t=1');
const rNaN = tc.evaluate(NaN);
assert(!isNaN(rNaN.fogNear), 'evaluate(NaN) does not return NaN');
const rInf = tc.evaluate(Infinity);
assert(rInf.fogNear === 3, 'evaluate(Infinity) clamps to t=1');

// === Test 12: Pure function ===
console.log('\n--- Test 12: Pure function ---');
const res1 = tc.evaluate(0.3);
tc.evaluate(0.7); // interleave
const res2 = tc.evaluate(0.3);
assert(JSON.stringify(res1) === JSON.stringify(res2), 'evaluate is pure: same t = same result');

// === Test 13: Monotonicity ===
console.log('\n--- Test 13: Monotonicity ---');
const tm = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#ffffff', near: 20, far: 60 },
  fogTo: { color: '#000000', near: 2, far: 15 },
});
let prevNear = 21, prevFar = 61, prevOut = 1.1, prevIn = -0.1;
let mono = true;
for (let i = 0; i <= 10; i++) {
  const t = i / 10;
  const r = tm.evaluate(t);
  if (r.fogNear > prevNear + 0.001) { mono = false; console.log(`  fogNear non-monotonic at t=${t}`); }
  if (r.fogFar > prevFar + 0.001) { mono = false; console.log(`  fogFar non-monotonic at t=${t}`); }
  if (r.outgoingSceneOpacity > prevOut + 0.001) { mono = false; console.log(`  outgoing non-monotonic at t=${t}`); }
  if (r.incomingSceneOpacity < prevIn - 0.001) { mono = false; console.log(`  incoming non-monotonic at t=${t}`); }
  prevNear = r.fogNear; prevFar = r.fogFar; prevOut = r.outgoingSceneOpacity; prevIn = r.incomingSceneOpacity;
}
assert(mono, 'All values monotonic from t=0 to t=1');

// === Test 14: Opacity range ===
console.log('\n--- Test 14: Opacity [0,1] range ---');
let opOk = true;
for (const type of ['descent', 'ascent', 'environment_morph']) {
  const tt = new EnvironmentTransition({
    type, duration: 4,
    fogFrom: { color: '#87CEEB', near: 20, far: 60 },
    fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  });
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const r = tt.evaluate(t);
    if (r.outgoingSceneOpacity < 0 || r.outgoingSceneOpacity > 1) opOk = false;
    if (r.incomingSceneOpacity < 0 || r.incomingSceneOpacity > 1) opOk = false;
  }
}
assert(opOk, 'All opacities in [0,1] across all types');

// === Test 15: shaftGeometry and cameraPath ===
console.log('\n--- Test 15: Config properties ---');
const t15 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  shaftGeometry: 'vertical_shaft',
  cameraPath: 'spiral_descent',
});
assert(t15.shaftGeometry === 'vertical_shaft', 'shaftGeometry accessible');
assert(t15.cameraPath === 'spiral_descent', 'cameraPath accessible');

// === Test 16: 3-digit hex rejected ===
console.log('\n--- Test 16: 3-digit hex rejected ---');
try {
  new EnvironmentTransition({
    type: 'descent', duration: 4,
    fogFrom: { color: '#ABC', near: 10, far: 30 },
    fogTo: { color: '#000000', near: 5, far: 20 },
  });
  assert(false, 'Should throw for 3-digit hex');
} catch (e) {
  assert(e.message.includes('#ABC') || e.message.includes('3-digit'), 'Throws for 3-digit hex');
}

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
