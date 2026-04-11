import { SceneSequencer } from './dist/scenes/scene-sequencer.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

// === Test: Existing crossfade still works ===
console.log('\n--- Existing crossfade still works ---');
const seq1 = new SceneSequencer({
  fps: 30,
  scenes: [
    { id: 'A', start_time: 0, duration: 5, transition_out: { type: 'crossfade', duration: 1 } },
    { id: 'B', start_time: 4, duration: 5 },
  ],
});
const fp1 = seq1.planFrame(120); // frame 120 = 4s, start of overlap
assert(fp1.passes.length >= 1, 'crossfade: at least 1 pass at frame 120');

// === Test: descent transition in sequencer ===
console.log('\n--- Descent transition in sequencer ---');
const seq2 = new SceneSequencer({
  fps: 30,
  scenes: [
    { id: 'above', start_time: 0, duration: 12, transition_out: { type: 'descent', duration: 4 } },
    { id: 'shaft', start_time: 8, duration: 8 },
    { id: 'below', start_time: 16, duration: 15 },
  ],
});
assert(seq2 !== null, 'SceneSequencer constructs with descent transition');

// Frame at start of overlap (8s = frame 240)
const fp2a = seq2.planFrame(240);
assert(fp2a.passes.length >= 1, 'descent: passes at overlap start');
assert(fp2a.activeSceneIds.length >= 1, 'descent: active scenes at overlap start');

// Frame in middle of overlap (10s = frame 300)
const fp2b = seq2.planFrame(300);
assert(fp2b.passes.length >= 1, 'descent: passes at overlap mid');
// Check opacities during overlap
const abovePass = fp2b.passes.find(p => p.sceneId === 'above');
const shaftPass = fp2b.passes.find(p => p.sceneId === 'shaft');
if (abovePass && shaftPass) {
  assert(abovePass.opacity >= 0 && abovePass.opacity <= 1, 'above opacity in [0,1] during overlap');
  assert(shaftPass.opacity >= 0 && shaftPass.opacity <= 1, 'shaft opacity in [0,1] during overlap');
}

// === Test: environment_morph transition ===
console.log('\n--- Environment morph in sequencer ---');
const seq3 = new SceneSequencer({
  fps: 30,
  scenes: [
    { id: 'outdoor', start_time: 0, duration: 8, transition_out: { type: 'environment_morph', duration: 3 } },
    { id: 'indoor', start_time: 5, duration: 8 },
  ],
});
assert(seq3 !== null, 'SceneSequencer constructs with environment_morph');
const fp3 = seq3.planFrame(180); // 6s = in overlap
assert(fp3.passes.length >= 1, 'morph: passes during overlap');

// === Test: Mixed transitions ===
console.log('\n--- Mixed crossfade + descent + crossfade ---');
const seq4 = new SceneSequencer({
  fps: 30,
  scenes: [
    { id: 'A', start_time: 0, duration: 8, transition_out: { type: 'crossfade', duration: 2 } },
    { id: 'B', start_time: 6, duration: 8, transition_out: { type: 'descent', duration: 3 } },
    { id: 'C', start_time: 11, duration: 8, transition_out: { type: 'crossfade', duration: 2 } },
    { id: 'D', start_time: 17, duration: 8 },
  ],
});
assert(seq4 !== null, 'SceneSequencer constructs with mixed transitions');

// Check crossfade between A-B
const fp4a = seq4.planFrame(200); // 6.67s, in A-B overlap
assert(fp4a.passes.length >= 1, 'mixed: A-B crossfade overlap has passes');

// Check descent between B-C
const fp4b = seq4.planFrame(350); // 11.67s, in B-C overlap
assert(fp4b.passes.length >= 1, 'mixed: B-C descent overlap has passes');

// Check crossfade between C-D
const fp4c = seq4.planFrame(530); // 17.67s, in C-D overlap
assert(fp4c.passes.length >= 1, 'mixed: C-D crossfade overlap has passes');

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
