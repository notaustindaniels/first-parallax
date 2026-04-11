/**
 * Comprehensive verification for OBJ-076 tests
 */
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);

const m = require('./dist/cache/validation/index.js');
const cacheIndex = require('./dist/cache/index.js');

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
    console.log(`  PASS: ${msg}`);
  } else {
    failed++;
    console.log(`  FAIL: ${msg}`);
  }
}

function approx(a, b, tol = 0.01) {
  return Math.abs(a - b) < tol;
}

// ─── Test 1: Module exists ──────────────────────────
console.log('\n--- Test 1: Module exists ---');
assert(typeof m === 'object', 'validation module exists');

// Check the source file imports from cache
const src = readFileSync('src/cache/validation/index.ts', 'utf8');
assert(src.includes("from '../semantic-cache.js'"), 'imports from ../semantic-cache');
assert(src.endsWith('.ts') || src.includes('SemanticCacheConfig'), 'uses cache types');

// ─── Test 2: ThresholdTuningConfig type ──────────────
console.log('\n--- Test 2: ThresholdTuningConfig ---');
// Types exist at compile time, verify usage patterns
assert(src.includes('ThresholdTuningConfig'), 'ThresholdTuningConfig exists');
assert(src.includes('thresholds: number[]') || src.includes('thresholds:'), 'has thresholds field');
assert(src.includes('sampleSize'), 'has sampleSize field');
assert(src.includes('humanJudgmentCallback'), 'has humanJudgmentCallback field');

// ─── Test 3: ThresholdTuningResult type ──────────────
console.log('\n--- Test 3: ThresholdTuningResult ---');
assert(src.includes('ThresholdTuningResult'), 'ThresholdTuningResult exists');
assert(src.includes('totalPairs'), 'has totalPairs');
assert(src.includes('acceptedCount'), 'has acceptedCount');
assert(src.includes('rejectedCount'), 'has rejectedCount');
assert(src.includes('acceptanceRate'), 'has acceptanceRate');
assert(src.includes('perSlotBreakdown'), 'has perSlotBreakdown');

// ─── Test 4: CrossSlotContaminationResult type ───────
console.log('\n--- Test 4: CrossSlotContaminationResult ---');
assert(src.includes('CrossSlotContaminationResult'), 'CrossSlotContaminationResult exists');
assert(src.includes('totalTests'), 'has totalTests');
assert(src.includes('contaminations'), 'has contaminations');
assert(src.includes('contaminationRate'), 'has contaminationRate');
assert(src.includes('querySlot') && src.includes('queryPrompt') && src.includes('returnedSlot'), 'has detail fields');

// ─── Test 5: CacheHitRateResult type ─────────────────
console.log('\n--- Test 5: CacheHitRateResult ---');
assert(src.includes('CacheHitRateResult'), 'CacheHitRateResult exists');
assert(src.includes('totalRequests'), 'has totalRequests');
assert(src.includes('cacheHits'), 'has cacheHits');
assert(src.includes('cacheMisses'), 'has cacheMisses');
assert(src.includes('hitRate'), 'has hitRate');
assert(src.includes('perSlotHitRates'), 'has perSlotHitRates');
assert(src.includes('videoCount'), 'has videoCount');

// ─── Test 6: LatencyBenchmarkResult type ─────────────
console.log('\n--- Test 6: LatencyBenchmarkResult ---');
assert(src.includes('LatencyBenchmarkResult'), 'LatencyBenchmarkResult exists');
assert(src.includes('meanLatencyMs'), 'has meanLatencyMs');
assert(src.includes('medianLatencyMs'), 'has medianLatencyMs');
assert(src.includes('p95LatencyMs'), 'has p95LatencyMs');
assert(src.includes('p99LatencyMs'), 'has p99LatencyMs');
assert(src.includes('maxLatencyMs'), 'has maxLatencyMs');
assert(src.includes('minLatencyMs'), 'has minLatencyMs');
assert(src.includes('passesTC20'), 'has passesTC20');

// ─── Test 7: runThresholdTuning function ─────────────
console.log('\n--- Test 7: runThresholdTuning ---');
assert(typeof m.runThresholdTuning === 'function', 'runThresholdTuning is a function');

// ─── Test 8: runThresholdTuning embeds both prompts ──
console.log('\n--- Test 8: embed calls ---');
{
  let embedCalls = 0;
  const mockEmbed = {
    embed: async (prompt) => {
      embedCalls++;
      // Return deterministic vectors
      if (prompt.includes('A')) return [1, 0, 0, 0];
      return [0.95, 0.05, 0, 0];
    }
  };

  const pairs = [];
  for (let i = 0; i < 5; i++) {
    pairs.push({ promptA: `A${i}`, promptB: `B${i}`, slotType: 'sky' });
  }

  const results = await m.runThresholdTuning(pairs, { embeddingService: mockEmbed }, {
    thresholds: [0.85, 0.90, 0.95],
    sampleSize: 5
  });

  assert(embedCalls === 10, `embed called 10 times (got ${embedCalls})`);
  assert(results[0].totalPairs === 5, `totalPairs=5 (got ${results[0].totalPairs})`);
}

// ─── Test 9: threshold classification ────────────────
console.log('\n--- Test 9: threshold classification ---');
{
  // Create vectors with known similarities
  // For cosine similarity to be exactly S between unit-ish vectors:
  // We use [cos(theta), sin(theta), 0...] approach
  const makeVectors = (similarity) => {
    // a = [1, 0], b = [sim, sqrt(1-sim^2)]
    const a = [1, 0, 0, 0, 0, 0, 0, 0];
    const angle = Math.acos(similarity);
    const b = [Math.cos(angle), Math.sin(angle), 0, 0, 0, 0, 0, 0];
    return { a, b };
  };

  const targetSims = [0.97, 0.93, 0.91, 0.88, 0.80];
  const vectors = targetSims.map(s => makeVectors(s));

  let callIdx = 0;
  const mockEmbed = {
    embed: async () => {
      const pairIdx = Math.floor(callIdx / 2);
      const isB = callIdx % 2 === 1;
      callIdx++;
      return isB ? vectors[pairIdx].b : vectors[pairIdx].a;
    }
  };

  const pairs = targetSims.map((_, i) => ({
    promptA: `promptA_${i}`, promptB: `promptB_${i}`, slotType: 'sky'
  }));

  const results = await m.runThresholdTuning(pairs, { embeddingService: mockEmbed }, {
    thresholds: [0.85, 0.90, 0.92, 0.95],
    sampleSize: 5
  });

  // At threshold 0.85: pairs with sim > 0.85 are 0.97, 0.93, 0.91, 0.88 = 4 accepted
  const r085 = results.find(r => r.threshold === 0.85);
  assert(r085.acceptedCount === 4, `threshold 0.85: accepted=4 (got ${r085.acceptedCount})`);
  assert(r085.rejectedCount === 1, `threshold 0.85: rejected=1 (got ${r085.rejectedCount})`);

  // At threshold 0.90: sim > 0.90 are 0.97, 0.93, 0.91 = 3 accepted
  const r090 = results.find(r => r.threshold === 0.90);
  assert(r090.acceptedCount === 3, `threshold 0.90: accepted=3 (got ${r090.acceptedCount})`);

  // At threshold 0.92: sim > 0.92 are 0.97, 0.93 = 2 accepted
  const r092 = results.find(r => r.threshold === 0.92);
  assert(r092.acceptedCount === 2, `threshold 0.92: accepted=2 (got ${r092.acceptedCount})`);

  // At threshold 0.95: sim > 0.95 are 0.97 = 1 accepted
  const r095 = results.find(r => r.threshold === 0.95);
  assert(r095.acceptedCount === 1, `threshold 0.95: accepted=1 (got ${r095.acceptedCount})`);

  // Check acceptance rates
  assert(approx(r085.acceptanceRate, 4/5), `threshold 0.85: rate=${r085.acceptanceRate}`);
  assert(approx(r092.acceptanceRate, 2/5), `threshold 0.92: rate=${r092.acceptanceRate}`);
}

// ─── Test 10: per-slot breakdown ─────────────────────
console.log('\n--- Test 10: per-slot breakdown ---');
{
  const makePairVectors = (similarity) => {
    const a = [1, 0, 0, 0, 0, 0, 0, 0];
    const angle = Math.acos(similarity);
    const b = [Math.cos(angle), Math.sin(angle), 0, 0, 0, 0, 0, 0];
    return { a, b };
  };

  // sky pairs: sims 0.95, 0.90, 0.85
  // subject pairs: sims 0.97, 0.93, 0.88
  const allSims = [0.95, 0.90, 0.85, 0.97, 0.93, 0.88];
  const allVecs = allSims.map(s => makePairVectors(s));

  let ci = 0;
  const mockEmbed = {
    embed: async () => {
      const pi = Math.floor(ci / 2);
      const isB = ci % 2 === 1;
      ci++;
      return isB ? allVecs[pi].b : allVecs[pi].a;
    }
  };

  const pairs = [
    { promptA: 'skyA1', promptB: 'skyB1', slotType: 'sky' },
    { promptA: 'skyA2', promptB: 'skyB2', slotType: 'sky' },
    { promptA: 'skyA3', promptB: 'skyB3', slotType: 'sky' },
    { promptA: 'subA1', promptB: 'subB1', slotType: 'subject' },
    { promptA: 'subA2', promptB: 'subB2', slotType: 'subject' },
    { promptA: 'subA3', promptB: 'subB3', slotType: 'subject' },
  ];

  const results = await m.runThresholdTuning(pairs, { embeddingService: mockEmbed }, {
    thresholds: [0.92],
    sampleSize: 6
  });

  const r = results[0];
  // sky: 0.95>0.92=accepted, 0.90<=0.92=rejected, 0.85<=0.92=rejected => accepted=1, rejected=2
  assert(r.perSlotBreakdown['sky'].accepted === 1, `sky accepted=1 (got ${r.perSlotBreakdown['sky'].accepted})`);
  assert(r.perSlotBreakdown['sky'].rejected === 2, `sky rejected=2 (got ${r.perSlotBreakdown['sky'].rejected})`);
  assert(approx(r.perSlotBreakdown['sky'].rate, 1/3), `sky rate ~0.333`);

  // subject: 0.97>0.92=accepted, 0.93>0.92=accepted, 0.88<=0.92=rejected => accepted=2, rejected=1
  assert(r.perSlotBreakdown['subject'].accepted === 2, `subject accepted=2 (got ${r.perSlotBreakdown['subject'].accepted})`);
  assert(r.perSlotBreakdown['subject'].rejected === 1, `subject rejected=1 (got ${r.perSlotBreakdown['subject'].rejected})`);
  assert(approx(r.perSlotBreakdown['subject'].rate, 2/3), `subject rate ~0.667`);
}

// ─── Test 11: cosine similarity ──────────────────────
console.log('\n--- Test 11: cosine similarity ---');
{
  const cs = m.cosineSimilarity;
  assert(cs([1,0,0], [1,0,0]) === 1.0, 'identical=1.0');
  assert(cs([1,0,0], [0,1,0]) === 0.0, 'orthogonal=0.0');
  assert(cs([1,0,0], [-1,0,0]) === -1.0, 'opposite=-1.0');

  const result = cs([1,2,3], [4,5,6]);
  assert(approx(result, 0.9746, 0.001), `[1,2,3].[4,5,6]=${result} ~0.9746`);

  // Zero vector
  assert(cs([0,0,0], [1,2,3]) === 0, 'zero vector returns 0');
}

// ─── Test 12: runCrossSlotContaminationTest ──────────
console.log('\n--- Test 12: runCrossSlotContaminationTest ---');
assert(typeof m.runCrossSlotContaminationTest === 'function', 'function exists');

// ─── Test 13: cross-slot with proper filter ──────────
console.log('\n--- Test 13: cross-slot proper filter ---');
{
  const mockEmbed = { embed: async (p) => [1, 0, 0] };
  const mockSupa = {
    findSimilar: async ({ slotType }) => {
      if (slotType === 'subject') return { id: '1', image_url: 'x', original_prompt: 'blue whale', has_alpha: false, width: null, height: null, similarity: 0.95 };
      if (slotType === 'sky') return { id: '2', image_url: 'y', original_prompt: 'blue sky', has_alpha: false, width: null, height: null, similarity: 0.93 };
      return null;
    },
    updateUsageStats: async () => {},
    insertAsset: async () => ({ id: 'new' }),
  };

  const result = await m.runCrossSlotContaminationTest(
    [
      { prompt: 'blue whale swimming', correctSlot: 'subject' },
      { prompt: 'blue sky panorama', correctSlot: 'sky' },
    ],
    mockSupa,
    mockEmbed
  );

  assert(result.contaminations === 0, `contaminations=0 (got ${result.contaminations})`);
  assert(result.totalTests >= 2, `totalTests>=2 (got ${result.totalTests})`);
}

// ─── Test 15: DEFAULT_CONFUSABLE_PROMPTS covers all slots ─────
console.log('\n--- Test 15: confusable prompts coverage ---');
{
  const slots = new Set(m.DEFAULT_CONFUSABLE_PROMPTS.map(p => p.correctSlot));
  const allSlots = ['sky', 'backdrop', 'floor', 'ceiling', 'wall', 'midground', 'subject', 'foreground', 'landmark'];
  for (const s of allSlots) {
    assert(slots.has(s), `confusable prompts include slot '${s}'`);
  }

  // Check specific confusable pairs
  const prompts = m.DEFAULT_CONFUSABLE_PROMPTS.map(p => p.prompt.toLowerCase());
  const hasBlueWhale = prompts.some(p => p.includes('blue whale'));
  const hasBlueSky = prompts.some(p => p.includes('blue sky'));
  const hasStoneFloor = prompts.some(p => p.includes('stone') && p.includes('floor'));
  const hasStoneWall = prompts.some(p => p.includes('stone') && p.includes('wall'));
  const hasForestCanopy = prompts.some(p => p.includes('forest') && p.includes('canopy'));
  const hasForestBackdrop = prompts.some(p => p.includes('forest') && p.includes('backdrop'));

  assert(hasBlueWhale && hasBlueSky, 'has blue whale/sky pair');
  assert(hasStoneFloor && hasStoneWall, 'has stone floor/wall pair');
  assert(hasForestCanopy && hasForestBackdrop, 'has forest canopy/backdrop pair');
}

// ─── Test 16: runCacheHitRateMeasurement ─────────────
console.log('\n--- Test 16: runCacheHitRateMeasurement ---');
assert(typeof m.runCacheHitRateMeasurement === 'function', 'function exists');

// ─── Test 17: hit rate tracking ──────────────────────
console.log('\n--- Test 17: hit rate tracking ---');
{
  let callCount = 0;
  const mockResolve = async () => {
    callCount++;
    return { image_url: 'x', cache_hit: callCount <= 10, asset_id: 'a', similarity: 0.95 };
  };

  // 3 manifests, 2 scenes each, 3 planes each = 18 requests
  const manifests = [];
  for (let i = 0; i < 3; i++) {
    manifests.push({
      scenes: [
        { geometry: 'stage', planes: [
          { slotName: 'backdrop', slotType: 'sky', prompt: 'p1' },
          { slotName: 'floor', slotType: 'floor', prompt: 'p2' },
          { slotName: 'subject', slotType: 'subject', prompt: 'p3' },
        ]},
        { geometry: 'tunnel', planes: [
          { slotName: 'floor', slotType: 'floor', prompt: 'p4' },
          { slotName: 'ceiling', slotType: 'ceiling', prompt: 'p5' },
          { slotName: 'left_wall', slotType: 'wall', prompt: 'p6' },
        ]},
      ]
    });
  }

  callCount = 0;
  const result = await m.runCacheHitRateMeasurement(manifests, mockResolve);
  assert(result.totalRequests === 18, `totalRequests=18 (got ${result.totalRequests})`);
  assert(result.cacheHits === 10, `cacheHits=10 (got ${result.cacheHits})`);
  assert(result.cacheMisses === 8, `cacheMisses=8 (got ${result.cacheMisses})`);
  assert(approx(result.hitRate, 10/18, 0.01), `hitRate~0.556 (got ${result.hitRate})`);
  assert(result.videoCount === 3, `videoCount=3 (got ${result.videoCount})`);
}

// ─── Test 18: per-slot hit rates ─────────────────────
console.log('\n--- Test 18: per-slot hit rates ---');
{
  let callCount = 0;
  // sky: first 5 of 6 are hits; subject: first 2 of 6 are hits
  const skyHits = [true, true, true, true, true, false];
  const subjectHits = [true, true, false, false, false, false];
  let skyIdx = 0, subjectIdx = 0;

  const mockResolve = async (prompt, geo, slot) => {
    // Determine slotType from the manifest plane
    const isHit = prompt.startsWith('sky') ? skyHits[skyIdx++] : subjectHits[subjectIdx++];
    return { image_url: 'x', cache_hit: isHit, asset_id: 'a', similarity: 0.95 };
  };

  const manifests = [];
  for (let i = 0; i < 3; i++) {
    manifests.push({
      scenes: [
        { geometry: 'stage', planes: [
          { slotName: 'sky', slotType: 'sky', prompt: `sky_${i}_1` },
          { slotName: 'sky2', slotType: 'sky', prompt: `sky_${i}_2` },
          { slotName: 'subject', slotType: 'subject', prompt: `sub_${i}_1` },
          { slotName: 'subject2', slotType: 'subject', prompt: `sub_${i}_2` },
        ]},
      ]
    });
  }

  const result = await m.runCacheHitRateMeasurement(manifests, mockResolve);
  assert(result.perSlotHitRates['sky'].hits === 5, `sky hits=5 (got ${result.perSlotHitRates['sky']?.hits})`);
  assert(result.perSlotHitRates['sky'].misses === 1, `sky misses=1 (got ${result.perSlotHitRates['sky']?.misses})`);
  assert(approx(result.perSlotHitRates['sky'].rate, 5/6), `sky rate~0.833`);
  assert(result.perSlotHitRates['subject'].hits === 2, `subject hits=2 (got ${result.perSlotHitRates['subject']?.hits})`);
  assert(result.perSlotHitRates['subject'].misses === 4, `subject misses=4 (got ${result.perSlotHitRates['subject']?.misses})`);
  assert(approx(result.perSlotHitRates['subject'].rate, 2/6), `subject rate~0.333`);
}

// ─── Test 19: runLatencyBenchmark ────────────────────
console.log('\n--- Test 19: runLatencyBenchmark ---');
assert(typeof m.runLatencyBenchmark === 'function', 'function exists');

// ─── Test 20: latency measurement ────────────────────
console.log('\n--- Test 20: latency measurement ---');
{
  const delay = (ms) => new Promise(r => setTimeout(r, ms));
  const mockEmbed = { embed: async () => { await delay(5); return [1,0,0]; } };
  const mockSupa = {
    findSimilar: async () => { await delay(5); return null; },
    updateUsageStats: async () => {},
    insertAsset: async () => ({ id: 'x' }),
  };

  const result = await m.runLatencyBenchmark(10, mockEmbed, mockSupa);
  assert(result.totalQueries === 10, `totalQueries=10 (got ${result.totalQueries})`);
  assert(result.meanLatencyMs > 0, `meanLatencyMs>0 (got ${result.meanLatencyMs})`);
  assert(result.passesTC20 === true, `passesTC20=true`);
}

// ─── Test 22: diverse prompts in benchmark ───────────
console.log('\n--- Test 22: diverse prompts ---');
{
  const capturedPrompts = [];
  const capturedSlots = [];
  const mockEmbed = {
    embed: async (p) => { capturedPrompts.push(p); return [1,0,0]; }
  };
  const mockSupa = {
    findSimilar: async ({ slotType }) => { capturedSlots.push(slotType); return null; },
    updateUsageStats: async () => {},
    insertAsset: async () => ({ id: 'x' }),
  };

  await m.runLatencyBenchmark(20, mockEmbed, mockSupa);
  assert(capturedPrompts.length === 20, `20 prompts captured`);
  const uniquePrompts = new Set(capturedPrompts);
  assert(uniquePrompts.size >= 5, `at least 5 distinct prompts (got ${uniquePrompts.size})`);
  const uniqueSlots = new Set(capturedSlots);
  assert(uniqueSlots.size >= 3, `at least 3 distinct slot types (got ${uniqueSlots.size})`);
}

// ─── Test 23: ValidationReport and runFullValidation ─
console.log('\n--- Test 23: runFullValidation ---');
assert(typeof m.runFullValidation === 'function', 'function exists');

// ─── Test 28: DEFAULT_PROMPT_PAIRS ───────────────────
console.log('\n--- Test 28: DEFAULT_PROMPT_PAIRS ---');
{
  const pairs = m.DEFAULT_PROMPT_PAIRS;
  assert(pairs.length >= 50, `at least 50 pairs (got ${pairs.length})`);
  for (const p of pairs) {
    assert(p.promptA && p.promptA.length > 0, `promptA non-empty`);
    assert(p.promptB && p.promptB.length > 0, `promptB non-empty`);
    break; // Just check first
  }
}

// ─── Test 29: prompt pairs cover all slot categories ─
console.log('\n--- Test 29: slot coverage ---');
{
  const pairs = m.DEFAULT_PROMPT_PAIRS;
  const slotCounts = {};
  for (const p of pairs) {
    slotCounts[p.slotType] = (slotCounts[p.slotType] || 0) + 1;
  }
  const allSlots = ['sky', 'backdrop', 'floor', 'ceiling', 'wall', 'midground', 'subject', 'foreground', 'landmark'];
  for (const s of allSlots) {
    assert(slotCounts[s] >= 3, `slot '${s}' has >= 3 pairs (got ${slotCounts[s] || 0})`);
  }
}

// ─── Test 37: empty prompt pairs ─────────────────────
console.log('\n--- Test 37: empty prompt pairs ---');
{
  const mockEmbed = { embed: async () => [1, 0, 0] };
  const results = await m.runThresholdTuning([], { embeddingService: mockEmbed }, {
    thresholds: [0.92], sampleSize: 0
  });
  assert(results[0].totalPairs === 0, `totalPairs=0 (got ${results[0].totalPairs})`);
  assert(results[0].acceptanceRate === 0, `acceptanceRate=0 (got ${results[0].acceptanceRate})`);
}

// ─── Test 38: embedding failure ──────────────────────
console.log('\n--- Test 38: embedding failure ---');
{
  let count = 0;
  const mockEmbed = {
    embed: async (p) => {
      count++;
      if (count === 3) throw new Error('Network timeout');
      return [1, 0, 0];
    }
  };

  try {
    await m.runThresholdTuning(
      [
        { promptA: 'a1', promptB: 'b1', slotType: 'sky' },
        { promptA: 'a2', promptB: 'b2', slotType: 'sky' },
      ],
      { embeddingService: mockEmbed },
      { thresholds: [0.92], sampleSize: 2 }
    );
    assert(false, 'should have thrown');
  } catch (e) {
    assert(e.message.includes('Failed to embed') || e.message.includes('Network timeout'), `error mentions embed failure: ${e.message}`);
  }
}

// ─── Test 39: zero vector ────────────────────────────
console.log('\n--- Test 39: zero vector ---');
{
  let count = 0;
  const mockEmbed = {
    embed: async () => {
      count++;
      if (count === 1) return [0, 0, 0, 0];
      return [1, 0, 0, 0];
    }
  };

  const results = await m.runThresholdTuning(
    [{ promptA: 'zero', promptB: 'nonzero', slotType: 'sky' }],
    { embeddingService: mockEmbed },
    { thresholds: [0.92], sampleSize: 1 }
  );

  // similarity should be 0 (not NaN), so pair should be rejected
  assert(results[0].rejectedCount === 1, `zero vector pair rejected (got rejected=${results[0].rejectedCount})`);
  assert(!isNaN(results[0].acceptanceRate), 'no NaN in acceptanceRate');
}

// ─── Test 40: empty database ─────────────────────────
console.log('\n--- Test 40: empty database ---');
{
  const mockEmbed = { embed: async () => [1, 0, 0] };
  const mockSupa = {
    findSimilar: async () => null,
    updateUsageStats: async () => {},
    insertAsset: async () => ({ id: 'x' }),
  };

  const result = await m.runCrossSlotContaminationTest(
    [
      { prompt: 'p1', correctSlot: 'sky' },
      { prompt: 'p2', correctSlot: 'subject' },
      { prompt: 'p3', correctSlot: 'floor' },
      { prompt: 'p4', correctSlot: 'wall' },
      { prompt: 'p5', correctSlot: 'midground' },
    ],
    mockSupa, mockEmbed
  );
  assert(result.contaminations === 0, `no contaminations with empty db`);
  assert(result.totalTests === 5, `totalTests=5 (got ${result.totalTests})`);
}

// ─── Test 42: empty scenes manifest ──────────────────
console.log('\n--- Test 42: empty scenes ---');
{
  const result = await m.runCacheHitRateMeasurement(
    [{ scenes: [] }],
    async () => ({ image_url: 'x', cache_hit: false, asset_id: 'a', similarity: null }),
  );
  assert(result.totalRequests === 0, `totalRequests=0 (got ${result.totalRequests})`);
  assert(result.videoCount === 1, `videoCount=1 (got ${result.videoCount})`);
}

// ─── Test 43: latency queryCount=0 ───────────────────
console.log('\n--- Test 43: queryCount=0 ---');
{
  const mockEmbed = { embed: async () => [1] };
  const mockSupa = { findSimilar: async () => null, updateUsageStats: async () => {}, insertAsset: async () => ({ id: 'x' }) };
  const result = await m.runLatencyBenchmark(0, mockEmbed, mockSupa);
  assert(result.totalQueries === 0, `totalQueries=0 (got ${result.totalQueries})`);
}

// ─── Test 44: latency queryCount=1 ───────────────────
console.log('\n--- Test 44: queryCount=1 ---');
{
  const mockEmbed = { embed: async () => [1, 0] };
  const mockSupa = { findSimilar: async () => null, updateUsageStats: async () => {}, insertAsset: async () => ({ id: 'x' }) };
  const result = await m.runLatencyBenchmark(1, mockEmbed, mockSupa);
  assert(result.totalQueries === 1, `totalQueries=1`);
  assert(result.meanLatencyMs === result.medianLatencyMs, 'mean===median for 1 query');
  assert(result.minLatencyMs === result.maxLatencyMs, 'min===max for 1 query');
}

// ─── Test 45: boundary similarity ────────────────────
console.log('\n--- Test 45: boundary at exactly threshold ---');
{
  // Create vectors where similarity is exactly 0.92
  const angle = Math.acos(0.92);
  const vecA = [1, 0, 0, 0, 0, 0, 0, 0];
  const vecB = [Math.cos(angle), Math.sin(angle), 0, 0, 0, 0, 0, 0];

  let ci2 = 0;
  const mockEmbed = {
    embed: async () => {
      ci2++;
      return ci2 % 2 === 1 ? vecA : vecB;
    }
  };

  const results = await m.runThresholdTuning(
    [{ promptA: 'a', promptB: 'b', slotType: 'sky' }],
    { embeddingService: mockEmbed },
    { thresholds: [0.92], sampleSize: 1 }
  );

  // similarity === 0.92, threshold 0.92, strictly > means rejected
  assert(results[0].rejectedCount === 1, `exactly-at-threshold pair is rejected`);
}

// ─── Test 47: mismatched dimensions ──────────────────
console.log('\n--- Test 47: mismatched dimensions ---');
{
  // 768-dimensional vectors instead of 1536
  const mockEmbed = {
    embed: async () => {
      const v = new Array(768).fill(0);
      v[0] = 1;
      return v;
    }
  };

  const results = await m.runThresholdTuning(
    [{ promptA: 'a', promptB: 'b', slotType: 'sky' }],
    { embeddingService: mockEmbed },
    { thresholds: [0.92], sampleSize: 1 }
  );

  // Should work fine - cosine similarity doesn't care about dimension
  assert(results[0].totalPairs === 1, 'works with 768-dim vectors');
}

// ─── Test 51: generateSampleManifests ────────────────
console.log('\n--- Test 51: generateSampleManifests ---');
{
  const manifests = m.generateSampleManifests(5);
  assert(manifests.length === 5, `generates 5 manifests`);
  for (const manifest of manifests) {
    assert(manifest.scenes.length >= 2, 'at least 2 scenes');
    for (const scene of manifest.scenes) {
      assert(scene.geometry && scene.geometry.length > 0, 'has geometry name');
      assert(scene.planes.length > 0, 'has planes with prompts');
    }
  }
  // Check diverse geometries
  const geos = new Set();
  for (const m2 of manifests) {
    for (const s of m2.scenes) geos.add(s.geometry);
  }
  assert(geos.size > 1, `diverse geometries (got ${geos.size})`);
}

// ─── Test 53: vocabulary ─────────────────────────────
console.log('\n--- Test 53: vocabulary ---');
{
  const exportNames = Object.keys(m);
  const hasLayer = exportNames.some(n => n.toLowerCase().includes('layer'));
  assert(!hasLayer, 'no exported symbol contains "layer"');
  const hasZLevel = exportNames.some(n => n.includes('zLevel') || n.includes('z-level'));
  assert(!hasZLevel, 'no exported symbol contains "zLevel" or "z-level"');
}

// ─── Test 58: barrel exports ─────────────────────────
console.log('\n--- Test 58: barrel exports from cache/index ---');
{
  assert(typeof cacheIndex.runThresholdTuning === 'function', 'barrel: runThresholdTuning');
  assert(typeof cacheIndex.runCrossSlotContaminationTest === 'function', 'barrel: runCrossSlotContaminationTest');
  assert(typeof cacheIndex.runCacheHitRateMeasurement === 'function', 'barrel: runCacheHitRateMeasurement');
  assert(typeof cacheIndex.runLatencyBenchmark === 'function', 'barrel: runLatencyBenchmark');
  assert(typeof cacheIndex.runFullValidation === 'function', 'barrel: runFullValidation');
  assert(typeof cacheIndex.cosineSimilarity === 'function', 'barrel: cosineSimilarity');
  assert(Array.isArray(cacheIndex.DEFAULT_PROMPT_PAIRS), 'barrel: DEFAULT_PROMPT_PAIRS');
  assert(Array.isArray(cacheIndex.DEFAULT_CONFUSABLE_PROMPTS), 'barrel: DEFAULT_CONFUSABLE_PROMPTS');
  assert(typeof cacheIndex.generateSampleManifests === 'function', 'barrel: generateSampleManifests');
}

// ─── Test 60: findOptimalThreshold ───────────────────
console.log('\n--- Test 60: findOptimalThreshold ---');
{
  assert(typeof m.findOptimalThreshold === 'function', 'function exists');

  const results = [
    { threshold: 0.85, totalPairs: 50, acceptedCount: 49, rejectedCount: 1, acceptanceRate: 0.98, perSlotBreakdown: {} },
    { threshold: 0.88, totalPairs: 50, acceptedCount: 48, rejectedCount: 2, acceptanceRate: 0.96, perSlotBreakdown: {} },
    { threshold: 0.90, totalPairs: 50, acceptedCount: 46, rejectedCount: 4, acceptanceRate: 0.92, perSlotBreakdown: {} },
    { threshold: 0.92, totalPairs: 50, acceptedCount: 45, rejectedCount: 5, acceptanceRate: 0.90, perSlotBreakdown: {} },
    { threshold: 0.94, totalPairs: 50, acceptedCount: 41, rejectedCount: 9, acceptanceRate: 0.82, perSlotBreakdown: {} },
    { threshold: 0.96, totalPairs: 50, acceptedCount: 30, rejectedCount: 20, acceptanceRate: 0.60, perSlotBreakdown: {} },
  ];

  const optimal = m.findOptimalThreshold(results, 0.90);
  assert(optimal === 0.92, `optimal threshold=0.92 (got ${optimal})`);

  // No threshold meets 0.99
  const none = m.findOptimalThreshold(results, 0.99);
  assert(none === null, `returns null when none qualify (got ${none})`);
}

// ─── Test 36: performance.now usage ──────────────────
console.log('\n--- Test 36: uses performance.now ---');
assert(src.includes('performance.now()'), 'uses performance.now() for timing');

// ─── Summary ─────────────────────────────────────────
console.log(`\n${'='.repeat(50)}`);
console.log(`PASSED: ${passed}, FAILED: ${failed}`);
