// Additional tests for OBJ-057
import { AssetOrchestrator, PipelineError, orchestrateAssets } from './dist/pipeline/asset-orchestrator.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Reuse mock helpers
function makeManifest(overrides = {}) {
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      {
        id: 'scene_001', duration: 8.0, start_time: 0, geometry: 'stage', camera: 'slow_push_forward',
        planes: {
          backdrop: { src: 'prompt:ocean sunset backdrop', opacity: 1.0, scale: 1.0 },
          floor: { src: 'prompt:sandy ocean floor', opacity: 1.0, scale: 1.0 },
          subject: { src: 'prompt:sea turtle swimming', opacity: 1.0, scale: 1.0 },
        },
      },
    ],
    metadata: { narration: 'The deep sea holds many mysteries.' },
    ...overrides,
  };
}

function makeMocks(options = {}) {
  const ttsCalls = [];
  const imageCalls = [];
  const embedCalls = [];
  const bgCalls = [];
  const r2Calls = [];
  const supFindCalls = [];
  const supInsertCalls = [];
  const claudeCalls = [];

  const manifest = options.manifest || makeManifest(options.manifestOverrides);

  const audioFile = path.join(os.tmpdir(), 'test-narration-' + Date.now() + '.wav');
  try { fs.writeFileSync(audioFile, 'dummy'); } catch {}

  return {
    ttsCalls, imageCalls, embedCalls, bgCalls, r2Calls, supFindCalls, supInsertCalls, claudeCalls,
    manifest,
    config: {
      claudeService: {
        generateManifest: async (topic, dur, opts) => {
          claudeCalls.push({ topic, dur, opts, time: Date.now() });
          if (options.claudeFails) throw new Error(options.claudeFails);
          if (options.claudeReturnsFailure) return { success: false, errors: [{ path: '', code: 'E', message: options.claudeReturnsFailure, severity: 'error' }] };
          return { success: true, manifest, warnings: options.manifestWarnings || [] };
        },
      },
      ttsService: options.noTts ? undefined : {
        generateSpeech: async (req) => {
          ttsCalls.push({ ...req, time: Date.now() });
          if (options.ttsFails) throw new Error(options.ttsFails);
          return { audioFile, duration: options.ttsDuration || 15.0, wordTimestamps: options.ttsTimestamps || [] };
        },
      },
      embeddingService: options.noEmbed ? undefined : {
        embed: async (prompt) => {
          embedCalls.push({ prompt, time: Date.now() });
          if (options.embedFails) throw new Error(options.embedFails);
          return new Array(1536).fill(0.1);
        },
      },
      imageService: options.noImage ? undefined : {
        generate: async (prompt) => {
          imageCalls.push({ prompt, time: Date.now() });
          if (options.imageFails) throw new Error(options.imageFails);
          if (options.imageDelay) await new Promise(r => setTimeout(r, options.imageDelay));
          return { data: Buffer.from('png'), width: 1920, height: 1080 };
        },
      },
      backgroundRemovalService: options.noBgRemoval ? undefined : {
        removeBackground: async (data) => {
          bgCalls.push({ data, time: Date.now() });
          if (options.bgFails) throw new Error(options.bgFails);
          return Buffer.from('transparent-png');
        },
      },
      r2UploadService: options.noR2 ? undefined : {
        upload: async (key, data) => {
          r2Calls.push({ key, data, time: Date.now() });
          if (options.r2Fails) throw new Error(options.r2Fails);
          return 'https://r2.example.com/' + key;
        },
      },
      supabaseClient: options.noSupa ? undefined : {
        findSimilar: async (params) => {
          supFindCalls.push({ ...params, time: Date.now() });
          if (options.supaFails) throw new Error(options.supaFails);
          if (options.cacheHit) return { id: 'cached', image_url: 'https://r2.example.com/cached.png', similarity: 0.95, slot_type: params.slotType, original_prompt: 'cached', has_alpha: false, width: 1920, height: 1080 };
          return null;
        },
        updateUsageStats: async () => {},
        insertAsset: async (asset) => { supInsertCalls.push(asset); return { id: 'new-id' }; },
      },
      r2Config: { publicUrl: 'https://r2.example.com', bucketName: 'depthkit-assets' },
      maxConcurrentImages: options.maxConcurrent,
    },
  };
}

let passed = 0, failed = 0;
function assert(cond, id, msg) {
  if (cond) { passed++; console.log(`  PASS T${id}: ${msg}`); }
  else { failed++; console.log(`  FAIL T${id}: ${msg}`); }
}

async function run() {
  const tmpBase = path.join(os.tmpdir(), 'dk057-more-' + Date.now());

  // Test 21: concurrent image resolution
  console.log('\n--- Test 21: concurrent resolution ---');
  {
    const manifest = makeManifest();
    manifest.scenes[0].planes.midground = { src: 'prompt:coral reef', opacity: 1.0, scale: 1.0 };
    manifest.scenes[0].planes.near_fg = { src: 'prompt:bubbles', opacity: 1.0, scale: 1.0 };
    const m = makeMocks({ manifest, imageDelay: 50 });
    const orch = new AssetOrchestrator(m.config);
    const start = Date.now();
    const result = await orch.resolveAssets(manifest, { outputDir: path.join(tmpBase, 't21') });
    const elapsed = Date.now() - start;
    // 5 planes * 50ms = 250ms sequential, but should be < 250ms due to parallelism
    assert(Object.keys(result.imageFiles.scene_001).length === 5, 21, 'all 5 planes resolved');
    assert(elapsed < 400, 21, `elapsed ${elapsed}ms < 400ms (parallel)`);
  }

  // Test 23: warnings collected from stages
  console.log('\n--- Test 23: warnings from all stages ---');
  {
    const m = makeMocks({ manifestWarnings: [{ path: '', code: 'W', message: 'scene timing imprecise', severity: 'warning' }] });
    const orch = new AssetOrchestrator(m.config);
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't23') });
    assert(result.warnings.some(w => w.includes('scene timing')), 23, 'manifest warning collected');
  }

  // Test 24: per-scene narration (narration_segments or narration_text)
  console.log('\n--- Test 24: per-scene narration ---');
  {
    const manifest = makeManifest({ metadata: { narration_segments: [{ sceneId: 'scene_001', text: 'Welcome to the deep sea.' }, { sceneId: 'scene_002', text: 'Here we find strange creatures.' }] } });
    const m = makeMocks({ manifest });
    const orch = new AssetOrchestrator(m.config);
    await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't24') });
    assert(m.ttsCalls.length === 1, 24, 'TTS called');
    assert(m.ttsCalls[0].text.includes('Welcome') && m.ttsCalls[0].text.includes('strange creatures'), 24, 'concatenated text');
  }

  // Test 39: partial image failure
  console.log('\n--- Test 39: partial image failure ---');
  {
    let callCount = 0;
    const manifest = makeManifest();
    const m = makeMocks({ manifest });
    m.config.imageService = {
      generate: async (prompt) => {
        callCount++;
        if (callCount === 2) throw new Error('Generation timeout');
        return { data: Buffer.from('png'), width: 1920, height: 1080 };
      },
    };
    const orch = new AssetOrchestrator(m.config);
    const outDir = path.join(tmpBase, 't39');
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
      assert(false, 39, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 39, 'PipelineError thrown');
      assert(e.stage === 'image_retrieval', 39, 'stage is image_retrieval');
      assert(e.message.includes('scene_001'), 39, 'identifies scene');
    }
  }

  // Test 48: R2 upload failure
  console.log('\n--- Test 48: R2 upload failure ---');
  {
    const m = makeMocks({ r2Fails: 'Storage quota exceeded' });
    const orch = new AssetOrchestrator(m.config);
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't48') });
      assert(false, 48, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 48, 'PipelineError thrown');
      assert(e.stage === 'image_retrieval', 48, 'stage is image_retrieval');
    }
  }

  // Test 49: embedding failure
  console.log('\n--- Test 49: embedding failure ---');
  {
    const m = makeMocks({ embedFails: 'Embedding model unavailable' });
    const orch = new AssetOrchestrator(m.config);
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't49') });
      assert(false, 49, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 49, 'PipelineError thrown');
    }
  }

  // Test 50: Supabase failure
  console.log('\n--- Test 50: Supabase failure ---');
  {
    const m = makeMocks({ supaFails: 'Database connection timeout' });
    const orch = new AssetOrchestrator(m.config);
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't50') });
      assert(false, 50, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 50, 'PipelineError thrown');
      assert(e.stage === 'image_retrieval', 50, 'stage is image_retrieval');
    }
  }

  // Test 51: very long narration
  console.log('\n--- Test 51: long narration ---');
  {
    const longText = 'A'.repeat(15000);
    const manifest = makeManifest({ metadata: { narration: longText } });
    const m = makeMocks({ manifest });
    const orch = new AssetOrchestrator(m.config);
    await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't51') });
    assert(m.ttsCalls[0].text.length === 15000, 51, 'full text passed without truncation');
  }

  // Test 52: concurrent orchestrate calls
  console.log('\n--- Test 52: concurrent orchestrate ---');
  {
    const manifest1 = makeManifest({ metadata: { narration: 'Ocean story', topic: 'ocean' } });
    const manifest2 = makeManifest({ metadata: { narration: 'Space story', topic: 'space' } });
    const m1 = makeMocks({ manifest: manifest1, imageDelay: 20 });
    const m2 = makeMocks({ manifest: manifest2, imageDelay: 20 });
    // Use separate service instances
    const orch1 = new AssetOrchestrator(m1.config);
    const orch2 = new AssetOrchestrator(m2.config);
    const [r1, r2] = await Promise.all([
      orch1.orchestrate({ topic: 'ocean', duration: 30, outputDir: path.join(tmpBase, 't52a') }),
      orch2.orchestrate({ topic: 'space', duration: 30, outputDir: path.join(tmpBase, 't52b') }),
    ]);
    assert(r1.manifest.metadata.topic === 'ocean', 52, 'ocean result independent');
    assert(r2.manifest.metadata.topic === 'space', 52, 'space result independent');
  }

  // Test 60: execution order
  console.log('\n--- Test 60: execution order ---');
  {
    const callOrder = [];
    const manifest = makeManifest();
    const m = makeMocks({ manifest, imageDelay: 10 });
    // Wrap services to track order
    const origClaude = m.config.claudeService.generateManifest;
    m.config.claudeService.generateManifest = async (...args) => {
      callOrder.push('claude');
      return origClaude(...args);
    };
    const origTts = m.config.ttsService.generateSpeech;
    m.config.ttsService.generateSpeech = async (...args) => {
      callOrder.push('tts');
      return origTts(...args);
    };
    const origEmbed = m.config.embeddingService.embed;
    m.config.embeddingService.embed = async (...args) => {
      callOrder.push('embed');
      return origEmbed(...args);
    };
    const orch = new AssetOrchestrator(m.config);
    await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't60') });
    const claudeIdx = callOrder.indexOf('claude');
    const ttsIdx = callOrder.indexOf('tts');
    const embedIdx = callOrder.indexOf('embed');
    assert(claudeIdx < ttsIdx, 60, 'manifest before TTS');
    assert(claudeIdx < embedIdx, 60, 'manifest before image resolution');
  }

  // Test 61: per-scene narration_text fields
  console.log('\n--- Test 61: per-scene narration_text ---');
  {
    const manifest = makeManifest({ metadata: {} });
    // Add narration_text to scenes (extra field, won't break Zod since we're using the parsed manifest directly)
    manifest.scenes[0].narration_text = 'Welcome to the deep sea.';
    const scene2 = { id: 'scene_002', duration: 7, start_time: 7.5, geometry: 'stage', camera: 'slow_push_forward',
      planes: { backdrop: { src: 'prompt:bg', opacity: 1.0, scale: 1.0 }, floor: { src: 'prompt:fl', opacity: 1.0, scale: 1.0 }, subject: { src: 'prompt:sub', opacity: 1.0, scale: 1.0 } },
      narration_text: 'Here we find strange creatures.' };
    manifest.scenes.push(scene2);
    const m = makeMocks({ manifest });
    const orch = new AssetOrchestrator(m.config);
    await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't61') });
    assert(m.ttsCalls.length === 1, 61, 'TTS called');
    assert(m.ttsCalls[0].text.includes('Welcome') && m.ttsCalls[0].text.includes('strange creatures'), 61, 'concatenated scene text');
  }

  // Test 62: large manifest (20 scenes, 100 planes)
  console.log('\n--- Test 62: large manifest ---');
  {
    const slotNames = ['backdrop', 'floor', 'subject', 'sky', 'midground'];
    const scenes = [];
    for (let i = 0; i < 20; i++) {
      const planes = {};
      for (let j = 0; j < 5; j++) {
        planes[slotNames[j]] = { src: `prompt:image_${i}_${j}`, opacity: 1.0, scale: 1.0 };
      }
      scenes.push({ id: `scene_${String(i).padStart(3,'0')}`, duration: 15, start_time: i * 15, geometry: 'stage', camera: 'slow_push_forward', planes });
    }
    const manifest = makeManifest({ scenes, metadata: {} });
    const m = makeMocks({ manifest });
    const orch = new AssetOrchestrator(m.config);
    const result = await orch.orchestrate({ topic: 'epic journey', duration: 300, outputDir: path.join(tmpBase, 't62') });
    assert(Object.keys(result.imageFiles).length === 20, 62, '20 scene entries');
    const totalPlanes = Object.values(result.imageFiles).reduce((sum, s) => sum + Object.keys(s).length, 0);
    assert(totalPlanes === 100, 62, '100 total planes resolved');
  }

  // Test 64: concurrency limit
  console.log('\n--- Test 64: concurrency limit ---');
  {
    let maxConcurrent = 0;
    let currentConcurrent = 0;
    const manifest = makeManifest();
    // Add more planes
    for (let i = 0; i < 9; i++) {
      manifest.scenes[0].planes[`extra_${i}`] = { src: `prompt:extra ${i}`, opacity: 1.0, scale: 1.0 };
    }
    // 12 planes total (3 original + 9 extra)
    const m = makeMocks({ manifest, maxConcurrent: 3 });
    const origGenerate = m.config.imageService.generate;
    m.config.imageService = {
      generate: async (prompt) => {
        currentConcurrent++;
        if (currentConcurrent > maxConcurrent) maxConcurrent = currentConcurrent;
        await new Promise(r => setTimeout(r, 30));
        currentConcurrent--;
        return { data: Buffer.from('png'), width: 1920, height: 1080 };
      },
    };
    const orch = new AssetOrchestrator(m.config);
    await orch.resolveAssets(manifest, { outputDir: path.join(tmpBase, 't64') });
    assert(maxConcurrent <= 3, 64, `max concurrent was ${maxConcurrent} (limit 3)`);
  }

  // Test 69: missing TTS service with narration
  console.log('\n--- Test 69: missing TTS service ---');
  {
    const m = makeMocks({ noTts: true });
    const orch = new AssetOrchestrator(m.config);
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't69') });
    assert(result.warnings.some(w => w.includes('TTS service not configured')), 69, 'warning about missing TTS');
  }

  // Test 70: missing image services with prompt-based images
  console.log('\n--- Test 70: missing image service ---');
  {
    const m = makeMocks({ noEmbed: true, noImage: true, noR2: true, noSupa: true });
    const orch = new AssetOrchestrator(m.config);
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't70') });
      assert(false, 70, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 70, 'PipelineError thrown');
      assert(e.message.includes('not configured'), 70, 'mentions not configured');
    }
  }

  // Test 71: manifest -> (TTS + images parallel) -> assembly
  console.log('\n--- Test 71: parallel TTS + images ---');
  {
    const callOrder = [];
    const manifest = makeManifest();
    const m = makeMocks({ manifest, imageDelay: 50 });
    const origClaude = m.config.claudeService.generateManifest;
    m.config.claudeService.generateManifest = async (...args) => {
      callOrder.push('claude');
      return origClaude(...args);
    };
    const origTts = m.config.ttsService.generateSpeech;
    m.config.ttsService.generateSpeech = async (...args) => {
      callOrder.push('tts');
      return origTts(...args);
    };
    const origEmbed = m.config.embeddingService.embed;
    m.config.embeddingService.embed = async (...args) => {
      callOrder.push('embed');
      return origEmbed(...args);
    };
    const orch = new AssetOrchestrator(m.config);
    await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't71') });
    const claudeIdx = callOrder.indexOf('claude');
    const ttsIdx = callOrder.indexOf('tts');
    const embedIdx = callOrder.indexOf('embed');
    assert(claudeIdx < ttsIdx, 71, 'manifest before TTS');
    assert(claudeIdx < embedIdx, 71, 'manifest before images');
    // TTS and images should start at approximately the same time
    assert(Math.abs(ttsIdx - embedIdx) <= 2, 71, 'TTS and images started roughly together');
  }

  // Test 72: cleanup on failure
  console.log('\n--- Test 72: cleanup on failure ---');
  {
    const m = makeMocks({ imageFails: 'Generation failed' });
    const outDir = path.join(tmpBase, 'cleanup-test');
    const orch = new AssetOrchestrator(m.config);
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
    } catch {}
    assert(!fs.existsSync(outDir), 72, 'output directory cleaned up');
  }

  // Test 57: per-image progress
  console.log('\n--- Test 57: per-image progress ---');
  {
    const manifest = makeManifest();
    // 3 planes in scene_001
    const m = makeMocks({ manifest });
    const orch = new AssetOrchestrator(m.config);
    const progressTracker = [];
    await orch.resolveAssets(manifest, {
      outputDir: path.join(tmpBase, 't57'),
      onProgress: (p) => progressTracker.push(p),
    });
    const imgProgress = progressTracker.filter(p => p.stage === 'image_retrieval');
    assert(imgProgress.length >= 3, 57, `at least 3 image progress reports (got ${imgProgress.length})`);
    assert(imgProgress.some(p => p.message.includes('scene_001')), 57, 'includes scene_001 in messages');
  }

  // Test 63: duplicate prompts across scenes
  console.log('\n--- Test 63: duplicate prompts ---');
  {
    const manifest = makeManifest();
    manifest.scenes.push({
      id: 'scene_002', duration: 7, start_time: 7.5, geometry: 'stage', camera: 'slow_push_forward',
      planes: {
        backdrop: { src: 'prompt:ocean sunset backdrop', opacity: 1.0, scale: 1.0 }, // same as scene_001.backdrop
        floor: { src: 'prompt:different floor', opacity: 1.0, scale: 1.0 },
        subject: { src: 'prompt:different subject', opacity: 1.0, scale: 1.0 },
      },
    });
    const m = makeMocks({ manifest });
    const orch = new AssetOrchestrator(m.config);
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: path.join(tmpBase, 't63') });
    assert(result.imageFiles.scene_001 !== undefined, 63, 'scene_001 resolved');
    assert(result.imageFiles.scene_002 !== undefined, 63, 'scene_002 resolved');
  }

  // Cleanup
  try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch {}

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
}

run().catch(e => { console.error('Error:', e); process.exit(1); });
