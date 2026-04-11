// OBJ-043 schema validation tests (tests 4-11, 66-67, 82-83, 85)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Import from built dist
const schemaPath = './dist/manifest/schema.js';
const { HUDElementSchema, HUDStyleSchema, SceneSchema, ManifestSchema } = require(schemaPath);

const results = [];
function test(id, name, fn) {
  try { fn(); results.push({ id, name, pass: true }); }
  catch (e) { results.push({ id, name, pass: false, error: e.message }); }
}

// Test 5: HUDStyleSchema validates
test(5, 'HUDStyleSchema validation', () => {
  // Empty succeeds
  const r1 = HUDStyleSchema.safeParse({});
  if (!r1.success) throw new Error('Empty style failed');

  // Valid props
  const r2 = HUDStyleSchema.safeParse({ fontSize: 24, color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.7)' });
  if (!r2.success) throw new Error('Valid style failed');

  // fontSize must be positive
  const r3 = HUDStyleSchema.safeParse({ fontSize: -1 });
  if (r3.success) throw new Error('Negative fontSize should fail');

  // opacity 0-1
  const r4 = HUDStyleSchema.safeParse({ opacity: 1.5 });
  if (r4.success) throw new Error('opacity > 1 should fail');

  // opacity 0 valid
  const r5 = HUDStyleSchema.safeParse({ opacity: 0 });
  if (!r5.success) throw new Error('opacity 0 should pass');
});

// Test 6: HUDElementSchema required fields
test(6, 'HUDElementSchema required fields', () => {
  const r1 = HUDElementSchema.safeParse({ id: 'title1', content: 'Hello World' });
  if (!r1.success) throw new Error('Valid element failed');

  const r2 = HUDElementSchema.safeParse({ content: 'Hello' });
  if (r2.success) throw new Error('Missing id should fail');

  const r3 = HUDElementSchema.safeParse({ id: '', content: 'Hello' });
  if (r3.success) throw new Error('Empty id should fail');

  const r4 = HUDElementSchema.safeParse({ id: 'title1' });
  if (r4.success) throw new Error('Missing content should fail');
});

// Test 7: HUDElementSchema anchor validation
test(7, 'HUDElementSchema anchor validation', () => {
  const base = { id: 'x', content: 'y' };
  if (!HUDElementSchema.safeParse({ ...base, anchor: 'top-left' }).success) throw new Error('top-left should pass');
  if (!HUDElementSchema.safeParse({ ...base, anchor: 'center' }).success) throw new Error('center should pass');
  if (!HUDElementSchema.safeParse({ ...base, anchor: 'bottom-right' }).success) throw new Error('bottom-right should pass');
  if (HUDElementSchema.safeParse({ ...base, anchor: 'invalid-anchor' }).success) throw new Error('invalid-anchor should fail');
  if (!HUDElementSchema.safeParse(base).success) throw new Error('no anchor should pass');
});

// Test 8: Manifest with hud
test(8, 'Manifest with hud validates', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: { backdrop: { src: 'test.png' } },
      hud: [{ id: 'title', content: 'Episode 1', anchor: 'top-center', style: { fontSize: 48, color: '#ffffff' } }]
    }]
  };
  const r = ManifestSchema.safeParse(manifest);
  if (!r.success) throw new Error('Manifest with HUD failed: ' + JSON.stringify(r.error.issues));
  if (!r.data.scenes[0].hud) throw new Error('hud field missing');
  if (r.data.scenes[0].hud.length !== 1) throw new Error('Expected 1 hud element');
  if (r.data.scenes[0].hud[0].id !== 'title') throw new Error('Wrong id');
  if (r.data.scenes[0].hud[0].content !== 'Episode 1') throw new Error('Wrong content');
  if (r.data.scenes[0].hud[0].anchor !== 'top-center') throw new Error('Wrong anchor');
});

// Test 9: Manifest without hud
test(9, 'Manifest without hud validates', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: { backdrop: { src: 'test.png' } }
    }]
  };
  const r = ManifestSchema.safeParse(manifest);
  if (!r.success) throw new Error('Manifest without HUD failed');
  if (r.data.scenes[0].hud !== undefined) throw new Error('hud should be undefined');
});

// Test 10: Manifest with empty hud array
test(10, 'Manifest with empty hud validates', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: { backdrop: { src: 'test.png' } },
      hud: []
    }]
  };
  const r = ManifestSchema.safeParse(manifest);
  if (!r.success) throw new Error('Empty hud array failed');
  if (!Array.isArray(r.data.scenes[0].hud)) throw new Error('hud should be array');
  if (r.data.scenes[0].hud.length !== 0) throw new Error('hud should be empty');
});

// Test 11: offsetX and offsetY
test(11, 'HUD offsetX/offsetY validation', () => {
  const base = { id: 'x', content: 'y' };
  if (!HUDElementSchema.safeParse({ ...base, offsetX: 10, offsetY: -20 }).success) throw new Error('Offsets failed');
  if (!HUDElementSchema.safeParse({ ...base, offsetX: 0, offsetY: 0 }).success) throw new Error('Zero offsets failed');
  if (!HUDElementSchema.safeParse(base).success) throw new Error('No offsets failed');
  if (HUDElementSchema.safeParse({ ...base, offsetX: 'abc' }).success) throw new Error('String offset should fail');
});

// Test 66: Invalid style properties
test(66, 'Invalid style properties rejected', () => {
  const base = { id: 'x', content: 'y' };
  if (HUDElementSchema.safeParse({ ...base, style: { fontSize: 'abc' } }).success)
    throw new Error('String fontSize should fail');
  if (HUDElementSchema.safeParse({ ...base, style: { opacity: 2.0 } }).success)
    throw new Error('opacity > 1 should fail');
  if (HUDElementSchema.safeParse({ ...base, style: { borderRadius: -5 } }).success)
    throw new Error('Negative borderRadius should fail');
  if (HUDElementSchema.safeParse({ ...base, style: { unknownProp: true } }).success)
    throw new Error('Unknown prop should fail (strict)');
});

// Test 67: Invalid anchor values
test(67, 'Invalid anchor values rejected', () => {
  const base = { id: 'x', content: 'y' };
  if (HUDElementSchema.safeParse({ ...base, anchor: 'top' }).success) throw new Error('top should fail');
  if (HUDElementSchema.safeParse({ ...base, anchor: 'left' }).success) throw new Error('left should fail');
  if (HUDElementSchema.safeParse({ ...base, anchor: '' }).success) throw new Error('empty should fail');
});

// Test 82: Multiple scenes with different HUD
test(82, 'Multiple scenes with different HUD', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      {
        id: 'scene_001', duration: 5, start_time: 0,
        geometry: 'stage', camera: 'slow_push_forward',
        planes: { backdrop: { src: 'test.png' } },
        hud: [{ id: 'title', content: 'Title' }]
      },
      {
        id: 'scene_002', duration: 5, start_time: 5,
        geometry: 'stage', camera: 'slow_push_forward',
        planes: { backdrop: { src: 'test2.png' } },
        hud: [{ id: 'caption', content: 'Caption', anchor: 'bottom-center' }]
      }
    ]
  };
  const r = ManifestSchema.safeParse(manifest);
  if (!r.success) throw new Error('Failed: ' + JSON.stringify(r.error.issues));
  if (r.data.scenes[0].hud[0].id !== 'title') throw new Error('Wrong id scene 0');
  if (r.data.scenes[1].hud[0].id !== 'caption') throw new Error('Wrong id scene 1');
});

// Test 83: Scene with both planes and hud
test(83, 'Scene with both planes and hud', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: { backdrop: { src: 'test.png' } },
      hud: [{ id: 'overlay', content: 'Over Planes' }]
    }]
  };
  const r = ManifestSchema.safeParse(manifest);
  if (!r.success) throw new Error('Failed');
  if (!r.data.scenes[0].planes.backdrop) throw new Error('Missing planes');
  if (!r.data.scenes[0].hud) throw new Error('Missing hud');
});

// Test 85: Unknown top-level fields rejected (strict)
test(85, 'Unknown fields rejected (strict)', () => {
  if (HUDElementSchema.safeParse({ id: 'x', content: 'y', unknownField: 'value' }).success)
    throw new Error('unknownField should fail');
  if (HUDElementSchema.safeParse({ id: 'x', content: 'y', animation: 'fade' }).success)
    throw new Error('animation should fail');
});

// Print results
let passing = 0;
for (const r of results) {
  const status = r.pass ? '✅' : '❌';
  console.log(`${status} Test ${r.id}: ${r.name}${r.pass ? '' : ' - ' + r.error}`);
  if (r.pass) passing++;
}
console.log(`\n${passing}/${results.length} schema tests passing`);
