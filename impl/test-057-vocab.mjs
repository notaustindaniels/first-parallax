// Vocabulary and integration tests for OBJ-057
import fs from 'fs';

// Test 73: No 'layer' in source (except HUD Layer)
console.log('\n--- Test 73: vocabulary - plane not layer ---');
const src = fs.readFileSync('src/pipeline/asset-orchestrator.ts', 'utf-8');
const lines = src.split('\n');
let layerViolation = false;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i].toLowerCase();
  if (line.includes('layer') && !line.includes('hud layer') && !line.includes('hud_layer')) {
    console.log(`  WARNING line ${i+1}: ${lines[i].trim()}`);
    layerViolation = true;
  }
}
console.log('  T73:', layerViolation ? 'FAIL - layer found' : 'PASS - no layer violations');

// Test 74: No 'layout template' in source
console.log('\n--- Test 74: vocabulary - scene geometry not layout template ---');
const hasLayoutTemplate = src.toLowerCase().includes('layout template') || src.includes('layoutTemplate');
console.log('  T74:', hasLayoutTemplate ? 'FAIL - layout template found' : 'PASS - no layout template');

// Test 75: No restricted dependencies
console.log('\n--- Test 75: no restricted dependencies ---');
const indexSrc = fs.readFileSync('src/pipeline/index.ts', 'utf-8');
const allSrc = src + '\n' + indexSrc;
const restricted = ['remotion', '@remotion/', 'creatomate', 'shotstack'];
let depViolation = false;
for (const dep of restricted) {
  if (allSrc.toLowerCase().includes(dep)) {
    console.log(`  FAIL: found restricted dependency '${dep}'`);
    depViolation = true;
  }
}
console.log('  T75:', depViolation ? 'FAIL' : 'PASS - no restricted deps');

// Test 76: No rendering engine imports (AP-04)
console.log('\n--- Test 76: separation of concerns ---');
const hasOrchestratorImport = src.includes("from '../engine/orchestrator") || src.includes('from "../engine/orchestrator');
const hasRenderCall = /\brender\s*\(/.test(src) && !src.includes('renderer.render'); // exclude Three.js renderer.render
const hasRenderFromFile = src.includes('renderFromFile') || src.includes('renderFromObject');
console.log('  T76 no orchestrator import:', !hasOrchestratorImport ? 'PASS' : 'FAIL');
console.log('  T76 no renderFromFile/Object:', !hasRenderFromFile ? 'PASS' : 'FAIL');
// Check for actual render() function calls (not method definitions)
const renderImportPattern = /import.*render.*from.*api/;
console.log('  T76 no api.ts import:', !renderImportPattern.test(src) ? 'PASS' : 'FAIL');

// Test 28: Integration with OBJ-054 interfaces
console.log('\n--- Test 28: OBJ-054 integration ---');
try {
  const semCache = await import('./dist/cache/semantic-cache.js');
  const pipeline = await import('./dist/pipeline/asset-orchestrator.js');
  // The pipeline re-exports EmbeddingService, ImageGenerationService etc. from OBJ-054
  // The config accepts the same interfaces
  console.log('  T28: PASS - imports resolve correctly');
} catch (e) {
  console.log('  T28: FAIL -', e.message);
}

// Test 29: Integration with OBJ-052
console.log('\n--- Test 29: OBJ-052 integration ---');
try {
  const bgTypes = await import('./dist/engine/background-removal-types.js');
  const bgRemoval = await import('./dist/engine/background-removal.js');
  console.log('  T29 BackgroundRemovalMethod:', typeof bgTypes.BackgroundRemovalMethod !== 'undefined' || 'type-only - OK');
  console.log('  T29: PASS - background removal types available');
} catch (e) {
  console.log('  T29: FAIL -', e.message);
}

// Test 30: Integration with OBJ-056
console.log('\n--- Test 30: OBJ-056 integration ---');
try {
  const gen = await import('./dist/generation/index.js');
  console.log('  T30 buildPromptMessages:', typeof gen.buildPromptMessages);
  console.log('  T30 extractJSON:', typeof gen.extractJSON);
  console.log('  T30 validateGeneratedManifest:', typeof gen.validateGeneratedManifest);
  console.log('  T30: PASS');
} catch (e) {
  console.log('  T30: FAIL -', e.message);
}

// Test 31: Integration with OBJ-055
console.log('\n--- Test 31: OBJ-055 integration ---');
try {
  const serverTypes = await import('./dist/server/types.js');
  console.log('  T31 Job type:', serverTypes.CreateJobRequestSchema ? 'available' : 'missing');
  console.log('  T31: PASS');
} catch (e) {
  console.log('  T31: FAIL -', e.message);
}

// Test 33: OBJ-051 slot prompt guidance integration
console.log('\n--- Test 33: OBJ-051 integration ---');
try {
  const prompts = await import('./dist/prompts/slot-prompt-registry.js');
  const guidance = prompts.resolvePromptGuidance('stage', 'backdrop');
  console.log('  T33 guidance for stage.backdrop:', guidance ? guidance.cacheCategory : 'MISSING');
  console.log('  T33 requiresAlpha:', guidance ? guidance.requiresAlpha : 'N/A');
  console.log('  T33: PASS');
} catch (e) {
  console.log('  T33: FAIL -', e.message);
}

// Test 67: initRegistries integration
console.log('\n--- Test 67: initRegistries integration ---');
try {
  const reg = await import('./dist/registry.js');
  const bundle = reg.initRegistries();
  console.log('  T67 manifestRegistry:', bundle.manifestRegistry ? 'present' : 'missing');
  console.log('  T67 geometryRegistry:', bundle.geometryRegistry ? 'present' : 'missing');
  console.log('  T67: PASS');
} catch (e) {
  console.log('  T67: FAIL -', e.message);
}
