// Quick verification script for OBJ-056 tests
import { buildPromptMessages, extractJSON, validateGeneratedManifest, generateManifest, SYSTEM_PROMPT } from './dist/generation/index.js';
import { initRegistries } from './dist/registry.js';
import { loadManifest, parseManifest, computeTotalDuration } from './dist/manifest/loader.js';

// Test 1: Module exists and exports
console.log('Test 1: Module exists');
console.log('  generateManifest:', typeof generateManifest);
console.log('  SYSTEM_PROMPT:', typeof SYSTEM_PROMPT, 'len:', SYSTEM_PROMPT.length);
console.log('  buildPromptMessages:', typeof buildPromptMessages);

// Test 2: Function signature
console.log('\nTest 2: Function accepts topic, duration, options');
const result = await generateManifest('test topic', 60, { aspectRatio: 'landscape', fps: 30, style: 'cinematic' });
console.log('  Returns:', Object.keys(result));
console.log('  Is Promise:', generateManifest('test', 30) instanceof Promise);

// Test 14: Dynamic parameters
console.log('\nTest 14: Dynamic parameters');
const msgs1 = buildPromptMessages('space exploration', 60);
const msgs2 = buildPromptMessages('cooking basics', 30);
console.log('  Topic 1 in user:', msgs1.user.includes('space exploration'));
console.log('  Duration 1 in user:', msgs1.user.includes('60'));
console.log('  Topic 2 in user:', msgs2.user.includes('cooking basics'));
console.log('  Duration 2 in user:', msgs2.user.includes('30'));
console.log('  System same between calls:', msgs1.system === msgs2.system);

// Test 15: Aspect ratio
console.log('\nTest 15: Aspect ratio');
const landscape = buildPromptMessages('test', 30, { aspectRatio: 'landscape' });
const portrait = buildPromptMessages('test', 30, { aspectRatio: 'portrait' });
const defaultAR = buildPromptMessages('test', 30);
console.log('  Landscape has 1920:', landscape.user.includes('1920'));
console.log('  Portrait has 1080x1920:', portrait.user.includes('1080') && portrait.user.includes('1920'));
console.log('  Default is landscape:', defaultAR.user.includes('landscape'));

// Test 37: JSON extraction
console.log('\nTest 37: JSON extraction');
console.log('  Code fence:', JSON.stringify(extractJSON('```json\n{"v":"3.0"}\n```')));
console.log('  Raw JSON:', JSON.stringify(extractJSON('{"v":"3.0"}')));
console.log('  No tag:', JSON.stringify(extractJSON('```\n{"v":"3.0"}\n```')));
console.log('  With text:', JSON.stringify(extractJSON('Here:\n{"v":"3.0"}\nDone.')));

// Test 38: JSON extraction errors
console.log('\nTest 38: JSON extraction errors');
try { extractJSON('plain text'); } catch(e) { console.log('  Plain text error:', e.message.substring(0, 50)); }
try { extractJSON('{invalid}'); } catch(e) { console.log('  Invalid JSON error:', e.message.substring(0, 50)); }

// Test 39: Validation pipeline
console.log('\nTest 39: Validation pipeline');
const validResult = validateGeneratedManifest({
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{
    id: 's1', duration: 8, start_time: 0, geometry: 'stage', camera: 'slow_push_forward',
    planes: { backdrop: { src: './a.png' }, floor: { src: './b.png' }, subject: { src: './c.png' } }
  }]
});
console.log('  Valid manifest:', validResult.success);

const unknownGeo = validateGeneratedManifest({
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [{ id: 's1', duration: 8, start_time: 0, geometry: 'nonexistent', camera: 'static', planes: {} }]
});
console.log('  Unknown geometry fails:', !unknownGeo.success);

// Test 51-53: Input validation
console.log('\nTest 51-53: Input validation');
try { buildPromptMessages('test', 0); } catch(e) { console.log('  Duration 0:', e.message.substring(0, 40)); }
try { buildPromptMessages('test', -10); } catch(e) { console.log('  Duration -10:', e.message.substring(0, 40)); }
try { buildPromptMessages('', 30); } catch(e) { console.log('  Empty topic:', e.message.substring(0, 40)); }
try { buildPromptMessages('test', 30, { fps: 0 }); } catch(e) { console.log('  FPS 0:', e.message.substring(0, 40)); }
try { buildPromptMessages('test', 30, { fps: 121 }); } catch(e) { console.log('  FPS 121:', e.message.substring(0, 40)); }
try { buildPromptMessages('test', 30, { fps: 23.976 }); } catch(e) { console.log('  FPS 23.976:', e.message.substring(0, 40)); }

// Test 54: Prompt size
console.log('\nTest 54: Prompt size');
console.log('  Length:', SYSTEM_PROMPT.length);
console.log('  Under 50000:', SYSTEM_PROMPT.length < 50000);
console.log('  Over 5000:', SYSTEM_PROMPT.length > 5000);

console.log('\nAll verification checks complete!');
