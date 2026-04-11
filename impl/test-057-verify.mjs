// Test verification script for OBJ-057
import { AssetOrchestrator, PipelineError, orchestrateAssets } from './dist/pipeline/asset-orchestrator.js';
import { orchestrateAssets as indexOrchestrate } from './dist/pipeline/index.js';

// Test 1: Files exist
import fs from 'fs';
console.log('T1 asset-orchestrator exists:', fs.existsSync('src/pipeline/asset-orchestrator.ts'));
console.log('T1 index exists:', fs.existsSync('src/pipeline/index.ts'));

// Test 2: AssetOrchestrator is a class
console.log('T2 AssetOrchestrator type:', typeof AssetOrchestrator);
const inst = new AssetOrchestrator({});
console.log('T2 instance type:', typeof inst);
console.log('T2 has orchestrate:', typeof inst.orchestrate);
console.log('T2 has resolveAssets:', typeof inst.resolveAssets);

// Test 3: Types exist (checked at TS compile time, just verify runtime exports)
console.log('T3 PipelineError type:', typeof PipelineError);
console.log('T3 orchestrateAssets type:', typeof orchestrateAssets);

// Test 54: PipelineError
const err = new PipelineError('Image generation failed', { stage: 'image_retrieval', cause: new Error('timeout') });
console.log('T54 message:', err.message);
console.log('T54 stage:', err.stage);
console.log('T54 cause message:', err.cause?.message);
console.log('T54 extends Error:', err instanceof Error);
console.log('T54 name:', err.name);

// Test 65: convenience function
console.log('T65 indexOrchestrate type:', typeof indexOrchestrate);

// Test 40: empty topic validation
try {
  await inst.orchestrate({ topic: '', duration: 30 });
  console.log('T40 FAIL - no error thrown');
} catch (e) {
  console.log('T40 error thrown:', e instanceof PipelineError);
  console.log('T40 message includes topic:', e.message.includes('non-empty'));
}

// Test 41: zero duration
try {
  await inst.orchestrate({ topic: 'test', duration: 0 });
  console.log('T41 FAIL - no error thrown');
} catch (e) {
  console.log('T41 error thrown:', e instanceof PipelineError);
  console.log('T41 message includes positive:', e.message.includes('positive'));
}

// Test 41b: negative duration
try {
  await inst.orchestrate({ topic: 'test', duration: -5 });
  console.log('T41b FAIL - no error thrown');
} catch (e) {
  console.log('T41b error thrown:', e instanceof PipelineError);
}

// Test 42: invalid aspectRatio
try {
  await inst.orchestrate({ topic: 'test', duration: 30, aspectRatio: 'square' });
  console.log('T42 FAIL - no error thrown');
} catch (e) {
  console.log('T42 error thrown:', e instanceof PipelineError);
  console.log('T42 message includes landscape/portrait:', e.message.includes('landscape') || e.message.includes('portrait'));
}

console.log('All basic verifications complete.');
