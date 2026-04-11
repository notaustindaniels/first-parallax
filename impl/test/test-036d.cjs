const { SceneSequencer, SequencerError } = require('../dist/scenes/scene-sequencer.js');

function test(name, fn) {
  try { fn(); console.log('PASS: ' + name); } catch(e) { console.log('FAIL: ' + name + ' - ' + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function approx(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-10); }

// Test 76: 5-scene composition with mixed transitions
test('T76: 5-scene mixed', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 's2', start_time: 2.0, duration: 3.0 },
    { id: 's3', start_time: 5.0, duration: 3.0, transition_out: { type: 'dip_to_black', duration: 0.5 } },
    { id: 's4', start_time: 7.5, duration: 2.5, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 's5', start_time: 9.0, duration: 3.0 },
  ], fps: 30 });
  for (let f = 0; f < seq.totalFrames; f++) {
    const p = seq.planFrame(f);
    assert(Array.isArray(p.passes), 'frame ' + f + ' passes not array');
    for (const pass of p.passes) {
      assert(pass.opacity >= 0 && pass.opacity <= 1, 'frame ' + f + ' opacity out of range: ' + pass.opacity);
      assert(pass.normalizedTime >= 0 && pass.normalizedTime <= 1, 'frame ' + f + ' nt out of range: ' + pass.normalizedTime);
    }
    assert(typeof p.isGap === 'boolean');
  }
});

// Test 77: Full sweep 3-scene 90 frames
test('T77: full sweep 3 scenes', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 1.0, duration: 1.0 },
    { id: 'c', start_time: 2.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.totalFrames === 90, 'totalFrames=' + seq.totalFrames);
  for (let f = 0; f < 30; f++) {
    const p = seq.planFrame(f);
    assert(p.passes.length === 1 && p.passes[0].sceneId === 'a' && p.passes[0].opacity === 1.0, 'frame ' + f);
  }
  for (let f = 30; f < 60; f++) {
    const p = seq.planFrame(f);
    assert(p.passes.length === 1 && p.passes[0].sceneId === 'b' && p.passes[0].opacity === 1.0, 'frame ' + f);
  }
  for (let f = 60; f < 90; f++) {
    const p = seq.planFrame(f);
    assert(p.passes.length === 1 && p.passes[0].sceneId === 'c' && p.passes[0].opacity === 1.0, 'frame ' + f);
  }
});

// Test 78: crossfade opacity at exact overlap boundaries
test('T78: crossfade boundary frames', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  // overlap [60, 90)
  const p60 = seq.planFrame(60);
  assert(approx(p60.passes[0].opacity, 1.0, 1e-6), 'f60 out=' + p60.passes[0].opacity);
  assert(approx(p60.passes[1].opacity, 0.0, 1e-6), 'f60 in=' + p60.passes[1].opacity);
  const p89 = seq.planFrame(89);
  assert(p89.passes[0].opacity < 0.1, 'f89 out=' + p89.passes[0].opacity);
  assert(p89.passes[1].opacity > 0.9, 'f89 in=' + p89.passes[1].opacity);
  const p90 = seq.planFrame(90);
  assert(p90.passes.length === 1 && p90.passes[0].sceneId === 'b' && p90.passes[0].opacity === 1.0);
});

// Test 79: fade-out opacity boundary
test('T79: fade-out boundary', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  // Fade [30, 60), at t=0 opacity via ease_in_out(0)=0 so opacity=1-0=1.0
  const p30 = seq.planFrame(30);
  assert(approx(p30.passes[0].opacity, 1.0, 1e-6), 'f30=' + p30.passes[0].opacity);
  const p59 = seq.planFrame(59);
  assert(p59.passes[0].opacity < 0.1, 'f59=' + p59.passes[0].opacity);
});

// Test 80: fade-in opacity boundary
test('T80: fade-in boundary', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  // Fade [0, 15)
  const p0 = seq.planFrame(0);
  assert(approx(p0.passes[0].opacity, 0.0, 1e-6), 'f0=' + p0.passes[0].opacity);
  const p14 = seq.planFrame(14);
  assert(p14.passes[0].opacity > 0.8, 'f14=' + p14.passes[0].opacity);
  const p15 = seq.planFrame(15);
  assert(p15.passes[0].opacity === 1.0, 'f15=' + p15.passes[0].opacity);
});

// Test 81: single scene both in and out dip_to_black
test('T81: both fade in/out', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 }, transition_out: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.planFrame(0).passes[0].opacity < 0.1, 'fade-in start');
  assert(seq.planFrame(29).passes[0].opacity > 0.9, 'fade-in end');
  assert(seq.planFrame(45).passes[0].opacity === 1.0, 'normal section');
  assert(seq.planFrame(60).passes[0].opacity > 0.9, 'fade-out start');
  assert(seq.planFrame(89).passes[0].opacity < 0.1, 'fade-out end');
  assert(seq.edgeTransitions.length === 2, 'edges=' + seq.edgeTransitions.length);
  assert(seq.edgeTransitions.some(e => e.direction === 'in'));
  assert(seq.edgeTransitions.some(e => e.direction === 'out'));
});

// Test 82: empty string id
test('T82: empty id', () => {
  try {
    new SceneSequencer({ scenes: [{ id: '', start_time: 0, duration: 1.0 }], fps: 30 });
    throw new Error('should have thrown');
  } catch (e) {
    assert(e instanceof SequencerError, 'not SequencerError');
    assert(e.message.length > 0, 'empty message');
  }
});

// Test 83: ResolvedBoundary fields for crossfade
test('T83: boundary fields crossfade', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.boundaries.length === 1, 'len=' + seq.boundaries.length);
  const b = seq.boundaries[0];
  assert(b.outgoingSceneId === 'a');
  assert(b.incomingSceneId === 'b');
  assert(b.effectiveType === 'crossfade');
  assert(b.overlapStartFrame === 60, 'start=' + b.overlapStartFrame);
  assert(b.overlapEndFrame === 90, 'end=' + b.overlapEndFrame);
  assert(typeof b.effectiveEasing === 'string');
});

// Test 84: ResolvedBoundary cut fields
test('T84: boundary fields cut', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 2.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'cut');
  assert(seq.boundaries[0].overlapStartFrame === -1);
  assert(seq.boundaries[0].overlapEndFrame === -1);
});

// Test 85: ResolvedBoundary independent_fades fields
test('T85: boundary fields independent_fades', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 } },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'independent_fades');
  assert(seq.boundaries[0].overlapStartFrame >= 0, 'start=' + seq.boundaries[0].overlapStartFrame);
  assert(seq.boundaries[0].overlapEndFrame > seq.boundaries[0].overlapStartFrame);
});

// Test 86: ResolvedEdgeTransition fields
test('T86: edge transition fields', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 0.5 }, transition_out: { type: 'dip_to_black', duration: 0.5 } },
  ], fps: 30 });
  assert(seq.edgeTransitions.length === 2, 'count=' + seq.edgeTransitions.length);
  const inEdge = seq.edgeTransitions.find(e => e.direction === 'in');
  assert(inEdge.sceneId === 's1');
  assert(inEdge.effectiveType === 'fade');
  assert(inEdge.fadeStartFrame === 0, 'inStart=' + inEdge.fadeStartFrame);
  assert(inEdge.fadeEndFrame === 15, 'inEnd=' + inEdge.fadeEndFrame);
  const outEdge = seq.edgeTransitions.find(e => e.direction === 'out');
  assert(outEdge.sceneId === 's1');
  assert(outEdge.effectiveType === 'fade');
  assert(outEdge.fadeStartFrame === 45, 'outStart=' + outEdge.fadeStartFrame);
  assert(outEdge.fadeEndFrame === 60, 'outEnd=' + outEdge.fadeEndFrame);
});

// Test 87: no geometry/camera imports
test('T87: no geometry imports', () => {
  const fs = require('fs');
  const src = fs.readFileSync(require('path').join(__dirname, '..', 'src', 'scenes', 'scene-sequencer.ts'), 'utf-8');
  const importLines = src.split('\n').filter(l => l.trim().startsWith('import'));
  for (const line of importLines) {
    assert(!line.includes('geometries'), 'imports geometries: ' + line);
    assert(!line.includes('camera'), 'imports camera: ' + line);
  }
});

// Test 88: readonly properties
test('T88: readonly properties', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0 },
  ], fps: 30 });
  assert(typeof seq.totalFrames === 'number');
  assert(typeof seq.totalDuration === 'number');
  assert(typeof seq.fps === 'number');
  assert(Array.isArray(seq.warnings));
  assert(Array.isArray(seq.timeline));
  assert(Array.isArray(seq.boundaries));
  assert(Array.isArray(seq.edgeTransitions));
});

// Test 89: large duration
test('T89: large duration', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 60.0 },
  ], fps: 30 });
  assert(seq.totalFrames === 1800, 'frames=' + seq.totalFrames);
  assert(seq.planFrame(0).passes[0].normalizedTime === 0.0);
  assert(approx(seq.planFrame(900).passes[0].normalizedTime, 0.5, 1e-10));
  assert(seq.planFrame(1799).passes[0].normalizedTime < 1.0);
});

// Test 90: gap before scene
test('T90: gap before scene', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 2.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.totalDuration === 3.0, 'dur=' + seq.totalDuration);
  assert(seq.totalFrames === 90, 'frames=' + seq.totalFrames);
  assert(seq.planFrame(0).isGap === true);
  assert(seq.planFrame(59).isGap === true);
  assert(seq.planFrame(60).isGap === false);
});

// Test 91: crossfade overlap from scene timing
test('T91: crossfade uses actual overlap', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 0.5 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  // Actual overlap 30 frames [60,90), spec says 15 frames
  assert(seq.boundaries[0].overlapStartFrame === 60);
  assert(seq.boundaries[0].overlapEndFrame === 90);
  assert(seq.warnings.some(w => w.code === 'TRANSITION_DURATION_MISMATCH'));
  // Verify crossfade happens over 30 frames
  const p65 = seq.planFrame(65);
  assert(p65.passes.length === 2, 'passes at 65=' + p65.passes.length);
  const p85 = seq.planFrame(85);
  assert(p85.passes.length === 2, 'passes at 85=' + p85.passes.length);
});

// Test 92: crossfade with duration 0
test('T92: crossfade duration 0', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'crossfade');
  // Overlap [60,90)
  const p75 = seq.planFrame(75);
  assert(p75.passes.length === 2);
  const sum = p75.passes[0].opacity + p75.passes[1].opacity;
  assert(approx(sum, 1.0, 1e-10), 'sum=' + sum);
});

// Test 93: invalid easing on dip_to_black
test('T93: invalid easing dip_to_black', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'dip_to_black', duration: 1.0, easing: 'invalid_easing' } },
  ], fps: 30 });
  assert(seq.warnings.some(w => w.code === 'INVALID_EASING_FALLBACK'));
  const w = seq.warnings.find(w => w.code === 'INVALID_EASING_FALLBACK');
  assert(w.message.includes('invalid_easing'), 'msg=' + w.message);
  assert(w.sceneId === 's1');
});

// Test 94: frame-to-time conversion
test('T94: frame-to-time', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1.0 },
  ], fps: 24 });
  assert(seq.planFrame(12).timestamp === 12 / 24, 'f12=' + seq.planFrame(12).timestamp);
  assert(seq.planFrame(0).timestamp === 0);
  assert(seq.planFrame(23).timestamp === 23 / 24);
});

// Test 95: time-to-frame Math.round
test('T95: time-to-frame', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0.33, duration: 1.0 },
  ], fps: 30 });
  assert(seq.timeline[0].startFrame === 10, 'start=' + seq.timeline[0].startFrame);
  assert(seq.timeline[0].endFrame === 40, 'end=' + seq.timeline[0].endFrame);
});

// Test 96: single-frame scene
test('T96: single-frame scene', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 1/30 },
  ], fps: 30 });
  assert(seq.totalFrames === 1, 'frames=' + seq.totalFrames);
  const p = seq.planFrame(0);
  assert(p.passes[0].sceneId === 's1');
  assert(p.passes[0].normalizedTime === 0.0);
});

// Test 97: module uses own fade formula, not computeTransitionOpacity for dip_to_black
test('T97: own fade formula', () => {
  const fs = require('fs');
  const src = fs.readFileSync(require('path').join(__dirname, '..', 'src', 'scenes', 'scene-sequencer.ts'), 'utf-8');
  // Should use computeTransitionOpacity for crossfade
  assert(src.includes("computeTransitionOpacity"), 'should import computeTransitionOpacity');
  // Check it's only called with 'crossfade'
  const calls = src.match(/computeTransitionOpacity\([^)]+\)/g) || [];
  for (const call of calls) {
    assert(call.includes('crossfade'), 'call should use crossfade: ' + call);
  }
});

// Test 98: multiple warnings accumulated
test('T98: multiple warnings', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 }, transition_out: { type: 'crossfade', duration: 2.0 } },
    { id: 'b', start_time: 2.0, duration: 3.0 },
  ], fps: 30 });
  // CROSSFADE_FIRST_SCENE + TRANSITION_DURATION_MISMATCH at minimum
  assert(seq.warnings.length >= 2, 'count=' + seq.warnings.length);
  assert(seq.warnings.some(w => w.code === 'CROSSFADE_FIRST_SCENE'));
  for (const w of seq.warnings) {
    assert(w.message.length > 0, 'empty msg');
    assert(typeof w.sceneId === 'string', 'bad sceneId');
  }
});

// Test 99: boundary count
test('T99: boundary count', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 1.0, duration: 1.0 },
    { id: 'c', start_time: 2.0, duration: 1.0 },
    { id: 'd', start_time: 3.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.boundaries.length === 3, 'len=' + seq.boundaries.length);
  assert(seq.boundaries[0].outgoingSceneId === 'a' && seq.boundaries[0].incomingSceneId === 'b');
  assert(seq.boundaries[1].outgoingSceneId === 'b' && seq.boundaries[1].incomingSceneId === 'c');
  assert(seq.boundaries[2].outgoingSceneId === 'c' && seq.boundaries[2].incomingSceneId === 'd');
});

// Test 100: no direct A->C boundary
test('T100: no skip boundary', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 2.0 },
    { id: 'b', start_time: 2.0, duration: 2.0 },
    { id: 'c', start_time: 4.0, duration: 2.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].outgoingSceneId === 'a' && seq.boundaries[0].incomingSceneId === 'b');
  assert(seq.boundaries[1].outgoingSceneId === 'b' && seq.boundaries[1].incomingSceneId === 'c');
  assert(!seq.boundaries.some(b => b.outgoingSceneId === 'a' && b.incomingSceneId === 'c'));
});

// Test 101: single scene no boundaries
test('T101: 1 scene no boundaries', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 's1', start_time: 0, duration: 2.0 },
  ], fps: 30 });
  assert(seq.boundaries.length === 0);
});

// Test 102: no transition fields = all cuts
test('T102: all cuts', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 1.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.boundaries[0].effectiveType === 'cut');
  for (let f = 0; f < 60; f++) {
    assert(seq.planFrame(f).passes[0].opacity === 1.0, 'f' + f);
  }
});

console.log('\n--- Done with batch 4a (76-102) ---');
