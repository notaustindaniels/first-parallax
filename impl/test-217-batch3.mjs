// Test 2: TypeScript interface shape verification (compile-time check)
// Test 73 step 4: Geometry exports have matching name field

import { readFileSync } from 'fs';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.log('  FAIL:', msg); }
}

// Test 2: Verify interface shape in source code
console.log('\n--- Test 2: FPVPreset interface shape ---');
const src = readFileSync('src/scenes/cameras/fpv-presets.ts', 'utf-8');
assert(src.includes('name: string'), 'Has name: string');
assert(src.includes('basePath: string'), 'Has basePath: string');
assert(src.includes('physicsProfile: string'), 'Has physicsProfile: string');
assert(src.includes('Partial<PhysicsCameraConfig>'), 'Has overrides: Partial<PhysicsCameraConfig>');
assert(src.includes('compatibleGeometries: string[]'), 'Has compatibleGeometries: string[]');
assert(src.includes('description: string'), 'Has description: string');
assert(src.includes('lateralOverlay?'), 'Has optional lateralOverlay');
assert(src.includes('amplitude: number'), 'lateralOverlay has amplitude');
assert(src.includes('frequency: number'), 'lateralOverlay has frequency');
assert(src.includes("axis: 'x' | 'y'"), 'lateralOverlay has axis x|y');

// Test 73 step 4: Each geometry file exports a SceneGeometry with matching name
console.log('\n--- Test 73 step 4: Geometry exports ---');
const geos = {
  'tunnel': './dist/scenes/geometries/tunnel.js',
  'stage': './dist/scenes/geometries/stage.js',
  'cylindrical_backdrop': './dist/scenes/geometries/cylindrical_backdrop.js',
  'canyon': './dist/scenes/geometries/canyon.js',
  'cavern': './dist/scenes/geometries/cavern.js',
  'vertical_shaft': './dist/scenes/geometries/vertical_shaft.js',
};

for (const [name, path] of Object.entries(geos)) {
  try {
    const mod = await import(path);
    // Find the export that has the matching name
    let found = false;
    for (const key of Object.keys(mod)) {
      const val = mod[key];
      if (val && typeof val === 'object' && val.name === name) {
        found = true;
        break;
      }
    }
    assert(found, `${name}: has export with name === '${name}'`);
  } catch(e) {
    failed++;
    console.log(`  FAIL: ${name}: ${e.message}`);
  }
}

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
