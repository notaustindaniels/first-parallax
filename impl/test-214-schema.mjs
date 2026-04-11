import { TransitionSchema, ManifestSchema } from './dist/manifest/schema.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

// === Test: TransitionSchema accepts descent ===
console.log('\n--- Schema: descent type ---');
const r1 = TransitionSchema.safeParse({ type: 'descent', duration: 4 });
assert(r1.success, 'descent with duration 4 validates');

const r1b = TransitionSchema.safeParse({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
  shaftGeometry: 'vertical_shaft',
  cameraPath: 'spiral_descent',
});
assert(r1b.success, 'descent with extended fields validates');

// === Test: TransitionSchema accepts ascent ===
console.log('\n--- Schema: ascent type ---');
const r2 = TransitionSchema.safeParse({ type: 'ascent', duration: 4 });
assert(r2.success, 'ascent with duration 4 validates');

// === Test: TransitionSchema accepts environment_morph ===
console.log('\n--- Schema: environment_morph type ---');
const r3 = TransitionSchema.safeParse({ type: 'environment_morph', duration: 3 });
assert(r3.success, 'environment_morph with duration 3 validates');

// === Test: TransitionSchema rejects unknown types ===
console.log('\n--- Schema: unknown types rejected ---');
const r4 = TransitionSchema.safeParse({ type: 'teleport', duration: 2 });
assert(!r4.success, 'teleport rejected');
const r4b = TransitionSchema.safeParse({ type: 'warp', duration: 1 });
assert(!r4b.success, 'warp rejected');

// === Test: duration > 0 required ===
console.log('\n--- Schema: duration > 0 required ---');
const r5 = TransitionSchema.safeParse({ type: 'descent', duration: 0 });
assert(!r5.success, 'descent with duration 0 rejected');
const r5b = TransitionSchema.safeParse({ type: 'ascent', duration: -1 });
assert(!r5b.success, 'ascent with duration -1 rejected');

// === Test: Existing types still work ===
console.log('\n--- Schema: backward compatibility ---');
const r6a = TransitionSchema.safeParse({ type: 'cut', duration: 0 });
assert(r6a.success, 'cut still validates');
const r6b = TransitionSchema.safeParse({ type: 'crossfade', duration: 1.5 });
assert(r6b.success, 'crossfade still validates');
const r6c = TransitionSchema.safeParse({ type: 'dip_to_black', duration: 2.0 });
assert(r6c.success, 'dip_to_black still validates');

// === Test: Full manifest with descent ===
console.log('\n--- Schema: full manifest with descent ---');
const manifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    {
      id: 'scene_above',
      duration: 12,
      start_time: 0,
      geometry: 'stage',
      camera: 'slow_push_forward',
      transition_out: { type: 'descent', duration: 4 },
      planes: { backdrop: { src: './img/bg.png' } },
    },
    {
      id: 'scene_shaft',
      duration: 8,
      start_time: 8,
      geometry: 'vertical_shaft',
      camera: 'vertical_descent',
      planes: { shaft_north: { src: './img/n.png' }, shaft_south: { src: './img/s.png' }, shaft_east: { src: './img/e.png' }, shaft_west: { src: './img/w.png' }, surface: { src: './img/surface.png' }, shaft_floor: { src: './img/floor.png' } },
    },
    {
      id: 'scene_cavern',
      duration: 15,
      start_time: 16,
      geometry: 'cavern',
      camera: 'slow_push_forward',
      planes: { ceiling: { src: './img/ceil.png' } },
    },
  ],
};
const r7 = ManifestSchema.safeParse(manifest);
assert(r7.success, 'full manifest with descent transition validates');
if (!r7.success) console.log('  Errors:', JSON.stringify(r7.error.issues.slice(0,3)));

// === Test: fogFrom/fogTo in parsed output ===
console.log('\n--- Schema: fog fields preserved ---');
const r8 = TransitionSchema.safeParse({
  type: 'descent', duration: 4,
  fogFrom: { color: '#87CEEB', near: 20, far: 60 },
  fogTo: { color: '#0a0a0f', near: 3, far: 20 },
});
assert(r8.success, 'descent with fog validates');
if (r8.success) {
  assert(r8.data.fogFrom?.color === '#87CEEB', 'fogFrom.color preserved');
  assert(r8.data.fogTo?.near === 3, 'fogTo.near preserved');
}

// === Test: fogFrom optional ===
console.log('\n--- Schema: fogFrom optional ---');
const r9 = TransitionSchema.safeParse({ type: 'descent', duration: 4 });
assert(r9.success, 'descent without fogFrom/fogTo validates (optional)');

console.log(`\n=== RESULTS: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
