import { isTransitionTypeName, transitionPresets, getTransitionPreset } from './dist/transitions/presets.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

// === Type guard tests ===
console.log('\n--- isTransitionTypeName ---');
assert(isTransitionTypeName('descent') === true, 'descent is valid');
assert(isTransitionTypeName('ascent') === true, 'ascent is valid');
assert(isTransitionTypeName('environment_morph') === true, 'environment_morph is valid');
assert(isTransitionTypeName('cut') === true, 'cut still valid');
assert(isTransitionTypeName('crossfade') === true, 'crossfade still valid');
assert(isTransitionTypeName('dip_to_black') === true, 'dip_to_black still valid');
assert(isTransitionTypeName('teleport') === false, 'teleport is invalid');

// === Preset registry tests ===
console.log('\n--- transitionPresets ---');
assert(transitionPresets.descent !== undefined, 'descent preset exists');
assert(transitionPresets.ascent !== undefined, 'ascent preset exists');
assert(transitionPresets.environment_morph !== undefined, 'environment_morph preset exists');
assert(transitionPresets.descent.requiresDuration === true, 'descent requires duration');
assert(transitionPresets.ascent.requiresDuration === true, 'ascent requires duration');
assert(transitionPresets.environment_morph.requiresDuration === true, 'environment_morph requires duration');
assert(transitionPresets.descent.requiresOverlap === true, 'descent requires overlap');

// === getTransitionPreset tests ===
console.log('\n--- getTransitionPreset ---');
const dp = getTransitionPreset('descent');
assert(dp.description.length > 0, 'descent preset has description');
const ap = getTransitionPreset('ascent');
assert(ap.description.length > 0, 'ascent preset has description');
const mp = getTransitionPreset('environment_morph');
assert(mp.description.length > 0, 'environment_morph preset has description');

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
