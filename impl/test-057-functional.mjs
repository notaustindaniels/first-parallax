// Comprehensive functional tests for OBJ-057 asset orchestrator
import { AssetOrchestrator, PipelineError, orchestrateAssets } from './dist/pipeline/asset-orchestrator.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

// ─── Mock Helpers ────────────────────────────────────────────────

function makeManifest(overrides = {}) {
  return {
    version: '3.0',
    composition: {
      width: 1920,
      height: 1080,
      fps: 30,
    },
    scenes: [
      {
        id: 'scene_001',
        duration: 8.0,
        start_time: 0,
        geometry: 'stage',
        camera: 'slow_push_forward',
        planes: {
          backdrop: { src: 'prompt:ocean sunset backdrop', opacity: 1.0, scale: 1.0 },
          floor: { src: 'prompt:sandy ocean floor', opacity: 1.0, scale: 1.0 },
          subject: { src: 'prompt:sea turtle swimming', opacity: 1.0, scale: 1.0 },
        },
      },
      {
        id: 'scene_002',
        duration: 7.0,
        start_time: 7.5,
        geometry: 'tunnel',
        camera: 'tunnel_push_forward',
        planes: {
          floor: { src: 'prompt:cave floor rocks', opacity: 1.0, scale: 1.0 },
          ceiling: { src: 'prompt:cave ceiling stalactites', opacity: 1.0, scale: 1.0 },
          left_wall: { src: 'prompt:cave wall left', opacity: 1.0, scale: 1.0 },
          right_wall: { src: 'prompt:cave wall right', opacity: 1.0, scale: 1.0 },
          end_wall: { src: 'prompt:cave end light', opacity: 1.0, scale: 1.0 },
        },
      },
    ],
    metadata: {
      narration: 'The deep sea holds many mysteries.',
      title: 'Deep Sea',
      author: 'AI',
      topic: 'marine biology',
    },
    ...overrides,
  };
}

function makeMockClaudeService(manifest, warnings = []) {
  const calls = [];
  return {
    calls,
    service: {
      generateManifest: async (topic, duration, options) => {
        calls.push({ topic, duration, options });
        return {
          success: true,
          manifest,
          warnings,
        };
      },
    },
  };
}

function makeMockTTSService(result = {}) {
  const calls = [];
  const defaultResult = {
    audioFile: path.join(os.tmpdir(), 'test-narration.wav'),
    duration: 15.0,
    wordTimestamps: [
      { word: 'The', start: 0.0, end: 0.2 },
      { word: 'deep', start: 0.3, end: 0.5 },
    ],
    ...result,
  };
  // Create a dummy audio file
  try { fs.writeFileSync(defaultResult.audioFile, 'dummy audio data'); } catch {}
  return {
    calls,
    service: {
      generateSpeech: async (request) => {
        calls.push(request);
        return defaultResult;
      },
    },
  };
}

function makeMockEmbeddingService() {
  const calls = [];
  return {
    calls,
    service: {
      embed: async (prompt) => {
        calls.push(prompt);
        return new Array(1536).fill(0.1);
      },
    },
  };
}

function makeMockImageService() {
  const calls = [];
  return {
    calls,
    service: {
      generate: async (prompt) => {
        calls.push(prompt);
        return { data: Buffer.from('fake-png-data'), width: 1920, height: 1080 };
      },
    },
  };
}

function makeMockBgRemovalService() {
  const calls = [];
  return {
    calls,
    service: {
      removeBackground: async (imageData) => {
        calls.push(imageData);
        return Buffer.from('fake-transparent-png');
      },
    },
  };
}

function makeMockR2UploadService() {
  const calls = [];
  return {
    calls,
    service: {
      upload: async (key, data) => {
        calls.push({ key, data });
        return `https://r2.example.com/${key}`;
      },
    },
  };
}

function makeMockSupabaseClient(cacheHit = false) {
  const findCalls = [];
  const insertCalls = [];
  const updateCalls = [];
  return {
    findCalls,
    insertCalls,
    updateCalls,
    client: {
      findSimilar: async (params) => {
        findCalls.push(params);
        if (cacheHit) {
          return {
            id: 'cached-asset-id',
            image_url: 'https://r2.example.com/cached-image.png',
            similarity: 0.95,
            slot_type: params.slotType,
            original_prompt: 'similar prompt',
            has_alpha: false,
            width: 1920,
            height: 1080,
          };
        }
        return null;
      },
      updateUsageStats: async (id) => {
        updateCalls.push(id);
      },
      insertAsset: async (asset) => {
        insertCalls.push(asset);
        return { id: 'new-asset-id' };
      },
    },
  };
}

function makeAllMockServices(manifest, options = {}) {
  const claudeMock = makeMockClaudeService(manifest, options.manifestWarnings);
  const ttsMock = makeMockTTSService(options.ttsResult);
  const embeddingMock = makeMockEmbeddingService();
  const imageMock = makeMockImageService();
  const bgMock = makeMockBgRemovalService();
  const r2Mock = makeMockR2UploadService();
  const supaMock = makeMockSupabaseClient(options.cacheHit);

  return {
    claudeMock, ttsMock, embeddingMock, imageMock, bgMock, r2Mock, supaMock,
    config: {
      claudeService: claudeMock.service,
      ttsService: ttsMock.service,
      embeddingService: embeddingMock.service,
      imageService: imageMock.service,
      backgroundRemovalService: bgMock.service,
      r2UploadService: r2Mock.service,
      supabaseClient: supaMock.client,
      r2Config: { publicUrl: 'https://r2.example.com', bucketName: 'depthkit-assets' },
    },
  };
}

// ─── Tests ───────────────────────────────────────────────────────

let passed = 0;
let failed = 0;
function assert(condition, testId, msg) {
  if (condition) {
    passed++;
    console.log(`  PASS T${testId}: ${msg}`);
  } else {
    failed++;
    console.log(`  FAIL T${testId}: ${msg}`);
  }
}

async function runTests() {
  const tmpBase = path.join(os.tmpdir(), 'depthkit-057-test-' + Date.now());

  // ── Test 8: orchestrate() calls manifest generation ──
  console.log('\n--- Test 8: orchestrate calls ClaudeService ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't8');
    const result = await orch.orchestrate({ topic: 'deep sea creatures', duration: 30, outputDir: outDir });
    assert(mocks.claudeMock.calls.length === 1, 8, 'generateManifest called once');
    assert(mocks.claudeMock.calls[0].topic === 'deep sea creatures', 8, 'correct topic');
    assert(mocks.claudeMock.calls[0].duration === 30, 8, 'correct duration');
    assert(result.manifest.version === '3.0', 8, 'result manifest valid');
  }

  // ── Test 9: passes style/aspectRatio/fps ──
  console.log('\n--- Test 9: passes options to manifest gen ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't9');
    await orch.orchestrate({ topic: 'space', duration: 60, style: 'cinematic documentary', aspectRatio: 'portrait', fps: 24, outputDir: outDir });
    assert(mocks.claudeMock.calls[0].options.style === 'cinematic documentary', 9, 'style passed');
    assert(mocks.claudeMock.calls[0].options.aspectRatio === 'portrait', 9, 'aspectRatio passed');
    assert(mocks.claudeMock.calls[0].options.fps === 24, 9, 'fps passed');
  }

  // ── Test 10: TTS called with narration text ──
  console.log('\n--- Test 10: TTS generation ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't10');
    const result = await orch.orchestrate({ topic: 'deep sea', duration: 30, outputDir: outDir });
    assert(mocks.ttsMock.calls.length === 1, 10, 'TTS called once');
    assert(mocks.ttsMock.calls[0].text === 'The deep sea holds many mysteries.', 10, 'correct narration text');
    assert(result.audioFile !== null, 10, 'audioFile is set');
  }

  // ── Test 11: voiceReference and emotion passed ──
  console.log('\n--- Test 11: voice options ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't11');
    await orch.orchestrate({ topic: 'jazz', duration: 30, voiceReference: './voice-sample.wav', emotion: 'enthusiastic', outputDir: outDir });
    assert(mocks.ttsMock.calls[0].voiceReference === './voice-sample.wav', 11, 'voiceReference passed');
    assert(mocks.ttsMock.calls[0].emotion === 'enthusiastic', 11, 'emotion passed');
  }

  // ── Test 12: skip TTS when no narration ──
  console.log('\n--- Test 12: skip TTS when no narration ---');
  {
    const manifest = makeManifest({ metadata: {} });
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't12');
    const result = await orch.orchestrate({ topic: 'ambient', duration: 30, outputDir: outDir });
    assert(mocks.ttsMock.calls.length === 0, 12, 'TTS not called');
    assert(result.audioFile === null, 12, 'audioFile is null');
  }

  // ── Test 13: manifest audio updated with TTS path ──
  console.log('\n--- Test 13: manifest audio updated ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't13');
    const result = await orch.orchestrate({ topic: 'cooking', duration: 45, outputDir: outDir });
    assert(result.manifest.composition.audio !== undefined, 13, 'audio is set');
    assert(typeof result.manifest.composition.audio.src === 'string', 13, 'audio src is string');
    assert(result.manifest.composition.audio.volume === 1.0, 13, 'volume is 1.0');
  }

  // ── Test 14: resolves images for all planes ──
  console.log('\n--- Test 14: image resolution for all planes ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't14');
    const result = await orch.orchestrate({ topic: 'ocean', duration: 30, outputDir: outDir });
    assert(result.imageFiles.scene_001 !== undefined, 14, 'scene_001 images exist');
    assert(result.imageFiles.scene_002 !== undefined, 14, 'scene_002 images exist');
    const s1keys = Object.keys(result.imageFiles.scene_001);
    assert(s1keys.includes('backdrop') && s1keys.includes('floor') && s1keys.includes('subject'), 14, 'scene_001 has backdrop/floor/subject');
    const s2keys = Object.keys(result.imageFiles.scene_002);
    assert(s2keys.includes('floor') && s2keys.includes('ceiling') && s2keys.includes('left_wall') && s2keys.includes('right_wall') && s2keys.includes('end_wall'), 14, 'scene_002 has all tunnel slots');
    // 8 total planes
    assert(mocks.embeddingMock.calls.length === 8, 14, '8 embedding calls (one per plane)');
  }

  // ── Test 20: progress callback ──
  console.log('\n--- Test 20: progress reporting ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const tracker = [];
    const outDir = path.join(tmpBase, 't20');
    await orch.orchestrate({ topic: 'test', duration: 10, outputDir: outDir, onProgress: (p) => tracker.push(p) });
    const stages = [...new Set(tracker.map(p => p.stage))];
    assert(stages.includes('manifest_generation'), 20, 'manifest_generation stage reported');
    assert(stages.includes('tts_generation'), 20, 'tts_generation stage reported');
    assert(stages.includes('image_retrieval'), 20, 'image_retrieval stage reported');
    assert(stages.includes('assembly'), 20, 'assembly stage reported');
    const assemblyLast = tracker.filter(p => p.stage === 'assembly').pop();
    assert(assemblyLast && assemblyLast.progress === 1.0, 20, 'final assembly progress is 1.0');
  }

  // ── Test 22: complete result structure ──
  console.log('\n--- Test 22: complete result ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't22');
    const result = await orch.orchestrate({ topic: 'history', duration: 60, style: 'documentary', outputDir: outDir });
    assert(result.manifest.version === '3.0', 22, 'manifest version 3.0');
    assert(typeof result.audioFile === 'string' || result.audioFile === null, 22, 'audioFile is string or null');
    assert(typeof result.imageFiles === 'object', 22, 'imageFiles is object');
    assert(Array.isArray(result.warnings), 22, 'warnings is array');
  }

  // ── Test 25: distinguish prompt-based src from file-path src ──
  console.log('\n--- Test 25: prompt vs file path ---');
  {
    const manifest = makeManifest();
    manifest.scenes[1].planes.floor = { src: './images/existing-bg.png', opacity: 1.0, scale: 1.0 };
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't25');
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
    // The file path plane should be left as-is
    assert(result.imageFiles.scene_002.floor === './images/existing-bg.png', 25, 'file path plane unchanged');
  }

  // ── Test 27: directory structure ──
  console.log('\n--- Test 27: output directory structure ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't27');
    await orch.orchestrate({ topic: 'test', duration: 10, outputDir: outDir });
    assert(fs.existsSync(path.join(outDir, 'manifest.json')), 27, 'manifest.json exists');
    assert(fs.existsSync(path.join(outDir, 'images')), 27, 'images/ exists');
    assert(fs.existsSync(path.join(outDir, 'audio')), 27, 'audio/ exists');
    const manifestJson = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf-8'));
    assert(manifestJson.version === '3.0', 27, 'manifest.json is valid');
  }

  // ── Test 37: manifest generation failure ──
  console.log('\n--- Test 37: manifest generation failure ---');
  {
    const config = {
      claudeService: {
        generateManifest: async () => { throw new Error('API rate limit exceeded'); },
      },
      ttsService: makeMockTTSService().service,
      embeddingService: makeMockEmbeddingService().service,
      imageService: makeMockImageService().service,
      r2UploadService: makeMockR2UploadService().service,
      supabaseClient: makeMockSupabaseClient().client,
    };
    const orch = new AssetOrchestrator(config);
    const outDir = path.join(tmpBase, 't37');
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
      assert(false, 37, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 37, 'PipelineError thrown');
      assert(e.stage === 'manifest_generation', 37, 'stage is manifest_generation');
      assert(e.message.includes('rate limit'), 37, 'message includes original error');
    }
  }

  // ── Test 38: TTS failure ──
  console.log('\n--- Test 38: TTS failure ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    mocks.config.ttsService = {
      generateSpeech: async () => { throw new Error('TTS model unavailable'); },
    };
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't38');
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
      assert(false, 38, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 38, 'PipelineError thrown');
      assert(e.stage === 'tts_generation', 38, 'stage is tts_generation');
    }
  }

  // ── Test 43: empty scenes ──
  console.log('\n--- Test 43: empty scenes ---');
  {
    const manifest = makeManifest({ scenes: [] });
    // Fix: need at least 1 scene for Zod, let's test resolveAssets directly
    const minManifest = { ...makeManifest(), scenes: [] };
    const mocks = makeAllMockServices(minManifest);
    const orch = new AssetOrchestrator(mocks.config);
    const result = await orch.resolveAssets(minManifest);
    assert(Object.keys(result.imageFiles).length === 0, 43, 'empty imageFiles');
    assert(result.warnings.some(w => w.includes('no scenes')), 43, 'warning about no scenes');
  }

  // ── Test 44: scene with zero planes ──
  console.log('\n--- Test 44: scene with zero planes ---');
  {
    const manifest = makeManifest();
    manifest.scenes = [{ id: 'scene_001', duration: 5, start_time: 0, geometry: 'stage', camera: 'slow_push_forward', planes: {} }];
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const result = await orch.resolveAssets(manifest);
    assert(result.warnings.some(w => w.includes('no planes')), 44, 'warning about no planes');
  }

  // ── Test 45: TTS audio longer than video ──
  console.log('\n--- Test 45: audio longer than video ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest, { ttsResult: { duration: 35.0 } });
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't45');
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
    assert(result.warnings.some(w => w.includes('exceeds') || w.includes('mismatch')), 45, 'warning about duration mismatch');
  }

  // ── Test 46: TTS audio shorter ──
  console.log('\n--- Test 46: audio shorter ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest, { ttsResult: { duration: 5.0 } });
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't46');
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
    assert(result.warnings.some(w => w.includes('shorter')), 46, 'warning about shorter duration');
  }

  // ── Test 47: manifest generation returns failure ──
  console.log('\n--- Test 47: manifest gen returns errors ---');
  {
    const config = {
      claudeService: {
        generateManifest: async () => ({
          success: false,
          errors: [{ path: 'scenes[0].geometry', code: 'INVALID', message: 'Unknown geometry', severity: 'error' }],
        }),
      },
      ttsService: makeMockTTSService().service,
      embeddingService: makeMockEmbeddingService().service,
      imageService: makeMockImageService().service,
      r2UploadService: makeMockR2UploadService().service,
      supabaseClient: makeMockSupabaseClient().client,
    };
    const orch = new AssetOrchestrator(config);
    const outDir = path.join(tmpBase, 't47');
    try {
      await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
      assert(false, 47, 'should have thrown');
    } catch (e) {
      assert(e instanceof PipelineError, 47, 'PipelineError thrown');
      assert(e.stage === 'manifest_generation', 47, 'correct stage');
      assert(e.message.includes('Unknown geometry'), 47, 'includes validation errors');
    }
  }

  // ── Test 55: outputDir creation ──
  console.log('\n--- Test 55/56: outputDir handling ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 'nonexistent-dir-12345', 'sub');
    const result = await orch.orchestrate({ topic: 'test', duration: 10, outputDir: outDir });
    assert(fs.existsSync(outDir), 56, 'directory created');
    assert(fs.existsSync(path.join(outDir, 'manifest.json')), 55, 'manifest.json in custom dir');
  }

  // ── Test 58: metadata preserved ──
  console.log('\n--- Test 58: metadata preserved ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't58');
    const result = await orch.orchestrate({ topic: 'deep sea', duration: 30, outputDir: outDir });
    assert(result.manifest.metadata?.title === 'Deep Sea', 58, 'title preserved');
    assert(result.manifest.metadata?.author === 'AI', 58, 'author preserved');
    assert(result.manifest.metadata?.topic === 'marine biology', 58, 'topic preserved');
  }

  // ── Test 59: pre-existing audio src ──
  console.log('\n--- Test 59: pre-existing audio ---');
  {
    const manifest = makeManifest();
    manifest.composition.audio = { src: './audio/existing-narration.mp3', volume: 1.0 };
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't59');
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
    assert(mocks.ttsMock.calls.length === 0, 59, 'TTS not called');
    assert(result.manifest.composition.audio.src === './audio/existing-narration.mp3', 59, 'audio src preserved');
  }

  // ── Test 66: outputFormat passed to TTS ──
  console.log('\n--- Test 66: audioFormat ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't66');
    await orch.orchestrate({ topic: 'test', duration: 10, audioFormat: 'mp3', outputDir: outDir });
    assert(mocks.ttsMock.calls[0].outputFormat === 'mp3', 66, 'outputFormat=mp3 passed');
  }

  // ── Test 68: word timestamps preserved ──
  console.log('\n--- Test 68: word timestamps ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest);
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't68');
    const result = await orch.orchestrate({ topic: 'test', duration: 10, outputDir: outDir });
    assert(result.wordTimestamps !== undefined, 68, 'wordTimestamps present');
    assert(result.wordTimestamps.length === 2, 68, 'correct number of timestamps');
    assert(result.wordTimestamps[0].word === 'The', 68, 'first word correct');
  }

  // ── Test 35: cache hit skips generation ──
  console.log('\n--- Test 35: cache hit ---');
  {
    const manifest = makeManifest();
    const mocks = makeAllMockServices(manifest, { cacheHit: true });
    const orch = new AssetOrchestrator(mocks.config);
    const outDir = path.join(tmpBase, 't35');
    const result = await orch.orchestrate({ topic: 'test', duration: 30, outputDir: outDir });
    // With cache hits, image gen should NOT be called
    assert(mocks.imageMock.calls.length === 0, 35, 'image gen not called for cached planes');
  }

  // Cleanup
  try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch {}

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
}

runTests().catch(e => { console.error('Test runner error:', e); process.exit(1); });
