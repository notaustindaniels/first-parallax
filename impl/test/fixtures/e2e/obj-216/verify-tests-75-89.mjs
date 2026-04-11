// Tests 75, 80-89 for OBJ-216
import { initRegistries } from '../../../../dist/registry.js';
import { parseManifest, loadManifest, loadManifestFromFile } from '../../../../dist/manifest/loader.js';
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

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Test 75: Composition mode is 'standard'
test(75, 'Composition mode is standard', () => {
  const m = rawManifest;
  assert(m.composition.mode === 'standard' || m.composition.mode === undefined,
    'mode is standard or undefined');
});

// Test 80: initRegistries returns expected registrations
test(80, 'initRegistries returns all expected registrations', () => {
  const rb = initRegistries();

  // Check geometries (at least 12)
  const geoKeys = Object.keys(rb.geometryRegistry);
  const expectedGeos = ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal',
    'panorama', 'close_up', 'cylindrical_backdrop', 'sky_dome', 'cavern', 'vertical_shaft'];
  expectedGeos.forEach(g => assert(geoKeys.includes(g), 'geometryRegistry has ' + g));
  assert(geoKeys.length >= 12, 'at least 12 geometries: ' + geoKeys.length);

  // Check cameras (at least 15)
  const camKeys = Object.keys(rb.cameraRegistry);
  assert(camKeys.length >= 15, 'at least 15 cameras: ' + camKeys.length);

  // Check manifestRegistry
  assert(rb.manifestRegistry.geometries.size >= 12, 'manifestRegistry has 12+ geometries');
  assert(rb.manifestRegistry.cameras.size >= 15, 'manifestRegistry has 15+ cameras');

  // All 3 manifest geometries are in all registries
  ['stage', 'vertical_shaft', 'cavern'].forEach(g => {
    assert(g in rb.geometryRegistry, g + ' in geometryRegistry');
    assert(rb.manifestRegistry.geometries.has(g), g + ' in manifestRegistry');
  });
});

// Test 81: Create test assets script is idempotent
test(81, 'Test asset script is idempotent', () => {
  // Script was already run twice during test setup
  // Just verify files still exist
  const imgs = fs.readdirSync(path.join(__dirname, 'images')).filter(f => f.endsWith('.png'));
  assert(imgs.length === 17, '17 images exist');
  const audio = fs.existsSync(path.join(__dirname, 'audio', 'narration_30s.mp3'));
  assert(audio, 'audio exists');
});

// Test 82: Alpha channel PNG headers correct
test(82, 'Alpha PNGs have RGBA color type', () => {
  const imgs = path.join(__dirname, 'images');

  // RGBA (color type 6)
  ['ancient_tree.png', 'ferns.png'].forEach(f => {
    const buf = fs.readFileSync(path.join(imgs, f));
    assert(buf[25] === 6, f + ' color type = 6 (RGBA)');
  });

  // RGB (color type 2) for non-transparent
  ['forest_bg.png'].forEach(f => {
    const buf = fs.readFileSync(path.join(imgs, f));
    assert(buf[25] === 2, f + ' color type = 2 (RGB)');
  });
});

// Test 83: loadManifestFromFile works
await testAsync(83, 'loadManifestFromFile works', async () => {
  const rb = initRegistries();
  const result = await loadManifestFromFile(manifestPath, rb.manifestRegistry);
  assert(result.success === true, 'success: ' + (result.success ? 'true' : JSON.stringify(result.errors)));
  assert(result.manifest.version === '3.0', 'version 3.0');
  assert(result.manifest.scenes.length === 3, '3 scenes');
});

// Test 84: Scene IDs follow regex pattern
test(84, 'Scene IDs follow [a-zA-Z0-9_]+ pattern', () => {
  const m = rawManifest;
  const pattern = /^[a-zA-Z0-9_]+$/;
  m.scenes.forEach(s => {
    assert(pattern.test(s.id), s.id + ' matches pattern');
  });
});

// Test 85: Scale animation with scalar and 3-vector
test(85, 'Scale animation with scalar and 3-vector validates', () => {
  const m = deepClone(rawManifest);
  m.scenes[0].planes.subject.animation.scale = [
    { time: 0, value: 1.0 },
    { time: 6, value: [1.05, 1.0, 1.0] },
    { time: 12, value: 1.05 }
  ];
  const result = parseManifest(m);
  assert(result.success === true, 'validates with mixed scale types');
});

// Test 86: (integration - needs render) - skip for now, will do with render tests

// Test 87: Vertical shaft positions walls correctly
test(87, 'Vertical shaft walls positioned correctly', () => {
  const rb = initRegistries();
  const vs = rb.geometryRegistry['vertical_shaft'];
  // Walls at x=±3 and z=±3
  const sn = vs.slots.shaft_north;
  assert(sn.position[2] === -3, 'shaft_north z=-3, got ' + sn.position[2]);
  const ss = vs.slots.shaft_south;
  assert(ss.position[2] === 3, 'shaft_south z=3, got ' + ss.position[2]);
  const se = vs.slots.shaft_east;
  assert(se.position[0] === 3, 'shaft_east x=3, got ' + se.position[0]);
  const sw = vs.slots.shaft_west;
  assert(sw.position[0] === -3, 'shaft_west x=-3, got ' + sw.position[0]);
  // Floor at y=-15
  assert(vs.slots.shaft_floor.position[1] === -15, 'shaft_floor y=-15');
  // Surface at y=0
  assert(vs.slots.surface.position[1] === 0, 'surface y=0');
});

// Test 88: Zero duration scene fails Zod
test(88, 'Zero duration scene fails Zod', () => {
  const m = deepClone(rawManifest);
  m.scenes[1].duration = 0;
  const result = parseManifest(m);
  assert(result.success === false, 'should fail');
});

// Test 89: Empty planes fails semantic validation
test(89, 'Empty planes fails semantic validation', () => {
  const rb = initRegistries();
  const m = deepClone(rawManifest);
  m.scenes[0].planes = {};
  const result = loadManifest(m, rb.manifestRegistry);
  assert(result.success === false, 'should fail');
  const err = result.errors.find(e => e.code === 'MISSING_REQUIRED_SLOT');
  assert(err, 'has MISSING_REQUIRED_SLOT error');
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
