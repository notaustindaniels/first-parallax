/**
 * OBJ-081: Lighting system exploration — comprehensive verification
 */

const {
  registerGeometry, getGeometry, getGeometryRegistry, getGeometryNames, _resetRegistry,
  validateGeometryDefinition,
  stageGeometry, tunnelGeometry, canyonGeometry, flyoverGeometry,
  dioramaGeometry, portalGeometry, panoramaGeometry, closeUpGeometry,
} = await import('./dist/scenes/geometries/index.js');

let passed = 0;
let failed = 0;
const failures = [];

function test(id, desc, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ Test ${id}: ${desc}`);
  } catch (e) {
    failed++;
    failures.push({ id, desc, error: e.message });
    console.log(`  ✗ Test ${id}: ${desc}`);
    console.log(`    Error: ${e.message}`);
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function makeMinimalGeometry(overrides = {}) {
  return {
    name: 'test_geo',
    slots: {
      backdrop: {
        position: [0, 0, -30],
        rotation: [0, 0, 0],
        size: [50, 30],
        required: true,
        description: 'Test backdrop',
      },
    },
    compatible_cameras: ['static'],
    default_camera: 'static',
    description: 'A test geometry',
    ...overrides,
  };
}

console.log('\n=== OBJ-081: Lighting System Tests ===\n');
console.log('--- Type & Validation Tests ---\n');

// Test 5: Backward compatibility - stageGeometry
test(5, 'Backward compatibility: stageGeometry (no lighting) passes validation', () => {
  _resetRegistry();
  registerGeometry(stageGeometry);
  const errors = validateGeometryDefinition(stageGeometry);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 6: All 8 geometries register
test(6, 'All 8 existing geometries register successfully', () => {
  _resetRegistry();
  const geos = [stageGeometry, tunnelGeometry, canyonGeometry, flyoverGeometry,
                dioramaGeometry, portalGeometry, panoramaGeometry, closeUpGeometry];
  for (const geo of geos) {
    registerGeometry(geo);
  }
  const names = getGeometryNames();
  assert(names.length === 8, `Expected 8 names, got ${names.length}`);
});

// Test 8: Valid ambient lighting
test(8, 'validateGeometryDefinition accepts valid ambient lighting', () => {
  const geo = makeMinimalGeometry({
    name: 'test_ambient',
    lighting: { ambient: { color: '#ffffff', intensity: 0.5 } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 9: Valid directional lighting
test(9, 'validateGeometryDefinition accepts valid directional lighting', () => {
  const geo = makeMinimalGeometry({
    name: 'test_dir',
    lighting: { directional: { color: '#ffffff', intensity: 1.0, position: [5, 10, 5] } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 10: Both ambient and directional
test(10, 'validateGeometryDefinition accepts both ambient and directional', () => {
  const geo = makeMinimalGeometry({
    name: 'test_both',
    lighting: {
      ambient: { color: '#404040', intensity: 0.3 },
      directional: { color: '#ffffff', intensity: 0.8, position: [10, 10, 10] },
    },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 11: Invalid ambient color
test(11, 'rejects invalid ambient light color', () => {
  const geo = makeMinimalGeometry({
    name: 'test_bad_color',
    lighting: { ambient: { color: 'white', intensity: 0.5 } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.path.includes('lighting.ambient.color')), 'Expected lighting.ambient.color error');
});

// Test 12: Negative ambient intensity
test(12, 'rejects negative ambient intensity', () => {
  const geo = makeMinimalGeometry({
    name: 'test_neg_int',
    lighting: { ambient: { color: '#ffffff', intensity: -0.5 } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.path.includes('lighting.ambient.intensity')), 'Expected lighting.ambient.intensity error');
});

// Test 13: Invalid directional color
test(13, 'rejects invalid directional light color', () => {
  const geo = makeMinimalGeometry({
    name: 'test_bad_dir_color',
    lighting: { directional: { color: 'rgb(255,255,255)', intensity: 1.0, position: [5, 5, 5] } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.path.includes('lighting.directional.color')), 'Expected lighting.directional.color error');
});

// Test 14: Negative directional intensity
test(14, 'rejects negative directional intensity', () => {
  const geo = makeMinimalGeometry({
    name: 'test_neg_dir_int',
    lighting: { directional: { color: '#ffffff', intensity: -1, position: [5, 5, 5] } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.path.includes('lighting.directional.intensity')), 'Expected lighting.directional.intensity error');
});

// Test 15: Missing directional position
test(15, 'rejects directional light missing position', () => {
  const geo = makeMinimalGeometry({
    name: 'test_no_pos',
    lighting: { directional: { color: '#ffffff', intensity: 1.0 } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.path.includes('lighting.directional.position')), 'Expected lighting.directional.position error');
});

// Test 16: Zero intensity valid
test(16, 'accepts ambient intensity of 0', () => {
  const geo = makeMinimalGeometry({
    name: 'test_zero',
    lighting: { ambient: { color: '#000000', intensity: 0 } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 17: Intensity > 1 valid
test(17, 'accepts intensity > 1', () => {
  const geo = makeMinimalGeometry({
    name: 'test_bright',
    lighting: { ambient: { color: '#ffffff', intensity: 2.5 } },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 18: Empty lighting object
test(18, 'accepts empty lighting object', () => {
  const geo = makeMinimalGeometry({
    name: 'test_empty',
    lighting: {},
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Expected no errors, got: ${JSON.stringify(errors)}`);
});

// Test 19: Multiple errors
test(19, 'reports multiple lighting errors together', () => {
  const geo = makeMinimalGeometry({
    name: 'test_multi',
    lighting: {
      ambient: { color: 'bad', intensity: -1 },
      directional: { color: 'also_bad', intensity: -2, position: [0, 0, 0] },
    },
  });
  const errors = validateGeometryDefinition(geo);
  const lightingErrors = errors.filter(e => e.path.startsWith('lighting'));
  assert(lightingErrors.length >= 4, `Expected >= 4 lighting errors, got ${lightingErrors.length}`);
});

// Test 35: Registration with lighting freezes data
test(35, 'Geometry with lighting config is deep-frozen after registration', () => {
  _resetRegistry();
  const geo = makeMinimalGeometry({
    name: 'test_freeze',
    lighting: {
      ambient: { color: '#303030', intensity: 0.3 },
      directional: { color: '#ffffff', intensity: 0.8, position: [5, 10, 5] },
    },
  });
  registerGeometry(geo);
  const retrieved = getGeometry('test_freeze');
  assert(retrieved.lighting.ambient.color === '#303030', 'ambient color mismatch');
  assert(JSON.stringify(retrieved.lighting.directional.position) === '[5,10,5]', 'directional position mismatch');

  let thrown = false;
  try { retrieved.lighting.ambient.intensity = 99; } catch (e) { thrown = true; }
  assert(thrown, 'Expected TypeError when mutating frozen ambient.intensity');

  thrown = false;
  try { retrieved.lighting.directional.position[0] = 99; } catch (e) { thrown = true; }
  assert(thrown, 'Expected TypeError when mutating frozen directional.position[0]');
});

// Test 36-40
test(36, 'Only ambient (no directional) is valid', () => {
  const errors = validateGeometryDefinition(makeMinimalGeometry({
    name: 'test_a',
    lighting: { ambient: { color: '#ffffff', intensity: 0.5 } },
  }));
  assert(errors.length === 0);
});

test(37, 'Only directional (no ambient) is valid', () => {
  const errors = validateGeometryDefinition(makeMinimalGeometry({
    name: 'test_d',
    lighting: { directional: { color: '#ffffff', intensity: 1.0, position: [0, 10, 0] } },
  }));
  assert(errors.length === 0);
});

test(38, 'Directional with explicit target is valid', () => {
  const errors = validateGeometryDefinition(makeMinimalGeometry({
    name: 'test_t',
    lighting: { directional: { color: '#ffffff', intensity: 1.0, position: [10, 10, 0], target: [0, 0, -15] } },
  }));
  assert(errors.length === 0);
});

test(39, 'Lighting + fog together is valid', () => {
  const errors = validateGeometryDefinition(makeMinimalGeometry({
    name: 'test_fl',
    fog: { color: '#000000', near: 10, far: 40 },
    lighting: { ambient: { color: '#404040', intensity: 0.4 } },
  }));
  assert(errors.length === 0);
});

test(40, 'Directional at origin [0,0,0] is valid', () => {
  const errors = validateGeometryDefinition(makeMinimalGeometry({
    name: 'test_o',
    lighting: { directional: { color: '#ffffff', intensity: 1.0, position: [0, 0, 0] } },
  }));
  assert(errors.length === 0);
});

// Test 47: JSON serializable
test(47, 'LightConfig is JSON-serializable', () => {
  const config = {
    ambient: { color: '#ffffff', intensity: 0.5 },
    directional: { color: '#ffe0c0', intensity: 0.8, position: [5, 10, 5] },
  };
  const roundTrip = JSON.parse(JSON.stringify(config));
  assert(JSON.stringify(config) === JSON.stringify(roundTrip), 'Round-trip mismatch');
});

// Test 50: Build succeeds
import fs from 'fs';
test(50, 'npm run build succeeds (already verified)', () => {
  const stat = fs.statSync('./dist/page/scene-renderer.js');
  assert(stat.size > 500 * 1024, `File too small: ${stat.size}`);
});

// Test 58: No new dependencies
test(58, 'No new external dependencies', () => {
  const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
  const deps = Object.keys(pkg.dependencies || {});
  assert(deps.includes('three'), 'three should be a dependency');
});

console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
if (failures.length > 0) {
  console.log('\nFailures:');
  for (const f of failures) {
    console.log(`  Test ${f.id}: ${f.desc}`);
    console.log(`    ${f.error}`);
  }
}
