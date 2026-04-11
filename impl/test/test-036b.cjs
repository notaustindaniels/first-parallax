const { SceneSequencer, SequencerError } = require('../dist/scenes/scene-sequencer.js');

function test(name, fn) {
  try { fn(); console.log('PASS: ' + name); } catch(e) { console.log('FAIL: ' + name + ' - ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function approx(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-10); }

// Test 25: crossfade 2 passes
test('T25: crossfade 2 passes', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const p = seq.planFrame(75);
  assert(p.passes.length === 2, 'passes=' + p.passes.length);
  assert(p.passes[0].sceneId === 'a', 'first=' + p.passes[0].sceneId);
  assert(p.passes[1].sceneId === 'b', 'second=' + p.passes[1].sceneId);
});

// Test 26: crossfade first frame
test('T26: crossfade first frame', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const p = seq.planFrame(60);
  assert(approx(p.passes[0].opacity, 1.0, 1e-6), 'out=' + p.passes[0].opacity);
  assert(approx(p.passes[1].opacity, 0.0, 1e-6), 'in=' + p.passes[1].opacity);
});

// Test 27: crossfade last frame
test('T27: crossfade last frame', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const p = seq.planFrame(89);
  assert(p.passes[0].opacity < 0.1, 'out=' + p.passes[0].opacity);
  assert(p.passes[1].opacity > 0.9, 'in=' + p.passes[1].opacity);
});

// Test 28: complementary invariant
test('T28: complementary opacity', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  for (let f = 60; f < 90; f++) {
    const p = seq.planFrame(f);
    const sum = p.passes[0].opacity + p.passes[1].opacity;
    assert(approx(sum, 1.0, 1e-10), 'frame ' + f + ' sum=' + sum);
  }
});

// Test 29: before/after crossfade
test('T29: before/after crossfade', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const before = seq.planFrame(59);
  assert(before.passes.length === 1 && before.passes[0].sceneId === 'a' && before.passes[0].opacity === 1.0);
  const after = seq.planFrame(90);
  assert(after.passes.length === 1 && after.passes[0].sceneId === 'b' && after.passes[0].opacity === 1.0);
});

// Test 30: ease_in_out vs linear
test('T30: ease_in_out vs linear', () => {
  const mkSeq = (easing) => new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0, easing } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  const seqLin = mkSeq('linear');
  const seqEased = mkSeq('ease_in_out');
  const f = 65; // not midpoint
  const pLin = seqLin.planFrame(f);
  const pEased = seqEased.planFrame(f);
  assert(Math.abs(pLin.passes[1].opacity - pEased.passes[1].opacity) > 0.001,
    'lin=' + pLin.passes[1].opacity + ' eased=' + pEased.passes[1].opacity);
});

// Test 31: duration mismatch warning
test('T31: TRANSITION_DURATION_MISMATCH', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 2.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'TRANSITION_DURATION_MISMATCH'), 'missing warning');
});

// Test 32: last scene fade-out
test('T32: last scene fade-out', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.planFrame(29).passes[0].opacity === 1.0, 'before fade');
  const p30 = seq.planFrame(30);
  assert(p30.passes.length === 1);
  assert(p30.passes[0].opacity > 0.9, 'start of fade: ' + p30.passes[0].opacity);
  const p59 = seq.planFrame(59);
  assert(p59.passes[0].opacity < 0.1, 'end of fade: ' + p59.passes[0].opacity);
});

// Test 33: first scene fade-in
test('T33: first scene fade-in', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  const p0 = seq.planFrame(0);
  assert(p0.passes[0].opacity < 0.1, 'start=' + p0.passes[0].opacity);
  const p14 = seq.planFrame(14);
  assert(p14.passes[0].opacity > 0.8, 'near end=' + p14.passes[0].opacity);
  assert(seq.planFrame(15).passes[0].opacity === 1.0, 'after fade');
});

// Test 34: independent fades no overlap
test('T34: independent fades no overlap', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 0.5 } },
    { id: 'b', start_time: 2.0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  const pa = seq.planFrame(50);
  assert(pa.passes.length === 1 && pa.passes[0].sceneId === 'a' && pa.passes[0].opacity < 1.0);
  const pb = seq.planFrame(65);
  assert(pb.passes.length === 1 && pb.passes[0].sceneId === 'b' && pb.passes[0].opacity < 1.0);
});

// Test 35: overlapping independent fades
test('T35: overlapping independent fades', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
    { id: 'b', start_time: 1.5, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  // A fades out [30,60), B fades in [45,75). Overlap [45,60)
  const p = seq.planFrame(50);
  assert(p.passes.length === 2, 'passes=' + p.passes.length);
  const sum = p.passes[0].opacity + p.passes[1].opacity;
  assert(!approx(sum, 1.0, 0.05), 'should not be complementary, sum=' + sum);
});

// Test 36: crossfade vs dip_to_black conflict
test('T36: crossfade vs dip_to_black conflict', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'crossfade', 'type=' + seq.boundaries[0].effectiveType);
  assert(seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT'));
});

// Test 37: cut vs crossfade conflict
test('T37: cut vs crossfade', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0 },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'independent_fades', 'type=' + seq.boundaries[0].effectiveType);
  assert(seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT'));
});

// Test 38: crossfade no overlap
test('T38: crossfade no overlap', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 3.0, duration: 2.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'cut', 'type=' + seq.boundaries[0].effectiveType);
  assert(seq.warnings.some(w => w.code === 'CROSSFADE_NO_OVERLAP'));
});

// Test 39: dip_to_black vs crossfade
test('T39: dip_to_black vs crossfade', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'independent_fades');
  assert(seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT'));
});

// Test 40: both cut
test('T40: both cut', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0 },
    { id: 'b', start_time: 2.0, duration: 2.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'cut');
  assert(!seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT'));
});

// Test 41: both crossfade
test('T41: both crossfade', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'crossfade');
  assert(!seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT'));
});

// Test 42: both dip_to_black
test('T42: both dip_to_black', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'independent_fades');
  assert(!seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT'));
});

// Test 43: A=dip_to_black, B=cut
test('T43: dip_to_black/cut', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 0.5 } },
    { id: 'b', start_time: 2.0, duration: 2.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'independent_fades');
  // A fades out in last 15 frames
  const p = seq.planFrame(50);
  assert(p.passes[0].sceneId === 'a' && p.passes[0].opacity < 1.0);
  // B at full opacity
  const pb = seq.planFrame(60);
  assert(pb.passes[0].sceneId === 'b' && pb.passes[0].opacity === 1.0);
});

// Test 44: A=cut, B=dip_to_black
test('T44: cut/dip_to_black', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0 },
    { id: 'b', start_time: 2.0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'independent_fades');
  assert(seq.planFrame(59).passes[0].opacity === 1.0);
  const pb = seq.planFrame(65);
  assert(pb.passes[0].sceneId === 'b' && pb.passes[0].opacity < 1.0);
});

console.log('\n--- Done with batch 2 ---');
