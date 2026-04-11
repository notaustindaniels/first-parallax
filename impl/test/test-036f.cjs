const { SceneSequencer, SequencerError } = require('../dist/scenes/scene-sequencer.js');

function test(name, fn) {
  try { fn(); console.log('PASS: ' + name); } catch(e) { console.log('FAIL: ' + name + ' - ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function approx(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-10); }

// Test 56: crossfade override of independent fade (D14)
test('T56: crossfade override', () => {
  // A: 0-4s, B: 3-7s (transition_in: dip_to_black 1s, transition_out: crossfade 1s), C: 6-10s
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 4.0 },
    { id: 'b', start_time: 3.0, duration: 4.0, transition_in: { type: 'dip_to_black', duration: 1.0 }, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'c', start_time: 6.0, duration: 4.0 },
  ], fps: 30 });

  // B: frames [90, 210). B has fade-in from boundary with A: independent_fades.
  // B/C boundary: crossfade. Overlap [180, 210).
  // B's fade-in should be applied in [90, 120) (dip_to_black 1s = 30 frames).

  // At frame 100 (in fade-in window, outside crossfade window): B opacity from fade-in formula
  const p100 = seq.planFrame(100);
  const bPass100 = p100.passes.find(p => p.sceneId === 'b');
  assert(bPass100, 'b not found at f100');
  assert(bPass100.opacity < 1.0, 'b at f100 should be fading: ' + bPass100.opacity);

  // At crossfade frames [180, 210), verify complementary invariant
  for (let f = 180; f < 210; f++) {
    const p = seq.planFrame(f);
    const bPass = p.passes.find(pp => pp.sceneId === 'b');
    const cPass = p.passes.find(pp => pp.sceneId === 'c');
    assert(bPass && cPass, 'both b and c at f' + f);
    const sum = bPass.opacity + cPass.opacity;
    assert(approx(sum, 1.0, 1e-10), 'f' + f + ' sum=' + sum);
  }
});

// Also verify test 73 and 74 (integration tests about imports) were covered
test('T73: imports from OBJ-008', () => {
  const fs = require('fs');
  const src = fs.readFileSync(require('path').join(__dirname, '..', 'src', 'scenes', 'scene-sequencer.ts'), 'utf-8');
  assert(src.includes("TransitionSpec"), 'no TransitionSpec import');
  assert(src.includes("TransitionTypeName"), 'no TransitionTypeName import');
  assert(src.includes("computeTransitionOpacity"), 'no computeTransitionOpacity import');
  assert(src.includes("isTransitionTypeName"), 'no isTransitionTypeName import');
  assert(src.includes("getTransitionPreset"), 'no getTransitionPreset import');
});

test('T74: imports from OBJ-002', () => {
  const fs = require('fs');
  const src = fs.readFileSync(require('path').join(__dirname, '..', 'src', 'scenes', 'scene-sequencer.ts'), 'utf-8');
  assert(src.includes("getEasing"), 'no getEasing import');
  assert(src.includes("isEasingName"), 'no isEasingName import');
  assert(src.includes("EasingName"), 'no EasingName import');
});

console.log('\n--- Done with missed tests ---');
