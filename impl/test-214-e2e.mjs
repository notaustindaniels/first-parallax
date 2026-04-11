// End-to-end and integration tests for OBJ-214
import { EnvironmentTransition } from './dist/scenes/transitions/environment-transition.js';
import { TransitionSchema, ManifestSchema } from './dist/manifest/schema.js';
import { SceneSequencer } from './dist/scenes/scene-sequencer.js';
// Trigger geometry registration
import './dist/scenes/geometries/stage.js';
import './dist/scenes/geometries/vertical_shaft.js';
import './dist/scenes/geometries/cavern.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS: ' + msg); }
  else { failed++; console.log('  FAIL: ' + msg); }
}

// === Test 33: FogConfig type compatibility ===
console.log('\n--- Test 33: FogConfig type compatibility ---');
const fogConfig = { color: '#87CEEB', near: 20, far: 60 };
const t33 = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: fogConfig,
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
const r33 = t33.evaluate(0);
assert(r33.fogColor.toLowerCase() === '#87ceeb', 'FogConfig used as fogFrom');

// === Test 36: Frame overlap window model ===
console.log('\n--- Test 36: Frame overlap window model ---');
const t36 = new EnvironmentTransition({ type: 'descent', duration: 4, fogFrom: { color: '#87CEEB', near: 20, far: 60 }, fogTo: { color: '#0a0a0f', near: 3, far: 20 } });
// 4 seconds at 30fps = 120 frames
const r36_0 = t36.evaluate(0 / 120);
const r36_60 = t36.evaluate(60 / 120);
const r36_119 = t36.evaluate(119 / 120);
assert(r36_0.fogNear === 20, 'frame 0: fogNear = 20');
assert(r36_60.fogNear > 3 && r36_60.fogNear < 20, 'frame 60: fogNear between endpoints');
assert(r36_119.fogNear > 2.5 && r36_119.fogNear < 4, 'frame 119: fogNear near end value');

// === Test 55: Determinism across instances ===
console.log('\n--- Test 55: Determinism ---');
const cfg = { type: 'descent', duration: 4, fogFrom: { color: '#87CEEB', near: 20, far: 60 }, fogTo: { color: '#0a0a0f', near: 3, far: 20 } };
const inst1 = new EnvironmentTransition(cfg);
const inst2 = new EnvironmentTransition(cfg);
for (const t of [0, 0.25, 0.5, 0.75, 1.0]) {
  const r1 = inst1.evaluate(t);
  const r2 = inst2.evaluate(t);
  assert(JSON.stringify(r1) === JSON.stringify(r2), 'deterministic at t=' + t);
}

// === Test 56: Virtualized clock model ===
console.log('\n--- Test 56: Virtualized clock ---');
const t56 = new EnvironmentTransition({ type: 'descent', duration: 4, fogFrom: { color: '#87CEEB', near: 20, far: 60 }, fogTo: { color: '#0a0a0f', near: 3, far: 20 } });
let noNaN = true;
for (let frame = 0; frame < 120; frame++) {
  const t = frame / 120;
  const r = t56.evaluate(t);
  if (isNaN(r.fogNear) || !isFinite(r.fogNear)) noNaN = false;
  if (isNaN(r.fogFar) || !isFinite(r.fogFar)) noNaN = false;
}
assert(noNaN, 'No NaN/Infinity in 120 frame sweep');

// === Test 57: Manifest-parsed data ===
console.log('\n--- Test 57: Manifest-parsed construction ---');
const transSpec = { type: 'descent', duration: 4, fogFrom: { color: '#87CEEB', near: 20, far: 60 }, fogTo: { color: '#0a0a0f', near: 3, far: 20 }, shaftGeometry: 'vertical_shaft', cameraPath: 'spiral_descent' };
const parsed = TransitionSchema.safeParse(transSpec);
assert(parsed.success, 'TransitionSchema parses spec');
if (parsed.success) {
  const envConfig = {
    type: parsed.data.type,
    duration: parsed.data.duration,
    fogFrom: parsed.data.fogFrom || { color: '#87CEEB', near: 20, far: 60 },
    fogTo: parsed.data.fogTo || { color: '#0a0a0f', near: 3, far: 20 },
    shaftGeometry: parsed.data.shaftGeometry,
    cameraPath: parsed.data.cameraPath,
  };
  const inst = new EnvironmentTransition(envConfig);
  const r = inst.evaluate(0.5);
  assert(isFinite(r.fogNear), 'Constructed from parsed data');
}

// === Test 75: End-to-end manifest -> EnvironmentTransition -> frames ===
console.log('\n--- Test 75: E2E manifest to frames ---');
const manifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    {
      id: 'above',
      duration: 12,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      transition_out: { type: 'descent', duration: 4, fogFrom: { color: '#87CEEB', near: 20, far: 60 }, fogTo: { color: '#0a0a0f', near: 3, far: 20 } },
      planes: { backdrop: { src: './bg.png' } },
    },
    {
      id: 'shaft',
      duration: 8,
      start_time: 8,
      geometry: 'vertical_shaft',
      camera: 'vertical_descent',
      transition_in: { type: 'descent', duration: 4 },
      planes: { surface: { src: './s.png' }, shaft_north: { src: './n.png' }, shaft_south: { src: './s.png' }, shaft_east: { src: './e.png' }, shaft_west: { src: './w.png' }, shaft_floor: { src: './f.png' } },
    },
  ],
};
const mParsed = ManifestSchema.safeParse(manifest);
assert(mParsed.success, 'E2E: manifest parses');
if (mParsed.success) {
  const scene1Out = mParsed.data.scenes[0].transition_out;
  assert(scene1Out !== undefined, 'E2E: transition_out exists');
  if (scene1Out && scene1Out.fogFrom) {
    const env = new EnvironmentTransition({
      type: scene1Out.type,
      duration: scene1Out.duration,
      fogFrom: scene1Out.fogFrom,
      fogTo: scene1Out.fogTo || { color: '#000000', near: 1, far: 10 },
    });
    // 120 frames of transition at 30fps
    const fogColors = [];
    const opacities = [];
    for (let f = 0; f < 120; f++) {
      const t = f / 120;
      const r = env.evaluate(t);
      fogColors.push(r.fogColor);
      opacities.push([r.outgoingSceneOpacity, r.incomingSceneOpacity]);
    }
    assert(fogColors[0].toLowerCase() === '#87ceeb', 'E2E: first frame fogColor');
    assert(opacities[0][0] === 1, 'E2E: first frame outgoing=1');
    assert(opacities[0][1] === 0, 'E2E: first frame incoming=0');
    const lastOp = opacities[119];
    assert(lastOp[0] < 0.05, 'E2E: last frame outgoing near 0');
    assert(lastOp[1] > 0.95, 'E2E: last frame incoming near 1');
  }
}

// === Test 76: Coexistence with crossfade ===
console.log('\n--- Test 76: Mixed transitions coexistence ---');
const seq = new SceneSequencer({
  fps: 30,
  scenes: [
    { id: 'A', start_time: 0, duration: 8, transition_out: { type: 'crossfade', duration: 2 } },
    { id: 'B', start_time: 6, duration: 8, transition_out: { type: 'descent', duration: 3 } },
    { id: 'C', start_time: 11, duration: 8, transition_out: { type: 'crossfade', duration: 2 } },
    { id: 'D', start_time: 17, duration: 8 },
  ],
});
// A-B crossfade frames
const fpAB = seq.planFrame(195); // 6.5s, in A-B overlap
assert(fpAB.passes.length >= 1, 'coexist: A-B crossfade has passes');
// B-C descent frames
const fpBC = seq.planFrame(345); // 11.5s, in B-C overlap
assert(fpBC.passes.length >= 1, 'coexist: B-C descent has passes');
// C-D crossfade frames
const fpCD = seq.planFrame(525); // 17.5s, in C-D overlap
assert(fpCD.passes.length >= 1, 'coexist: C-D crossfade has passes');

// === Test: Comprehensive 51 sweep ===
console.log('\n--- Comprehensive descent sweep ---');
const tSweep = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  ambientLightFrom: '#FFFFFF',
  ambientLightTo: '#1a1a2e',
});
let allValid = true;
let prevFogNear = 21;
for (let i = 0; i <= 20; i++) {
  const t = i / 20;
  const r = tSweep.evaluate(t);
  if (!/^#[0-9a-fA-F]{6}$/.test(r.fogColor)) allValid = false;
  if (r.outgoingSceneOpacity < 0 || r.outgoingSceneOpacity > 1) allValid = false;
  if (r.incomingSceneOpacity < 0 || r.incomingSceneOpacity > 1) allValid = false;
  // Check smoothness (no sudden jumps)
  if (i > 0) {
    const fogNearDelta = Math.abs(r.fogNear - prevFogNear);
    if (fogNearDelta > 3) { allValid = false; console.log('  fogNear jump at t=' + t + ', delta=' + fogNearDelta); }
  }
  prevFogNear = r.fogNear;
}
assert(allValid, 'Comprehensive sweep: all values valid and smooth');

console.log('\n=== RESULTS: ' + passed + ' passed, ' + failed + ' failed ===');
process.exit(failed > 0 ? 1 : 0);
