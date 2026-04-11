const { SceneSequencer, SequencerError } = require('../dist/scenes/scene-sequencer.js');

function test(name, fn) {
  try {
    fn();
    console.log('PASS: ' + name);
  } catch(e) {
    console.log('FAIL: ' + name + ' - ' + e.message);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function assertThrows(fn, code) {
  try { fn(); throw new Error('did not throw'); } catch(e) {
    if (e.message === 'did not throw') throw e;
    if (code && e.code !== code) throw new Error('expected code ' + code + ' got ' + e.code);
  }
}

function approx(a, b, tol) {
  tol = tol || 1e-10;
  return Math.abs(a - b) <= tol;
}

// Test 1: File exists
test('T1: file exists', () => {
  assert(typeof SceneSequencer === 'function');
});

// Test 3: Constructable
test('T3: constructable', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 'scene_001', start_time: 0, duration: 2.0 }], fps: 30 });
  assert(seq.totalFrames !== undefined);
  assert(seq.totalDuration !== undefined);
  assert(seq.fps !== undefined);
  assert(Array.isArray(seq.warnings));
  assert(Array.isArray(seq.timeline));
  assert(Array.isArray(seq.boundaries));
  assert(Array.isArray(seq.edgeTransitions));
});

// Test 4: SequencerError
test('T4: SequencerError', () => {
  const err = new SequencerError('NO_SCENES', 'test', 'scene_001');
  assert(err.code === 'NO_SCENES');
  assert(err.sceneId === 'scene_001');
  assert(err.message === 'test');
  assert(err instanceof Error);
});

// Test 5: NO_SCENES
test('T5: NO_SCENES', () => {
  assertThrows(() => new SceneSequencer({ scenes: [], fps: 30 }), 'NO_SCENES');
});

// Test 6: INVALID_FPS
test('T6: INVALID_FPS', () => {
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: 0 }), 'INVALID_FPS');
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: -10 }), 'INVALID_FPS');
});

// Test 7: NaN/Infinity fps
test('T7: NaN/Infinity fps', () => {
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: NaN }), 'INVALID_FPS');
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: Infinity }), 'INVALID_FPS');
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1 }], fps: -Infinity }), 'INVALID_FPS');
});

// Test 8: duration <= 0
test('T8: duration <= 0', () => {
  try {
    new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 0 }], fps: 30 });
    throw new Error('did not throw');
  } catch(e) {
    assert(e.code === 'INVALID_SCENE_TIMING', 'code=' + e.code);
    assert(e.message.includes('s1'), 'msg should include s1');
  }
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's2', start_time: 0, duration: -1 }], fps: 30 }), 'INVALID_SCENE_TIMING');
});

// Test 9: start_time < 0
test('T9: start_time < 0', () => {
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: -0.5, duration: 1 }], fps: 30 }), 'INVALID_SCENE_TIMING');
});

// Test 10: NaN start_time
test('T10: NaN/Infinity timing', () => {
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: NaN, duration: 1 }], fps: 30 }), 'INVALID_SCENE_TIMING');
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: NaN }], fps: 30 }), 'INVALID_SCENE_TIMING');
  assertThrows(() => new SceneSequencer({ scenes: [{ id: 's1', start_time: Infinity, duration: 1 }], fps: 30 }), 'INVALID_SCENE_TIMING');
});

// Test 11: duplicate IDs
test('T11: duplicate IDs', () => {
  try {
    new SceneSequencer({ scenes: [{ id: 'scene_001', start_time: 0, duration: 1 }, { id: 'scene_001', start_time: 1, duration: 1 }], fps: 30 });
    throw new Error('did not throw');
  } catch(e) {
    assert(e.code === 'DUPLICATE_SCENE_ID');
    assert(e.message.includes('scene_001'));
  }
});

// Test 12: sorting
test('T12: sorting', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'c', start_time: 4, duration: 2 },
    { id: 'a', start_time: 0, duration: 2 },
    { id: 'b', start_time: 2, duration: 2 },
  ], fps: 30 });
  assert(seq.timeline[0].sceneId === 'a');
  assert(seq.timeline[1].sceneId === 'b');
  assert(seq.timeline[2].sceneId === 'c');
  assert(seq.timeline[0].startFrame < seq.timeline[1].startFrame);
  assert(seq.timeline[1].startFrame < seq.timeline[2].startFrame);
});

// Test 13: stable sort
test('T13: stable sort', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'first', start_time: 0, duration: 1 },
    { id: 'second', start_time: 0, duration: 1 },
  ], fps: 30 });
  assert(seq.timeline[0].sceneId === 'first');
  assert(seq.timeline[1].sceneId === 'second');
});

// Test 14: totalDuration/totalFrames single scene
test('T14: single scene totals', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  assert(seq.totalDuration === 2.0, 'totalDuration=' + seq.totalDuration);
  assert(seq.totalFrames === 60, 'totalFrames=' + seq.totalFrames);
  assert(seq.fps === 30);
});

// Test 15: two scenes totalDuration
test('T15: two scenes totalDuration', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 3 },
    { id: 'b', start_time: 2, duration: 5 },
  ], fps: 30 });
  assert(seq.totalDuration === 7.0, 'totalDuration=' + seq.totalDuration);
  assert(seq.totalFrames === 210, 'totalFrames=' + seq.totalFrames);
});

// Test 16: totalFrames = Math.round
test('T16: totalFrames round', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1.5 }], fps: 24 });
  assert(seq.totalDuration === 1.5);
  assert(seq.totalFrames === 36, 'totalFrames=' + seq.totalFrames);
});

// Test 17: timeline entry
test('T17: timeline entry', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  const e = seq.timeline[0];
  assert(e.startFrame === 0);
  assert(e.endFrame === 60);
  assert(e.startTime === 0);
  assert(e.endTime === 2.0);
  assert(e.durationSeconds === 2.0);
});

// Test 18-22: planFrame basics
test('T18: planFrame(0) single scene', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  const p = seq.planFrame(0);
  assert(p.passes.length === 1);
  assert(p.passes[0].sceneId === 's1');
  assert(p.passes[0].opacity === 1.0);
  assert(p.passes[0].normalizedTime === 0.0);
});

test('T19: normalizedTime midpoint', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  const p = seq.planFrame(30);
  assert(approx(p.passes[0].normalizedTime, 0.5, 1e-6), 'nt=' + p.passes[0].normalizedTime);
});

test('T20: last frame normalizedTime < 1', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  const p = seq.planFrame(59);
  assert(approx(p.passes[0].normalizedTime, 59/60, 1e-6), 'nt=' + p.passes[0].normalizedTime);
  assert(p.passes[0].normalizedTime < 1.0);
});

test('T21: requiredSceneIds/activeSceneIds/isGap', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  const p = seq.planFrame(10);
  assert(p.requiredSceneIds.length === 1 && p.requiredSceneIds[0] === 's1');
  assert(p.activeSceneIds.length === 1 && p.activeSceneIds[0] === 's1');
  assert(p.isGap === false);
});

test('T22: frame and timestamp', () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 1.0 }], fps: 30 });
  const p = seq.planFrame(15);
  assert(p.frame === 15);
  assert(approx(p.timestamp, 0.5, 1e-10));
});

// Test 23-24: gap frames
test('T23: gap frames', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 2.0, duration: 1.0 },
  ], fps: 30 });
  const p = seq.planFrame(45);
  assert(p.passes.length === 0);
  assert(p.isGap === true);
  assert(p.requiredSceneIds.length === 0);
  assert(p.activeSceneIds.length === 0);
});

test('T24: gap boundaries', () => {
  const seq = new SceneSequencer({ scenes: [
    { id: 'a', start_time: 0, duration: 1.0 },
    { id: 'b', start_time: 2.0, duration: 1.0 },
  ], fps: 30 });
  assert(seq.planFrame(29).isGap === false && seq.planFrame(29).passes[0].sceneId === 'a');
  assert(seq.planFrame(30).isGap === true);
  assert(seq.planFrame(59).isGap === true);
  assert(seq.planFrame(60).isGap === false && seq.planFrame(60).passes[0].sceneId === 'b');
});

console.log('\n--- Done with batch 1 ---');
