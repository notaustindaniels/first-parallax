// Test registry integration for OBJ-214
// Import geometries (triggers self-registration)
import './dist/scenes/geometries/vertical_shaft.js';
import './dist/scenes/geometries/stage.js';
import './dist/scenes/geometries/cavern.js';
import { getGeometry, getGeometryNames } from './dist/scenes/geometries/registry.js';
import { verticalDescent, spiralDescent, verticalAscent } from './dist/camera/presets/vertical_motion.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

// === Test: vertical_shaft is registered ===
console.log('\n--- Geometry registry ---');
const names = getGeometryNames();
assert(names.includes('vertical_shaft'), 'vertical_shaft registered');
assert(names.includes('stage'), 'stage registered');
assert(names.includes('cavern'), 'cavern registered');

const shaft = getGeometry('vertical_shaft');
assert(shaft !== undefined, 'vertical_shaft exists');
assert(shaft.compatible_cameras.includes('vertical_descent'), 'shaft compatible with vertical_descent');
assert(shaft.compatible_cameras.includes('spiral_descent'), 'shaft compatible with spiral_descent');

// === Test: Camera presets ===
console.log('\n--- Camera presets ---');
assert(verticalDescent !== undefined, 'verticalDescent exists');
assert(verticalDescent.name === 'vertical_descent', 'verticalDescent name correct');
assert(spiralDescent !== undefined, 'spiralDescent exists');
assert(spiralDescent.name === 'spiral_descent', 'spiralDescent name correct');
assert(verticalAscent !== undefined, 'verticalAscent exists');
assert(verticalAscent.name === 'vertical_ascent', 'verticalAscent name correct');

// Test evaluate works
const state = verticalDescent.evaluate(0.5);
assert(state.position !== undefined, 'verticalDescent.evaluate(0.5) returns position');
assert(state.lookAt !== undefined, 'verticalDescent.evaluate(0.5) returns lookAt');
assert(state.fov !== undefined, 'verticalDescent.evaluate(0.5) returns fov');

// verticalDescent compatible with vertical_shaft
assert(verticalDescent.compatibleGeometries.includes('vertical_shaft'), 'verticalDescent compatible with vertical_shaft');

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
