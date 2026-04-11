import { SLOT_PROMPT_REGISTRY, resolvePromptGuidance, getGuidanceForSlots, getCacheCategory } from './dist/prompts/index.js';

let pass = 0;
let fail = 0;
function assert(cond, msg) {
  if (cond) { pass++; } else { fail++; console.log('FAIL:', msg); }
}

// Test 36: top_down examplePrompts shouldn't have horizon/centered/eye-level
for (const [geo, slots] of SLOT_PROMPT_REGISTRY) {
  for (const [slot, entry] of slots) {
    if (entry.perspective === 'top_down') {
      for (const prompt of entry.examplePrompts) {
        const lower = prompt.toLowerCase();
        assert(!lower.includes('horizon'), `${geo}/${slot} top_down prompt has 'horizon': ${prompt}`);
        assert(!lower.includes('centered composition'), `${geo}/${slot} top_down prompt has 'centered composition'`);
        assert(!lower.includes('eye-level') && !lower.includes('eye level'), `${geo}/${slot} top_down prompt has 'eye-level'`);
      }
    }
  }
}

// Test 37: side perspective shouldn't have signage
for (const [geo, slots] of SLOT_PROMPT_REGISTRY) {
  for (const [slot, entry] of slots) {
    if (entry.perspective === 'side') {
      for (const prompt of entry.examplePrompts) {
        assert(!prompt.toLowerCase().includes('signage'), `${geo}/${slot} side prompt has 'signage'`);
      }
    }
  }
}

// Test 51: default subject examples all contain 'transparent background'
const subj = resolvePromptGuidance('default', 'subject');
for (const prompt of subj.examplePrompts) {
  assert(prompt.toLowerCase().includes('transparent background'), `subject example missing 'transparent background': ${prompt.slice(0,50)}`);
}

// Test 56: stage floor perspectiveNotes mentions shallower than tunnel
const sf = resolvePromptGuidance('stage', 'floor');
assert(sf.perspectiveNotes.toLowerCase().includes('shallow'), 'stage floor perspectiveNotes should mention shallower');

// Test 65: same slot name different perspective
const defSky = resolvePromptGuidance('default', 'sky');
const canSky = resolvePromptGuidance('canyon', 'sky');
assert(defSky.perspective === 'frontal', 'default sky is frontal');
assert(canSky.perspective === 'bottom_up', 'canyon sky is bottom_up');
assert(defSky.perspective !== canSky.perspective, 'different perspectives for same slot name');

// Test 72: getGuidanceForSlots and resolvePromptGuidance consistency
const m = getGuidanceForSlots('tunnel', ['floor', 'ceiling', 'end_wall']);
for (const [slotName, guidance] of m) {
  const resolved = resolvePromptGuidance('tunnel', slotName);
  assert(guidance === resolved, `consistency check for tunnel/${slotName}`);
}

// Test 74: flyover near_fg resolves to something
const fnf = resolvePromptGuidance('flyover', 'near_fg');
assert(fnf !== undefined, 'flyover near_fg should resolve (default fallback)');

// Test 80: cross-geometry cache consistency
assert(getCacheCategory('tunnel', 'floor') === 'floor', 'tunnel floor -> floor');
assert(getCacheCategory('stage', 'floor') === 'floor', 'stage floor -> floor');
assert(getCacheCategory('canyon', 'floor') === 'floor', 'canyon floor -> floor');
assert(getCacheCategory('flyover', 'ground') === 'floor', 'flyover ground -> floor');
assert(getCacheCategory('tunnel', 'left_wall') === 'wall', 'tunnel left_wall -> wall');
assert(getCacheCategory('canyon', 'left_wall') === 'wall', 'canyon left_wall -> wall');
assert(getCacheCategory('flyover', 'landmark_far') === 'landmark', 'flyover landmark_far -> landmark');
assert(getCacheCategory('default', 'back_wall') === 'backdrop', 'default back_wall -> backdrop');
assert(getCacheCategory('tunnel', 'end_wall') === 'backdrop', 'tunnel end_wall -> backdrop');
assert(getCacheCategory('stage', 'backdrop') === 'backdrop', 'stage backdrop -> backdrop');
assert(getCacheCategory('default', 'sky') === 'sky', 'default sky -> sky');
assert(getCacheCategory('tunnel', 'ceiling') === 'ceiling', 'tunnel ceiling -> ceiling');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
