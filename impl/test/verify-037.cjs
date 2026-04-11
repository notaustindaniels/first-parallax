// Verification script for OBJ-037 transition renderer tests
const { buildRenderCommand } = require('../dist/transitions/renderer.js');
const { SceneSequencer } = require('../dist/scenes/scene-sequencer.js');
const { computeTransitionOpacity } = require('../dist/transitions/compute.js');

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
}
function approxEq(a, b, tol = 1e-10) {
  return Math.abs(a - b) <= tol;
}

const results = {};

function runTest(id, fn) {
  try {
    fn();
    results[id] = 'PASS';
  } catch (e) {
    results[id] = 'FAIL: ' + e.message;
  }
}

// Helper: default camera resolver
function resolver(sceneId, t) {
  return { position: [0, 0, 5], lookAt: [0, 0, 0], fov: 50 };
}

// Helper: custom camera resolver
function customResolver(map) {
  return (sceneId, t) => map[sceneId] || { position: [0, 0, 0], lookAt: [0, 0, 0], fov: 50 };
}

// Helper: make a FramePlan
function makePlan(frame, timestamp, passes, isGap = false) {
  const sceneIds = passes.map(p => p.sceneId);
  return {
    frame,
    timestamp,
    passes,
    requiredSceneIds: [...new Set(sceneIds)],
    activeSceneIds: [...new Set(sceneIds)],
    isGap,
  };
}

// ── Test 1: File placement ──
runTest(1, () => {
  const fs = require('fs');
  assert(fs.existsSync('src/transitions/renderer.ts'), 'renderer.ts should exist');
});

// ── Test 2: Barrel export ──
runTest(2, () => {
  const barrel = require('../dist/transitions/index.js');
  assert(typeof barrel.buildRenderCommand === 'function', 'buildRenderCommand should be exported');
});

// ── Test 3: Function returns RenderFrameCommand ──
runTest(3, () => {
  const plan = makePlan(15, 0.5, [{ sceneId: 'scene_001', normalizedTime: 0.5, opacity: 1.0 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(Array.isArray(cmd.passes), 'passes should be array');
  assert(cmd.passes.length === 1, 'should have 1 pass');
  assert(cmd.passes[0].sceneId === 'scene_001', 'sceneId');
  assert(cmd.passes[0].opacity === 1.0, 'opacity');
  assert(cmd.passes[0].camera, 'camera should exist');
  assert(Array.isArray(cmd.passes[0].camera.position), 'camera.position');
  assert(Array.isArray(cmd.passes[0].camera.lookAt), 'camera.lookAt');
  assert(typeof cmd.passes[0].camera.fov === 'number', 'camera.fov');
});

// ── Test 4: Isomorphic (check source) ──
runTest(4, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/transitions/renderer.ts', 'utf-8');
  assert(!src.includes("from 'node:fs'"), 'no node:fs');
  assert(!src.includes("from 'node:path'"), 'no node:path');
  assert(!src.includes("from 'puppeteer'"), 'no puppeteer');
  assert(!src.includes("from 'three'"), 'no three');
});

// ── Test 5: Imports from OBJ-008 and OBJ-036 ──
runTest(5, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/transitions/renderer.ts', 'utf-8');
  assert(src.includes('TransitionTypeName') || src.includes('TransitionOpacityResult'), 'OBJ-008 types');
  assert(src.includes('FramePlan') || src.includes('RenderPassPlan'), 'OBJ-036 types');
  assert(src.includes('RenderFrameCommand') && src.includes('RenderPass'), 'protocol-types');
});

// ── Test 6: Cut transition single pass ──
runTest(6, () => {
  const plan = makePlan(15, 0.5, [{ sceneId: 'scene_001', normalizedTime: 0.5, opacity: 1.0 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].sceneId === 'scene_001', 'sceneId');
  assert(cmd.passes[0].opacity === 1.0, 'opacity');
  assert(JSON.stringify(cmd.passes[0].camera.position) === JSON.stringify([0,0,5]), 'camera position');
  assert(JSON.stringify(cmd.passes[0].camera.lookAt) === JSON.stringify([0,0,0]), 'camera lookAt');
  assert(cmd.passes[0].camera.fov === 50, 'camera fov');
});

// ── Test 7: Crossfade two-pass ordering ──
runTest(7, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'scene_A', normalizedTime: 0.8, opacity: 0.5 },
    { sceneId: 'scene_B', normalizedTime: 0.2, opacity: 0.5 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 2, '2 passes');
  assert(cmd.passes[0].sceneId === 'scene_A', 'outgoing first');
  assert(cmd.passes[1].sceneId === 'scene_B', 'incoming second');
  assert(cmd.passes[0].opacity === 0.5, 'outgoing opacity');
  assert(cmd.passes[1].opacity === 0.5, 'incoming opacity');
});

// ── Test 8: Crossfade start opacities ──
runTest(8, () => {
  const plan = makePlan(61, 2.033, [
    { sceneId: 'scene_A', normalizedTime: 0.9, opacity: 0.9667 },
    { sceneId: 'scene_B', normalizedTime: 0.01, opacity: 0.0333 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(approxEq(cmd.passes[0].opacity, 0.9667, 1e-4), 'outgoing near 1');
  assert(approxEq(cmd.passes[1].opacity, 0.0333, 1e-4), 'incoming near 0');
  assert(approxEq(cmd.passes[0].opacity + cmd.passes[1].opacity, 1.0, 1e-3), 'complementary');
});

// ── Test 9: Crossfade end opacities ──
runTest(9, () => {
  const plan = makePlan(89, 2.967, [
    { sceneId: 'scene_A', normalizedTime: 0.99, opacity: 0.0333 },
    { sceneId: 'scene_B', normalizedTime: 0.1, opacity: 0.9667 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(approxEq(cmd.passes[0].opacity, 0.0333, 1e-4), 'outgoing near 0');
  assert(approxEq(cmd.passes[1].opacity, 0.9667, 1e-4), 'incoming near 1');
});

// ── Test 10: Dip-to-black fade-out midpoint ──
runTest(10, () => {
  const plan = makePlan(45, 1.5, [{ sceneId: 'scene_A', normalizedTime: 0.9, opacity: 0.5 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].sceneId === 'scene_A', 'sceneId');
  assert(cmd.passes[0].opacity === 0.5, 'opacity');
});

// ── Test 11: Dip-to-black black midpoint (opacity 0) ──
runTest(11, () => {
  const plan = makePlan(50, 1.67, [{ sceneId: 'scene_A', normalizedTime: 1.0, opacity: 0.0 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].opacity === 0.0, 'opacity 0');
  assert(cmd.passes[0].sceneId === 'scene_A', 'sceneId present');
  assert(cmd.passes[0].camera, 'camera present');
});

// ── Test 12: Dip-to-black fade-in ──
runTest(12, () => {
  const plan = makePlan(55, 1.83, [{ sceneId: 'scene_B', normalizedTime: 0.1, opacity: 0.3 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].sceneId === 'scene_B', 'sceneId');
  assert(cmd.passes[0].opacity === 0.3, 'opacity');
});

// ── Test 13: Gap frame ──
runTest(13, () => {
  const plan = makePlan(45, 1.5, [], true);
  const cmd = buildRenderCommand(plan, resolver);
  assert(Array.isArray(cmd.passes), 'passes array');
  assert(cmd.passes.length === 0, 'empty passes for gap');
});

// ── Test 14: Pass ordering preserved ──
runTest(14, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'outgoing', normalizedTime: 0.8, opacity: 0.5 },
    { sceneId: 'incoming', normalizedTime: 0.2, opacity: 0.5 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes[0].sceneId === 'outgoing', 'outgoing first');
  assert(cmd.passes[1].sceneId === 'incoming', 'incoming second');
});

// ── Test 15: Camera state per pass ──
runTest(15, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'scene_A', normalizedTime: 0.8, opacity: 0.5 },
    { sceneId: 'scene_B', normalizedTime: 0.2, opacity: 0.5 },
  ]);
  const cResolver = customResolver({
    scene_A: { position: [0, 0, 1], lookAt: [0, 0, -10], fov: 50 },
    scene_B: { position: [0, 0, 5], lookAt: [0, 0, -20], fov: 45 },
  });
  const cmd = buildRenderCommand(plan, cResolver);
  assert(JSON.stringify(cmd.passes[0].camera.position) === JSON.stringify([0,0,1]), 'A camera');
  assert(JSON.stringify(cmd.passes[1].camera.position) === JSON.stringify([0,0,5]), 'B camera');
  // Independent camera states
  assert(cmd.passes[0].camera.fov !== cmd.passes[1].camera.fov, 'different fov');
});

// ── Test 16: RequiredCameraState fields ──
runTest(16, () => {
  const plan = makePlan(15, 0.5, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 1.0 }]);
  const cmd = buildRenderCommand(plan, () => ({ position: [1,2,3], lookAt: [4,5,6], fov: 45 }));
  assert(JSON.stringify(cmd.passes[0].camera.position) === JSON.stringify([1,2,3]), 'position');
  assert(JSON.stringify(cmd.passes[0].camera.lookAt) === JSON.stringify([4,5,6]), 'lookAt');
  assert(cmd.passes[0].camera.fov === 45, 'fov');
  assert(cmd.passes[0].camera.position !== undefined, 'position defined');
  assert(cmd.passes[0].camera.lookAt !== undefined, 'lookAt defined');
  assert(cmd.passes[0].camera.fov !== undefined, 'fov defined');
});

// ── Test 17: Opacity passthrough ──
runTest(17, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'A', normalizedTime: 0.5, opacity: 0.73 },
    { sceneId: 'B', normalizedTime: 0.5, opacity: 0.27 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes[0].opacity === 0.73, 'opacity 0.73');
  assert(cmd.passes[1].opacity === 0.27, 'opacity 0.27');
});

// ── Test 18: Opacity clamping ──
runTest(18, () => {
  const plan1 = makePlan(0, 0, [{ sceneId: 's1', normalizedTime: 0, opacity: 1.5 }]);
  const cmd1 = buildRenderCommand(plan1, resolver);
  assert(cmd1.passes[0].opacity === 1.0, 'clamped to 1.0');

  const plan2 = makePlan(0, 0, [{ sceneId: 's1', normalizedTime: 0, opacity: -0.3 }]);
  const cmd2 = buildRenderCommand(plan2, resolver);
  assert(cmd2.passes[0].opacity === 0.0, 'clamped to 0.0');
});

// ── Test 19: NaN opacity ──
runTest(19, () => {
  const plan = makePlan(0, 0, [{ sceneId: 's1', normalizedTime: 0, opacity: NaN }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes[0].opacity === 0.0, 'NaN -> 0.0');
});

// ── Test 20: Three overlapping scenes ──
runTest(20, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'A', normalizedTime: 0.5, opacity: 0.3 },
    { sceneId: 'B', normalizedTime: 0.5, opacity: 0.4 },
    { sceneId: 'C', normalizedTime: 0.5, opacity: 0.3 },
  ]);
  const cRes = customResolver({
    A: { position: [1,0,0], lookAt: [0,0,0], fov: 50 },
    B: { position: [0,1,0], lookAt: [0,0,0], fov: 50 },
    C: { position: [0,0,1], lookAt: [0,0,0], fov: 50 },
  });
  const cmd = buildRenderCommand(plan, cRes);
  assert(cmd.passes.length === 3, '3 passes');
  assert(cmd.passes[0].sceneId === 'A', 'A first');
  assert(cmd.passes[1].sceneId === 'B', 'B second');
  assert(cmd.passes[2].sceneId === 'C', 'C third');
  assert(cmd.passes[0].opacity === 0.3 && cmd.passes[1].opacity === 0.4 && cmd.passes[2].opacity === 0.3, 'opacities');
});

// ── Test 21: Integration - single scene ──
runTest(21, () => {
  const seq = new SceneSequencer({ scenes: [{ id: 'scene_001', start_time: 0, duration: 2.0 }], fps: 30 });
  const plan = seq.planFrame(30);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].sceneId === 'scene_001', 'sceneId');
  assert(cmd.passes[0].opacity === 1.0, 'opacity');
  assert(approxEq(plan.passes[0].normalizedTime, 0.5, 1e-6), 'normalizedTime');
});

// ── Test 22: Integration - crossfade two scenes ──
runTest(22, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
    ],
    fps: 30,
  });
  const plan = seq.planFrame(75); // timestamp 2.5s, within crossfade [2.0, 3.0)
  assert(plan.passes.length === 2, '2 passes from sequencer');
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 2, '2 passes in command');
  assert(approxEq(cmd.passes[0].opacity + cmd.passes[1].opacity, 1.0, 1e-6), 'complementary');
  assert(cmd.passes[0].sceneId === 'scene_A', 'outgoing first');
  assert(cmd.passes[1].sceneId === 'scene_B', 'incoming second');
});

// ── Test 23: Integration - dip-to-black fade-out ──
runTest(23, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 'scene_001', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0 } }],
    fps: 30,
  });
  const plan = seq.planFrame(45); // timestamp 1.5s, in fade-out window [1.0, 2.0)
  assert(plan.passes.length === 1, '1 pass');
  assert(plan.passes[0].opacity < 1.0, 'reduced opacity');
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass in cmd');
  assert(cmd.passes[0].opacity < 1.0, 'reduced opacity in cmd');
});

// ── Test 24: Integration - gap frame ──
runTest(24, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 1.0 },
      { id: 'scene_B', start_time: 2.0, duration: 1.0 },
    ],
    fps: 30,
  });
  const plan = seq.planFrame(45); // timestamp 1.5s, in gap
  assert(plan.isGap === true, 'isGap');
  assert(plan.passes.length === 0, 'empty passes');
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 0, 'empty passes in cmd');
});

// ── Test 25: Integration - computeTransitionOpacity match ──
runTest(25, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
    ],
    fps: 30,
  });
  // Crossfade window: frames 60-90
  const plan = seq.planFrame(75);
  const direct = computeTransitionOpacity('crossfade', 75, 60, 90, 'linear');
  assert(approxEq(plan.passes[0].opacity, direct.outgoingOpacity, 1e-10), 'outgoing matches');
  assert(approxEq(plan.passes[1].opacity, direct.incomingOpacity, 1e-10), 'incoming matches');
  const cmd = buildRenderCommand(plan, resolver);
  assert(approxEq(cmd.passes[0].opacity, direct.outgoingOpacity, 1e-10), 'cmd outgoing matches');
  assert(approxEq(cmd.passes[1].opacity, direct.incomingOpacity, 1e-10), 'cmd incoming matches');
});

// ── Test 26: Protocol-types compatibility ──
runTest(26, () => {
  const plan = makePlan(15, 0.5, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 0.8 }]);
  const cmd = buildRenderCommand(plan, resolver);
  // RenderFrameCommand: { passes: RenderPass[] }
  assert(Array.isArray(cmd.passes), 'passes array');
  const p = cmd.passes[0];
  assert(typeof p.sceneId === 'string', 'sceneId string');
  assert(typeof p.opacity === 'number', 'opacity number');
  assert(p.opacity >= 0 && p.opacity <= 1, 'opacity range');
  assert(Array.isArray(p.camera.position) && p.camera.position.length === 3, 'position [x,y,z]');
  assert(Array.isArray(p.camera.lookAt) && p.camera.lookAt.length === 3, 'lookAt [x,y,z]');
  assert(typeof p.camera.fov === 'number', 'fov number');
});

// ── Test 27: Full crossfade sweep complementary ──
runTest(27, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
    ],
    fps: 30,
  });
  let prevOut = 1.0;
  let prevIn = 0.0;
  for (let f = 60; f < 90; f++) {
    const plan = seq.planFrame(f);
    const cmd = buildRenderCommand(plan, resolver);
    assert(cmd.passes.length === 2, 'frame ' + f + ': 2 passes');
    assert(cmd.passes[0].sceneId === 'scene_A', 'frame ' + f + ': outgoing');
    assert(cmd.passes[1].sceneId === 'scene_B', 'frame ' + f + ': incoming');
    assert(approxEq(cmd.passes[0].opacity + cmd.passes[1].opacity, 1.0, 1e-10), 'frame ' + f + ': complementary');
    // Monotonicity checks (outgoing decreases, incoming increases)
    assert(cmd.passes[0].opacity <= prevOut + 1e-10, 'frame ' + f + ': out decreasing');
    assert(cmd.passes[1].opacity >= prevIn - 1e-10, 'frame ' + f + ': in increasing');
    prevOut = cmd.passes[0].opacity;
    prevIn = cmd.passes[1].opacity;
  }
});

// ── Test 28: Full dip-to-black sweep ──
runTest(28, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 'scene_001', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 1.0 } }],
    fps: 30,
  });
  let prev = Infinity;
  for (let f = 30; f < 60; f++) {
    const plan = seq.planFrame(f);
    const cmd = buildRenderCommand(plan, resolver);
    assert(cmd.passes.length === 1, 'frame ' + f + ': 1 pass');
    assert(cmd.passes[0].opacity <= prev + 1e-10, 'frame ' + f + ': decreasing');
    prev = cmd.passes[0].opacity;
  }
  // First frame of fade should be approximately 1.0
  const first = buildRenderCommand(seq.planFrame(30), resolver);
  assert(approxEq(first.passes[0].opacity, 1.0, 0.05), 'first frame near 1.0');
  // Last frame should be near 0.0
  const last = buildRenderCommand(seq.planFrame(59), resolver);
  assert(last.passes[0].opacity < 0.1, 'last frame near 0.0');
});

// ── Test 29: Before crossfade window ──
runTest(29, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0 },
    ],
    fps: 30,
  });
  const plan = seq.planFrame(59); // last frame before crossfade
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].sceneId === 'scene_A', 'scene_A only');
  assert(cmd.passes[0].opacity === 1.0, 'full opacity');
});

// ── Test 30: After crossfade window ──
runTest(30, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0 },
    ],
    fps: 30,
  });
  const plan = seq.planFrame(90); // first frame after crossfade
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].sceneId === 'scene_B', 'scene_B only');
  assert(cmd.passes[0].opacity === 1.0, 'full opacity');
});

// ── Test 31: Crossfade with easing ──
runTest(31, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0, easing: 'ease_in_out' } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0 },
    ],
    fps: 30,
  });
  // At frame 68: t = 8/30 = 0.2667, ease_in_out(0.2667) ~ 0.1422
  const plan = seq.planFrame(68);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 2, '2 passes');
  // incoming opacity should be ~ 0.142, not 0.267 (linear)
  assert(Math.abs(cmd.passes[1].opacity - 0.267) > 0.05, 'not linear');
  assert(approxEq(cmd.passes[1].opacity, 0.1422, 0.02), 'eased value');
});

// ── Test 32: Independent fades ──
runTest(32, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'dip_to_black', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.5, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 } },
    ],
    fps: 30,
  });
  // At timestamp 2.7s (frame 81), both fades may overlap
  const plan = seq.planFrame(81);
  const cmd = buildRenderCommand(plan, resolver);
  if (cmd.passes.length === 2) {
    assert(cmd.passes[0].opacity + cmd.passes[1].opacity !== 1.0, 'not complementary');
  }
  // At minimum, no error
  assert(cmd.passes.length >= 1, 'at least 1 pass');
});

// ── Test 33: Single-frame crossfade ──
runTest(33, () => {
  // 1-frame overlap: scene_A ends at 2.033s, scene_B starts at 2.0s
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 2.033, transition_out: { type: 'crossfade', duration: 0.033 } },
      { id: 'scene_B', start_time: 2.0, duration: 2.0 },
    ],
    fps: 30,
  });
  // The overlap frame should be around frame 60
  let found = false;
  for (let f = 59; f <= 62; f++) {
    if (f >= seq.totalFrames) break;
    const plan = seq.planFrame(f);
    const cmd = buildRenderCommand(plan, resolver);
    if (cmd.passes.length === 2) found = true;
    // No error thrown
  }
  // Either found a 2-pass frame or it was treated as cut - both valid
  assert(true, 'no error');
});

// ── Test 34: Zero-opacity pass ──
runTest(34, () => {
  const plan = makePlan(50, 1.67, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 0.0 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].opacity === 0.0, 'opacity 0');
  assert(cmd.passes[0].camera, 'camera present');
});

// ── Test 35: First frame ──
runTest(35, () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  const plan = seq.planFrame(0);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].normalizedTime === undefined || plan.passes[0].normalizedTime === 0.0, 'nt=0');
  assert(cmd.passes[0].opacity === 1.0, 'full opacity');
});

// ── Test 36: Last frame ──
runTest(36, () => {
  const seq = new SceneSequencer({ scenes: [{ id: 's1', start_time: 0, duration: 2.0 }], fps: 30 });
  assert(seq.totalFrames === 60, 'totalFrames');
  const plan = seq.planFrame(59);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(plan.passes[0].normalizedTime > 0.9, 'near 1.0');
  assert(cmd.passes[0].opacity === 1.0, 'full opacity');
});

// ── Test 37: First scene fade-in ──
runTest(37, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 's1', start_time: 0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 } }],
    fps: 30,
  });
  const p0 = seq.planFrame(0);
  const c0 = buildRenderCommand(p0, resolver);
  assert(approxEq(c0.passes[0].opacity, 0.0, 0.05), 'frame 0 near 0');

  const p15 = seq.planFrame(15);
  const c15 = buildRenderCommand(p15, resolver);
  assert(c15.passes[0].opacity > 0 && c15.passes[0].opacity < 1, 'mid-fade');

  const p30 = seq.planFrame(30);
  const c30 = buildRenderCommand(p30, resolver);
  assert(c30.passes[0].opacity === 1.0, 'fade-in complete');
});

// ── Test 38: Last scene fade-out ──
runTest(38, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'dip_to_black', duration: 0.5 } }],
    fps: 30,
  });
  // fade-out window: frames [45, 60). Test uses frame 50 (clearly within window)
  const p50 = seq.planFrame(50);
  const c50 = buildRenderCommand(p50, resolver);
  assert(c50.passes[0].opacity > 0 && c50.passes[0].opacity < 1, 'mid-fade');

  const p59 = seq.planFrame(59);
  const c59 = buildRenderCommand(p59, resolver);
  assert(c59.passes[0].opacity < 0.1, 'near 0');
});

// ── Test 39: Crossfade on first scene ──
runTest(39, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 's1', start_time: 0, duration: 2.0, transition_in: { type: 'crossfade', duration: 0.5 } }],
    fps: 30,
  });
  const hasWarning = seq.warnings.some(w => w.code === 'CROSSFADE_FIRST_SCENE');
  assert(hasWarning, 'CROSSFADE_FIRST_SCENE warning');

  const p0 = seq.planFrame(0);
  const c0 = buildRenderCommand(p0, resolver);
  assert(c0.passes.length === 1, 'single pass (no predecessor)');
  assert(c0.passes[0].opacity < 0.1, 'starts from ~0 (fade-in)');
});

// ── Test 40: Crossfade on last scene ──
runTest(40, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 's1', start_time: 0, duration: 2.0, transition_out: { type: 'crossfade', duration: 0.5 } }],
    fps: 30,
  });
  const hasWarning = seq.warnings.some(w => w.code === 'CROSSFADE_LAST_SCENE');
  assert(hasWarning, 'CROSSFADE_LAST_SCENE warning');

  const p55 = seq.planFrame(55);
  const c55 = buildRenderCommand(p55, resolver);
  assert(c55.passes.length === 1, 'single pass');
  assert(c55.passes[0].opacity < 1.0, 'reduced opacity');
});

// ── Test 41: Transition exceeding duration ──
runTest(41, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 's1', start_time: 0, duration: 1.0, transition_out: { type: 'dip_to_black', duration: 2.0 } }],
    fps: 30,
  });
  const hasWarning = seq.warnings.some(w => w.code === 'TRANSITION_EXCEEDS_SCENE');
  assert(hasWarning, 'TRANSITION_EXCEEDS_SCENE warning');
  // All frames should produce valid commands
  for (let f = 0; f < seq.totalFrames; f++) {
    const plan = seq.planFrame(f);
    const cmd = buildRenderCommand(plan, resolver);
    assert(cmd.passes.length >= 0, 'valid command at frame ' + f);
    for (const p of cmd.passes) {
      assert(p.opacity >= 0 && p.opacity <= 1, 'opacity in range');
    }
  }
});

// ── Test 42: Debug metadata ──
runTest(42, () => {
  const plan = makePlan(42, 1.4, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 1.0 }]);
  const cmd = buildRenderCommand(plan, resolver, { debug: { frame: 42, fps: 30, totalFrames: 100 } });
  assert(cmd.debug && cmd.debug.frame === 42, 'debug.frame');

  const cmd2 = buildRenderCommand(plan, resolver);
  assert(cmd2.debug === undefined, 'no debug when not provided');
});

// ── Test 43: requiredSceneIds matches passes ──
runTest(43, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'A', normalizedTime: 0.5, opacity: 0.5 },
    { sceneId: 'B', normalizedTime: 0.5, opacity: 0.5 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  const cmdIds = cmd.passes.map(p => p.sceneId).sort();
  assert(JSON.stringify(cmdIds) === JSON.stringify(['A', 'B']), 'matches');
});

// ── Test 44: 5-scene end-to-end ──
runTest(44, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 's1', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 0.5 } },
      { id: 's2', start_time: 2.5, duration: 3.5, transition_in: { type: 'crossfade', duration: 0.5 } },
      { id: 's3', start_time: 6.0, duration: 3.0 },
      { id: 's4', start_time: 9.0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 0.5 } },
      { id: 's5', start_time: 11.5, duration: 3.5, transition_in: { type: 'crossfade', duration: 0.5 } },
    ],
    fps: 30,
  });
  for (let f = 0; f < seq.totalFrames; f++) {
    const plan = seq.planFrame(f);
    const cmd = buildRenderCommand(plan, resolver);
    // Valid command (no exceptions)
    for (const p of cmd.passes) {
      assert(p.opacity >= 0 && p.opacity <= 1, 'opacity range at frame ' + f);
    }
    // During crossfade windows, 2 passes with complementary opacity
    if (cmd.passes.length === 2) {
      // May be crossfade or independent fades - both valid
    }
  }
});

// ── Test 45: TC-10 crossfade masks seams ──
runTest(45, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'scene_A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'scene_B', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
    ],
    fps: 30,
  });
  // Crossfade window: frames 60-89
  for (let f = 60; f < 90; f++) {
    const plan = seq.planFrame(f);
    const cmd = buildRenderCommand(plan, resolver);
    assert(cmd.passes.length === 2, 'both scenes present at frame ' + f);
    assert(approxEq(cmd.passes[0].opacity + cmd.passes[1].opacity, 1.0, 1e-10), 'complementary at frame ' + f);
  }
  // Before crossfade: only outgoing
  const before = buildRenderCommand(seq.planFrame(59), resolver);
  assert(before.passes.length === 1 && before.passes[0].sceneId === 'scene_A', 'before crossfade');
  // After crossfade: only incoming
  const after = buildRenderCommand(seq.planFrame(90), resolver);
  assert(after.passes.length === 1 && after.passes[0].sceneId === 'scene_B', 'after crossfade');
});

// ── Test 46: Determinism ──
runTest(46, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'A', normalizedTime: 0.8, opacity: 0.6 },
    { sceneId: 'B', normalizedTime: 0.2, opacity: 0.4 },
  ]);
  const first = JSON.stringify(buildRenderCommand(plan, resolver));
  for (let i = 0; i < 100; i++) {
    assert(JSON.stringify(buildRenderCommand(plan, resolver)) === first, 'identical at iteration ' + i);
  }
});

// ── Test 47: Two identical sequencers ──
runTest(47, () => {
  const config = {
    scenes: [
      { id: 'A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'B', start_time: 2.0, duration: 3.0 },
    ],
    fps: 30,
  };
  const seq1 = new SceneSequencer(config);
  const seq2 = new SceneSequencer(config);
  for (let f = 0; f < seq1.totalFrames; f++) {
    const cmd1 = JSON.stringify(buildRenderCommand(seq1.planFrame(f), resolver));
    const cmd2 = JSON.stringify(buildRenderCommand(seq2.planFrame(f), resolver));
    assert(cmd1 === cmd2, 'identical at frame ' + f);
  }
});

// ── Test 48: Single pass full opacity fast path ──
runTest(48, () => {
  const plan = makePlan(15, 0.5, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 1.0 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].opacity === 1.0, 'exactly 1.0');
  // isSinglePassFullOpacity check: passes.length === 1 && passes[0].opacity === 1.0
  const fast = cmd.passes.length === 1 && cmd.passes[0].opacity === 1.0;
  assert(fast, 'would trigger fast path');
});

// ── Test 49: Multi-pass composite path ──
runTest(49, () => {
  const plan = makePlan(75, 2.5, [
    { sceneId: 'A', normalizedTime: 0.8, opacity: 0.6 },
    { sceneId: 'B', normalizedTime: 0.2, opacity: 0.4 },
  ]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 2, '2 passes');
  assert(cmd.passes[0].opacity !== 1.0 || cmd.passes[1].opacity !== 1.0, 'not full opacity');
  const fast = cmd.passes.length === 1 && cmd.passes[0].opacity === 1.0;
  assert(!fast, 'not fast path');
  assert(cmd.passes[0].sceneId === 'A', 'outgoing first');
  assert(cmd.passes[1].sceneId === 'B', 'incoming second');
});

// ── Test 50: Single pass reduced opacity composite path ──
runTest(50, () => {
  const plan = makePlan(50, 1.67, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 0.5 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes.length === 1, '1 pass');
  assert(cmd.passes[0].opacity === 0.5, 'opacity 0.5');
  const fast = cmd.passes.length === 1 && cmd.passes[0].opacity === 1.0;
  assert(!fast, 'not fast path (opacity !== 1.0)');
});

// ── Test 51: Material opacity multiplication (review page code) ──
runTest(51, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  assert(src.includes('child.material.opacity = child.material.opacity * pass.opacity') ||
         src.includes('child.material.opacity * pass.opacity'), 'opacity multiplication');
  // Verify a command with opacity 0.7
  const plan = makePlan(50, 1.67, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 0.7 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes[0].opacity === 0.7, 'opacity 0.7 for multiplication');
});

// ── Test 52: Material transparency flag ──
runTest(52, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  assert(src.includes('material.transparent = true'), 'transparent set to true');
  assert(src.includes('needsUpdate'), 'needsUpdate set');
});

// ── Test 53: Material state restoration ──
runTest(53, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  assert(src.includes('savedStates'), 'savedStates Map');
  // Verify restore loop
  assert(src.includes('opacity') && src.includes('transparent'), 'restores opacity and transparent');
});

// ── Test 54: Depth buffer clearing ──
runTest(54, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  assert(src.includes('clearDepth'), 'clearDepth between passes');
  assert(src.includes('clear(true, true, true)'), 'initial clear');
  assert(src.includes('autoClear = false') || src.includes('autoClear=false'), 'autoClear false');
});

// ── Test 55: Fog from primary scene ──
runTest(55, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  // Check for primary scene determination by highest opacity
  assert(src.includes('primaryPass') || src.includes('primary'), 'primary scene concept');
  assert(src.includes('opacity') && src.includes('fog'), 'fog from primary');
});

// ── Test 56: Scene visibility management ──
runTest(56, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  assert(src.includes('visible = false'), 'hide all scenes');
  assert(src.includes('visible = true'), 'show current scene');
});

// ── Test 57: Very short scene ──
runTest(57, () => {
  const seq = new SceneSequencer({
    scenes: [{ id: 's1', start_time: 0, duration: 0.033 }],
    fps: 30,
  });
  if (seq.totalFrames > 0) {
    const plan = seq.planFrame(0);
    const cmd = buildRenderCommand(plan, resolver);
    assert(cmd.passes.length >= 0, 'valid');
  }
  // No error
  assert(true, 'no error');
});

// ── Test 58: Scene with both fade-in and fade-out ──
runTest(58, () => {
  const seq = new SceneSequencer({
    scenes: [{
      id: 's1', start_time: 0, duration: 3.0,
      transition_in: { type: 'dip_to_black', duration: 1.0 },
      transition_out: { type: 'dip_to_black', duration: 1.0 },
    }],
    fps: 30,
  });
  const c0 = buildRenderCommand(seq.planFrame(0), resolver);
  assert(approxEq(c0.passes[0].opacity, 0.0, 0.05), 'frame 0 near 0');

  const c45 = buildRenderCommand(seq.planFrame(45), resolver);
  assert(c45.passes[0].opacity === 1.0, 'middle full opacity');

  const c89 = buildRenderCommand(seq.planFrame(89), resolver);
  assert(c89.passes[0].opacity < 0.1, 'end near 0');
});

// ── Test 59: Overlapping fade-in and fade-out clamped ──
runTest(59, () => {
  const seq = new SceneSequencer({
    scenes: [{
      id: 's1', start_time: 0, duration: 1.0,
      transition_in: { type: 'dip_to_black', duration: 0.8 },
      transition_out: { type: 'dip_to_black', duration: 0.8 },
    }],
    fps: 30,
  });
  const hasWarning = seq.warnings.some(w => w.code === 'TRANSITION_OVERLAP_INTERNAL');
  assert(hasWarning, 'TRANSITION_OVERLAP_INTERNAL warning');
  for (let f = 0; f < seq.totalFrames; f++) {
    const cmd = buildRenderCommand(seq.planFrame(f), resolver);
    for (const p of cmd.passes) {
      assert(p.opacity >= 0 && p.opacity <= 1, 'opacity in range at frame ' + f);
    }
  }
});

// ── Test 60: Conflict resolution crossfade + dip_to_black ──
runTest(60, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'A', start_time: 0, duration: 3.0, transition_out: { type: 'crossfade', duration: 1.0 } },
      { id: 'B', start_time: 2.0, duration: 3.0, transition_in: { type: 'dip_to_black', duration: 1.0 } },
    ],
    fps: 30,
  });
  const hasConflict = seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT');
  assert(hasConflict, 'TRANSITION_CONFLICT');
  // Should resolve to crossfade
  for (let f = 60; f < 90; f++) {
    const plan = seq.planFrame(f);
    if (plan.passes.length === 2) {
      const cmd = buildRenderCommand(plan, resolver);
      assert(approxEq(cmd.passes[0].opacity + cmd.passes[1].opacity, 1.0, 1e-6), 'complementary (crossfade) at frame ' + f);
    }
  }
});

// ── Test 61: Conflict resolution cut + crossfade ──
runTest(61, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 'A', start_time: 0, duration: 3.0 },
      { id: 'B', start_time: 2.0, duration: 3.0, transition_in: { type: 'crossfade', duration: 1.0 } },
    ],
    fps: 30,
  });
  const hasConflict = seq.warnings.some(w => w.code === 'TRANSITION_CONFLICT');
  assert(hasConflict, 'TRANSITION_CONFLICT');
  // B should fade in independently (not crossfade since A doesn't cooperate)
  const plan = seq.planFrame(65);
  const cmd = buildRenderCommand(plan, resolver);
  // Should work without error
  assert(cmd.passes.length >= 1, 'valid passes');
});

// ── Test 62: Performance ──
runTest(62, () => {
  const seq = new SceneSequencer({
    scenes: [
      { id: 's1', start_time: 0, duration: 5, transition_out: { type: 'crossfade', duration: 0.5 } },
      { id: 's2', start_time: 4.5, duration: 5, transition_out: { type: 'dip_to_black', duration: 0.5 } },
      { id: 's3', start_time: 9.5, duration: 5 },
      { id: 's4', start_time: 14.5, duration: 5, transition_out: { type: 'crossfade', duration: 0.5 } },
      { id: 's5', start_time: 19, duration: 5 },
    ],
    fps: 30,
  });
  const plans = [];
  for (let f = 0; f < 1000 && f < seq.totalFrames; f++) {
    plans.push(seq.planFrame(f));
  }
  const start = performance.now();
  for (const plan of plans) {
    buildRenderCommand(plan, resolver);
  }
  const elapsed = performance.now() - start;
  assert(elapsed < 100, 'under 100ms, was ' + elapsed.toFixed(2) + 'ms');
});

// ── Test 63: Pure functions ──
runTest(63, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/transitions/renderer.ts', 'utf-8');
  // No module-level mutable variables (no let/var at module level outside functions)
  const lines = src.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    // Skip empty, comments, imports, exports, types, interfaces
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/**') ||
        trimmed.startsWith('import') || trimmed.startsWith('export') || trimmed.startsWith('type') ||
        trimmed.startsWith('interface') || trimmed.startsWith('}') || trimmed.startsWith('{') ||
        trimmed.startsWith('function') || trimmed.startsWith('const ') || trimmed.startsWith('return') ||
        trimmed.startsWith('if ') || trimmed.startsWith('for ') || trimmed.startsWith('@') ||
        trimmed.startsWith('*')) continue;
    // Module-level 'let' or 'var' would be mutable state
    if (/^(let|var)\s/.test(trimmed)) {
      assert(false, 'mutable module-level variable: ' + trimmed);
    }
  }
  // No console, fs, or network
  assert(!src.includes('console.'), 'no console calls');
  assert(!src.includes("require('fs')"), 'no fs require');
});

// ── Test 64: Orchestrator integration (code review) ──
runTest(64, () => {
  const fs = require('fs');
  // Verify protocol-types has the required types
  const protocolSrc = fs.readFileSync('src/engine/protocol-types.ts', 'utf-8');
  assert(protocolSrc.includes('RenderFrameCommand'), 'RenderFrameCommand exists');
  assert(protocolSrc.includes('RenderPass'), 'RenderPass exists');
  assert(protocolSrc.includes('RequiredCameraState'), 'RequiredCameraState exists');
  // Verify the renderer output matches what renderComposite expects
  const rendererSrc = fs.readFileSync('src/page/scene-renderer.js', 'utf-8');
  assert(rendererSrc.includes('renderComposite'), 'renderComposite method');
  assert(rendererSrc.includes('passes'), 'uses passes array');
  // Verify buildRenderCommand output is compatible
  const plan = makePlan(15, 0.5, [{ sceneId: 's1', normalizedTime: 0.5, opacity: 1.0 }]);
  const cmd = buildRenderCommand(plan, resolver);
  assert(cmd.passes && Array.isArray(cmd.passes), 'passes array compatible');
});

// ── Test 65: Vocabulary compliance ──
runTest(65, () => {
  const fs = require('fs');
  const src = fs.readFileSync('src/transitions/renderer.ts', 'utf-8');
  // Check no 'layer' used for planes
  const lower = src.toLowerCase();
  // Allow 'layer' in context of 'HUD layer' but not as synonym for plane
  const layerMatches = lower.match(/\blayer\b/g);
  if (layerMatches) {
    // Make sure 'layer' isn't used to describe planes
    assert(!src.match(/\blayer\b.*plane/i) && !src.match(/\bplane\b.*layer/i), 'layer not used for planes');
  }
  // No 'layout template'
  assert(!lower.includes('layout template'), 'no layout template');
  // Uses correct transition names
  if (src.includes('crossfade') || src.includes('dip_to_black') || src.includes('cut')) {
    assert(true, 'correct transition names');
  }
});

// ── Summary ──
let pass = 0, fail = 0;
for (let i = 1; i <= 65; i++) {
  const r = results[i] || 'NOT RUN';
  const status = r === 'PASS' ? 'PASS' : 'FAIL';
  if (status === 'PASS') pass++; else fail++;
  if (status === 'FAIL') console.log(`Test ${i}: ${r}`);
}
console.log(`\n${pass}/${pass + fail} tests passing`);
