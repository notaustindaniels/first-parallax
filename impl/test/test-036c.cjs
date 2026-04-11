const { SceneSequencer, SequencerError } = require('../dist/scenes/scene-sequencer.js');
const { computeTransitionOpacity } = require('../dist/transitions/compute.js');

function test(name, fn) {
  try { fn(); console.log('PASS: ' + name); } catch(e) { console.log('FAIL: ' + name + ' - ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function approx(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-10); }

// Test 45: first scene crossfade -> edge fade
test('T45: CROSSFADE_FIRST_SCENE', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'crossfade', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.edgeTransitions.some(e => e.sceneId === 's1' && e.direction === 'in' && e.effectiveType === 'fade'));
  assert(seq.warnings.some(w => w.code === 'CROSSFADE_FIRST_SCENE'));
  // Fades in during first 30 frames
  assert(seq.planFrame(0).passes[0].opacity < 0.1, 'frame0 op=' + seq.planFrame(0).passes[0].opacity);
  assert(seq.planFrame(29).passes[0].opacity > 0.8);
});

// Test 46: last scene crossfade -> edge fade
test('T46: CROSSFADE_LAST_SCENE', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'crossfade', duration: 0.5 } },
  ], fps: 30 });
  assert(seq.edgeTransitions.some(e => e.sceneId === 's1' && e.direction === 'out' && e.effectiveType === 'fade'));
  assert(seq.warnings.some(w => w.code === 'CROSSFADE_LAST_SCENE'));
  // Fades out during last 15 frames
  assert(seq.planFrame(44).passes[0].opacity === 1.0);
  assert(seq.planFrame(59).passes[0].opacity < 0.1);
});

// Test 47: no transition_in, starts at 1.0
test('T47: no transition_in', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  assert(!seq.edgeTransitions.some(e => e.sceneId === 's1' && e.direction === 'in'));
  assert(seq.planFrame(0).passes[0].opacity === 1.0);
});

// Test 48: dip_to_black first scene
test('T48: dip_to_black first scene', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  assert(seq.edgeTransitions.some(e => e.sceneId === 's1' && e.direction === 'in' && e.effectiveType === 'fade'));
  assert(!seq.warnings.some(w => w.code === 'CROSSFADE_FIRST_SCENE'));
  assert(seq.planFrame(0).passes[0].opacity < 0.1, 'frame0=' + seq.planFrame(0).passes[0].opacity);
  assert(seq.planFrame(15).passes[0].opacity === 1.0, 'frame15=' + seq.planFrame(15).passes[0].opacity);
});

// Test 49: dip_to_black last scene
test('T49: dip_to_black last scene', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  assert(seq.edgeTransitions.some(e => e.sceneId === 's1' && e.direction === 'out' && e.effectiveType === 'fade'));
  assert(seq.planFrame(44).passes[0].opacity === 1.0, 'frame44');
  const p45 = seq.planFrame(45);
  assert(p45.passes[0].opacity > 0.9, 'frame45=' + p45.passes[0].opacity);
  assert(seq.planFrame(59).passes[0].opacity < 0.1, 'frame59=' + seq.planFrame(59).passes[0].opacity);
});

// Test 50: TRANSITION_EXCEEDS_SCENE
test('T50: TRANSITION_EXCEEDS_SCENE', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0, transition_out: { type: 'dip_to_black', duration: 2.0 } },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'TRANSITION_EXCEEDS_SCENE'));
  // Fade over at most 30 frames
  const p0 = seq.planFrame(0);
  assert(p0.passes[0].opacity > 0.9, 'frame0=' + p0.passes[0].opacity);
});

// Test 51: TRANSITION_OVERLAP_INTERNAL
test('T51: TRANSITION_OVERLAP_INTERNAL', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0,
      transition_in: { type: 'dip_to_black', duration: 0.8 },
      transition_out: { type: 'dip_to_black', duration: 0.8 } },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'TRANSITION_OVERLAP_INTERNAL'));
  // Each clamped to 15 frames
  assert(seq.planFrame(0).passes[0].opacity < 0.1, 'frame0');
  assert(seq.planFrame(14).passes[0].opacity > 0.8, 'frame14');
  assert(seq.planFrame(15).passes[0].opacity === 1.0, 'frame15=' + seq.planFrame(15).passes[0].opacity);
  assert(seq.planFrame(29).passes[0].opacity < 0.2, 'frame29=' + seq.planFrame(29).passes[0].opacity);
});

// Test 52: OVERLAP_EXCEEDS_TWO
test('T52: OVERLAP_EXCEEDS_TWO', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0 },
    { id: 'b', start_time: 1.0, duration: 3.0 },
    { id: 'c', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'OVERLAP_EXCEEDS_TWO'));
  const p = seq.planFrame(75); // in triple overlap
  assert(p.passes.length === 3, 'passes=' + p.passes.length);
});

// Test 53-55: frame range
test('T53: planFrame(-1)', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1.0 }], fps: 30 });
  try { seq.planFrame(-1); assert(false); } catch(e) { assert(e.code === 'FRAME_OUT_OF_RANGE'); }
});

test('T54: planFrame(totalFrames)', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1.0 }], fps: 30 });
  try { seq.planFrame(30); assert(false); } catch(e) {
    assert(e.code === 'FRAME_OUT_OF_RANGE');
    assert(e.message.includes('30'), 'msg should include 30');
  }
});

test('T55: planFrame(0) and planFrame(29)', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1.0 }], fps: 30 });
  seq.planFrame(0); // should not throw
  seq.planFrame(29); // should not throw
});

// Test 57: dip_to_black duration 0
test('T57: dip_to_black duration 0', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 0 } },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'ZERO_DURATION_FADE_FALLBACK'));
  assert(seq.planFrame(59).passes[0].opacity === 1.0, 'last frame should be 1.0');
});

// Test 58: dip_to_black negative duration
test('T58: dip_to_black negative duration', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: -1.0 } },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'ZERO_DURATION_FADE_FALLBACK'));
  assert(seq.planFrame(0).passes[0].opacity === 1.0);
});

// Test 59: invalid easing
test('T59: invalid easing', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0, easing: 'bounce' } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'INVALID_EASING_FALLBACK'));
  // Crossfade with linear (fallback) should still work
  for (let f = 60; f < 90; f++) {
    const p = seq.planFrame(f);
    assert(approx(p.passes[0].opacity + p.passes[1].opacity, 1.0, 1e-10));
  }
});

// Test 60: pure function
test('T60: pure function', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const results = [];
  for (let i = 0; i < 100; i++) results.push(seq.planFrame(50));
  for (let i = 1; i < 100; i++) {
    assert(results[i].frame === results[0].frame);
    assert(results[i].timestamp === results[0].timestamp);
    assert(results[i].passes.length === results[0].passes.length);
    for (let j = 0; j < results[0].passes.length; j++) {
      assert(results[i].passes[j].sceneId === results[0].passes[j].sceneId);
      assert(results[i].passes[j].opacity === results[0].passes[j].opacity);
      assert(results[i].passes[j].normalizedTime === results[0].passes[j].normalizedTime);
    }
  }
});

// Test 61: identical instances
test('T61: identical instances', () => {
  const cfg = { scenes: [
    { id: 'a', start_time: 0, duration: 2.0, transition_out: { type: 'crossfade', duration: 0.5 } },
    { id: 'b', start_time: 1.5, duration: 2.0 },
    { id: 'c', start_time: 3.0, duration: 1.0, transition_in: { type: 'dip_to_black', duration: 0.3 } },
  ], fps: 30 };
  const s1 = new SceneSequencer(cfg);
  const s2 = new SceneSequencer(cfg);
  for (let f = 0; f < s1.totalFrames; f++) {
    const p1 = s1.planFrame(f);
    const p2 = s2.planFrame(f);
    assert(p1.passes.length === p2.passes.length, 'frame ' + f + ' pass count');
    for (let j = 0; j < p1.passes.length; j++) {
      assert(p1.passes[j].sceneId === p2.passes[j].sceneId);
      assert(p1.passes[j].opacity === p2.passes[j].opacity);
      assert(p1.passes[j].normalizedTime === p2.passes[j].normalizedTime);
    }
  }
});

// Test 62: performance
test('T62: performance', () => {
  const scenes = [];
  for (let i = 0; i < 10; i++) {
    scenes.push({ id: 's' + i, start_time: i, duration: 1.0 });
  }
  const seq = new SceneSequencer({ scenes, fps: 30 });
  const start = performance.now();
  for (let i = 0; i < 1000; i++) {
    seq.planFrame(Math.floor(Math.random() * seq.totalFrames));
  }
  const elapsed = performance.now() - start;
  assert(elapsed < 100, 'took ' + elapsed + 'ms');
});

// Test 63: easing resolution
test('T63: easing resolution', () => {
  // A.transition_out.easing takes precedence
  let seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0, easing: 'ease_out' } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0, easing: 'ease_in' } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveEasing === 'ease_out', 'got ' + seq.boundaries[0].effectiveEasing);

  // A has no easing, B has easing
  seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0, easing: 'ease_in' } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveEasing === 'ease_in', 'got ' + seq.boundaries[0].effectiveEasing);

  // Neither has easing -> linear
  seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveEasing === 'linear', 'got ' + seq.boundaries[0].effectiveEasing);
});

// Test 64: independent fade default easing
test('T64: fade default easing', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  const edge = seq.edgeTransitions.find(e => e.direction === 'out');
  assert(edge && edge.easing === 'ease_in_out', 'easing=' + (edge && edge.easing));
  // Verify it differs from linear at a non-midpoint frame
  const f = 35; // NOT the midpoint (where ease_in_out = linear)
  const p = seq.planFrame(f);
  const t = (f - 30) / 30;
  const linearOp = 1 - t;
  assert(Math.abs(p.passes[0].opacity - linearOp) > 0.001, 'should differ from linear, op=' + p.passes[0].opacity + ' linOp=' + linearOp);
});

// Test 65: normalizedTime with offset start
test('T65: normalizedTime offset', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 1.0, duration: 2.0 }], fps: 30 });
  const p30 = seq.planFrame(30);
  assert(approx(p30.passes[0].normalizedTime, 0.0, 1e-6), 'nt=' + p30.passes[0].normalizedTime);
  const p60 = seq.planFrame(60);
  assert(approx(p60.passes[0].normalizedTime, 0.5, 1e-6), 'nt=' + p60.passes[0].normalizedTime);
});

// Test 66: normalizedTime during crossfade
test('T66: normalizedTime crossfade', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const p = seq.planFrame(75); // timestamp = 2.5
  assert(approx(p.passes[0].normalizedTime, 2.5/3.0, 1e-4), 'a nt=' + p.passes[0].normalizedTime);
  assert(approx(p.passes[1].normalizedTime, 0.5/3.0, 1e-4), 'b nt=' + p.passes[1].normalizedTime);
});

// Test 67: scene starting at > 0
test('T67: scene after gap', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 1.0, duration: 1.0 }], fps: 30 });
  assert(seq.totalFrames === 60, 'totalFrames=' + seq.totalFrames);
  assert(seq.planFrame(0).isGap === true);
  assert(seq.planFrame(29).isGap === true);
  assert(seq.planFrame(30).isGap === false);
});

// Test 68: very short duration
test('T68: very short duration', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 0.01 }], fps: 30 });
  // endFrame = Math.round(0.01*30) = 0. Scene has 0 frames. totalFrames could be 0
  // planFrame should have no valid frames
  if (seq.totalFrames > 0) {
    const p = seq.planFrame(0);
    // frame 0 might be a gap since scene has 0 frames
  }
  // Just verify it doesn't crash
});

// Test 69: 1-frame crossfade
test('T69: 1-frame crossfade', () => {
  // Make scenes overlap by exactly 1 frame
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0, transition_out: { type: 'crossfade', duration: 1/30 } },
    { id: 'b', start_time: 29/30, duration: 1.0 },
  ], fps: 30 });
  // A: frames [0, 30), B: frames [29, 59). Overlap = frame 29
  const p = seq.planFrame(29);
  assert(p.passes.length === 2, 'passes=' + p.passes.length);
  // t=0 at first (and only) overlap frame
  assert(approx(p.passes[0].opacity, 1.0, 1e-6), 'out=' + p.passes[0].opacity);
  assert(approx(p.passes[1].opacity, 0.0, 1e-6), 'in=' + p.passes[1].opacity);
});

// Test 70: cut with non-zero duration
test('T70: cut ignores duration', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0, transition_out: { type: 'cut', duration: 5.0 } },
    { id: 'b', start_time: 2.0, duration: 2.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'cut');
  assert(seq.planFrame(59).passes[0].opacity === 1.0);
  assert(seq.planFrame(60).passes[0].opacity === 1.0);
});

// Test 71: adjacent scenes instant switch
test('T71: adjacent instant switch', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 1.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.planFrame(29).passes[0].sceneId === 'a' && seq.planFrame(29).passes[0].opacity === 1.0);
  assert(seq.planFrame(30).passes[0].sceneId === 'b' && seq.planFrame(30).passes[0].opacity === 1.0);
});

// Test 72: no TRANSITION_DURATION_MISMATCH when matching
test('T72: no mismatch warning', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(!seq.warnings.some(w => w.code === 'TRANSITION_DURATION_MISMATCH'));
});

// Test 75: crossfade matches OBJ-008
test('T75: crossfade matches OBJ-008', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  for (let f = 60; f < 90; f++) {
    const p = seq.planFrame(f);
    const ref = computeTransitionOpacity('crossfade', f, 60, 90, 'linear');
    assert(approx(p.passes[0].opacity, ref.outgoingOpacity, 1e-10), 'frame ' + f + ' out mismatch');
    assert(approx(p.passes[1].opacity, ref.incomingOpacity, 1e-10), 'frame ' + f + ' in mismatch');
  }
});

console.log('\n--- Done with batch 3 ---');
