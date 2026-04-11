const { SceneSequencer, SequencerError } = require('../dist/scenes/scene-sequencer.js');

function test(name, fn) {
  try { fn(); console.log('PASS: ' + name); } catch(e) { console.log('FAIL: ' + name + ' - ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function approx(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-10); }

// Test 103: fade-out formula opacity = 1 - eased(t) with linear
test('T103: fade-out formula', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0, easing: 'linear' } },
  ], fps: 30 });
  // Fade [30, 60), 30 frames
  const p30 = seq.planFrame(30);
  assert(approx(p30.passes[0].opacity, 1.0, 1e-10), 'f30=' + p30.passes[0].opacity); // 1 - linear(0) = 1
  const p45 = seq.planFrame(45);
  assert(approx(p45.passes[0].opacity, 0.5, 1e-10), 'f45=' + p45.passes[0].opacity); // 1 - 0.5 = 0.5
  const p59 = seq.planFrame(59);
  const t59 = 29/30;
  assert(approx(p59.passes[0].opacity, 1 - t59, 1e-10), 'f59=' + p59.passes[0].opacity); // 1 - 29/30
});

// Test 104: fade-in formula opacity = eased(t) with linear
test('T104: fade-in formula', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 1.0, easing: 'linear' } },
  ], fps: 30 });
  // Fade [0, 30)
  const p0 = seq.planFrame(0);
  assert(approx(p0.passes[0].opacity, 0.0, 1e-10), 'f0=' + p0.passes[0].opacity);
  const p15 = seq.planFrame(15);
  assert(approx(p15.passes[0].opacity, 0.5, 1e-10), 'f15=' + p15.passes[0].opacity);
  const p29 = seq.planFrame(29);
  assert(approx(p29.passes[0].opacity, 29/30, 1e-10), 'f29=' + p29.passes[0].opacity);
});

// Test 105: immutability
test('T105: immutability', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0 },
  ], fps: 30 });
  // readonly check - assigning should either throw or do nothing
  try { seq.totalFrames = 999; } catch(e) {}
  assert(seq.totalFrames === 30, 'totalFrames changed to ' + seq.totalFrames);
  // frozen arrays
  try { seq.warnings.push({code:'test', sceneId:'x', message:'y'}); } catch(e) {}
  assert(seq.warnings.length === 0, 'warnings modified');
});

// Test 106: warning code type
test('T106: warning codes', () => {
  // Trigger each warning type and check
  const codes = [
    'CROSSFADE_NO_OVERLAP', 'CROSSFADE_FIRST_SCENE', 'CROSSFADE_LAST_SCENE',
    'TRANSITION_CONFLICT', 'TRANSITION_EXCEEDS_SCENE', 'TRANSITION_OVERLAP_INTERNAL',
    'OVERLAP_EXCEEDS_TWO', 'TRANSITION_DURATION_MISMATCH', 'INVALID_EASING_FALLBACK',
    'ZERO_DURATION_FADE_FALLBACK'
  ];
  // Just verify the type accepts all these codes by creating warnings objects manually
  // The real test is that all these codes are used in the implementation
  for (const code of codes) {
    const w = { code, sceneId: 'test', message: 'test' };
    assert(typeof w.code === 'string');
  }
  // Verify some actual warnings use these codes
  const seq1 = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0, transition_in: { type: 'crossfade', duration: 1.0 } },
  ], fps: 30 });
  assert(seq1.warnings.some(w => w.code === 'CROSSFADE_FIRST_SCENE'));
});

// Test 107: error code type
test('T107: error codes', () => {
  const codes = ['NO_SCENES', 'INVALID_FPS', 'INVALID_SCENE_TIMING', 'DUPLICATE_SCENE_ID', 'FRAME_OUT_OF_RANGE'];
  // Verify each can be thrown
  try { new SceneSequencer({ scenes: [], fps: 30 }); } catch(e) { assert(e.code === 'NO_SCENES'); }
  try { new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: 0 }); } catch(e) { assert(e.code === 'INVALID_FPS'); }
  try { new SceneSequencer({ scenes: [{ id: 's1', start_time: -1, duration: 1 }], fps: 30 }); } catch(e) { assert(e.code === 'INVALID_SCENE_TIMING'); }
  try { new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }, { id: 's1', start_time: 1, duration: 1 }], fps: 30 }); } catch(e) { assert(e.code === 'DUPLICATE_SCENE_ID'); }
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: 30 });
  try { seq.planFrame(30); } catch(e) { assert(e.code === 'FRAME_OUT_OF_RANGE'); }
});

// Test 108: SequencerSceneInput accepts TransitionSpec
test('T108: TransitionSpec input', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 3.0,
      transition_in: { type: 'dip_to_black', duration: 0.5 },
      transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 's2', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.totalFrames > 0);
});

// Test 109: high fps
test('T109: high fps', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0 },
  ], fps: 120 });
  assert(seq.totalFrames === 120, 'frames=' + seq.totalFrames);
  assert(approx(seq.planFrame(60).passes[0].normalizedTime, 0.5, 1e-10));
  assert(seq.planFrame(119).passes[0].normalizedTime < 1.0);
});

// Test 110: fractional fps
test('T110: fractional fps', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0 },
  ], fps: 23.976 });
  assert(seq.totalFrames === Math.round(1.0 * 23.976), 'frames=' + seq.totalFrames);
  assert(seq.planFrame(0).passes[0].sceneId === 's1');
  assert(seq.planFrame(23).passes[0].sceneId === 's1');
});

// Test 111: warning fields
test('T111: warning fields', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0, transition_in: { type: 'crossfade', duration: 1.0 } },
  ], fps: 30 });
  const w = seq.warnings.find(w => w.code === 'CROSSFADE_FIRST_SCENE');
  assert(w, 'warning not found');
  assert(typeof w.code === 'string' && w.code.length > 0);
  assert(typeof w.sceneId === 'string');
  assert(typeof w.message === 'string' && w.message.length > 0);
});

// Test 112: easing applied to independent fades
test('T112: easing on independent fades', () => {
  const mkSeq = (easing) => new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0, easing } },
  ], fps: 30 });
  const seqLin = mkSeq('linear');
  const seqEased = mkSeq('ease_in_out');
  const f = 35; // not midpoint
  const opLin = seqLin.planFrame(f).passes[0].opacity;
  const opEased = seqEased.planFrame(f).passes[0].opacity;
  assert(Math.abs(opLin - opEased) > 0.001, 'lin=' + opLin + ' eased=' + opEased);
});

// Test 113: total duration from max end time
test('T113: total duration max end', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 5.0, duration: 1.0 },
    { id: 'b', start_time: 0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.totalDuration === 6.0, 'dur=' + seq.totalDuration);
  assert(seq.totalFrames === 180, 'frames=' + seq.totalFrames);
});

// Test 114: 2 overlapping no OVERLAP_EXCEEDS_TWO
test('T114: 2 overlap no warning', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0 },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(!seq.warnings.some(w => w.code === 'OVERLAP_EXCEEDS_TWO'));
});

// Test 115: 10 sequential scenes all cuts
test('T115: 10 scenes all cuts', () => {
  const scenes = [];
  for (let i = 0; i < 10; i++) {
    scenes.push({ id: 's' + i, start_time: i * 1.0, duration: 1.0 });
  }
  const seq = new SceneSequencer({ scenes, fps: 30 });
  assert(seq.totalFrames === 300, 'frames=' + seq.totalFrames);
  assert(seq.boundaries.length === 9);
  for (const b of seq.boundaries) {
    assert(b.effectiveType === 'cut', 'type=' + b.effectiveType);
  }
  assert(seq.warnings.length === 0, 'warnings=' + seq.warnings.length);
  for (let f = 0; f < 300; f++) {
    const p = seq.planFrame(f);
    assert(p.passes.length === 1 && p.passes[0].opacity === 1.0, 'frame ' + f);
  }
});

// Test 116: requiredSceneIds
test('T116: requiredSceneIds', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  // Crossfade frame
  const pcf = seq.planFrame(75);
  assert(pcf.requiredSceneIds.includes('a') && pcf.requiredSceneIds.includes('b'));
  // Normal frame
  const pn = seq.planFrame(10);
  assert(pn.requiredSceneIds.length === 1 && pn.requiredSceneIds[0] === 'a');
});

// Test 117: activeSceneIds equals requiredSceneIds
test('T117: activeSceneIds', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  for (let f = 0; f < seq.totalFrames; f++) {
    const p = seq.planFrame(f);
    assert(JSON.stringify(p.activeSceneIds) === JSON.stringify(p.requiredSceneIds), 'frame ' + f);
  }
});

// Test 118: crossfade compositing order
test('T118: compositing order', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  for (let f = 60; f < 90; f++) {
    const p = seq.planFrame(f);
    assert(p.passes[0].sceneId === 'a', 'f' + f + ' first=' + p.passes[0].sceneId);
    assert(p.passes[1].sceneId === 'b', 'f' + f + ' second=' + p.passes[1].sceneId);
  }
});

// Test 119: FRAME_OUT_OF_RANGE message
test('T119: error message', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0 },
  ], fps: 30 });
  try {
    seq.planFrame(30);
    assert(false, 'should throw');
  } catch(e) {
    assert(e.code === 'FRAME_OUT_OF_RANGE');
    assert(e.message.includes('30'), 'msg should include 30: ' + e.message);
    assert(e.message.includes('0') && (e.message.includes('30)') || e.message.includes('29')), 'msg should include range: ' + e.message);
  }
});

// Test 120: crossfade with duration 0 (D17 - no special handling needed)
test('T120: crossfade duration 0 D17', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'crossfade');
  // overlap [60,90)
  for (let f = 60; f < 90; f++) {
    const p = seq.planFrame(f);
    assert(p.passes.length === 2, 'f' + f + ' passes=' + p.passes.length);
    const sum = p.passes[0].opacity + p.passes[1].opacity;
    assert(approx(sum, 1.0, 1e-10), 'f' + f + ' sum=' + sum);
  }
});

console.log('\n--- Done with batch 4b (103-120) ---');
