// Edge case tests 51-66 for OBJ-216
import { initRegistries } from '../../../../dist/registry.js';
import { parseManifest, loadManifest } from '../../../../dist/manifest/loader.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(__dirname, 'manifest.json');
const rawManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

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

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Test 51: Invalid geometry name fails
test(51, 'Invalid geometry name fails validation', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  m.scenes[1].geometry = 'nonexistent_shaft';
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const geomErr = result.errors.find(e => e.code === 'UNKNOWN_GEOMETRY');
  assert(geomErr, 'has UNKNOWN_GEOMETRY error');
  assert(geomErr.message.includes('nonexistent_shaft'), 'mentions nonexistent_shaft');
});

// Test 52: Incompatible camera fails
test(52, 'Incompatible camera for cavern fails', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  m.scenes[2].camera = 'tunnel_push_forward';
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const err = result.errors.find(e => e.code === 'INCOMPATIBLE_CAMERA');
  assert(err, 'has INCOMPATIBLE_CAMERA error, errors: ' + JSON.stringify(result.errors.map(e => e.code)));
  assert(err.message.includes('tunnel_push_forward') || err.message.includes('cavern'), 'mentions camera or geometry');
});

// Test 53: Missing required slot fails
test(53, 'Missing required ceiling slot for cavern fails', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  delete m.scenes[2].planes.ceiling;
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const err = result.errors.find(e => e.code === 'MISSING_REQUIRED_SLOT');
  assert(err, 'has MISSING_REQUIRED_SLOT error');
  assert(err.message.includes('ceiling'), 'mentions ceiling');
});

// Test 54: Unknown slot name fails
test(54, 'Unknown slot name for vertical_shaft fails', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  m.scenes[1].planes.nonexistent_slot = { src: './images/cave_floor.png' };
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const err = result.errors.find(e => e.code === 'UNKNOWN_SLOT');
  assert(err, 'has UNKNOWN_SLOT error, errors: ' + JSON.stringify(result.errors.map(e => e.code)));
  assert(err.message.includes('nonexistent_slot'), 'mentions nonexistent_slot');
});

// Test 55: Invalid physics profile fails Zod
test(55, 'Invalid physics profile fails Zod', () => {
  const m = deepClone(rawManifest);
  m.scenes[0].camera_params.physics.profile = 'invalid_profile';
  const result = parseManifest(m);
  assert(result.success === false, 'should fail');
});

// Test 56: Negative keyframe time fails Zod
test(56, 'Negative keyframe time fails Zod', () => {
  const m = deepClone(rawManifest);
  m.scenes[2].planes.subject.animation.opacity[0].time = -1;
  const result = parseManifest(m);
  assert(result.success === false, 'should fail');
});

// Test 57: Opacity > 1 fails Zod
test(57, 'Opacity > 1 fails Zod', () => {
  const m = deepClone(rawManifest);
  m.scenes[2].planes.subject.animation.opacity[2].value = 1.5;
  const result = parseManifest(m);
  assert(result.success === false, 'should fail');
});

// Test 58: Descent with duration=0 fails
test(58, 'Descent with duration=0 fails', () => {
  const m = deepClone(rawManifest);
  m.scenes[0].transition_out.duration = 0;
  const result = parseManifest(m);
  // Duration must be > 0 for non-cut transitions
  // Check if it fails or if we need to check for it
  if (!result.success) {
    // Good - it fails
  } else {
    // parseManifest may allow duration=0 at Zod level, semantic validation may catch it
    const rb = initRegistries();
    const result2 = loadManifest(m, rb.manifestRegistry);
    assert(!result2.success || result2.warnings.some(w => w.message.includes('duration')),
      'should fail or warn about zero duration');
  }
});

// Test 59: Invalid fog color format fails
test(59, 'Invalid fog color (missing #) fails', () => {
  const m = deepClone(rawManifest);
  m.scenes[0].transition_out.fogFrom.color = '2d5016';
  const result = parseManifest(m);
  assert(result.success === false, 'should fail');
});

// Test 60: Duplicate scene IDs fails
test(60, 'Duplicate scene IDs fails', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  m.scenes[2].id = 'forest_above';
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const err = result.errors.find(e => e.code === 'DUPLICATE_SCENE_ID');
  assert(err, 'has DUPLICATE_SCENE_ID error');
  assert(err.message.includes('forest_above'), 'mentions forest_above');
});

// Test 61: Scenes out of order produces warning
test(61, 'Scenes out of order produces warning', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  // Swap scene order: put scene 3 first in array (but keep start_times)
  const temp = m.scenes[0];
  m.scenes[0] = m.scenes[2];
  m.scenes[2] = temp;
  const result = loadManifest(m, rb.manifestRegistry);
  // Should succeed but with warning
  if (result.success) {
    const orderWarn = result.warnings.find(w => w.code === 'SCENE_ORDER_MISMATCH');
    assert(orderWarn, 'has SCENE_ORDER_MISMATCH warning');
    assert(orderWarn.severity === 'warning', 'is warning severity');
  } else {
    // Might still fail for other reasons, check errors
    const orderWarn = result.errors.find(e => e.code === 'SCENE_ORDER_MISMATCH');
    assert(orderWarn, 'has SCENE_ORDER_MISMATCH in errors');
    assert(orderWarn.severity === 'warning', 'is warning not error');
  }
});

// Test 62: Overlapping scenes without transitions fails
test(62, 'Overlapping scenes without transitions fails', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  // Remove all transitions
  delete m.scenes[0].transition_out;
  delete m.scenes[1].transition_in;
  delete m.scenes[1].transition_out;
  delete m.scenes[2].transition_in;
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const err = result.errors.find(e => e.code === 'SCENE_OVERLAP');
  assert(err, 'has SCENE_OVERLAP error');
});

// Test 63: Geometry registry provides correct objects
test(63, 'Geometry registry provides correct SceneGeometry objects', () => {
  const rb = initRegistries();
  const stage = rb.geometryRegistry['stage'];
  assert(stage, 'stage in geometryRegistry');
  assert(stage.slots.backdrop, 'stage has backdrop');
  assert(stage.slots.floor, 'stage has floor');
  assert(stage.slots.subject, 'stage has subject');

  const vs = rb.geometryRegistry['vertical_shaft'];
  assert(vs, 'vertical_shaft in geometryRegistry');
  assert(vs.slots.surface, 'shaft has surface');
  assert(vs.slots.shaft_north, 'shaft has shaft_north');

  const cav = rb.geometryRegistry['cavern'];
  assert(cav, 'cavern in geometryRegistry');
  assert(cav.slots.ceiling, 'cavern has ceiling');
  assert(cav.slots.floor, 'cavern has floor');

  // Verify each has name, slots with position/rotation/size/required/description
  [stage, vs, cav].forEach(geo => {
    assert(geo.name, 'has name');
    assert(geo.compatible_cameras && geo.compatible_cameras.length > 0, 'has compatible_cameras');
    Object.entries(geo.slots).forEach(([name, slot]) => {
      assert(Array.isArray(slot.position) && slot.position.length === 3, name + ' has position');
      assert(Array.isArray(slot.rotation) && slot.rotation.length === 3, name + ' has rotation');
      assert(Array.isArray(slot.size) && slot.size.length === 2, name + ' has size');
      assert(typeof slot.required === 'boolean', name + ' has required');
      assert(typeof slot.description === 'string', name + ' has description');
    });
  });
});

// Test 64: Camera presets evaluate correctly
test(64, 'Camera presets evaluate correctly', () => {
  const rb = initRegistries();
  const spf = rb.cameraRegistry['slow_push_forward'];
  const p0 = spf.evaluate(0);
  const p1 = spf.evaluate(1);
  assert(p0.position[2] !== p1.position[2], 'Z changes from t=0 to t=1');
  // Camera pushes forward = Z decreases (more negative)
  assert(p1.position[2] < p0.position[2], 'Z decreases (pushes forward)');

  const vd = rb.cameraRegistry['vertical_descent'] || rb.cameraRegistry['spiral_descent'];
  assert(vd, 'vertical camera exists');
  const v0 = vd.evaluate(0);
  const v1 = vd.evaluate(1);
  assert(v1.position[1] < v0.position[1], 'Y decreases (descends)');

  [p0, p1, v0, v1].forEach(state => {
    assert(Array.isArray(state.position) && state.position.length === 3, 'position is [x,y,z]');
    assert(Array.isArray(state.lookAt) && state.lookAt.length === 3, 'lookAt is [x,y,z]');
  });
});

// Test 65: Manifest maps slots correctly to geometry definitions
test(65, 'Manifest maps slots correctly', () => {
  const rb = initRegistries();
  const m = rawManifest;

  // Scene 1 (stage): required backdrop, floor, subject + optional near_fg
  const stageSlots = rb.manifestRegistry.geometries.get('stage').slots;
  const s1PlaneKeys = Object.keys(m.scenes[0].planes);
  assert(s1PlaneKeys.includes('backdrop'), 's1 has backdrop');
  assert(s1PlaneKeys.includes('floor'), 's1 has floor');
  assert(s1PlaneKeys.includes('subject'), 's1 has subject');
  assert(s1PlaneKeys.includes('near_fg'), 's1 has near_fg');
  s1PlaneKeys.forEach(k => assert(stageSlots[k], k + ' is valid stage slot'));

  // Scene 2 (shaft): all required + optional embedded
  const shaftSlots = rb.manifestRegistry.geometries.get('vertical_shaft').slots;
  const s2PlaneKeys = Object.keys(m.scenes[1].planes);
  ['surface', 'shaft_north', 'shaft_south', 'shaft_east', 'shaft_west', 'shaft_floor'].forEach(k =>
    assert(s2PlaneKeys.includes(k), 's2 has required ' + k));
  s2PlaneKeys.forEach(k => assert(shaftSlots[k], k + ' is valid shaft slot'));

  // Scene 3 (cavern): all required + optional light_crack, subject
  const cavernSlots = rb.manifestRegistry.geometries.get('cavern').slots;
  const s3PlaneKeys = Object.keys(m.scenes[2].planes);
  ['ceiling', 'floor', 'left_wall', 'right_wall', 'end_wall'].forEach(k =>
    assert(s3PlaneKeys.includes(k), 's3 has required ' + k));
  s3PlaneKeys.forEach(k => assert(cavernSlots[k], k + ' is valid cavern slot'));
});

// Test 66: Animation keyframe times within scene duration
test(66, 'Animation keyframe times within scene duration', () => {
  const m = rawManifest;
  m.scenes.forEach(scene => {
    Object.entries(scene.planes).forEach(([slot, plane]) => {
      if (!plane.animation) return;
      Object.entries(plane.animation).forEach(([track, keyframes]) => {
        keyframes.forEach((kf, i) => {
          assert(kf.time >= 0, scene.id + '.' + slot + '.' + track + '[' + i + '] time >= 0');
          assert(kf.time <= scene.duration,
            scene.id + '.' + slot + '.' + track + '[' + i + '] time=' + kf.time + ' <= duration=' + scene.duration);
        });
      });
    });
  });
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
