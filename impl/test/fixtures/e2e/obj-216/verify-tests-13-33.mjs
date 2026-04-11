// Integration tests 13-33 for OBJ-216
import { initRegistries } from '../../../../dist/registry.js';
import { parseManifest, loadManifest, loadManifestFromFile } from '../../../../dist/manifest/loader.js';
import { PlaneAnimator } from '../../../../dist/scenes/plane-animator.js';
import { EnvironmentTransition } from '../../../../dist/scenes/transitions/environment-transition.js';
import { SceneSequencer } from '../../../../dist/scenes/scene-sequencer.js';
import { getPhysicsProfile, isPhysicsProfileName } from '../../../../dist/scenes/cameras/physics-profiles.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(__dirname, 'manifest.json');

let passed = 0;
let failed = 0;

function test(id, desc, fn) {
  try {
    fn();
    console.log('PASS test ' + id + ': ' + desc);
    passed++;
  } catch (e) {
    console.log('FAIL test ' + id + ': ' + desc);
    console.log('  Error: ' + e.message);
    failed++;
  }
}

async function testAsync(id, desc, fn) {
  try {
    await fn();
    console.log('PASS test ' + id + ': ' + desc);
    passed++;
  } catch (e) {
    console.log('FAIL test ' + id + ': ' + desc);
    console.log('  Error: ' + e.message);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

const rawManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

// Test 13: Phase 1 structural Zod validation
test(13, 'Manifest passes Phase 1 Zod validation', () => {
  const result = parseManifest(rawManifest);
  if (!result.success) {
    console.log('  Errors:', JSON.stringify(result.errors, null, 2));
  }
  assert(result.success === true, 'success should be true, got: ' + result.success);
  assert(result.manifest.version === '3.0', 'version 3.0');
  assert(result.manifest.scenes.length === 3, '3 scenes');
});

// Test 14: Phase 2 semantic validation
test(14, 'Manifest passes Phase 2 semantic validation', () => {
  const registryBundle = initRegistries();
  const result = loadManifest(rawManifest, registryBundle.manifestRegistry);
  if (!result.success) {
    console.log('  Errors:', JSON.stringify(result.errors.filter(e => e.severity === 'error'), null, 2));
  }
  assert(result.success === true, 'success should be true');
  const errors = result.success ? [] : result.errors.filter(e => e.severity === 'error');
  assert(errors.length === 0, 'no errors, got ' + errors.length);
});

// Test 15: Stage geometry registration
test(15, 'Stage geometry registered with scene 1 slots', () => {
  const rb = initRegistries();
  assert(rb.manifestRegistry.geometries.has('stage'), 'stage registered');
  const stage = rb.manifestRegistry.geometries.get('stage');
  assert(stage.slots.backdrop, 'has backdrop');
  assert(stage.slots.backdrop.required === true, 'backdrop required');
  assert(stage.slots.floor, 'has floor');
  assert(stage.slots.floor.required === true, 'floor required');
  assert(stage.slots.subject, 'has subject');
  assert(stage.slots.subject.required === true, 'subject required');
  assert(stage.slots.near_fg, 'has near_fg (optional)');
  assert(stage.slots.midground || stage.slots.sky, 'has optional slots');
  assert(stage.compatibleCameras.includes('slow_push_forward'), 'slow_push_forward compatible');
});

// Test 16: Vertical shaft geometry registration
test(16, 'Vertical shaft geometry registered with scene 2 slots', () => {
  const rb = initRegistries();
  assert(rb.manifestRegistry.geometries.has('vertical_shaft'), 'vertical_shaft registered');
  const vs = rb.manifestRegistry.geometries.get('vertical_shaft');
  const requiredSlots = ['surface', 'shaft_north', 'shaft_south', 'shaft_east', 'shaft_west', 'shaft_floor'];
  requiredSlots.forEach(s => {
    assert(vs.slots[s], 'has ' + s);
    assert(vs.slots[s].required === true, s + ' required');
  });
  const optionalSlots = ['embedded_1', 'embedded_2', 'embedded_3', 'sky_above'];
  optionalSlots.forEach(s => {
    assert(vs.slots[s], 'has optional ' + s);
  });
  assert(vs.compatibleCameras.includes('vertical_descent'), 'vertical_descent compatible');
  assert(vs.compatibleCameras.includes('spiral_descent'), 'spiral_descent compatible');
});

// Test 17: Cavern geometry registration
test(17, 'Cavern geometry registered with scene 3 slots', () => {
  const rb = initRegistries();
  assert(rb.manifestRegistry.geometries.has('cavern'), 'cavern registered');
  const cav = rb.manifestRegistry.geometries.get('cavern');
  const requiredSlots = ['ceiling', 'floor', 'left_wall', 'right_wall', 'end_wall'];
  requiredSlots.forEach(s => {
    assert(cav.slots[s], 'has required ' + s);
    assert(cav.slots[s].required === true, s + ' required');
  });
  const optionalSlots = ['light_crack', 'subject', 'left_wall_inner', 'right_wall_inner'];
  optionalSlots.forEach(s => {
    assert(cav.slots[s], 'has optional ' + s);
  });
  assert(cav.compatibleCameras.includes('slow_push_forward'), 'slow_push_forward compatible');
});

// Test 18: Camera presets registered
test(18, 'Camera presets used by manifest are registered', () => {
  const rb = initRegistries();
  assert('slow_push_forward' in rb.cameraRegistry, 'slow_push_forward registered');
  const vertCam = 'vertical_descent' in rb.cameraRegistry || 'spiral_descent' in rb.cameraRegistry;
  assert(vertCam, 'vertical_descent or spiral_descent registered');
  const spf = rb.cameraRegistry['slow_push_forward'];
  assert(typeof spf.evaluate === 'function', 'slow_push_forward has evaluate');
  const result = spf.evaluate(0.5);
  assert(Array.isArray(result.position), 'position is array');
  assert(result.position.length === 3, 'position length 3');
  assert(Array.isArray(result.lookAt), 'lookAt is array');
  assert(result.lookAt.length === 3, 'lookAt length 3');
});

// Test 19: Physics profiles
test(19, 'Physics profiles referenced by manifest exist', () => {
  assert(isPhysicsProfileName('fpv_cinematic') === true, 'fpv_cinematic valid');
  assert(isPhysicsProfileName('fpv_gentle') === true, 'fpv_gentle valid');
  const cine = getPhysicsProfile('fpv_cinematic');
  assert(cine.mass !== undefined, 'has mass');
  assert(cine.stiffness !== undefined, 'has stiffness');
  assert(cine.drag !== undefined, 'has drag');
  assert(cine.lookAtSmoothing !== undefined, 'has lookAtSmoothing');
  assert(cine.maxSpeed !== undefined, 'has maxSpeed');
  const gentle = getPhysicsProfile('fpv_gentle');
  assert(gentle.mass >= 2.0, 'gentle mass >= 2.0, got ' + gentle.mass);
  // Check spring modes
  assert(cine.springMode === 'critical' || cine.mode === 'critical', 'cinematic is critical');
  assert(gentle.springMode === 'overdamped' || gentle.mode === 'overdamped', 'gentle is overdamped');
});

// Test 20: PlaneAnimator - scene 1 subject scale
test(20, 'PlaneAnimator: scene 1 subject scale animation', () => {
  const anim = new PlaneAnimator({
    scale: [
      { time: 0, value: 1.0 },
      { time: 12, value: 1.05, easing: 'ease_in_out' }
    ]
  });
  const s0 = anim.evaluate(0);
  assert(Math.abs(s0.scale[0] - 1.0) < 0.001, 'scale at t=0 is 1.0');
  assert(Math.abs(s0.scale[1] - 1.0) < 0.001, 'scale y at t=0 is 1.0');
  assert(Math.abs(s0.scale[2] - 1.0) < 0.001, 'scale z at t=0 is 1.0');
  const s6 = anim.evaluate(6);
  assert(s6.scale[0] > 1.0 && s6.scale[0] < 1.05, 'scale at t=6 between 1.0 and 1.05');
  const s12 = anim.evaluate(12);
  assert(Math.abs(s12.scale[0] - 1.05) < 0.001, 'scale at t=12 is 1.05');
  assert(anim.hasAnimation() === true, 'hasAnimation');
  assert(anim.getDuration() === 12, 'getDuration');
});

// Test 21: PlaneAnimator - scene 1 near_fg position
test(21, 'PlaneAnimator: scene 1 near_fg position animation', () => {
  const anim = new PlaneAnimator({
    position: [
      { time: 0, value: [0, 0, 0] },
      { time: 12, value: [-0.5, 0, 0], easing: 'linear' }
    ]
  });
  const p0 = anim.evaluate(0);
  assert(Math.abs(p0.positionOffset[0]) < 0.001, 'x at t=0 is 0');
  const p6 = anim.evaluate(6);
  assert(Math.abs(p6.positionOffset[0] - (-0.25)) < 0.01, 'x at t=6 is ~-0.25, got ' + p6.positionOffset[0]);
  const p12 = anim.evaluate(12);
  assert(Math.abs(p12.positionOffset[0] - (-0.5)) < 0.001, 'x at t=12 is -0.5');
  assert(anim.getDuration() === 12, 'getDuration');
});

// Test 22: PlaneAnimator - scene 2 embedded_1 opacity
test(22, 'PlaneAnimator: scene 2 embedded_1 opacity', () => {
  const anim = new PlaneAnimator({
    opacity: [
      { time: 0, value: 0 },
      { time: 2, value: 0 },
      { time: 3, value: 1, easing: 'ease_in' },
      { time: 8, value: 1 }
    ]
  });
  assert(Math.abs(anim.evaluate(0).opacity - 0) < 0.001, 'opacity at t=0');
  assert(Math.abs(anim.evaluate(1).opacity - 0) < 0.001, 'opacity at t=1');
  assert(Math.abs(anim.evaluate(2).opacity - 0) < 0.001, 'opacity at t=2');
  const mid = anim.evaluate(2.5).opacity;
  assert(mid > 0 && mid < 1, 'opacity at t=2.5 between 0 and 1, got ' + mid);
  assert(Math.abs(anim.evaluate(3).opacity - 1) < 0.001, 'opacity at t=3');
  assert(Math.abs(anim.evaluate(8).opacity - 1) < 0.001, 'opacity at t=8');
});

// Test 23: PlaneAnimator - scene 3 light_crack pulsing
test(23, 'PlaneAnimator: scene 3 light_crack pulsing', () => {
  const anim = new PlaneAnimator({
    opacity: [
      { time: 0, value: 0.3 },
      { time: 7, value: 0.8, easing: 'ease_in_out' },
      { time: 13.5, value: 0.3, easing: 'ease_in_out' }
    ]
  });
  assert(Math.abs(anim.evaluate(0).opacity - 0.3) < 0.001, 'opacity at t=0');
  const up = anim.evaluate(3.5).opacity;
  assert(up > 0.3 && up < 0.8, 'opacity at t=3.5 ramping up: ' + up);
  assert(Math.abs(anim.evaluate(7).opacity - 0.8) < 0.001, 'opacity at t=7 peak');
  const down = anim.evaluate(10.5).opacity;
  assert(down > 0.3 && down < 0.8, 'opacity at t=10.5 ramping down: ' + down);
  assert(Math.abs(anim.evaluate(13.5).opacity - 0.3) < 0.01, 'opacity at t=13.5 back to 0.3');
});

// Test 24: PlaneAnimator - scene 3 artifact fade-in
test(24, 'PlaneAnimator: scene 3 artifact fade-in', () => {
  const anim = new PlaneAnimator({
    opacity: [
      { time: 0, value: 0 },
      { time: 6, value: 0 },
      { time: 9, value: 1, easing: 'ease_in' }
    ]
  });
  assert(Math.abs(anim.evaluate(0).opacity) < 0.001, 'opacity at t=0');
  assert(Math.abs(anim.evaluate(5).opacity) < 0.001, 'opacity at t=5');
  assert(Math.abs(anim.evaluate(6).opacity) < 0.001, 'opacity at t=6');
  const mid = anim.evaluate(7.5).opacity;
  assert(mid > 0 && mid < 1, 'opacity at t=7.5 mid-fade: ' + mid);
  assert(Math.abs(anim.evaluate(9).opacity - 1) < 0.001, 'opacity at t=9');
  assert(Math.abs(anim.evaluate(14).opacity - 1) < 0.001, 'opacity at t=14 held');
});

// Test 25: EnvironmentTransition fog interpolation
test(25, 'EnvironmentTransition: descent fog interpolation', () => {
  const et = new EnvironmentTransition({
    type: 'descent',
    duration: 3,
    fogFrom: { color: '#2d5016', near: 15, far: 45 },
    fogTo: { color: '#0a0a0f', near: 3, far: 20 }
  });
  const s0 = et.evaluate(0);
  assert(s0.fogColor.toLowerCase() === '#2d5016', 'fogColor at t=0: ' + s0.fogColor);
  assert(Math.abs(s0.fogNear - 15) < 0.1, 'fogNear at t=0');
  assert(Math.abs(s0.fogFar - 45) < 0.1, 'fogFar at t=0');
  const s05 = et.evaluate(0.5);
  assert(Math.abs(s05.fogNear - 9) < 2, 'fogNear at t=0.5 ~ 9, got ' + s05.fogNear);
  assert(Math.abs(s05.fogFar - 32.5) < 3, 'fogFar at t=0.5 ~ 32.5, got ' + s05.fogFar);
  const s1 = et.evaluate(1);
  assert(s1.fogColor.toLowerCase() === '#0a0a0f', 'fogColor at t=1: ' + s1.fogColor);
  assert(Math.abs(s1.fogNear - 3) < 0.1, 'fogNear at t=1');
  assert(Math.abs(s1.fogFar - 20) < 0.1, 'fogFar at t=1');
  assert(Math.abs(s0.outgoingSceneOpacity - 1.0) < 0.01, 'outgoing at t=0');
  assert(Math.abs(s1.outgoingSceneOpacity - 0.0) < 0.01, 'outgoing at t=1');
  assert(Math.abs(s0.incomingSceneOpacity - 0.0) < 0.01, 'incoming at t=0');
  assert(Math.abs(s1.incomingSceneOpacity - 1.0) < 0.01, 'incoming at t=1');
});

// Test 26: Scene sequencer plans frames
test(26, 'Scene sequencer: plans frames for 3-scene manifest', () => {
  const seq = new SceneSequencer({
    scenes: rawManifest.scenes.map(s => ({
      id: s.id,
      start_time: s.start_time,
      duration: s.duration,
      transition_in: s.transition_in,
      transition_out: s.transition_out
    })),
    fps: 30
  });
  assert(seq.totalFrames === 900, 'totalFrames=900, got ' + seq.totalFrames);
  assert(seq.totalDuration === 30, 'totalDuration=30, got ' + seq.totalDuration);
  const fp0 = seq.planFrame(0);
  assert(fp0.passes.length >= 1, 'frame 0 has passes');
  const hasForest = fp0.passes.some(p => p.sceneId === 'forest_above');
  assert(hasForest, 'frame 0 has forest_above');
  const forestPass = fp0.passes.find(p => p.sceneId === 'forest_above');
  assert(Math.abs(forestPass.normalizedTime) < 0.01, 'normalizedTime near 0');
  assert(Math.abs(forestPass.opacity - 1.0) < 0.01, 'opacity 1.0');
});

// Test 27: Scene sequencer transition between scenes 1 and 2
test(27, 'Scene sequencer: transition region scene 1->2', () => {
  const seq = new SceneSequencer({
    scenes: rawManifest.scenes.map(s => ({
      id: s.id, start_time: s.start_time, duration: s.duration,
      transition_in: s.transition_in, transition_out: s.transition_out
    })),
    fps: 30
  });
  // Scene 1 ends at 12s, scene 2 starts at 10s, overlap is 10-12s
  // Mid-transition: frame at 11s = frame 330
  const midFrame = 330;
  const fp = seq.planFrame(midFrame);
  assert(fp.passes.length >= 2, 'transition frame has 2+ passes, got ' + fp.passes.length);
  const forest = fp.passes.find(p => p.sceneId === 'forest_above');
  const shaft = fp.passes.find(p => p.sceneId === 'shaft_descent');
  assert(forest, 'has forest_above pass');
  assert(shaft, 'has shaft_descent pass');
  assert(forest.opacity < 1.0, 'forest fading out: ' + forest.opacity);
  assert(shaft.opacity > 0.0, 'shaft fading in: ' + shaft.opacity);
});

// Test 28: Scene sequencer crossfade between scenes 2 and 3
test(28, 'Scene sequencer: crossfade scene 2->3', () => {
  const seq = new SceneSequencer({
    scenes: rawManifest.scenes.map(s => ({
      id: s.id, start_time: s.start_time, duration: s.duration,
      transition_in: s.transition_in, transition_out: s.transition_out
    })),
    fps: 30
  });
  // Scene 2 ends at 18s, scene 3 starts at 16.5s, overlap is 16.5-18s
  // Mid-crossfade: frame at 17.25s = frame ~518
  const midFrame = Math.round(17.25 * 30);
  const fp = seq.planFrame(midFrame);
  assert(fp.passes.length >= 2, 'crossfade has 2+ passes');
  const shaft = fp.passes.find(p => p.sceneId === 'shaft_descent');
  const cavern = fp.passes.find(p => p.sceneId === 'cavern_exploration');
  assert(shaft, 'has shaft pass');
  assert(cavern, 'has cavern pass');
});

// Test 29: Scene sequencer plans only scene 3 deep into cavern
test(29, 'Scene sequencer: only scene 3 at t=25s', () => {
  const seq = new SceneSequencer({
    scenes: rawManifest.scenes.map(s => ({
      id: s.id, start_time: s.start_time, duration: s.duration,
      transition_in: s.transition_in, transition_out: s.transition_out
    })),
    fps: 30
  });
  const fp = seq.planFrame(750); // t=25s
  assert(fp.passes.length === 1, '1 pass at frame 750, got ' + fp.passes.length);
  assert(fp.passes[0].sceneId === 'cavern_exploration', 'only cavern');
  assert(Math.abs(fp.passes[0].opacity - 1.0) < 0.01, 'opacity 1.0');
  // normalizedTime = (25 - 16.5) / 13.5 = 8.5/13.5 ≈ 0.63
  const expectedNt = (25 - 16.5) / 13.5;
  assert(Math.abs(fp.passes[0].normalizedTime - expectedNt) < 0.02, 'normalizedTime ~0.63');
});

// Test 30: Animation easing values valid
test(30, 'Animation easing values are valid', () => {
  const validEasings = ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic'];
  const m = rawManifest;
  m.scenes.forEach(scene => {
    Object.entries(scene.planes).forEach(([slot, plane]) => {
      if (!plane.animation) return;
      Object.entries(plane.animation).forEach(([track, keyframes]) => {
        keyframes.forEach((kf, i) => {
          if (kf.easing !== undefined) {
            assert(validEasings.includes(kf.easing),
              scene.id + '.' + slot + '.' + track + '[' + i + '] easing=' + kf.easing);
          }
        });
      });
    });
  });
  // Specific checks
  assert(m.scenes[0].planes.subject.animation.scale[1].easing === 'ease_in_out', 's1 subject');
  assert(m.scenes[0].planes.near_fg.animation.position[1].easing === 'linear', 's1 near_fg');
  const embedded = m.scenes[1].planes.embedded_1.animation.opacity;
  const fadeKf = embedded.find(kf => kf.easing === 'ease_in');
  assert(fadeKf, 's2 embedded_1 ease_in');
  assert(m.scenes[2].planes.light_crack.animation.opacity[1].easing === 'ease_in_out', 's3 light_crack');
});

// Test 31: Physics config validates
test(31, 'Physics configuration validates', () => {
  const m = rawManifest;
  const validProfiles = ['fpv_aggressive', 'fpv_cinematic', 'fpv_gentle', 'drone_whip', 'crane_heavy'];
  const s1Physics = m.scenes[0].camera_params.physics;
  assert(validProfiles.includes(s1Physics.profile), 's1 physics profile valid');
  const s3Physics = m.scenes[2].camera_params.physics;
  assert(validProfiles.includes(s3Physics.profile), 's3 physics profile valid');
});

// Test 32: Transition types valid
test(32, 'Transition types and durations valid', () => {
  const m = rawManifest;
  const validTypes = ['cut', 'crossfade', 'dip_to_black', 'descent', 'ascent', 'environment_morph'];
  const s1out = m.scenes[0].transition_out;
  assert(validTypes.includes(s1out.type), 's1 out type valid: ' + s1out.type);
  assert(s1out.duration > 0, 's1 out duration > 0');
  if (s1out.type === 'descent') {
    assert(s1out.fogFrom, 'descent has fogFrom');
    assert(s1out.fogTo, 'descent has fogTo');
    assert(/^#[0-9a-fA-F]{6}$/.test(s1out.fogFrom.color), 'fogFrom color hex');
    assert(/^#[0-9a-fA-F]{6}$/.test(s1out.fogTo.color), 'fogTo color hex');
  }
  const s2in = m.scenes[1].transition_in;
  assert(validTypes.includes(s2in.type), 's2 in type valid');
  assert(s2in.duration > 0, 's2 in duration > 0');
  const s2out = m.scenes[1].transition_out;
  assert(s2out.type === 'crossfade', 's2 out crossfade');
  assert(s2out.duration > 0, 's2 out duration > 0');
  const s3in = m.scenes[2].transition_in;
  assert(s3in.type === 'crossfade', 's3 in crossfade');
  assert(s3in.duration > 0, 's3 in duration > 0');
});

// Test 33: Plane src paths use relative paths
test(33, 'Plane src paths use relative paths', () => {
  const m = rawManifest;
  m.scenes.forEach(scene => {
    Object.entries(scene.planes).forEach(([slot, plane]) => {
      assert(plane.src.startsWith('./'), scene.id + '.' + slot + ' starts with ./');
      assert(!plane.src.startsWith('/'), scene.id + '.' + slot + ' not absolute');
      assert(!plane.src.includes('..'), scene.id + '.' + slot + ' no traversal');
      assert(plane.src.endsWith('.png'), scene.id + '.' + slot + ' ends with .png');
    });
  });
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
