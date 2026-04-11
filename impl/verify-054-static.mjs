import fs from 'fs';

const c = fs.readFileSync('src/cache/semantic-cache.ts', 'utf8');
const idx = fs.readFileSync('src/cache/index.ts', 'utf8');

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.error('  FAIL:', msg); }
}

// Test 50: AssetLibraryInsert compatible
console.log('\n=== Test 50: AssetLibraryInsert compat ===');
assert(c.includes('const insertPayload: AssetLibraryInsert'), 'uses AssetLibraryInsert type');
assert(c.includes('slot_type:') && c.includes('original_prompt:') && c.includes('prompt_embedding:') && c.includes('image_url:') && c.includes('has_alpha:'), 'all required fields');

// Test 51: AssetSimilarityResult compatible
console.log('\n=== Test 51: AssetSimilarityResult compat ===');
assert(c.includes('match.similarity'), 'uses similarity field');
assert(c.includes('match.id'), 'uses id field');
assert(c.includes('match.image_url'), 'uses image_url field');

// Test 53: No imports from engine/scenes/spatial
console.log('\n=== Test 53: Separation of concerns ===');
const importLines = c.split('\n').filter(l => l.trimStart().startsWith('import'));
for (const l of importLines) {
  assert(!l.includes('../engine'), 'no engine import: ' + l.trim());
  assert(!l.includes('../scenes'), 'no scenes import: ' + l.trim());
  assert(!l.includes('../spatial'), 'no spatial import: ' + l.trim());
}

// Test 55: R2 env vars in config, no hardcoded URLs
console.log('\n=== Test 55: R2 config ===');
assert(c.includes('publicUrl'), 'has publicUrl config');
assert(c.includes('bucketName'), 'has bucketName config');
// Check no hardcoded R2 URLs in non-comment lines
const codeLines = c.split('\n').filter(l => !l.trim().startsWith('*') && !l.trim().startsWith('//'));
const hasHardcodedUrl = codeLines.some(l => /https?:\/\/pub-/.test(l));
assert(!hasHardcodedUrl, 'no hardcoded R2 URLs in code');

// Test 64: TypeScript compiles
console.log('\n=== Test 64: TypeScript compiles ===');
import { execSync } from 'child_process';
try {
  execSync('npx tsc --noEmit 2>&1', { encoding: 'utf8' });
  assert(true, 'no TypeScript errors');
} catch (e) {
  assert(false, 'TypeScript errors: ' + e.stdout);
}

// Test 65: No undeclared npm packages
console.log('\n=== Test 65: Dependencies ===');
const npmImports = importLines.filter(l => !l.includes('./') && !l.includes('../'));
assert(npmImports.length === 0, 'no external npm imports: ' + JSON.stringify(npmImports));
assert(c.includes('crypto.randomUUID'), 'uses Node.js built-in crypto');

// Test 68: Vocabulary
console.log('\n=== Test 68: Vocabulary ===');
assert(c.includes('slot_type'), 'uses slot_type');
assert(c.includes('plane') || c.includes('Plane'), 'mentions plane in types');
// Make sure no improper "layer" usage
const layerUsages = c.split('\n').filter(l =>
  l.includes('layer') && !l.includes('Layer') &&
  !l.includes('HUD') && !l.includes('AssetLibrary')
);
assert(layerUsages.length === 0, 'no inappropriate layer usage');

// Test 69: No direct Flux.1 imports
console.log('\n=== Test 69: Separation AP-04 ===');
assert(!c.includes('replicate'), 'no replicate import');
assert(!c.includes('flux'), 'no flux import');
assert(c.includes('imageGenerationService'), 'uses injected service');

// Test 47: Barrel completeness
console.log('\n=== Test 47: Barrel completeness ===');
assert(idx.includes('AssetLibraryRow'), 'exports AssetLibraryRow');
assert(idx.includes('AssetLibraryInsert'), 'exports AssetLibraryInsert');
assert(idx.includes('AssetSimilarityResult'), 'exports AssetSimilarityResult');
assert(idx.includes('resolveAsset'), 'exports resolveAsset');
assert(idx.includes('SemanticCacheConfig'), 'exports SemanticCacheConfig');
assert(idx.includes('CacheResult'), 'exports CacheResult');

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
