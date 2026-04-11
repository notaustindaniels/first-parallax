import { EnvironmentTransition } from './dist/scenes/transitions/environment-transition.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS: ' + msg); }
  else { failed++; console.log('  FAIL: ' + msg); }
}

function assertApprox(a, b, tol, msg) {
  assert(Math.abs(a - b) <= tol, msg + ' (got ' + a + ', expected ~' + b + ', tol=' + tol + ')');
}

// === Test: fogFrom.near >= fogFrom.far ===
console.log('\n--- fogFrom.near >= fogFrom.far ---');
const t43 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 60, far: 20 },
  fogTo: { color: '#0a0a0f', near: 3, far: 10 },
});
const r43 = t43.evaluate(0);
assert(r43.fogNear === 60, 'fogNear=60 when near > far');
assert(r43.fogFar === 20, 'fogFar=20 when near > far');

// === Test: fogTo with negative near/far ===
console.log('\n--- Negative fog distances ---');
const t44 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 10, far: 40 },
  fogTo: { color: '#000000', near: -5, far: -1 },
});
const r44 = t44.evaluate(1);
assert(r44.fogNear === -5, 'fogNear=-5 accepted');
assert(r44.fogFar === -1, 'fogFar=-1 accepted');

// === Test: Identical fogFrom and fogTo ===
console.log('\n--- Identical fog ===');
const t45 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#336699', near: 10, far: 40 },
  fogTo: { color: '#336699', near: 10, far: 40 },
});
for (const t of [0, 0.5, 1]) {
  const r = t45.evaluate(t);
  assert(r.fogColor === '#336699', 'identical fog: color at t=' + t);
  assert(r.fogNear === 10, 'identical fog: near at t=' + t);
  assert(r.fogFar === 40, 'identical fog: far at t=' + t);
}

// === Test: Very short duration ===
console.log('\n--- Very short duration ---');
const t46 = new EnvironmentTransition({
  type: 'environment_morph', duration: 0.01,
  fogFrom: { color: '#FF0000', near: 10, far: 40 },
  fogTo: { color: '#0000FF', near: 5, far: 20 },
});
const r46_0 = t46.evaluate(0);
const r46_5 = t46.evaluate(0.5);
const r46_1 = t46.evaluate(1);
assert(!isNaN(r46_0.fogNear), 'short duration: no NaN at t=0');
assert(!isNaN(r46_5.fogNear), 'short duration: no NaN at t=0.5');
assert(!isNaN(r46_1.fogNear), 'short duration: no NaN at t=1');
assert(r46_0.fogNear === 10, 'short duration: fogNear at t=0');
assert(r46_1.fogNear === 5, 'short duration: fogNear at t=1');

// === Test: Very long duration ===
console.log('\n--- Very long duration ---');
const t47 = new EnvironmentTransition({
  type: 'descent', duration: 300,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
const r47 = t47.evaluate(0.5);
assert(isFinite(r47.fogNear), 'long duration: fogNear is finite');
assert(isFinite(r47.fogFar), 'long duration: fogFar is finite');

// === Test: Black to white fog ===
console.log('\n--- Black to white fog ---');
const t48 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#000000', near: 5, far: 30 },
  fogTo: { color: '#FFFFFF', near: 5, far: 30 },
});
const r48_0 = t48.evaluate(0);
assert(r48_0.fogColor === '#000000', 'black at t=0');
const r48_1 = t48.evaluate(1);
assert(r48_1.fogColor === '#ffffff', 'white at t=1');
const r48_5 = t48.evaluate(0.5);
const parseHex = (h) => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
const [r5,g5,b5] = parseHex(r48_5.fogColor);
assertApprox(r5, 128, 10, 'black-white midpoint R');
assertApprox(g5, 128, 10, 'black-white midpoint G');
assertApprox(b5, 128, 10, 'black-white midpoint B');

// === Test: environment_morph without shaft ===
console.log('\n--- Morph without shaft ---');
const t49 = new EnvironmentTransition({
  type: 'environment_morph', duration: 3,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#003366', near: 5, far: 30 },
});
assert(t49.shaftGeometry === undefined, 'morph: no shaft');
const r49 = t49.evaluate(0.5);
assert(isFinite(r49.fogNear), 'morph: fogNear valid without shaft');

// === Test: ambientLightFrom without ambientLightTo ===
console.log('\n--- ambientLightFrom without ambientLightTo ---');
const t50 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  ambientLightFrom: '#FFFFFF',
});
const r50_0 = t50.evaluate(0);
const r50_1 = t50.evaluate(1);
assert(/^#[0-9a-fA-F]{6}$/.test(r50_0.ambientLight), 'ambientFrom only: valid hex at t=0');
assert(/^#[0-9a-fA-F]{6}$/.test(r50_1.ambientLight), 'ambientFrom only: valid hex at t=1');

// === Test: Multiple instances don't interfere ===
console.log('\n--- Multiple instances ---');
const i1 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#FF0000', near: 10, far: 40 },
  fogTo: { color: '#0000FF', near: 5, far: 20 },
});
const i2 = new EnvironmentTransition({
  type: 'ascent', duration: 4,
  fogFrom: { color: '#000000', near: 5, far: 20 },
  fogTo: { color: '#FFFFFF', near: 20, far: 60 },
});
const ri1 = i1.evaluate(0.5);
const ri2 = i2.evaluate(0.5);
const [ri1r] = parseHex(ri1.fogColor);
assert(ri1r > 0, 'instance1 has red at t=0.5');
const [ri2r, ri2g, ri2b] = parseHex(ri2.fogColor);
assertApprox(ri2r, ri2g, 1, 'instance2 has equal R/G at midpoint (gray)');
// Re-check instance1 not affected
const ri1b = i1.evaluate(0.5);
assert(ri1.fogColor === ri1b.fogColor, 'instance1 unchanged after instance2');

// === Test: Exact boundary values ===
console.log('\n--- Exact boundary values ---');
const t69 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#112233', near: 5, far: 30 },
  fogTo: { color: '#AABBCC', near: 15, far: 50 },
});
const r69_0 = t69.evaluate(0);
assert(r69_0.fogNear === 5, 'exact boundary: fogNear at t=0 === 5');
assert(r69_0.fogFar === 30, 'exact boundary: fogFar at t=0 === 30');
const r69_1 = t69.evaluate(1);
assert(r69_1.fogNear === 15, 'exact boundary: fogNear at t=1 === 15');
assert(r69_1.fogFar === 50, 'exact boundary: fogFar at t=1 === 50');

// === Test: fogNear <= fogFar during interpolation ===
console.log('\n--- fogNear <= fogFar ---');
const t79 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#000000', near: 10, far: 40 },
  fogTo: { color: '#FFFFFF', near: 5, far: 25 },
});
let nfOk = true;
for (let i = 0; i <= 20; i++) {
  const t = i / 20;
  const r = t79.evaluate(t);
  if (r.fogNear > r.fogFar + 0.001) {
    nfOk = false;
    console.log('  fogNear > fogFar at t=' + t);
  }
}
assert(nfOk, 'fogNear <= fogFar at all sampled t');

// === Test: Ambient light no color popping ===
console.log('\n--- Ambient light smooth (no popping) ---');
const t18 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  ambientLightFrom: '#FFFFFF',
  ambientLightTo: '#0a0a14',
});
let smooth = true;
let prevRGB = null;
for (let i = 0; i <= 20; i++) {
  const t = i / 20;
  const r = t18.evaluate(t);
  const rgb = parseHex(r.ambientLight);
  if (prevRGB) {
    for (let c = 0; c < 3; c++) {
      if (Math.abs(rgb[c] - prevRGB[c]) > 30) {
        smooth = false;
        console.log('  Color jump at t=' + t + ', channel=' + c + ', delta=' + Math.abs(rgb[c] - prevRGB[c]));
      }
    }
  }
  prevRGB = rgb;
}
assert(smooth, 'No ambient light color popping (delta <= 30 between adjacent samples)');

// === Test: Symmetry descent/ascent ===
console.log('\n--- Descent/ascent symmetry ---');
const desc = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
const asc = new EnvironmentTransition({
  type: 'ascent', duration: 4,
  fogFrom: { color: '#0a0a0f', near: 3, far: 20 },
  fogTo: { color: '#87CEEB', near: 20, far: 60 },
});
const rd3 = desc.evaluate(0.3);
const ra7 = asc.evaluate(0.7);
assertApprox(rd3.fogNear, ra7.fogNear, 0.5, 'descent(0.3).fogNear ~ ascent(0.7).fogNear');
assertApprox(rd3.fogFar, ra7.fogFar, 1.0, 'descent(0.3).fogFar ~ ascent(0.7).fogFar');

// === Test: Lowercase/uppercase hex ===
console.log('\n--- Hex case handling ---');
const tCase = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#aabbcc', near: 10, far: 30 },
  fogTo: { color: '#DDEEFF', near: 10, far: 30 },
});
const rCase0 = tCase.evaluate(0);
const rCase1 = tCase.evaluate(1);
assert(rCase0.fogColor.toLowerCase() === '#aabbcc', 'lowercase input preserved at t=0');
assert(rCase1.fogColor.toLowerCase() === '#ddeeff', 'uppercase input converted correctly at t=1');

// === Test: Consistent hex format ===
console.log('\n--- Consistent hex format ---');
let formatOk = true;
for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
  const r = tCase.evaluate(t);
  if (!/^#[0-9a-fA-F]{6}$/.test(r.fogColor)) formatOk = false;
  if (!/^#[0-9a-fA-F]{6}$/.test(r.ambientLight)) formatOk = false;
}
assert(formatOk, 'All output hex matches #RRGGBB format');

// === Test: fog overshoot (range check) ===
console.log('\n--- Fog no overshoot ---');
const t71 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#000000', near: 5, far: 30 },
  fogTo: { color: '#FFFFFF', near: 20, far: 60 },
});
let noOvershoot = true;
for (let i = 0; i <= 100; i++) {
  const t = i / 100;
  const r = t71.evaluate(t);
  if (r.fogNear < 5 - 0.001 || r.fogNear > 20 + 0.001) noOvershoot = false;
  if (r.fogFar < 30 - 0.001 || r.fogFar > 60 + 0.001) noOvershoot = false;
}
assert(noOvershoot, 'No fog overshoot in [from, to] range');

console.log('\n=== RESULTS: ' + passed + ' passed, ' + failed + ' failed ===');
process.exit(failed > 0 ? 1 : 0);
