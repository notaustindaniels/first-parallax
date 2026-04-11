// Test barrel exports
import { EnvironmentTransition } from './dist/scenes/transitions/environment-transition.js';
import { EnvironmentTransition as ET2 } from './dist/scenes/transitions/index.js';
import { EnvironmentTransition as ET3 } from './dist/scenes/index.js';

let passed = 0;
let failed = 0;
function assert(c, m) { if(c) { passed++; console.log('  PASS: '+m); } else { failed++; console.log('  FAIL: '+m); } }

// All three imports should be the same class
assert(EnvironmentTransition === ET2, 'Direct import === transitions/index.ts import');
assert(EnvironmentTransition === ET3, 'Direct import === scenes/index.ts import');

// All work
const t = new EnvironmentTransition({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
assert(t.evaluate(0.5).fogColor !== undefined, 'Instance works via direct import');

const t2 = new ET2({
  type: 'ascent', duration: 4,
  fogFrom: { color: '#0a0a0f', near: 3, far: 20 },
  fogTo: { color: '#87CEEB', near: 20, far: 60 },
});
assert(t2.evaluate(0.5).fogColor !== undefined, 'Instance works via barrel import');

console.log('\n=== RESULTS: ' + passed + ' passed, ' + failed + ' failed ===');
process.exit(failed > 0 ? 1 : 0);
