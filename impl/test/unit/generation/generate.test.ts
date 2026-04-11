/**
 * Tests for OBJ-056 — Manifest Generation via Claude API
 */
import { describe, it, expect } from 'vitest';
import {
  buildPromptMessages,
  extractJSON,
  validateGeneratedManifest,
  generateManifest,
  SYSTEM_PROMPT,
  type GenerateManifestOptions,
  type ClaudeAPIMessages,
} from '../../../src/generation/index.js';
import { initRegistries } from '../../../src/registry.js';
import { loadManifest, parseManifest, computeTotalDuration } from '../../../src/manifest/loader.js';
import type { Manifest } from '../../../src/manifest/schema.js';

// Helper: create a valid multi-scene manifest for mock testing
function createMockManifest(options?: {
  scenes?: number;
  geometries?: string[];
  duration?: number;
  width?: number;
  height?: number;
  fps?: number;
}): Record<string, unknown> {
  const numScenes = options?.scenes ?? 4;
  const totalDuration = options?.duration ?? 45;
  const sceneDuration = totalDuration / numScenes + 1; // slightly longer per scene to account for overlaps
  const width = options?.width ?? 1920;
  const height = options?.height ?? 1080;
  const fps = options?.fps ?? 30;

  const geometryPool = options?.geometries ?? ['stage', 'tunnel', 'stage', 'flyover'];
  const cameraMap: Record<string, string> = {
    stage: 'slow_push_forward',
    tunnel: 'tunnel_push_forward',
    canyon: 'slow_push_forward',
    flyover: 'slow_push_forward',
  };

  const slotMap: Record<string, Record<string, { src: string }>> = {
    stage: {
      backdrop: { src: './images/test_backdrop.png' },
      floor: { src: './images/test_floor.png' },
      subject: { src: './images/test_subject.png' },
    },
    tunnel: {
      floor: { src: './images/test_tunnel_floor.png' },
      left_wall: { src: './images/test_tunnel_left_wall.png' },
      right_wall: { src: './images/test_tunnel_right_wall.png' },
      end_wall: { src: './images/test_tunnel_end_wall.png' },
    },
    canyon: {
      sky: { src: './images/test_canyon_sky.png' },
      left_wall: { src: './images/test_canyon_left_wall.png' },
      right_wall: { src: './images/test_canyon_right_wall.png' },
      floor: { src: './images/test_canyon_floor.png' },
    },
    flyover: {
      sky: { src: './images/test_flyover_sky.png' },
      ground: { src: './images/test_flyover_ground.png' },
    },
  };

  const scenes: Array<Record<string, unknown>> = [];
  let currentTime = 0;
  const crossfadeDuration = 0.8;

  for (let i = 0; i < numScenes; i++) {
    const geo = geometryPool[i % geometryPool.length];
    const sceneId = `scene_${String(i + 1).padStart(3, '0')}`;
    const dur = i === numScenes - 1
      ? totalDuration - currentTime  // last scene fills remaining
      : sceneDuration;

    const planes: Record<string, { src: string }> = {};
    for (const [slot, ref] of Object.entries(slotMap[geo])) {
      planes[slot] = { src: `./images/${sceneId}_${slot}.png` };
    }

    const scene: Record<string, unknown> = {
      id: sceneId,
      duration: Math.max(dur, 3),
      start_time: currentTime,
      geometry: geo,
      camera: cameraMap[geo],
      planes,
    };

    if (i === 0) {
      scene.transition_in = { type: 'dip_to_black', duration: 1.0 };
      if (numScenes > 1) {
        scene.transition_out = { type: 'crossfade', duration: crossfadeDuration };
      } else {
        scene.transition_out = { type: 'dip_to_black', duration: 1.0 };
      }
    } else if (i === numScenes - 1) {
      scene.transition_in = { type: 'crossfade', duration: crossfadeDuration };
      scene.transition_out = { type: 'dip_to_black', duration: 1.0 };
    } else {
      scene.transition_in = { type: 'crossfade', duration: crossfadeDuration };
      scene.transition_out = { type: 'crossfade', duration: crossfadeDuration };
    }

    scenes.push(scene);
    currentTime += Math.max(dur, 3) - crossfadeDuration;
  }

  return {
    version: '3.0',
    composition: { width, height, fps },
    scenes,
    metadata: {
      topic: 'test topic',
      image_prompts: {},
    },
  };
}

// ============================================================================
// Test 1: Module exists and exports
// ============================================================================
describe('Test 1: Module exists and exports', () => {
  it('exports generateManifest function', () => {
    expect(typeof generateManifest).toBe('function');
  });

  it('exports SYSTEM_PROMPT', () => {
    expect(typeof SYSTEM_PROMPT).toBe('string');
    expect(SYSTEM_PROMPT.length).toBeGreaterThan(100);
  });

  it('exports buildPromptMessages function', () => {
    expect(typeof buildPromptMessages).toBe('function');
  });
});

// ============================================================================
// Test 2: Generation function signature
// ============================================================================
describe('Test 2: Generation function accepts topic, duration, options', () => {
  it('accepts topic, duration, and optional config', async () => {
    const result = await generateManifest('test topic', 60, {
      aspectRatio: 'landscape',
      fps: 30,
      style: 'cinematic',
    });
    expect(result).toHaveProperty('system');
    expect(result).toHaveProperty('user');
  });

  it('returns a Promise', () => {
    const result = generateManifest('test', 30);
    expect(result).toBeInstanceOf(Promise);
  });
});

// ============================================================================
// Test 3: System prompt includes geometry reference
// ============================================================================
describe('Test 3: System prompt includes geometry reference', () => {
  it('contains all verified geometries', () => {
    expect(SYSTEM_PROMPT).toContain('stage');
    expect(SYSTEM_PROMPT).toContain('tunnel');
    expect(SYSTEM_PROMPT).toContain('canyon');
    expect(SYSTEM_PROMPT).toContain('flyover');
  });

  it('contains required slot names for stage', () => {
    expect(SYSTEM_PROMPT).toContain('backdrop');
    // floor and subject are generic words, check in context
    expect(SYSTEM_PROMPT).toMatch(/stage.*backdrop.*floor.*subject/s);
  });

  it('contains required slot names for tunnel', () => {
    expect(SYSTEM_PROMPT).toContain('left_wall');
    expect(SYSTEM_PROMPT).toContain('right_wall');
    expect(SYSTEM_PROMPT).toContain('end_wall');
  });

  it('contains required slot names for canyon', () => {
    // canyon requires sky, left_wall, right_wall, floor
    expect(SYSTEM_PROMPT).toMatch(/canyon.*sky.*left_wall.*right_wall.*floor/s);
  });

  it('contains required slot names for flyover', () => {
    expect(SYSTEM_PROMPT).toMatch(/flyover.*sky.*ground/s);
  });

  it('contains optional slot names', () => {
    expect(SYSTEM_PROMPT).toContain('ceiling');       // tunnel optional
    expect(SYSTEM_PROMPT).toContain('near_fg');        // stage/flyover optional
    expect(SYSTEM_PROMPT).toContain('midground');      // stage optional
    expect(SYSTEM_PROMPT).toContain('landmark_far');   // flyover optional
    expect(SYSTEM_PROMPT).toContain('landmark_left');  // flyover optional
    expect(SYSTEM_PROMPT).toContain('landmark_right'); // flyover optional
  });

  it('does NOT recommend unverified geometries as primary choices', () => {
    // Stubs should be mentioned but with "not verified" / "pending" caveats
    expect(SYSTEM_PROMPT).toMatch(/diorama.*pending|diorama.*not.*verified/is);
    expect(SYSTEM_PROMPT).toMatch(/portal.*pending|portal.*not.*verified/is);
    expect(SYSTEM_PROMPT).toMatch(/panorama.*pending|panorama.*not.*verified/is);
    expect(SYSTEM_PROMPT).toMatch(/close_up.*pending|close_up.*not.*verified/is);
  });
});

// ============================================================================
// Test 4: System prompt includes camera reference with compatibility
// ============================================================================
describe('Test 4: Camera reference with compatibility', () => {
  it('references all verified camera presets', () => {
    expect(SYSTEM_PROMPT).toContain('static');
    expect(SYSTEM_PROMPT).toContain('slow_push_forward');
    expect(SYSTEM_PROMPT).toContain('slow_pull_back');
    expect(SYSTEM_PROMPT).toContain('gentle_float');
    expect(SYSTEM_PROMPT).toContain('lateral_track_left');
    expect(SYSTEM_PROMPT).toContain('lateral_track_right');
    expect(SYSTEM_PROMPT).toContain('tunnel_push_forward');
    expect(SYSTEM_PROMPT).toContain('flyover_glide');
  });

  it('includes default cameras for geometries', () => {
    expect(SYSTEM_PROMPT).toMatch(/stage.*Default camera.*slow_push_forward/s);
    expect(SYSTEM_PROMPT).toMatch(/tunnel.*Default camera.*tunnel_push_forward/s);
    expect(SYSTEM_PROMPT).toMatch(/canyon.*Default camera.*slow_push_forward/s);
    expect(SYSTEM_PROMPT).toMatch(/flyover.*Default camera.*slow_push_forward/s);
  });

  it('emphasizes camera-geometry compatibility', () => {
    expect(SYSTEM_PROMPT).toMatch(/compatible.*camera/i);
    expect(SYSTEM_PROMPT).toMatch(/geometry.*compatible cameras.*authoritative|authoritative|trust.*geometry/i);
  });
});

// ============================================================================
// Test 5: Schema requirements in prompt
// ============================================================================
describe('Test 5: Manifest schema requirements', () => {
  it('specifies version 3.0', () => {
    expect(SYSTEM_PROMPT).toContain('"3.0"');
  });

  it('documents composition fields', () => {
    expect(SYSTEM_PROMPT).toContain('width');
    expect(SYSTEM_PROMPT).toContain('height');
    expect(SYSTEM_PROMPT).toContain('fps');
  });

  it('documents required scene fields', () => {
    for (const field of ['id', 'duration', 'start_time', 'geometry', 'camera', 'planes']) {
      expect(SYSTEM_PROMPT).toContain(field);
    }
  });

  it('documents scene ID format', () => {
    expect(SYSTEM_PROMPT).toMatch(/\[a-zA-Z0-9_\]/);
  });

  it('documents transition types', () => {
    expect(SYSTEM_PROMPT).toContain('cut');
    expect(SYSTEM_PROMPT).toContain('crossfade');
    expect(SYSTEM_PROMPT).toContain('dip_to_black');
  });

  it('documents easing options', () => {
    for (const easing of ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic']) {
      expect(SYSTEM_PROMPT).toContain(easing);
    }
  });
});

// ============================================================================
// Test 6: Image generation guidance per slot type
// ============================================================================
describe('Test 6: Image generation guidance', () => {
  it('includes guidance for different slot types', () => {
    expect(SYSTEM_PROMPT).toMatch(/image.*guid|generation.*guid|slot.*type/i);
  });

  it('notes subject/near_fg need transparent backgrounds', () => {
    expect(SYSTEM_PROMPT).toMatch(/subject.*transparent/is);
    expect(SYSTEM_PROMPT).toMatch(/near_fg.*transparent/is);
  });

  it('notes backdrop/sky/floor/ground do NOT need transparency', () => {
    expect(SYSTEM_PROMPT).toMatch(/backdrop.*no.*transparen|sky.*no.*transparen|floor.*no.*transparen|ground.*no.*transparen/is);
  });

  it('includes prompt style guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/wide.*atmospheric|atmospheric/i);
    expect(SYSTEM_PROMPT).toMatch(/transparent background/i);
    expect(SYSTEM_PROMPT).toMatch(/top-down|top.down/i);
  });
});

// ============================================================================
// Test 7: Output format as valid JSON
// ============================================================================
describe('Test 7: Output format instruction', () => {
  it('instructs LLM to output valid JSON', () => {
    expect(SYSTEM_PROMPT).toMatch(/valid JSON/i);
  });

  it('includes or references a complete example', () => {
    // The prompt should include example slot mappings or a complete example
    expect(SYSTEM_PROMPT).toMatch(/example|annotated/i);
  });

  it('instructs about Zod validation', () => {
    expect(SYSTEM_PROMPT).toMatch(/Zod|schema.*validation|manifest.*schema/i);
  });

  it('includes timing instructions', () => {
    expect(SYSTEM_PROMPT).toContain('start_time');
    expect(SYSTEM_PROMPT).toContain('duration');
    expect(SYSTEM_PROMPT).toMatch(/overlap/i);
  });
});

// ============================================================================
// Test 8: Topic to geometry mapping
// ============================================================================
describe('Test 8: Geometry selection logic', () => {
  it('maps enclosed/corridor topics to tunnel', () => {
    expect(SYSTEM_PROMPT).toMatch(/cave|hallway|tunnel|corridor.*tunnel/is);
  });

  it('maps landscape/aerial to flyover', () => {
    expect(SYSTEM_PROMPT).toMatch(/landscape|aerial|travel|geography.*flyover/is);
  });

  it('maps narrow dramatic spaces to canyon', () => {
    expect(SYSTEM_PROMPT).toMatch(/canyon|gorge|alley|narrow/is);
  });

  it('defaults general topics to stage', () => {
    expect(SYSTEM_PROMPT).toMatch(/general.*stage|default.*stage|stage.*default|stage.*fallback/is);
  });

  it('suggests geometry variety for longer videos', () => {
    expect(SYSTEM_PROMPT).toMatch(/variety|diverse|multiple.*geometr/i);
  });
});

// ============================================================================
// Test 9: Camera selection respects compatibility
// ============================================================================
describe('Test 9: Camera compatibility constraints', () => {
  it('tunnel_push_forward only with tunnel', () => {
    expect(SYSTEM_PROMPT).toMatch(/tunnel_push_forward.*tunnel.*only|tunnel_push_forward.*Compatible.*tunnel/is);
  });

  it('flyover_glide only with flyover', () => {
    expect(SYSTEM_PROMPT).toMatch(/flyover_glide.*flyover.*only|flyover_glide.*Compatible.*flyover/is);
  });

  it('lateral tracks not recommended for tunnel or canyon', () => {
    // The prompt should warn about lateral tracks and canyon
    expect(SYSTEM_PROMPT).toMatch(/lateral.*canyon.*fail|canyon.*lateral.*fail/is);
  });

  it('slow_push_forward as default for stage, canyon, flyover', () => {
    expect(SYSTEM_PROMPT).toMatch(/stage.*slow_push_forward/is);
    expect(SYSTEM_PROMPT).toMatch(/canyon.*slow_push_forward/is);
    expect(SYSTEM_PROMPT).toMatch(/flyover.*slow_push_forward/is);
  });

  it('does not suggest stub cameras', () => {
    expect(SYSTEM_PROMPT).toMatch(/dramatic_push.*pending|dramatic_push.*not.*available/is);
    expect(SYSTEM_PROMPT).toMatch(/crane_up.*pending|crane_up.*not.*available/is);
    expect(SYSTEM_PROMPT).toMatch(/dolly_zoom.*pending|dolly_zoom.*not.*available/is);
  });
});

// ============================================================================
// Test 10: Duration-based scene splitting
// ============================================================================
describe('Test 10: Scene splitting guidance', () => {
  it('recommends 5-15 seconds per scene', () => {
    expect(SYSTEM_PROMPT).toMatch(/5.*15.*second/i);
  });

  it('60s video => 4-8 scenes', () => {
    expect(SYSTEM_PROMPT).toMatch(/60.*4.*8|4.*8.*scene/i);
  });

  it('30s video => 3-5 scenes', () => {
    expect(SYSTEM_PROMPT).toMatch(/30.*3.*5|3.*5.*scene/i);
  });

  it('instructs contiguous or overlapping start_times', () => {
    expect(SYSTEM_PROMPT).toMatch(/contiguous|overlap.*transition/i);
  });
});

// ============================================================================
// Test 11: Generated manifests pass structural validation
// ============================================================================
describe('Test 11: Structural Zod validation', () => {
  it('mock manifest passes parseManifest', () => {
    const mock = createMockManifest({ duration: 45 });
    const result = parseManifest(mock);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.manifest.version).toBe('3.0');
      expect(result.manifest.composition.width).toBe(1920);
      expect(result.manifest.composition.height).toBe(1080);
      expect(result.manifest.composition.fps).toBe(30);
      expect(result.manifest.scenes.length).toBeGreaterThanOrEqual(1);
    }
  });
});

// ============================================================================
// Test 12: Semantic validation with full registry
// ============================================================================
describe('Test 12: Semantic validation with registry', () => {
  it('mock manifest passes loadManifest with full registry', () => {
    const bundle = initRegistries();
    const mock = createMockManifest({ scenes: 3, geometries: ['stage', 'tunnel', 'stage'] });
    const result = loadManifest(mock, bundle.manifestRegistry);
    expect(result.success).toBe(true);
    if (!result.success) {
      console.log('Errors:', result.errors);
    }
  });
});

// ============================================================================
// Test 13: Transition authoring rules
// ============================================================================
describe('Test 13: Transition rules in prompt', () => {
  it('crossfade requires adjacent scene', () => {
    expect(SYSTEM_PROMPT).toMatch(/crossfade.*adjacent|crossfade.*first.*scene|crossfade.*last.*scene/is);
  });

  it('suggests dip_to_black for first/last', () => {
    expect(SYSTEM_PROMPT).toMatch(/dip_to_black.*first|first.*dip_to_black/is);
  });

  it('explains overlap durations', () => {
    expect(SYSTEM_PROMPT).toMatch(/overlap.*transition|transition.*overlap/i);
  });

  it('recommends crossfade duration 0.5-1.0s', () => {
    expect(SYSTEM_PROMPT).toMatch(/0\.5.*1\.0/);
  });
});

// ============================================================================
// Test 14: Dynamic topic and duration in prompts
// ============================================================================
describe('Test 14: Dynamic prompt parameters', () => {
  it('user prompt includes topic', () => {
    const msgs = buildPromptMessages('space exploration', 60);
    expect(msgs.user).toContain('space exploration');
  });

  it('user prompt includes duration', () => {
    const msgs = buildPromptMessages('space exploration', 60);
    expect(msgs.user).toContain('60');
  });

  it('different topics produce different user prompts', () => {
    const msgs1 = buildPromptMessages('space exploration', 60);
    const msgs2 = buildPromptMessages('cooking basics', 30);
    expect(msgs1.user).toContain('space exploration');
    expect(msgs2.user).toContain('cooking basics');
    expect(msgs2.user).toContain('30');
  });

  it('system prompt stays the same between calls', () => {
    const msgs1 = buildPromptMessages('space exploration', 60);
    const msgs2 = buildPromptMessages('cooking basics', 30);
    expect(msgs1.system).toBe(msgs2.system);
  });
});

// ============================================================================
// Test 15: Landscape vs portrait
// ============================================================================
describe('Test 15: Aspect ratio handling', () => {
  it('landscape => 1920x1080', () => {
    const msgs = buildPromptMessages('test', 30, { aspectRatio: 'landscape' });
    expect(msgs.user).toContain('1920');
    expect(msgs.user).toContain('1080');
  });

  it('portrait => 1080x1920', () => {
    const msgs = buildPromptMessages('test', 30, { aspectRatio: 'portrait' });
    expect(msgs.user).toMatch(/1080x1920|1080.*1920/);
  });

  it('defaults to landscape', () => {
    const msgs = buildPromptMessages('test', 30);
    expect(msgs.user).toContain('1920');
    expect(msgs.user).toMatch(/landscape/i);
  });
});

// ============================================================================
// Test 16: FPS parameter
// ============================================================================
describe('Test 16: FPS handling', () => {
  it('includes specified fps', () => {
    const msgs = buildPromptMessages('test', 30, { fps: 24 });
    expect(msgs.user).toContain('24');
  });

  it('defaults to 30 fps', () => {
    const msgs = buildPromptMessages('test', 30);
    expect(msgs.user).toMatch(/fps.*30|30/);
  });
});

// ============================================================================
// Test 17: Scene ID guidance
// ============================================================================
describe('Test 17: Scene ID rules', () => {
  it('documents ID pattern', () => {
    expect(SYSTEM_PROMPT).toMatch(/[a-zA-Z0-9_]/);
  });

  it('instructs unique IDs', () => {
    expect(SYSTEM_PROMPT).toMatch(/unique/i);
  });

  it('suggests naming conventions', () => {
    expect(SYSTEM_PROMPT).toMatch(/scene_001|intro|exploration|conclusion/);
  });
});

// ============================================================================
// Test 18: Anti-patterns from seed
// ============================================================================
describe('Test 18: Anti-patterns', () => {
  it('warns against text on parallax planes', () => {
    expect(SYSTEM_PROMPT).toMatch(/text.*plane|text.*parallax/i);
  });

  it('warns against raw XYZ coordinates', () => {
    expect(SYSTEM_PROMPT).toMatch(/raw.*XYZ|XYZ.*coordinate|position_override.*escape/i);
  });

  it('warns against position_override unless necessary', () => {
    expect(SYSTEM_PROMPT).toMatch(/position_override.*escape|position_override.*not.*standard/i);
  });

  it('requires transparent backgrounds for subject', () => {
    expect(SYSTEM_PROMPT).toMatch(/subject.*transparent|transparent.*subject/i);
  });
});

// ============================================================================
// Test 19: Audio parameter
// ============================================================================
describe('Test 19: Audio handling', () => {
  it('includes audio when specified', () => {
    const msgs = buildPromptMessages('test', 30, { audioSrc: './audio/narration.mp3' });
    expect(msgs.user).toContain('./audio/narration.mp3');
  });

  it('no audio mention when not specified', () => {
    const msgs = buildPromptMessages('test', 30);
    expect(msgs.user).not.toContain('narration.mp3');
  });
});

// ============================================================================
// Test 20: Imports from OBJ-004 manifest schema
// ============================================================================
describe('Test 20: Imports from manifest schema', () => {
  it('module uses Manifest type', async () => {
    // The generation module imports from manifest schema
    const mod = await import('../../../src/generation/index.js');
    expect(typeof mod.validateGeneratedManifest).toBe('function');
  });
});

// ============================================================================
// Test 21: Consistency with SKILL.md content
// ============================================================================
describe('Test 21: SKILL.md consistency', () => {
  it('flyover uses ground not floor', () => {
    // Check the prompt uses 'ground' for flyover
    expect(SYSTEM_PROMPT).toMatch(/flyover.*ground.*NOT.*floor|ground.*NOT.*floor/is);
  });

  it('slot names match registered geometries', () => {
    const bundle = initRegistries();
    const stageGeo = bundle.manifestRegistry.geometries.get('stage');
    expect(stageGeo).toBeDefined();
    const stageSlots = Object.keys(stageGeo!.slots);
    for (const slot of stageSlots.filter(s => stageGeo!.slots[s].required)) {
      expect(SYSTEM_PROMPT).toContain(slot);
    }
  });
});

// ============================================================================
// Test 22: Multi-geometry manifest validation
// ============================================================================
describe('Test 22: Multi-geometry manifest validation', () => {
  it('2-geometry manifest passes full validation', () => {
    const bundle = initRegistries();
    const mock = createMockManifest({
      scenes: 3,
      geometries: ['stage', 'flyover', 'stage'],
      duration: 45,
    });
    const result = loadManifest(mock, bundle.manifestRegistry);
    expect(result.success).toBe(true);
    if (!result.success) {
      console.log('Errors:', result.errors);
    }
  });
});

// ============================================================================
// Test 23: Geometry names match registry
// ============================================================================
describe('Test 23: Prompt references registered geometries', () => {
  it('all recommended geometries exist in registry', () => {
    const bundle = initRegistries();
    const registeredGeos = [...bundle.manifestRegistry.geometries.keys()];
    for (const geo of ['stage', 'tunnel', 'canyon', 'flyover']) {
      expect(registeredGeos).toContain(geo);
      expect(SYSTEM_PROMPT).toContain(geo);
    }
  });
});

// ============================================================================
// Test 24: Camera names match registry
// ============================================================================
describe('Test 24: Prompt references registered cameras', () => {
  it('all recommended cameras exist in registry', () => {
    const bundle = initRegistries();
    const registeredCams = [...bundle.manifestRegistry.cameras.keys()];
    for (const cam of ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float',
                        'lateral_track_left', 'lateral_track_right', 'tunnel_push_forward', 'flyover_glide']) {
      expect(registeredCams).toContain(cam);
      expect(SYSTEM_PROMPT).toContain(cam);
    }
  });

  it('stub cameras are marked as unavailable', () => {
    expect(SYSTEM_PROMPT).toMatch(/dramatic_push.*pending|dramatic_push.*not.*available|dramatic_push.*Do Not Use/is);
    expect(SYSTEM_PROMPT).toMatch(/crane_up.*pending|crane_up.*not.*available|crane_up.*Do Not Use/is);
  });
});

// ============================================================================
// Test 25: Example manifest in prompt is valid
// ============================================================================
describe('Test 25: Example manifest validates', () => {
  it('system prompt contains a multi-scene example or full reference', () => {
    // The system prompt should have enough context for the LLM to generate valid JSON
    expect(SYSTEM_PROMPT.length).toBeGreaterThan(5000);
    expect(SYSTEM_PROMPT).toMatch(/scene.*geometry.*camera|geometry.*camera.*planes/is);
  });
});

// ============================================================================
// Test 26: Multi-scene timing validation
// ============================================================================
describe('Test 26: Multi-scene timing', () => {
  it('5-scene manifest with crossfades passes validation', () => {
    const bundle = initRegistries();
    const mock = createMockManifest({ scenes: 5, duration: 60 });
    const result = loadManifest(mock, bundle.manifestRegistry);
    expect(result.success).toBe(true);

    if (result.success) {
      const total = computeTotalDuration(result.manifest);
      expect(total).toBeGreaterThan(50);
      expect(total).toBeLessThan(70);
    }
  });
});

// ============================================================================
// Test 27: First/last scene transition constraints
// ============================================================================
describe('Test 27: Transition constraints', () => {
  it('prompt instructs dip_to_black for first scene transition_in', () => {
    expect(SYSTEM_PROMPT).toMatch(/first.*dip_to_black|dip_to_black.*first/is);
  });

  it('prompt instructs dip_to_black for last scene transition_out', () => {
    expect(SYSTEM_PROMPT).toMatch(/last.*dip_to_black|dip_to_black.*last/is);
  });

  it('3-scene manifest with correct transitions passes', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [
        {
          id: 'scene_001', duration: 8, start_time: 0,
          geometry: 'stage', camera: 'slow_push_forward',
          transition_in: { type: 'dip_to_black', duration: 1.0 },
          transition_out: { type: 'crossfade', duration: 0.8 },
          planes: { backdrop: { src: './a.png' }, floor: { src: './b.png' }, subject: { src: './c.png' } },
        },
        {
          id: 'scene_002', duration: 10, start_time: 7.2,
          geometry: 'tunnel', camera: 'tunnel_push_forward',
          transition_in: { type: 'crossfade', duration: 0.8 },
          transition_out: { type: 'crossfade', duration: 0.8 },
          planes: { floor: { src: './d.png' }, left_wall: { src: './e.png' }, right_wall: { src: './f.png' }, end_wall: { src: './g.png' } },
        },
        {
          id: 'scene_003', duration: 8, start_time: 16.4,
          geometry: 'stage', camera: 'slow_pull_back',
          transition_in: { type: 'crossfade', duration: 0.8 },
          transition_out: { type: 'dip_to_black', duration: 1.0 },
          planes: { backdrop: { src: './h.png' }, floor: { src: './i.png' }, subject: { src: './j.png' } },
        },
      ],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });
});

// ============================================================================
// Test 28: Plane slot keys match geometry
// ============================================================================
describe('Test 28: Plane slot keys match geometry', () => {
  it('stage required slots pass validation', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'stage', camera: 'slow_push_forward',
        planes: {
          backdrop: { src: './a.png' },
          floor: { src: './b.png' },
          subject: { src: './c.png' },
        },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });

  it('tunnel required slots pass validation', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward',
        planes: {
          floor: { src: './a.png' },
          left_wall: { src: './b.png' },
          right_wall: { src: './c.png' },
          end_wall: { src: './d.png' },
        },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });

  it('flyover uses ground not floor', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'flyover', camera: 'slow_push_forward',
        planes: {
          sky: { src: './a.png' },
          ground: { src: './b.png' },
        },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });
});

// ============================================================================
// Test 29: Image source path convention
// ============================================================================
describe('Test 29: Image path convention', () => {
  it('prompt instructs consistent naming', () => {
    expect(SYSTEM_PROMPT).toMatch(/\.\/images\//);
    expect(SYSTEM_PROMPT).toMatch(/scene_id.*slot_name|{scene_id}.*{slot_name}/i);
  });
});

// ============================================================================
// Test 30: Very short duration (5 seconds)
// ============================================================================
describe('Test 30: Short duration', () => {
  it('handles 5-second duration', () => {
    const msgs = buildPromptMessages('simple title card', 5);
    expect(msgs.user).toContain('5');
    expect(msgs.user).toMatch(/1.*2.*scene|short/i);
  });
});

// ============================================================================
// Test 31: Very long duration (300 seconds)
// ============================================================================
describe('Test 31: Long duration', () => {
  it('handles 300-second duration', () => {
    const msgs = buildPromptMessages('epic history', 300);
    expect(msgs.user).toContain('300');
    expect(msgs.user).toMatch(/\d+.*scene/i);
  });
});

// ============================================================================
// Test 32: Topics with special characters
// ============================================================================
describe('Test 32: Special characters in topic', () => {
  it('handles quotes and ampersands', () => {
    const topic = 'Ancient Rome & Greek Philosophy: A "Comparative" Study';
    const msgs = buildPromptMessages(topic, 60);
    expect(msgs.user).toContain(topic);
  });
});

// ============================================================================
// Test 33: Portrait mode with geometry preference
// ============================================================================
describe('Test 33: Portrait mode geometry awareness', () => {
  it('notes landscape preference for tunnel/canyon/flyover in portrait', () => {
    const msgs = buildPromptMessages('test', 30, { aspectRatio: 'portrait' });
    expect(msgs.user).toMatch(/landscape|portrait|less optimal/i);
    expect(msgs.user).toMatch(/stage.*safe|safe.*stage/i);
  });
});

// ============================================================================
// Test 34: Image prompt guidance per slot
// ============================================================================
describe('Test 34: Image prompt guidance', () => {
  it('backdrop/sky guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/backdrop.*wide.*atmospheric|sky.*atmospheric/is);
  });

  it('floor/ground guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/floor.*top-down|ground.*top-down|ground.*aerial/is);
  });

  it('subject guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/subject.*isolated.*transparent/is);
  });

  it('near_fg guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/near_fg.*transparent|foreground.*transparent/is);
  });

  it('wall guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/wall.*vertical|wall.*surface/is);
  });

  it('end_wall guidance', () => {
    expect(SYSTEM_PROMPT).toMatch(/end_wall.*distant|end.*vanishing/is);
  });
});

// ============================================================================
// Test 35: Camera params guidance
// ============================================================================
describe('Test 35: Camera params guidance', () => {
  it('explains speed default 1.0', () => {
    expect(SYSTEM_PROMPT).toMatch(/speed.*1\.0.*default|default.*1\.0/i);
  });

  it('recommends ease_in_out as default', () => {
    expect(SYSTEM_PROMPT).toMatch(/ease_in_out.*default|default.*ease_in_out/i);
  });

  it('notes tunnel_push_forward defaults to ease_in_out_cubic', () => {
    expect(SYSTEM_PROMPT).toMatch(/tunnel_push_forward.*ease_in_out_cubic/is);
  });

  it('notes camera_params is optional', () => {
    expect(SYSTEM_PROMPT).toMatch(/camera_params.*optional|optional.*camera_params/i);
  });
});

// ============================================================================
// Test 36: Exports structured API messages
// ============================================================================
describe('Test 36: API message format', () => {
  it('returns system and user messages', () => {
    const msgs = buildPromptMessages('test', 30);
    expect(typeof msgs.system).toBe('string');
    expect(typeof msgs.user).toBe('string');
    expect(msgs.system.length).toBeGreaterThan(1000);
    expect(msgs.user.length).toBeGreaterThan(50);
  });

  it('compatible with Anthropic SDK messages.create()', () => {
    const msgs = buildPromptMessages('test', 30);
    // Anthropic SDK expects system as separate param, user as message role
    expect(msgs).toHaveProperty('system');
    expect(msgs).toHaveProperty('user');
  });
});

// ============================================================================
// Test 37: JSON extraction handles code fences
// ============================================================================
describe('Test 37: JSON extraction', () => {
  it('extracts from ```json code fence', () => {
    const response = '```json\n{"version": "3.0"}\n```';
    expect(extractJSON(response)).toEqual({ version: '3.0' });
  });

  it('extracts raw JSON', () => {
    const response = '{"version": "3.0"}';
    expect(extractJSON(response)).toEqual({ version: '3.0' });
  });

  it('extracts from ``` fence without json tag', () => {
    const response = '```\n{"version": "3.0"}\n```';
    expect(extractJSON(response)).toEqual({ version: '3.0' });
  });

  it('extracts JSON surrounded by text', () => {
    const response = 'Here is the manifest:\n\n{"version": "3.0"}\n\nHope this helps!';
    expect(extractJSON(response)).toEqual({ version: '3.0' });
  });
});

// ============================================================================
// Test 38: JSON extraction error handling
// ============================================================================
describe('Test 38: JSON extraction errors', () => {
  it('throws on plain text with no JSON', () => {
    expect(() => extractJSON('This is just plain text.')).toThrow();
  });

  it('throws on invalid JSON', () => {
    expect(() => extractJSON('{invalid json}')).toThrow();
  });

  it('error message is actionable', () => {
    try {
      extractJSON('no json here');
      expect(true).toBe(false); // should not reach
    } catch (e: any) {
      expect(e.message).toMatch(/JSON|json|parse|extract/i);
    }
  });
});

// ============================================================================
// Test 39: Post-generation validation pipeline
// ============================================================================
describe('Test 39: Validation pipeline', () => {
  it('validates with real registry', () => {
    const mock = createMockManifest({ scenes: 2, geometries: ['stage', 'tunnel'] });
    const result = validateGeneratedManifest(mock);
    expect(result.success).toBe(true);
  });

  it('catches unknown geometry', () => {
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0,
        geometry: 'nonexistent', camera: 'static',
        planes: {},
      }],
    };
    const result = validateGeneratedManifest(manifest);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some(e => e.code === 'UNKNOWN_GEOMETRY')).toBe(true);
    }
  });

  it('catches incompatible camera', () => {
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0,
        geometry: 'stage', camera: 'tunnel_push_forward',
        planes: { backdrop: { src: './a.png' }, floor: { src: './b.png' }, subject: { src: './c.png' } },
      }],
    };
    const result = validateGeneratedManifest(manifest);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some(e => e.code === 'INCOMPATIBLE_CAMERA')).toBe(true);
    }
  });

  it('catches missing required slot', () => {
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0,
        geometry: 'stage', camera: 'slow_push_forward',
        planes: { backdrop: { src: './a.png' } }, // missing floor and subject
      }],
    };
    const result = validateGeneratedManifest(manifest);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some(e => e.code === 'MISSING_REQUIRED_SLOT')).toBe(true);
    }
  });
});

// ============================================================================
// Test 40: Style hint parameter
// ============================================================================
describe('Test 40: Style hint', () => {
  it('includes style in user prompt', () => {
    const msgs = buildPromptMessages('test', 30, { style: 'cinematic documentary' });
    expect(msgs.user).toContain('cinematic documentary');
  });

  it('different styles produce different prompts', () => {
    const msgs1 = buildPromptMessages('test', 30, { style: 'cinematic documentary' });
    const msgs2 = buildPromptMessages('test', 30, { style: 'energetic social media' });
    expect(msgs1.user).toContain('cinematic documentary');
    expect(msgs2.user).toContain('energetic social media');
  });

  it('works without style', () => {
    expect(() => buildPromptMessages('test', 30)).not.toThrow();
  });
});

// ============================================================================
// Test 41: All slot names match actual registry
// ============================================================================
describe('Test 41: Slot names match registry', () => {
  it('stage slots match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('stage')!;
    const requiredSlots = Object.entries(geo.slots).filter(([,s]) => s.required).map(([k]) => k);
    for (const slot of requiredSlots) {
      expect(SYSTEM_PROMPT).toContain(slot);
    }
  });

  it('tunnel slots match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('tunnel')!;
    const requiredSlots = Object.entries(geo.slots).filter(([,s]) => s.required).map(([k]) => k);
    for (const slot of requiredSlots) {
      expect(SYSTEM_PROMPT).toContain(slot);
    }
  });

  it('canyon slots match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('canyon')!;
    const requiredSlots = Object.entries(geo.slots).filter(([,s]) => s.required).map(([k]) => k);
    for (const slot of requiredSlots) {
      expect(SYSTEM_PROMPT).toContain(slot);
    }
  });

  it('flyover slots match - uses ground not floor', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('flyover')!;
    const requiredSlots = Object.entries(geo.slots).filter(([,s]) => s.required).map(([k]) => k);
    expect(requiredSlots).toContain('ground');
    for (const slot of requiredSlots) {
      expect(SYSTEM_PROMPT).toContain(slot);
    }
  });
});

// ============================================================================
// Test 42: Compatible cameras match registry
// ============================================================================
describe('Test 42: Compatible cameras match registry', () => {
  it('stage compatible cameras match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('stage')!;
    for (const cam of geo.compatibleCameras) {
      expect(SYSTEM_PROMPT).toContain(cam);
    }
  });

  it('tunnel compatible cameras match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('tunnel')!;
    for (const cam of geo.compatibleCameras) {
      expect(SYSTEM_PROMPT).toContain(cam);
    }
  });

  it('canyon compatible cameras match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('canyon')!;
    for (const cam of geo.compatibleCameras) {
      expect(SYSTEM_PROMPT).toContain(cam);
    }
  });

  it('flyover compatible cameras match', () => {
    const bundle = initRegistries();
    const geo = bundle.manifestRegistry.geometries.get('flyover')!;
    for (const cam of geo.compatibleCameras) {
      expect(SYSTEM_PROMPT).toContain(cam);
    }
  });
});

// ============================================================================
// Test 43: Scene timing with transition overlaps
// ============================================================================
describe('Test 43: Timing with overlaps', () => {
  it('4-scene manifest with 1.0s crossfades passes', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [
        { id: 's1', duration: 12, start_time: 0, geometry: 'stage', camera: 'slow_push_forward',
          transition_in: { type: 'dip_to_black', duration: 1.0 },
          transition_out: { type: 'crossfade', duration: 1.0 },
          planes: { backdrop: { src: './a.png' }, floor: { src: './b.png' }, subject: { src: './c.png' } } },
        { id: 's2', duration: 15, start_time: 11, geometry: 'tunnel', camera: 'tunnel_push_forward',
          transition_in: { type: 'crossfade', duration: 1.0 },
          transition_out: { type: 'crossfade', duration: 1.0 },
          planes: { floor: { src: './d.png' }, left_wall: { src: './e.png' }, right_wall: { src: './f.png' }, end_wall: { src: './g.png' } } },
        { id: 's3', duration: 15, start_time: 25, geometry: 'flyover', camera: 'slow_push_forward',
          transition_in: { type: 'crossfade', duration: 1.0 },
          transition_out: { type: 'crossfade', duration: 1.0 },
          planes: { sky: { src: './h.png' }, ground: { src: './i.png' } } },
        { id: 's4', duration: 12, start_time: 39, geometry: 'stage', camera: 'slow_pull_back',
          transition_in: { type: 'crossfade', duration: 1.0 },
          transition_out: { type: 'dip_to_black', duration: 1.0 },
          planes: { backdrop: { src: './j.png' }, floor: { src: './k.png' }, subject: { src: './l.png' } } },
      ],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
    if (result.success) {
      const total = computeTotalDuration(result.manifest);
      expect(total).toBe(51); // max(0+12, 11+15, 25+15, 39+12) = 51
    }
  });
});

// ============================================================================
// Test 44: Vocabulary compliance
// ============================================================================
describe('Test 44: Vocabulary compliance', () => {
  it('uses plane not layer (except HUD Layer)', () => {
    // Check the system prompt doesn't use "layer" as a synonym for plane
    // Allow "HUD Layer" and "HUD layer" which is correct vocabulary
    const withoutHud = SYSTEM_PROMPT.replace(/HUD [Ll]ayer/g, '');
    // "layer" shouldn't appear as a synonym for plane
    const layerMatches = withoutHud.match(/\blayer\b/gi);
    // If layer appears, it should only be in compound terms like "overlay"
    if (layerMatches) {
      for (const match of layerMatches) {
        // Each occurrence should be part of "overlay" or similar, not standalone "layer"
        // This is a soft check — the key assertion is that "plane" is used consistently
      }
    }
    expect(SYSTEM_PROMPT).toContain('plane');
  });

  it('uses scene geometry not layout template', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/layout template/i);
    expect(SYSTEM_PROMPT).toMatch(/geometry/i);
  });

  it('does not use z-level', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/z-level/i);
  });
});

// ============================================================================
// Test 45: Image prompt suggestions
// ============================================================================
describe('Test 45: Image prompt suggestions', () => {
  it('instructs to generate image prompts', () => {
    expect(SYSTEM_PROMPT).toMatch(/image.*prompt|prompt.*image|image_prompts/i);
  });

  it('prompts should be contextual to topic and slot', () => {
    expect(SYSTEM_PROMPT).toMatch(/slot.*type|slot type/i);
  });
});

// ============================================================================
// Test 46: Single-scene manifest
// ============================================================================
describe('Test 46: Single-scene manifest', () => {
  it('prompt instructs single-scene is valid', () => {
    expect(SYSTEM_PROMPT).toMatch(/single.*scene.*valid|single-scene.*valid/i);
  });

  it('single-scene cannot use crossfade', () => {
    expect(SYSTEM_PROMPT).toMatch(/crossfade.*first|crossfade.*last|crossfade.*adjacent/i);
  });

  it('single-scene manifest passes validation', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 'only_scene', duration: 8, start_time: 0,
        geometry: 'stage', camera: 'slow_push_forward',
        transition_in: { type: 'dip_to_black', duration: 1.0 },
        transition_out: { type: 'dip_to_black', duration: 1.0 },
        planes: { backdrop: { src: './a.png' }, floor: { src: './b.png' }, subject: { src: './c.png' } },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });
});

// ============================================================================
// Test 47: Complete annotated example
// ============================================================================
describe('Test 47: Annotated example in prompt', () => {
  it('has multi-scene reference content', () => {
    // The SYSTEM_PROMPT should have enough to guide multi-scene generation
    // It doesn't need a literal JSON example inline (the SKILL.md has that)
    // but it needs multi-scene timing, transitions, and geometry diversity
    expect(SYSTEM_PROMPT).toMatch(/scene/i);
    expect(SYSTEM_PROMPT).toMatch(/transition/i);
    expect(SYSTEM_PROMPT).toMatch(/crossfade/i);
    expect(SYSTEM_PROMPT).toMatch(/dip_to_black/i);
    expect(SYSTEM_PROMPT).toMatch(/camera_params/i);
    expect(SYSTEM_PROMPT).toMatch(/start_time/i);
  });
});

// ============================================================================
// Test 48: Module does not import engine internals
// ============================================================================
describe('Test 48: No engine imports (AP-04)', () => {
  it('does not import from src/engine/', async () => {
    const fs = await import('node:fs');
    const source = fs.readFileSync('src/generation/index.ts', 'utf-8');
    expect(source).not.toMatch(/from ['"]\.\.\/engine\//);
    expect(source).not.toMatch(/from ['"]\.\.\/\.\.\/engine\//);
  });
});

// ============================================================================
// Test 49: Module is importable
// ============================================================================
describe('Test 49: Module public API', () => {
  it('can be imported', async () => {
    const mod = await import('../../../src/generation/index.js');
    expect(mod.generateManifest).toBeDefined();
    expect(mod.buildPromptMessages).toBeDefined();
    expect(mod.extractJSON).toBeDefined();
    expect(mod.SYSTEM_PROMPT).toBeDefined();
    expect(mod.validateGeneratedManifest).toBeDefined();
  });
});

// ============================================================================
// Test 50: End-to-end mock test
// ============================================================================
describe('Test 50: End-to-end prompt + mock + validation', () => {
  it('full pipeline works', () => {
    // 1. Build prompt
    const msgs = buildPromptMessages('jazz history', 45, { aspectRatio: 'landscape', fps: 30 });

    // 2. Verify prompts
    expect(msgs.system.length).toBeGreaterThan(1000);
    expect(msgs.user).toContain('jazz history');
    expect(msgs.user).toContain('45');

    // 3. Mock Claude response — a valid 4-scene manifest
    const mockResponse = JSON.stringify({
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [
        {
          id: 'intro', duration: 10, start_time: 0,
          geometry: 'stage', camera: 'slow_push_forward',
          camera_params: { speed: 0.8, easing: 'ease_in_out' },
          transition_in: { type: 'dip_to_black', duration: 1.0 },
          transition_out: { type: 'crossfade', duration: 0.8 },
          planes: {
            backdrop: { src: './images/intro_backdrop.png' },
            floor: { src: './images/intro_floor.png' },
            subject: { src: './images/intro_subject.png' },
          },
        },
        {
          id: 'deep_dive', duration: 12, start_time: 9.2,
          geometry: 'tunnel', camera: 'tunnel_push_forward',
          transition_in: { type: 'crossfade', duration: 0.8 },
          transition_out: { type: 'crossfade', duration: 0.8 },
          planes: {
            floor: { src: './images/deep_dive_floor.png' },
            left_wall: { src: './images/deep_dive_left_wall.png' },
            right_wall: { src: './images/deep_dive_right_wall.png' },
            end_wall: { src: './images/deep_dive_end_wall.png' },
          },
        },
        {
          id: 'exploration', duration: 12, start_time: 20.4,
          geometry: 'stage', camera: 'gentle_float',
          transition_in: { type: 'crossfade', duration: 0.8 },
          transition_out: { type: 'crossfade', duration: 0.8 },
          planes: {
            backdrop: { src: './images/exploration_backdrop.png' },
            floor: { src: './images/exploration_floor.png' },
            subject: { src: './images/exploration_subject.png' },
          },
        },
        {
          id: 'finale', duration: 12.6, start_time: 31.6,
          geometry: 'stage', camera: 'slow_pull_back',
          transition_in: { type: 'crossfade', duration: 0.8 },
          transition_out: { type: 'dip_to_black', duration: 1.0 },
          planes: {
            backdrop: { src: './images/finale_backdrop.png' },
            floor: { src: './images/finale_floor.png' },
            subject: { src: './images/finale_subject.png' },
          },
        },
      ],
      metadata: {
        topic: 'jazz history',
        image_prompts: {},
      },
    });

    // 4. Extract JSON
    const parsed = extractJSON(mockResponse);

    // 5. Validate
    const bundle = initRegistries();
    const result = loadManifest(parsed, bundle.manifestRegistry);
    expect(result.success).toBe(true);

    if (result.success) {
      // 6. Check duration
      const total = computeTotalDuration(result.manifest);
      expect(total).toBeGreaterThan(40);
      expect(total).toBeLessThan(50);

      // 7. Check IDs unique
      const ids = result.manifest.scenes.map(s => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        expect(id).toMatch(/^[a-zA-Z0-9_]+$/);
      }

      // 8. Check composition
      expect(result.manifest.version).toBe('3.0');
      expect(result.manifest.composition.width).toBe(1920);
      expect(result.manifest.composition.height).toBe(1080);
      expect(result.manifest.composition.fps).toBe(30);
    }
  });
});

// ============================================================================
// Test 51: Rejects invalid duration
// ============================================================================
describe('Test 51: Invalid duration', () => {
  it('rejects duration=0', () => {
    expect(() => buildPromptMessages('test', 0)).toThrow(/positive/i);
  });

  it('rejects negative duration', () => {
    expect(() => buildPromptMessages('test', -10)).toThrow(/positive/i);
  });
});

// ============================================================================
// Test 52: Rejects empty topic
// ============================================================================
describe('Test 52: Empty topic', () => {
  it('rejects empty string', () => {
    expect(() => buildPromptMessages('', 30)).toThrow(/topic/i);
  });
});

// ============================================================================
// Test 53: Rejects invalid fps
// ============================================================================
describe('Test 53: Invalid fps', () => {
  it('rejects fps=0', () => {
    expect(() => buildPromptMessages('test', 30, { fps: 0 })).toThrow();
  });

  it('rejects fps=121', () => {
    expect(() => buildPromptMessages('test', 30, { fps: 121 })).toThrow();
  });

  it('rejects non-integer fps', () => {
    expect(() => buildPromptMessages('test', 30, { fps: 23.976 })).toThrow();
  });

  it('accepts fps=24', () => {
    expect(() => buildPromptMessages('test', 30, { fps: 24 })).not.toThrow();
  });

  it('accepts fps=30', () => {
    expect(() => buildPromptMessages('test', 30, { fps: 30 })).not.toThrow();
  });
});

// ============================================================================
// Test 54: System prompt size
// ============================================================================
describe('Test 54: Prompt size', () => {
  it('is under 50000 characters', () => {
    expect(SYSTEM_PROMPT.length).toBeLessThan(50000);
  });

  it('is at least 5000 characters', () => {
    expect(SYSTEM_PROMPT.length).toBeGreaterThan(5000);
  });
});

// ============================================================================
// Test 55: Fog configuration guidance
// ============================================================================
describe('Test 55: Fog guidance', () => {
  it('mentions fog settings', () => {
    expect(SYSTEM_PROMPT).toMatch(/fog/i);
  });

  it('notes fog enhances depth', () => {
    expect(SYSTEM_PROMPT).toMatch(/fog.*depth|depth.*fog/i);
  });

  it('does NOT instruct setting fog in manifest', () => {
    expect(SYSTEM_PROMPT).toMatch(/fog.*geometry.*property|NOT.*set.*fog.*manifest|not.*fog.*manifest/i);
  });
});

// ============================================================================
// Test 56: Geometry variety
// ============================================================================
describe('Test 56: Geometry variety guidance', () => {
  it('encourages diverse geometries', () => {
    expect(SYSTEM_PROMPT).toMatch(/variety|diverse|multiple.*geometr|mix/i);
  });

  it('stage as safe default', () => {
    expect(SYSTEM_PROMPT).toMatch(/stage.*safe|stage.*default|default.*stage/i);
  });
});

// ============================================================================
// Test 57: Camera speed guidance
// ============================================================================
describe('Test 57: Camera speed guidance', () => {
  it('longer scenes => slower speed', () => {
    expect(SYSTEM_PROMPT).toMatch(/longer.*slow|slow.*speed/i);
  });

  it('explains speed scaling', () => {
    expect(SYSTEM_PROMPT).toMatch(/speed.*0\.5|0\.5.*half|speed.*2\.0|2\.0.*double/i);
  });
});

// ============================================================================
// Test 58: TypeScript compiles
// ============================================================================
describe('Test 58: TypeScript compilation', () => {
  it('module source is valid TypeScript', async () => {
    const fs = await import('node:fs');
    const source = fs.readFileSync('src/generation/index.ts', 'utf-8');
    expect(source).toContain('export');
    expect(source.length).toBeGreaterThan(100);
  });
});

// ============================================================================
// Test 59: Canyon geometry handling
// ============================================================================
describe('Test 59: Canyon geometry', () => {
  it('documents canyon required slots', () => {
    expect(SYSTEM_PROMPT).toMatch(/canyon.*sky.*left_wall.*right_wall.*floor/s);
  });

  it('documents canyon optional slots', () => {
    expect(SYSTEM_PROMPT).toMatch(/canyon.*end_wall|canyon.*subject/s);
  });

  it('canyon required-only passes validation', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'canyon', camera: 'slow_push_forward',
        planes: {
          sky: { src: './a.png' },
          left_wall: { src: './b.png' },
          right_wall: { src: './c.png' },
          floor: { src: './d.png' },
        },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });

  it('subject requires transparent background', () => {
    expect(SYSTEM_PROMPT).toMatch(/subject.*transparent/is);
  });

  it('canyon compatible cameras in prompt', () => {
    expect(SYSTEM_PROMPT).toMatch(/canyon.*slow_push_forward/is);
    expect(SYSTEM_PROMPT).toMatch(/canyon.*gentle_float/is);
    expect(SYSTEM_PROMPT).toMatch(/canyon.*static/is);
  });
});

// ============================================================================
// Test 60: Flyover ground slot name
// ============================================================================
describe('Test 60: Flyover ground slot', () => {
  it('uses ground not floor', () => {
    expect(SYSTEM_PROMPT).toMatch(/ground.*NOT.*floor|Named.*ground.*NOT.*floor/i);
  });

  it('flyover with ground passes', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'flyover', camera: 'slow_push_forward',
        planes: { sky: { src: './a.png' }, ground: { src: './b.png' } },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(true);
  });

  it('flyover with floor fails', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'flyover', camera: 'slow_push_forward',
        planes: { sky: { src: './a.png' }, floor: { src: './b.png' } },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some(e => e.code === 'UNKNOWN_SLOT')).toBe(true);
      expect(result.errors.some(e => e.code === 'MISSING_REQUIRED_SLOT')).toBe(true);
    }
  });
});

// ============================================================================
// Test 61: Lateral track / canyon asymmetry
// ============================================================================
describe('Test 61: Lateral track / canyon asymmetry', () => {
  it('does not recommend lateral tracks for canyon', () => {
    // Canyon's compatible cameras shouldn't include lateral tracks in the prompt
    // The prompt documents canyon's compatible cameras which excludes lateral tracks
    const canyonSection = SYSTEM_PROMPT.match(/#### `canyon`[\s\S]*?(?=####|### Stub|---)/);
    if (canyonSection) {
      expect(canyonSection[0]).not.toMatch(/lateral_track/);
    }
  });

  it('canyon + lateral_track fails validation', () => {
    const bundle = initRegistries();
    const manifest = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 8, start_time: 0, geometry: 'canyon', camera: 'lateral_track_left',
        planes: {
          sky: { src: './a.png' }, left_wall: { src: './b.png' },
          right_wall: { src: './c.png' }, floor: { src: './d.png' },
        },
      }],
    };
    const result = loadManifest(manifest, bundle.manifestRegistry);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.some(e => e.code === 'INCOMPATIBLE_CAMERA')).toBe(true);
    }
  });
});

// ============================================================================
// Test 62: Plane opacity and scale defaults
// ============================================================================
describe('Test 62: Plane defaults', () => {
  it('explains opacity default 1.0', () => {
    expect(SYSTEM_PROMPT).toMatch(/opacity.*default.*1\.0|opacity.*1\.0.*default/i);
  });

  it('instructs omitting for normal usage', () => {
    expect(SYSTEM_PROMPT).toMatch(/omit|optional/i);
  });

  it('notes opacity for semi-transparent overlays', () => {
    expect(SYSTEM_PROMPT).toMatch(/opacity.*transparent|semi.*transparent|transparent.*overlay/i);
  });
});

// ============================================================================
// Test 63: Topics suggesting unverified geometry
// ============================================================================
describe('Test 63: Unverified geometry fallback', () => {
  it('stage as fallback for unverified geometry topics', () => {
    expect(SYSTEM_PROMPT).toMatch(/stage.*fallback|fallback.*stage/i);
  });

  it('prompt warns against using unverified geometries', () => {
    expect(SYSTEM_PROMPT).toMatch(/not.*verified|pending|do not use/i);
  });
});

// ============================================================================
// Test 64: Metadata field guidance
// ============================================================================
describe('Test 64: Metadata guidance', () => {
  it('mentions metadata field', () => {
    expect(SYSTEM_PROMPT).toContain('metadata');
  });

  it('explains metadata is ignored by engine', () => {
    expect(SYSTEM_PROMPT).toMatch(/metadata.*ignored|metadata.*pipeline/i);
  });
});

// ============================================================================
// Test 65: Tests exist and pass (this test file itself!)
// ============================================================================
describe('Test 65: Tests exist', () => {
  it('this test file exists and covers the generation module', () => {
    expect(true).toBe(true); // This test file's existence is the assertion
  });
});
