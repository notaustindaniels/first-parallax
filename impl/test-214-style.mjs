import { readFileSync } from 'fs';
const src = readFileSync('src/scenes/transitions/environment-transition.ts', 'utf-8');
let passed = 0, failed = 0;

function assert(c, m) { if(c) { passed++; console.log('  PASS: '+m); } else { failed++; console.log('  FAIL: '+m); } }

// No restricted imports
assert(!src.includes("from 'fs'"), 'No fs import');
assert(!src.includes("from 'path'"), 'No path import');
assert(!src.includes("from 'child_process'"), 'No child_process import');
assert(!src.includes('window'), 'No window reference');
assert(!src.includes('document'), 'No document reference');
assert(!src.includes('navigator'), 'No navigator reference');
assert(!src.includes('THREE'), 'No Three.js import');
assert(!src.includes('remotion'), 'No Remotion');

// Vocabulary check
const srcNoHud = src.replace(/HUD Layer/g, '').replace(/HUD layer/g, '');
assert(!/ layer /i.test(srcNoHud), 'No "layer" usage (except HUD Layer)');
assert(src.includes('plane'), 'Uses "plane" vocabulary');

// JSDoc checks
assert(src.includes('* Configuration for a cross-environment scene transition'), 'Config interface has JSDoc');
assert(src.includes('* Implements cross-environment scene transitions'), 'Class has JSDoc');
assert(src.includes('* Evaluates the transition state at normalized time t'), 'evaluate() has JSDoc');
assert(src.includes('OBJ-214'), 'Module mentions OBJ-214');

console.log('\n=== STYLE: ' + passed + ' passed, ' + failed + ' failed ===');
process.exit(failed > 0 ? 1 : 0);
