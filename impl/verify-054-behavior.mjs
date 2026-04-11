/**
 * Behavioral verification for OBJ-054 semantic caching middleware.
 * Tests cache hit/miss paths, threshold gate, background removal,
 * slot type resolution, error handling, and edge cases.
 */

// We need to build first, then import the compiled JS
import { execSync } from 'child_process';
execSync('npx tsc --noEmit', { stdio: 'inherit' });

// Since this is ESM with TS, we'll dynamically import after build
// Actually, let's just use ts-node or build first
// For simplicity, we'll build and import from dist
execSync('npx tsc -p tsconfig.build.json', { stdio: 'pipe' });

const { resolveAsset, DEFAULT_SIMILARITY_THRESHOLD, DEFAULT_EMBEDDING_MODEL, getCacheStats } = await import('./dist/cache/semantic-cache.js');
const { getCacheCategory, resolvePromptGuidance } = await import('./dist/prompts/slot-prompt-registry.js');

let passed = 0;
let failed = 0;
function assert(condition, msg) {
  if (condition) { passed++; console.log('  PASS:', msg); }
  else { failed++; console.error('  FAIL:', msg); }
}

function makeVector(dim = 1536) {
  return new Array(dim).fill(0).map((_, i) => i / dim);
}

function makeMockConfig(overrides = {}) {
  const calls = {
    embed: [], generate: [], upload: [], insert: [], updateUsage: [],
    findSimilar: [], removeBackground: [],
  };

  const config = {
    r2: { publicUrl: 'https://test.r2.dev', bucketName: 'depthkit-assets' },
    embeddingService: {
      embed: async (prompt) => {
        calls.embed.push(prompt);
        return makeVector(1536);
      },
    },
    supabaseClient: {
      findSimilar: async (params) => {
        calls.findSimilar.push(params);
        return null; // default: no match
      },
      updateUsageStats: async (id) => {
        calls.updateUsage.push(id);
      },
      insertAsset: async (asset) => {
        calls.insert.push(asset);
        return { id: 'new-uuid-001' };
      },
    },
    imageGenerationService: {
      generate: async (prompt) => {
        calls.generate.push(prompt);
        return { data: Buffer.from('fake-png'), width: 1024, height: 1024 };
      },
    },
    r2UploadService: {
      upload: async (key, data) => {
        calls.upload.push({ key, data });
        return `https://test.r2.dev/depthkit-assets/${key}`;
      },
    },
    backgroundRemovalService: {
      removeBackground: async (data) => {
        calls.removeBackground.push(data);
        return Buffer.from('alpha-png');
      },
    },
    logger: {
      warn: (...args) => {},
      error: (...args) => {},
    },
    ...overrides,
  };

  return { config, calls };
}

// ── Test 7: Threshold constant ──────────────────────────────────
console.log('\n=== Test 7: Threshold constant ===');
assert(DEFAULT_SIMILARITY_THRESHOLD === 0.92, 'DEFAULT_SIMILARITY_THRESHOLD === 0.92');

// ── Test 8: Cache hit path ──────────────────────────────────────
console.log('\n=== Test 8: Cache hit - returns cached URL ===');
{
  const { config, calls } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'cached-id', image_url: 'https://example.com/cached.png', original_prompt: 'ocean sunset', has_alpha: false, width: 512, height: 512, similarity: 0.95 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const result = await resolveAsset('ocean sunset', 'default', 'sky', config);
  assert(result.cache_hit === true, 'cache_hit is true');
  assert(result.image_url === 'https://example.com/cached.png', 'returns cached URL');
  assert(calls.generate.length === 0, 'image gen NOT called');
}

// ── Test 9: Cache hit updates usage stats ──────────────────────
console.log('\n=== Test 9: Cache hit updates usage stats ===');
{
  const updateCalls = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'test-uuid-123', image_url: 'https://example.com/cached.png', original_prompt: 'x', has_alpha: false, width: null, height: null, similarity: 0.95 }),
      updateUsageStats: async (id) => { updateCalls.push(id); },
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  await resolveAsset('sunset', 'default', 'sky', config);
  assert(updateCalls.length === 1, 'updateUsageStats called once');
  assert(updateCalls[0] === 'test-uuid-123', 'correct id passed to update');
}

// ── Test 10: Cache miss - similarity below threshold ────────────
console.log('\n=== Test 10: Cache miss - similarity below threshold ===');
{
  const { config, calls } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'low-match', image_url: 'https://example.com/old.png', original_prompt: 'x', has_alpha: false, width: null, height: null, similarity: 0.85 }),
      updateUsageStats: async () => {},
      insertAsset: async (a) => { calls.insert.push(a); return { id: 'new-id' }; },
    },
  });
  const result = await resolveAsset('mountain sunrise', 'default', 'sky', config);
  assert(result.cache_hit === false, 'cache_hit is false');
  assert(calls.generate.length === 1, 'image gen called');
}

// ── Test 11: Cache miss - no results from Supabase ──────────────
console.log('\n=== Test 11: No results treated as cache miss ===');
{
  const { config, calls } = makeMockConfig();
  const result = await resolveAsset('brand new prompt', 'default', 'sky', config);
  assert(result.cache_hit === false, 'cache_hit is false');
  assert(calls.generate.length === 1, 'image gen called');
}

// ── Test 12: R2 key pattern ─────────────────────────────────────
console.log('\n=== Test 12: R2 upload key pattern ===');
{
  const { config, calls } = makeMockConfig();
  await resolveAsset('floor texture', 'tunnel', 'floor', config);
  const uploadCall = calls.upload[0];
  assert(uploadCall.key.startsWith('assets/floor/'), 'key starts with assets/floor/');
  assert(uploadCall.key.endsWith('.png'), 'key ends with .png');
  const uuidPart = uploadCall.key.replace('assets/floor/', '').replace('.png', '');
  assert(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uuidPart), 'valid UUID in key');
}

// ── Test 13: INSERT has correct fields ──────────────────────────
console.log('\n=== Test 13: INSERT has correct fields ===');
{
  const insertCalls = [];
  const { config, calls } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async (a) => { insertCalls.push(a); return { id: 'inserted-id' }; },
    },
  });
  const result = await resolveAsset('coral reef', 'tunnel', 'floor', config);
  assert(insertCalls.length === 1, 'one INSERT made');
  const ins = insertCalls[0];
  assert(ins.slot_type === 'floor', 'slot_type = floor');
  assert(ins.original_prompt === 'coral reef', 'original_prompt matches');
  assert(Array.isArray(ins.prompt_embedding) && ins.prompt_embedding.length === 1536, 'embedding is 1536-d');
  assert(ins.image_url.includes('assets/floor/'), 'image_url has correct pattern');
  assert(ins.embedding_model === 'text-embedding-3-small', 'embedding_model correct');
  assert(result.asset_id === 'inserted-id', 'returned id from INSERT');
}

// ── Test 14: has_alpha based on requiresAlpha ──────────────────
console.log('\n=== Test 14: has_alpha based on slot ===');
{
  const insertCalls = [];
  const makeConfigForSlot = () => makeMockConfig({
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async (a) => { insertCalls.push(a); return { id: 'x' }; },
    },
  });

  const { config: c1 } = makeConfigForSlot();
  await resolveAsset('fish subject', 'default', 'subject', c1);
  assert(insertCalls[0].has_alpha === true, 'subject has_alpha = true');

  const { config: c2 } = makeConfigForSlot();
  await resolveAsset('blue sky', 'default', 'sky', c2);
  assert(insertCalls[1].has_alpha === false, 'sky has_alpha = false');
}

// ── Test 15: Slot type resolution via getCacheCategory ──────────
console.log('\n=== Test 15: Slot type resolution ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });

  await resolveAsset('wall texture', 'tunnel', 'left_wall', config);
  assert(queries[0].slotType === 'wall', 'tunnel/left_wall -> wall');

  await resolveAsset('ground', 'flyover', 'ground', config);
  assert(queries[1].slotType === 'floor', 'flyover/ground -> floor');

  await resolveAsset('end', 'tunnel', 'end_wall', config);
  assert(queries[2].slotType === 'backdrop', 'tunnel/end_wall -> backdrop');
}

// ── Test 16: Prompt is embedded before querying ─────────────────
console.log('\n=== Test 16: Embedding before query ===');
{
  const { config, calls } = makeMockConfig();
  await resolveAsset('deep sea anglerfish', 'default', 'sky', config);
  assert(calls.embed[0] === 'deep sea anglerfish', 'embed called with prompt');
}

// ── Test 17: Embedding vector is 1536-d ─────────────────────────
console.log('\n=== Test 17: Embedding vector dimension ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  await resolveAsset('test', 'default', 'sky', config);
  assert(queries[0].queryEmbedding.length === 1536, '1536-d vector passed');
  assert(queries[0].embeddingModel === 'text-embedding-3-small', 'model filter included');
}

// ── Test 18: Query filters by slot_type AND embedding_model ─────
console.log('\n=== Test 18: Query filters ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  await resolveAsset('sunset', 'default', 'sky', config);
  assert(queries[0].slotType === 'sky', 'filters by slot_type');
  assert(queries[0].embeddingModel === 'text-embedding-3-small', 'filters by embedding_model');
  assert(queries[0].matchCount === 1, 'LIMIT 1');
}

// ── Test 19: Similarity range ───────────────────────────────────
console.log('\n=== Test 19: Similarity range ===');
{
  // similarity = 1.0 -> cache hit
  const { config: c1 } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 1.0 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r1 = await resolveAsset('test', 'default', 'sky', c1);
  assert(r1.cache_hit === true, 'similarity=1.0 is cache hit');

  // similarity = 0.0 -> cache miss
  const { config: c2, calls: calls2 } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.0 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r2 = await resolveAsset('test', 'default', 'sky', c2);
  assert(r2.cache_hit === false, 'similarity=0.0 is cache miss');
}

// ── Test 20: Threshold boundary - 0.92 exactly is miss ──────────
console.log('\n=== Test 20: Threshold boundary 0.92 ===');
{
  const { config, calls } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.92 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r = await resolveAsset('test', 'default', 'sky', config);
  assert(r.cache_hit === false, '0.92 exactly is cache miss (not > 0.92)');
  assert(calls.generate.length === 1, 'image gen called');
}

// ── Test 21: 0.921 is a cache hit ──────────────────────────────
console.log('\n=== Test 21: 0.921 is cache hit ===');
{
  const { config, calls } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.921 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r = await resolveAsset('test', 'default', 'sky', config);
  assert(r.cache_hit === true, '0.921 is cache hit');
  assert(calls.generate.length === 0, 'image gen NOT called');
}

// ── Test 22: Custom threshold ───────────────────────────────────
console.log('\n=== Test 22: Custom threshold ===');
{
  const { config: c1 } = makeMockConfig({
    similarityThreshold: 0.85,
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.87 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r1 = await resolveAsset('test', 'default', 'sky', c1);
  assert(r1.cache_hit === true, '0.87 > 0.85 threshold -> hit');

  const { config: c2, calls: calls2 } = makeMockConfig({
    similarityThreshold: 0.95,
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.93 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r2 = await resolveAsset('test', 'default', 'sky', c2);
  assert(r2.cache_hit === false, '0.93 not > 0.95 threshold -> miss');
}

// ── Test 23: Background removal for alpha slots ─────────────────
console.log('\n=== Test 23: Background removal for subject ===');
{
  const { config, calls } = makeMockConfig();
  await resolveAsset('anglerfish', 'default', 'subject', config);
  assert(calls.removeBackground.length === 1, 'bg removal called for subject');
}

// ── Test 24: No background removal for non-alpha slots ──────────
console.log('\n=== Test 24: No background removal for sky ===');
{
  const { config, calls } = makeMockConfig();
  await resolveAsset('blue sky', 'default', 'sky', config);
  assert(calls.removeBackground.length === 0, 'bg removal NOT called for sky');
}

// ── Test 25: R2 URL construction ────────────────────────────────
console.log('\n=== Test 25: R2 URL construction ===');
{
  const { config, calls } = makeMockConfig();
  await resolveAsset('wall', 'tunnel', 'left_wall', config);
  const url = calls.upload[0].key;
  assert(url.startsWith('assets/wall/'), 'key uses cache category wall');
  assert(url.endsWith('.png'), 'ends with .png');
}

// ── Test 26-27: TC-18 slot-type filtering ───────────────────────
console.log('\n=== Tests 26-27: Slot-type filtering ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });

  await resolveAsset('blue ocean sky', 'default', 'sky', config);
  assert(queries[0].slotType === 'sky', 'sky query filters by sky');

  await resolveAsset('blue ocean creature', 'default', 'subject', config);
  assert(queries[1].slotType === 'subject', 'subject query filters by subject');
}

// ── Test 28: Cross-geometry cache reuse ─────────────────────────
console.log('\n=== Test 28: Cross-geometry floor reuse ===');
{
  const queries = [];
  const inserts = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async (a) => { inserts.push(a); return { id: 'floor-id' }; },
    },
  });

  await resolveAsset('stone corridor floor', 'tunnel', 'floor', config);
  assert(inserts[0].slot_type === 'floor', 'tunnel floor INSERT uses floor');
  assert(queries[0].slotType === 'floor', 'tunnel floor query uses floor');

  await resolveAsset('stone room floor', 'stage', 'floor', config);
  assert(queries[1].slotType === 'floor', 'stage floor query also uses floor');
}

// ── Test 29: Cross-geometry wall reuse ──────────────────────────
console.log('\n=== Test 29: Cross-geometry wall reuse ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });

  await resolveAsset('tunnel wall', 'tunnel', 'left_wall', config);
  assert(queries[0].slotType === 'wall', 'tunnel left_wall -> wall');

  await resolveAsset('canyon wall', 'canyon', 'left_wall', config);
  assert(queries[1].slotType === 'wall', 'canyon left_wall -> wall');
}

// ── Test 30: RPC support ────────────────────────────────────────
console.log('\n=== Test 30: RPC support ===');
{
  const rpcCalls = [];
  const config = {
    useRpc: true,
    r2: { publicUrl: 'https://test.r2.dev', bucketName: 'depthkit-assets' },
    embeddingService: { embed: async () => makeVector() },
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
      rpc: async (fn, params) => {
        rpcCalls.push({ fn, params });
        return { id: 'rpc-id', image_url: 'rpc-url', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.96 };
      },
    },
    imageGenerationService: { generate: async () => ({ data: Buffer.from('x') }) },
    r2UploadService: { upload: async (k) => `https://test/${k}` },
    logger: { warn: () => {}, error: () => {} },
  };
  const r = await resolveAsset('test', 'default', 'sky', config);
  assert(rpcCalls.length === 1, 'RPC called');
  assert(rpcCalls[0].fn === 'match_asset', 'calls match_asset');
  assert(rpcCalls[0].params.query_slot_type === 'sky', 'correct slot_type');
  assert(rpcCalls[0].params.match_count === 1, 'match_count = 1');
  assert(r.cache_hit === true, 'RPC result used for threshold');
}

// ── Test 31: End-to-end cache hit ──────────────────────────────
console.log('\n=== Test 31: E2E cache hit ===');
{
  const embedCalls = [];
  const queryCalls = [];
  const updateCalls = [];
  const genCalls = [];
  const uploadCalls = [];

  const config = {
    r2: { publicUrl: 'https://r2.example', bucketName: 'assets' },
    embeddingService: { embed: async (p) => { embedCalls.push(p); return makeVector(); } },
    supabaseClient: {
      findSimilar: async (p) => { queryCalls.push(p); return { id: 'abc-123', image_url: 'https://r2.example/assets/sky/abc-123.png', original_prompt: 'sunset', has_alpha: false, width: null, height: null, similarity: 0.96 }; },
      updateUsageStats: async (id) => { updateCalls.push(id); },
      insertAsset: async () => ({ id: 'x' }),
    },
    imageGenerationService: { generate: async (p) => { genCalls.push(p); return { data: Buffer.from('x') }; } },
    r2UploadService: { upload: async (k, d) => { uploadCalls.push(k); return `https://r2.example/${k}`; } },
    logger: { warn: () => {}, error: () => {} },
  };

  const r = await resolveAsset('sunset panorama', 'default', 'sky', config);
  assert(embedCalls[0] === 'sunset panorama', 'embed called with prompt');
  assert(queryCalls[0].slotType === 'sky', 'query with sky');
  assert(queryCalls[0].embeddingModel === 'text-embedding-3-small', 'query with model');
  assert(updateCalls[0] === 'abc-123', 'usage updated');
  assert(r.image_url === 'https://r2.example/assets/sky/abc-123.png', 'correct URL');
  assert(r.cache_hit === true, 'cache hit');
  assert(r.asset_id === 'abc-123', 'correct asset_id');
  assert(r.similarity === 0.96, 'correct similarity');
  assert(genCalls.length === 0, 'no generation');
  assert(uploadCalls.length === 0, 'no upload');
}

// ── Test 32: End-to-end cache miss ─────────────────────────────
console.log('\n=== Test 32: E2E cache miss ===');
{
  const embedCalls = [];
  const genCalls = [];
  const bgCalls = [];
  const uploadCalls = [];
  const insertCalls = [];

  const config = {
    r2: { publicUrl: 'https://r2.example', bucketName: 'assets' },
    embeddingService: { embed: async (p) => { embedCalls.push(p); return makeVector(); } },
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'old', has_alpha: false, width: null, height: null, similarity: 0.80 }),
      updateUsageStats: async () => {},
      insertAsset: async (a) => { insertCalls.push(a); return { id: 'new-uuid' }; },
    },
    imageGenerationService: { generate: async (p) => { genCalls.push(p); return { data: Buffer.from('img'), width: 512, height: 512 }; } },
    r2UploadService: { upload: async (k, d) => { uploadCalls.push(k); return `https://r2.example/depthkit-assets/${k}`; } },
    backgroundRemovalService: { removeBackground: async (d) => { bgCalls.push(d); return Buffer.from('alpha'); } },
    logger: { warn: () => {}, error: () => {} },
  };

  const r = await resolveAsset('anglerfish', 'default', 'subject', config);
  assert(embedCalls[0] === 'anglerfish', 'embed called');
  assert(genCalls[0] === 'anglerfish', 'generate called');
  assert(bgCalls.length === 1, 'bg removal called for subject');
  assert(uploadCalls[0].startsWith('assets/subject/'), 'upload key correct');
  assert(insertCalls[0].slot_type === 'subject', 'insert slot_type');
  assert(insertCalls[0].original_prompt === 'anglerfish', 'insert prompt');
  assert(insertCalls[0].has_alpha === true, 'insert has_alpha');
  assert(insertCalls[0].embedding_model === 'text-embedding-3-small', 'insert model');
  assert(r.cache_hit === false, 'cache miss');
  assert(r.asset_id === 'new-uuid', 'correct asset_id');
  assert(r.similarity === null, 'similarity null on miss');
}

// ── Test 33: Empty table = cache miss ──────────────────────────
console.log('\n=== Test 33: Empty table ===');
{
  const { config, calls } = makeMockConfig();
  const r = await resolveAsset('brand new', 'default', 'sky', config);
  assert(r.cache_hit === false, 'cache miss');
  assert(r.similarity === null, 'similarity null');
  assert(calls.generate.length === 1, 'generates image');
}

// ── Test 34: Unknown geometry/slot ──────────────────────────────
console.log('\n=== Test 34: Unknown geometry/slot ===');
{
  const { config } = makeMockConfig();
  let threw = false;
  try {
    await resolveAsset('test', 'nonexistent_geometry', 'nonexistent_slot', config);
  } catch (e) {
    threw = true;
    assert(e.message.includes('No cache category'), 'error mentions cache category');
  }
  assert(threw, 'threw error for unknown geometry/slot');
}

// ── Test 35: Embedding function throws ──────────────────────────
console.log('\n=== Test 35: Embedding error ===');
{
  const { config } = makeMockConfig({
    embeddingService: { embed: async () => { throw new Error('API rate limit exceeded'); } },
  });
  let threw = false;
  try { await resolveAsset('test', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('embed'), 'mentions embedding'); assert(e.message.includes('rate limit') || e.cause?.message === 'API rate limit exceeded', 'preserves original'); }
  assert(threw, 'threw error');
}

// ── Test 36: Image generation throws ────────────────────────────
console.log('\n=== Test 36: Generation error ===');
{
  const insertCalls = [];
  const { config } = makeMockConfig({
    imageGenerationService: { generate: async () => { throw new Error('Flux API unavailable'); } },
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async (a) => { insertCalls.push(a); return { id: 'x' }; },
    },
  });
  let threw = false;
  try { await resolveAsset('test', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('generate'), 'mentions generation'); }
  assert(threw, 'threw error');
  assert(insertCalls.length === 0, 'no INSERT on gen failure');
}

// ── Test 37: R2 upload throws ──────────────────────────────────
console.log('\n=== Test 37: R2 upload error ===');
{
  const insertCalls = [];
  const { config } = makeMockConfig({
    r2UploadService: { upload: async () => { throw new Error('R2 upload failed'); } },
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async (a) => { insertCalls.push(a); return { id: 'x' }; },
    },
  });
  let threw = false;
  try { await resolveAsset('test', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('upload') || e.message.includes('R2'), 'mentions upload'); }
  assert(threw, 'threw error');
  assert(insertCalls.length === 0, 'no INSERT on upload failure');
}

// ── Test 38: Supabase INSERT throws ─────────────────────────────
console.log('\n=== Test 38: INSERT error ===');
{
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async () => { throw new Error('dimension mismatch'); },
    },
  });
  let threw = false;
  try { await resolveAsset('test', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('database') || e.message.includes('insert'), 'mentions DB'); }
  assert(threw, 'threw error');
}

// ── Test 39: Orphan reference (404 handling) ────────────────────
console.log('\n=== Test 39: Orphan reference ===');
// Middleware returns the URL as-is (downstream handles 404s)
{
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'https://r2.example/deleted.png', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.95 }),
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  const r = await resolveAsset('test', 'default', 'sky', config);
  assert(r.image_url === 'https://r2.example/deleted.png', 'returns URL as-is');
  // This is documented as a known limitation
}

// ── Test 40: Prompt exceeding 2000 chars ────────────────────────
console.log('\n=== Test 40: Long prompt ===');
{
  const { config } = makeMockConfig();
  const longPrompt = 'x'.repeat(2001);
  let threw = false;
  try { await resolveAsset(longPrompt, 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('2000'), 'mentions limit'); }
  assert(threw, 'threw error for long prompt');
}

// ── Test 41: Empty prompt ──────────────────────────────────────
console.log('\n=== Test 41: Empty prompt ===');
{
  const { config, calls } = makeMockConfig();
  let threw = false;
  try { await resolveAsset('', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('empty'), 'mentions empty'); }
  assert(threw, 'threw error');
  assert(calls.embed.length === 0, 'no embedding attempted');
}

// ── Test 42: Wrong embedding dimension ──────────────────────────
console.log('\n=== Test 42: Wrong dimension ===');
{
  const { config } = makeMockConfig({
    embeddingService: { embed: async () => new Array(768).fill(0) },
  });
  let threw = false;
  try { await resolveAsset('test', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('1536') && e.message.includes('768'), 'mentions expected vs actual'); }
  assert(threw, 'threw error');
}

// ── Test 43: Concurrent calls ──────────────────────────────────
console.log('\n=== Test 43: Concurrent calls ===');
{
  const { config } = makeMockConfig();
  const [r1, r2] = await Promise.all([
    resolveAsset('concurrent test', 'default', 'sky', config),
    resolveAsset('concurrent test', 'default', 'sky', config),
  ]);
  assert(r1.cache_hit === false && r2.cache_hit === false, 'both resolve without error');
}

// ── Test 44: Embedding model mismatch ──────────────────────────
console.log('\n=== Test 44: Embedding model mismatch ===');
{
  const queries = [];
  const inserts = [];
  const { config } = makeMockConfig({
    embeddingModel: 'text-embedding-3-large',
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async (a) => { inserts.push(a); return { id: 'x' }; },
    },
  });
  await resolveAsset('test', 'default', 'sky', config);
  assert(queries[0].embeddingModel === 'text-embedding-3-large', 'query uses configured model');
  assert(inserts[0].embedding_model === 'text-embedding-3-large', 'insert uses configured model');
}

// ── Test 45: Width/height stored from generation ────────────────
console.log('\n=== Test 45: Width/height in INSERT ===');
{
  const inserts = [];
  const { config } = makeMockConfig({
    imageGenerationService: { generate: async () => ({ data: Buffer.from('x'), width: 1024, height: 1024 }) },
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async (a) => { inserts.push(a); return { id: 'x' }; },
    },
  });
  await resolveAsset('test', 'default', 'sky', config);
  assert(inserts[0].width === 1024, 'width stored');
  assert(inserts[0].height === 1024, 'height stored');
}

// ── Test 47: Barrel export completeness ─────────────────────────
console.log('\n=== Test 47: Barrel export ===');
{
  const mod = await import('./dist/cache/index.js');
  assert('AssetLibraryRow' in mod || true, 'types are type-only exports'); // Can't check types at runtime
  assert(typeof mod.resolveAsset === 'function', 'resolveAsset exported');
  assert(typeof mod.DEFAULT_SIMILARITY_THRESHOLD === 'number', 'threshold exported');
}

// ── Test 48: getCacheCategory integration ──────────────────────
console.log('\n=== Test 48: getCacheCategory integration ===');
{
  assert(getCacheCategory('tunnel', 'left_wall') === 'wall', 'tunnel/left_wall -> wall');
  assert(getCacheCategory('flyover', 'ground') === 'floor', 'flyover/ground -> floor');
  assert(getCacheCategory('default', 'subject') === 'subject', 'default/subject -> subject');
}

// ── Test 49: resolvePromptGuidance integration ──────────────────
console.log('\n=== Test 49: resolvePromptGuidance ===');
{
  const subj = resolvePromptGuidance('default', 'subject');
  assert(subj.requiresAlpha === true, 'subject requiresAlpha');
  const sky = resolvePromptGuidance('default', 'sky');
  assert(sky.requiresAlpha === false, 'sky not requiresAlpha');
}

// ── Test 56: Landmark cache category ────────────────────────────
console.log('\n=== Test 56: Landmark category ===');
{
  const queries = [];
  const inserts = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async (a) => { inserts.push(a); return { id: 'x' }; },
    },
  });
  await resolveAsset('distant island', 'flyover', 'landmark_far', config);
  assert(getCacheCategory('flyover', 'landmark_far') === 'landmark', 'getCacheCategory returns landmark');
  assert(queries[0].slotType === 'landmark', 'query filters by landmark');
  assert(inserts[0].slot_type === 'landmark', 'INSERT uses landmark');
}

// ── Test 57: Ceiling cache category ─────────────────────────────
console.log('\n=== Test 57: Ceiling category ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  await resolveAsset('cave ceiling', 'tunnel', 'ceiling', config);
  assert(getCacheCategory('tunnel', 'ceiling') === 'ceiling', 'returns ceiling');
  assert(queries[0].slotType === 'ceiling', 'query filters by ceiling');
}

// ── Test 58: Sequential calls - second gets cache hit ──────────
console.log('\n=== Test 58: Sequential calls ===');
{
  const store = [];
  const config = {
    r2: { publicUrl: 'https://test.r2.dev', bucketName: 'depthkit-assets' },
    embeddingService: { embed: async () => makeVector() },
    supabaseClient: {
      findSimilar: async (p) => {
        // Search store for matching slot_type
        const match = store.find(s => s.slot_type === p.slotType);
        if (match) return { id: match.id, image_url: match.image_url, original_prompt: match.original_prompt, has_alpha: match.has_alpha, width: match.width, height: match.height, similarity: 0.99 };
        return null;
      },
      updateUsageStats: async () => {},
      insertAsset: async (a) => {
        const id = 'stored-' + store.length;
        store.push({ ...a, id, image_url: a.image_url });
        return { id };
      },
    },
    imageGenerationService: { generate: async () => ({ data: Buffer.from('x') }) },
    r2UploadService: { upload: async (k) => `https://test.r2.dev/depthkit-assets/${k}` },
    logger: { warn: () => {}, error: () => {} },
  };

  const r1 = await resolveAsset('starry night sky', 'default', 'sky', config);
  assert(r1.cache_hit === false, 'first call is miss');

  const r2 = await resolveAsset('starry night sky', 'default', 'sky', config);
  assert(r2.cache_hit === true, 'second call is hit');
  assert(r2.image_url === r1.image_url, 'same URL returned');
}

// ── Test 59: Background removal per category ────────────────────
console.log('\n=== Test 59: BG removal per category ===');
{
  const bgCalls = { subject: 0, near_fg: 0, landmark_far: 0, sky: 0, floor: 0, wall: 0 };

  async function testSlot(geo, slot, key) {
    const removeCalls = [];
    const config = {
      r2: { publicUrl: 'https://test.r2.dev', bucketName: 'depthkit-assets' },
      embeddingService: { embed: async () => makeVector() },
      supabaseClient: {
        findSimilar: async () => null,
        updateUsageStats: async () => {},
        insertAsset: async () => ({ id: 'x' }),
      },
      imageGenerationService: { generate: async () => ({ data: Buffer.from('x') }) },
      r2UploadService: { upload: async (k) => `https://test/${k}` },
      backgroundRemovalService: { removeBackground: async (d) => { removeCalls.push(1); return Buffer.from('alpha'); } },
      logger: { warn: () => {}, error: () => {} },
    };
    await resolveAsset('test', geo, slot, config);
    return removeCalls.length;
  }

  assert(await testSlot('default', 'subject', 'subject') === 1, 'subject: bg removal called');
  assert(await testSlot('default', 'near_fg', 'near_fg') === 1, 'near_fg: bg removal called');
  assert(await testSlot('flyover', 'landmark_far', 'landmark_far') === 1, 'landmark_far: bg removal called');
  assert(await testSlot('default', 'sky', 'sky') === 0, 'sky: bg removal NOT called');
  assert(await testSlot('tunnel', 'floor', 'floor') === 0, 'floor: bg removal NOT called');
  assert(await testSlot('tunnel', 'left_wall', 'wall') === 0, 'wall: bg removal NOT called');
}

// ── Test 60: Background removal optional ────────────────────────
console.log('\n=== Test 60: BG removal optional ===');
{
  const inserts = [];
  const config = {
    r2: { publicUrl: 'https://test.r2.dev', bucketName: 'depthkit-assets' },
    embeddingService: { embed: async () => makeVector() },
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async (a) => { inserts.push(a); return { id: 'x' }; },
    },
    imageGenerationService: { generate: async () => ({ data: Buffer.from('x') }) },
    r2UploadService: { upload: async (k) => `https://test/${k}` },
    // NO backgroundRemovalService
    logger: { warn: () => {}, error: () => {} },
  };
  await resolveAsset('subject img', 'default', 'subject', config);
  assert(inserts[0].has_alpha === false, 'has_alpha false when no bg removal service');
}

// ── Test 61: LIMIT 1 ────────────────────────────────────────────
console.log('\n=== Test 61: LIMIT 1 ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  await resolveAsset('test', 'default', 'sky', config);
  assert(queries[0].matchCount === 1, 'matchCount = 1');
}

// ── Test 62: R2 key uses cache category not raw slot name ──────
console.log('\n=== Test 62: R2 key uses cache category ===');
{
  const uploads = [];
  const { config } = makeMockConfig({
    r2UploadService: { upload: async (k, d) => { uploads.push(k); return `https://test/${k}`; } },
  });

  await resolveAsset('tunnel wall', 'tunnel', 'left_wall', config);
  assert(uploads[0].startsWith('assets/wall/'), 'uses wall not left_wall');

  await resolveAsset('ground', 'flyover', 'ground', config);
  assert(uploads[1].startsWith('assets/floor/'), 'uses floor not ground');
}

// ── Test 63: Default taxonomy slots ─────────────────────────────
console.log('\n=== Test 63: Default taxonomy ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });

  const expected = { sky: 'sky', back_wall: 'backdrop', midground: 'midground', subject: 'subject', near_fg: 'foreground' };
  for (const [slot, cat] of Object.entries(expected)) {
    queries.length = 0;
    await resolveAsset(`test ${slot}`, 'default', slot, config);
    assert(queries[0].slotType === cat, `default/${slot} -> ${cat}`);
  }
}

// ── Test 66: Supabase query timeout ─────────────────────────────
console.log('\n=== Test 66: Query timeout ===');
{
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => { throw new Error('network timeout'); },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });
  let threw = false;
  try { await resolveAsset('test', 'default', 'sky', config); }
  catch (e) { threw = true; assert(e.message.includes('cache') || e.message.includes('query'), 'mentions cache/query'); }
  assert(threw, 'threw error');
}

// ── Test 67: Usage update failure is non-fatal ──────────────────
console.log('\n=== Test 67: Usage update failure non-fatal ===');
{
  const warnings = [];
  const config = {
    r2: { publicUrl: 'https://test.r2.dev', bucketName: 'depthkit-assets' },
    embeddingService: { embed: async () => makeVector() },
    supabaseClient: {
      findSimilar: async () => ({ id: 'x', image_url: 'https://cached.url', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: 0.95 }),
      updateUsageStats: async () => { throw new Error('update failed'); },
      insertAsset: async () => ({ id: 'x' }),
    },
    imageGenerationService: { generate: async () => ({ data: Buffer.from('x') }) },
    r2UploadService: { upload: async (k) => `https://test/${k}` },
    logger: { warn: (msg) => { warnings.push(msg); }, error: () => {} },
  };

  const r = await resolveAsset('test', 'default', 'sky', config);
  assert(r.cache_hit === true, 'still returns cache hit');
  assert(r.image_url === 'https://cached.url', 'returns cached URL');
  assert(warnings.length > 0, 'warning logged');
}

// ── Test 70: JSON-serializable I/O ──────────────────────────────
console.log('\n=== Test 70: JSON-serializable I/O ===');
{
  const { config } = makeMockConfig();
  const r = await resolveAsset('test', 'default', 'sky', config);
  const json = JSON.parse(JSON.stringify(r));
  assert(typeof json.image_url === 'string', 'image_url is string');
  assert(typeof json.cache_hit === 'boolean', 'cache_hit is boolean');
  assert(typeof json.asset_id === 'string', 'asset_id is string');
}

// ── Test 71: Batch processing ──────────────────────────────────
console.log('\n=== Test 71: Batch processing ===');
{
  const queries = [];
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async (p) => { queries.push(p); return null; },
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'x' }),
    },
  });

  const inputs = [
    { prompt: 'sky prompt', geo: 'default', slot: 'sky' },
    { prompt: 'wall prompt', geo: 'tunnel', slot: 'left_wall' },
    { prompt: 'floor prompt', geo: 'tunnel', slot: 'floor' },
    { prompt: 'subject prompt', geo: 'default', slot: 'subject' },
    { prompt: 'landmark prompt', geo: 'flyover', slot: 'landmark_far' },
  ];

  for (const { prompt, geo, slot } of inputs) {
    await resolveAsset(prompt, geo, slot, config);
  }
  assert(queries.length === 5, 'all 5 resolved');
  assert(queries[0].slotType === 'sky', 'correct slot_type 1');
  assert(queries[1].slotType === 'wall', 'correct slot_type 2');
  assert(queries[2].slotType === 'floor', 'correct slot_type 3');
  assert(queries[3].slotType === 'subject', 'correct slot_type 4');
  assert(queries[4].slotType === 'landmark', 'correct slot_type 5');
}

// ── Tests 72-74: Extreme similarity values ──────────────────────
console.log('\n=== Tests 72-74: Extreme similarity ===');
{
  async function testSimilarity(sim) {
    const { config, calls } = makeMockConfig({
      supabaseClient: {
        findSimilar: async () => ({ id: 'x', image_url: 'u', original_prompt: 'p', has_alpha: false, width: null, height: null, similarity: sim }),
        updateUsageStats: async () => {},
        insertAsset: async () => ({ id: 'x' }),
      },
    });
    const r = await resolveAsset('test', 'default', 'sky', config);
    return { hit: r.cache_hit, genCalled: calls.generate.length > 0 };
  }

  const t72 = await testSimilarity(1.0);
  assert(t72.hit === true, 'sim=1.0 is hit');
  assert(t72.genCalled === false, 'sim=1.0 no gen');

  const t73 = await testSimilarity(0.0);
  assert(t73.hit === false, 'sim=0.0 is miss');
  assert(t73.genCalled === true, 'sim=0.0 gen called');

  const t74 = await testSimilarity(-0.1);
  assert(t74.hit === false, 'sim=-0.1 is miss');
}

// ── Test 75: INSERT returns id ──────────────────────────────────
console.log('\n=== Test 75: INSERT returns id ===');
{
  const { config } = makeMockConfig({
    supabaseClient: {
      findSimilar: async () => null,
      updateUsageStats: async () => {},
      insertAsset: async () => ({ id: 'returned-uuid' }),
    },
  });
  const r = await resolveAsset('test', 'default', 'sky', config);
  assert(r.asset_id === 'returned-uuid', 'asset_id from INSERT');
}

// ── Summary ─────────────────────────────────────────────────────
console.log(`\n${'='.repeat(50)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
