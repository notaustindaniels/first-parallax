/**
 * OBJ-044 test: Schema tests (tests 1-11, 32-33, 46, 48)
 */
import { OpacityKeyframeSchema, PlaneRefSchema, ManifestSchema, createRegistry } from './src/manifest/schema.ts';

let pass = 0;
let fail = 0;
function assert(cond, msg) {
  if (cond) { pass++; console.log(`  PASS: ${msg}`); }
  else { fail++; console.log(`  FAIL: ${msg}`); }
}

// Test 1: OpacityKeyframeSchema exists and has time/value fields
console.log('\n--- Test 1: OpacityKeyframeSchema exists ---');
assert(OpacityKeyframeSchema !== undefined, 'OpacityKeyframeSchema is exported');
const kf1 = OpacityKeyframeSchema.parse({ time: 0.5, value: 0.5 });
assert(kf1.time === 0.5 && kf1.value === 0.5, 'Has time and value fields');

// Test 2: Valid keyframe parsing
console.log('\n--- Test 2: Valid keyframe parsing ---');
const kf2a = OpacityKeyframeSchema.parse({ time: 0.0, value: 1.0 });
assert(kf2a.time === 0.0 && kf2a.value === 1.0, 'Parses { time: 0, value: 1 }');
const kf2b = OpacityKeyframeSchema.parse({ time: 0.5, value: 0.5, easing: 'ease_in_out' });
assert(kf2b.easing === 'ease_in_out', 'Preserves easing field');

// Test 3: time bounds [0, 1]
console.log('\n--- Test 3: time bounds ---');
const r3a = OpacityKeyframeSchema.safeParse({ time: -0.1, value: 1.0 });
assert(!r3a.success, 'Rejects time: -0.1');
const r3b = OpacityKeyframeSchema.safeParse({ time: 1.1, value: 1.0 });
assert(!r3b.success, 'Rejects time: 1.1');
const r3c = OpacityKeyframeSchema.safeParse({ time: 0.0, value: 1.0 });
assert(r3c.success, 'Accepts time: 0.0');
const r3d = OpacityKeyframeSchema.safeParse({ time: 1.0, value: 0.0 });
assert(r3d.success, 'Accepts time: 1.0');

// Test 4: value bounds [0, 1]
console.log('\n--- Test 4: value bounds ---');
const r4a = OpacityKeyframeSchema.safeParse({ time: 0.5, value: -0.1 });
assert(!r4a.success, 'Rejects value: -0.1');
const r4b = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 1.5 });
assert(!r4b.success, 'Rejects value: 1.5');
const r4c = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 0.0 });
assert(r4c.success, 'Accepts value: 0.0');
const r4d = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 1.0 });
assert(r4d.success, 'Accepts value: 1.0');

// Test 5: easing defaults to 'linear'
console.log('\n--- Test 5: easing defaults ---');
const kf5a = OpacityKeyframeSchema.parse({ time: 0.0, value: 1.0 });
assert(kf5a.easing === 'linear', 'Defaults to linear');
const kf5b = OpacityKeyframeSchema.parse({ time: 0.0, value: 1.0, easing: 'ease_in' });
assert(kf5b.easing === 'ease_in', 'Preserves ease_in');

// Test 6: valid easing names
console.log('\n--- Test 6: easing validation ---');
for (const name of ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic']) {
  const r = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 0.5, easing: name });
  assert(r.success, `Accepts easing: ${name}`);
}
const r6a = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 0.5, easing: 'bounce' });
assert(!r6a.success, 'Rejects easing: bounce');
const r6b = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 0.5, easing: 'easeInOut' });
assert(!r6b.success, 'Rejects easing: easeInOut');

// Test 7: PlaneRef accepts optional opacity_keyframes
console.log('\n--- Test 7: PlaneRef opacity_keyframes ---');
const r7a = PlaneRefSchema.safeParse({ src: 'img.png' });
assert(r7a.success && r7a.data.opacity_keyframes === undefined, 'No keyframes => undefined');
const r7b = PlaneRefSchema.safeParse({
  src: 'img.png',
  opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }]
});
assert(r7b.success && r7b.data.opacity_keyframes.length === 2, 'Accepts 2 keyframes');

// Test 8: PlaneRef supports both static opacity and keyframes
console.log('\n--- Test 8: static + keyframes coexist ---');
const r8 = PlaneRefSchema.safeParse({
  src: 'img.png', opacity: 0.5,
  opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }]
});
assert(r8.success && r8.data.opacity === 0.5 && r8.data.opacity_keyframes.length === 2, 'Both present');
const r8b = PlaneRefSchema.safeParse({ src: 'img.png', opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }] });
assert(r8b.success && r8b.data.opacity === 1.0, 'Static opacity defaults to 1.0 with keyframes');

// Test 9: min 2 keyframes
console.log('\n--- Test 9: min 2 keyframes ---');
const r9a = PlaneRefSchema.safeParse({ src: 'img.png', opacity_keyframes: [] });
assert(!r9a.success, 'Rejects empty array');
const r9b = PlaneRefSchema.safeParse({ src: 'img.png', opacity_keyframes: [{ time: 0.5, value: 0.5 }] });
assert(!r9b.success, 'Rejects single entry');
const r9c = PlaneRefSchema.safeParse({
  src: 'img.png', opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }]
});
assert(r9c.success, 'Accepts 2 entries');

// Test 10: must be sorted
console.log('\n--- Test 10: sorted by time ---');
const r10a = PlaneRefSchema.safeParse({
  src: 'img.png', opacity_keyframes: [{ time: 0.5, value: 1 }, { time: 0.0, value: 0 }]
});
assert(!r10a.success, 'Rejects descending');
const r10b = PlaneRefSchema.safeParse({
  src: 'img.png', opacity_keyframes: [{ time: 0.0, value: 0 }, { time: 0.5, value: 1 }]
});
assert(r10b.success, 'Accepts ascending');

// Test 11: no duplicate times
console.log('\n--- Test 11: no duplicate times ---');
const r11a = PlaneRefSchema.safeParse({
  src: 'img.png', opacity_keyframes: [{ time: 0.0, value: 0 }, { time: 0.0, value: 1 }]
});
assert(!r11a.success, 'Rejects duplicate time 0.0');
const r11b = PlaneRefSchema.safeParse({
  src: 'img.png', opacity_keyframes: [{ time: 0.0, value: 0 }, { time: 0.5, value: 0.5 }, { time: 0.5, value: 1 }]
});
assert(!r11b.success, 'Rejects duplicate time 0.5');

// Test 32: non-numeric time/value
console.log('\n--- Test 32: non-numeric ---');
const r32a = OpacityKeyframeSchema.safeParse({ time: 'start', value: 1.0 });
assert(!r32a.success, 'Rejects time: string');
const r32b = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 'full' });
assert(!r32b.success, 'Rejects value: string');
const r32c = OpacityKeyframeSchema.safeParse({ time: null, value: 0.5 });
assert(!r32c.success, 'Rejects time: null');

// Test 33: strict rejects unknown fields near opacity_keyframes
console.log('\n--- Test 33: strict unknown fields ---');
const r33a = PlaneRefSchema.safeParse({ src: 'img.png', opacity_keyframe: [{ time: 0, value: 1 }] });
assert(!r33a.success, 'Rejects opacity_keyframe (singular)');
const r33b = PlaneRefSchema.safeParse({ src: 'img.png', opacityKeyframes: [{ time: 0, value: 1 }] });
assert(!r33b.success, 'Rejects opacityKeyframes (camelCase)');

// Test 46: OpacityKeyframe type exported
console.log('\n--- Test 46: type exports ---');
// We already imported OpacityKeyframeSchema, which means OpacityKeyframe is also available
assert(typeof OpacityKeyframeSchema === 'object', 'OpacityKeyframeSchema exported');

// Test 48: strict rejects extra fields on keyframe
console.log('\n--- Test 48: strict keyframe ---');
const r48 = OpacityKeyframeSchema.safeParse({ time: 0.5, value: 0.5, color: 'red' });
assert(!r48.success, 'Rejects unknown key color');

console.log(`\n=== RESULTS: ${pass} passed, ${fail} failed ===`);
