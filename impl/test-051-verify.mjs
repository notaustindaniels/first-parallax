import { SLOT_PROMPT_REGISTRY, resolvePromptGuidance, getGuidanceForSlots, getCacheCategory } from './dist/prompts/index.js';

// Test 1: Registry Structure
console.log('=== Registry Structure ===');
console.log('Registry size:', SLOT_PROMPT_REGISTRY.size);
for (const [geo, slots] of SLOT_PROMPT_REGISTRY) {
  console.log(geo + ':', [...slots.keys()].join(', '));
}

// Test basic resolution
console.log('\n=== Resolution Tests ===');
const t1 = resolvePromptGuidance('tunnel', 'floor');
console.log('tunnel/floor:', t1?.geometryName, t1?.perspective, t1?.cacheCategory);

const t2 = resolvePromptGuidance('stage', 'subject');
console.log('stage/subject fallback:', t2?.geometryName);

const t3 = resolvePromptGuidance('unknown_geometry', 'sky');
console.log('unknown/sky fallback:', t3?.geometryName);

const t4 = resolvePromptGuidance('unknown_geometry', 'unknown_slot');
console.log('unknown/unknown:', t4);

const t5 = resolvePromptGuidance('default', 'floor');
console.log('default/floor (should be undefined):', t5);

// Test getGuidanceForSlots
const m1 = getGuidanceForSlots('tunnel', ['floor', 'ceiling', 'left_wall', 'right_wall', 'end_wall']);
console.log('\ntunnel slots:', m1.size, 'all tunnel:', [...m1.values()].every(v => v.geometryName === 'tunnel'));

const m2 = getGuidanceForSlots('stage', ['backdrop', 'sky', 'floor', 'midground', 'subject', 'near_fg']);
console.log('stage slots:', m2.size);
console.log('  backdrop geo:', m2.get('backdrop')?.geometryName);
console.log('  sky geo:', m2.get('sky')?.geometryName);
console.log('  floor geo:', m2.get('floor')?.geometryName);

const m3 = getGuidanceForSlots('stage', ['backdrop', 'sky', 'nonexistent_slot']);
console.log('stage with nonexistent:', m3.size, [...m3.keys()]);

const m4 = getGuidanceForSlots('tunnel', []);
console.log('empty slots:', m4.size);

const m5 = getGuidanceForSlots('totally_unknown', ['sky', 'subject', 'near_fg']);
console.log('unknown geo fallback:', m5.size, [...m5.values()].map(v => v.geometryName));

// Test getCacheCategory
console.log('\n=== Cache Categories ===');
console.log('tunnel/left_wall:', getCacheCategory('tunnel', 'left_wall'));
console.log('canyon/left_wall:', getCacheCategory('canyon', 'left_wall'));
console.log('flyover/ground:', getCacheCategory('flyover', 'ground'));
console.log('tunnel/end_wall:', getCacheCategory('tunnel', 'end_wall'));
console.log('stage/floor:', getCacheCategory('stage', 'floor'));
console.log('unknown/unknown:', getCacheCategory('unknown', 'unknown'));
console.log('future/sky:', getCacheCategory('some_future_geometry', 'sky'));

// Canyon sky perspective
const cs = resolvePromptGuidance('canyon', 'sky');
console.log('\ncanyon sky perspective:', cs?.perspective, 'geo:', cs?.geometryName);

// Validate all entries
console.log('\n=== Content Validation ===');
let totalEntries = 0;
let issues = [];
for (const [geo, slots] of SLOT_PROMPT_REGISTRY) {
  for (const [slot, entry] of slots) {
    totalEntries++;
    if (entry.slotName !== slot) issues.push(geo+'/'+slot+': slotName mismatch');
    if (entry.geometryName !== geo) issues.push(geo+'/'+slot+': geometryName mismatch');
    if (!entry.contentDescription) issues.push(geo+'/'+slot+': empty contentDescription');
    if (!entry.promptTemplate.includes('{theme}')) issues.push(geo+'/'+slot+': missing {theme}');
    if (!entry.themeUsageNote) issues.push(geo+'/'+slot+': empty themeUsageNote');
    if (entry.perspective !== 'frontal' && !entry.perspectiveNotes) issues.push(geo+'/'+slot+': non-frontal without perspectiveNotes');
    if (entry.examplePrompts.length < 2) issues.push(geo+'/'+slot+': <2 examplePrompts');
    if (entry.avoidList.length < 1) issues.push(geo+'/'+slot+': <1 avoidList');
    if (entry.requiresAlpha && !entry.alphaSuffix.includes('transparent background')) issues.push(geo+'/'+slot+': alpha without suffix');
    if (!entry.requiresAlpha && entry.alphaSuffix !== '') issues.push(geo+'/'+slot+': no-alpha with suffix');
  }
}
console.log('Total entries:', totalEntries);
console.log('Issues:', issues.length === 0 ? 'NONE' : issues.join('\n  '));

// Check specific AC-33 requirements
const canyonLW = resolvePromptGuidance('canyon', 'left_wall');
const canyonRW = resolvePromptGuidance('canyon', 'right_wall');
console.log('\n=== AC-33 Canyon Wall Notes ===');
const lwNotes = canyonLW?.perspectiveNotes || '';
const rwNotes = canyonRW?.perspectiveNotes || '';
console.log('left_wall has towering/vertically dramatic:', /towering|vertically dramatic/i.test(lwNotes));
console.log('left_wall contrasts with corridor/tunnel:', /corridor|tunnel/i.test(lwNotes));
console.log('right_wall has towering/vertically dramatic:', /towering|vertically dramatic/i.test(rwNotes));
console.log('right_wall contrasts with corridor/tunnel:', /corridor|tunnel/i.test(rwNotes));

console.log('\n=== ALL CHECKS COMPLETE ===');
