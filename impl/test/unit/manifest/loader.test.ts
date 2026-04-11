// OBJ-016: Manifest Loader and Validator Tests
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as loaderModule from '../../../src/manifest/loader.js';
import {
  parseManifest,
  validateManifestSemantics,
  loadManifest,
  loadManifestFromFile,
  computeTotalDuration,
} from '../../../src/manifest/loader.js';
import {
  createRegistry,
  type ManifestRegistry,
  type GeometryRegistration,
  type CameraRegistration,
  type Manifest,
} from '../../../src/manifest/schema.js';

// === Helper: create a minimal valid manifest ===
function makeValidManifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      {
        id: 'scene_001',
        duration: 10,
        start_time: 0,
        geometry: 'tunnel',
        camera: 'tunnel_push_forward',
        planes: {
          floor: { src: './images/floor.png' },
          left_wall: { src: './images/left.png' },
          right_wall: { src: './images/right.png' },
          end_wall: { src: './images/end.png' },
        },
      },
    ],
    ...overrides,
  };
}

function makeValidManifestMultiScene(sceneOverrides?: Record<string, unknown>[]): Record<string, unknown> {
  const defaultScenes = [
    {
      id: 'scene_001',
      duration: 10,
      start_time: 0,
      geometry: 'tunnel',
      camera: 'tunnel_push_forward',
      planes: { floor: { src: './f.png' }, left_wall: { src: './l.png' }, right_wall: { src: './r.png' }, end_wall: { src: './e.png' } },
    },
    {
      id: 'scene_002',
      duration: 8,
      start_time: 10,
      geometry: 'tunnel',
      camera: 'tunnel_push_forward',
      planes: { floor: { src: './f.png' }, left_wall: { src: './l.png' }, right_wall: { src: './r.png' }, end_wall: { src: './e.png' } },
    },
  ];
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: sceneOverrides || defaultScenes,
  };
}

// Helper: register tunnel geometry and camera
function setupTunnelRegistry(): ManifestRegistry {
  const registry = createRegistry();
  registry.registerGeometry({
    name: 'tunnel',
    slots: {
      floor: { required: true, description: 'Ground surface' },
      ceiling: { required: false, description: 'Overhead surface' },
      left_wall: { required: true, description: 'Left boundary' },
      right_wall: { required: true, description: 'Right boundary' },
      end_wall: { required: true, description: 'Distant end' },
    },
    compatibleCameras: ['tunnel_push_forward', 'static', 'gentle_float'],
    defaultCamera: 'tunnel_push_forward',
  });
  registry.registerCamera({
    name: 'tunnel_push_forward',
    compatibleGeometries: ['tunnel'],
    supportsFovAnimation: false,
  });
  return registry;
}

function setupFullRegistry(): ManifestRegistry {
  const registry = setupTunnelRegistry();
  registry.registerGeometry({
    name: 'stage',
    slots: {
      backdrop: { required: true, description: 'Background' },
      floor: { required: true, description: 'Floor' },
      subject: { required: false, description: 'Subject' },
    },
    compatibleCameras: ['slow_push_forward', 'static'],
    defaultCamera: 'slow_push_forward',
  });
  registry.registerCamera({
    name: 'slow_push_forward',
    compatibleGeometries: ['stage'],
    supportsFovAnimation: false,
  });
  registry.registerCamera({
    name: 'static',
    compatibleGeometries: ['tunnel', 'stage'],
    supportsFovAnimation: false,
  });
  return registry;
}

// ====== Test 1: Module exports ======
describe('Test 1: Module exports', () => {
  it('exports parseManifest as function', () => {
    expect(typeof parseManifest).toBe('function');
  });
  it('exports validateManifestSemantics as function', () => {
    expect(typeof validateManifestSemantics).toBe('function');
  });
  it('exports loadManifest as function', () => {
    expect(typeof loadManifest).toBe('function');
  });
  it('exports loadManifestFromFile as function', () => {
    expect(typeof loadManifestFromFile).toBe('function');
  });
  it('exports computeTotalDuration as function', () => {
    expect(typeof computeTotalDuration).toBe('function');
  });
});

// ====== Test 2: mapZodIssue not exported ======
describe('Test 2: mapZodIssue not exported', () => {
  it('mapZodIssue is NOT a key in loader exports', () => {
    expect('mapZodIssue' in loaderModule).toBe(false);
  });
});

// ====== Test 3: No side effects ======
describe('Test 3: No side effects', () => {
  it('importing loader does not create global registries', () => {
    // The module has no side effects; createRegistry must be called explicitly
    expect(typeof createRegistry).toBe('function');
    const reg = createRegistry();
    expect(reg.geometries.size).toBe(0);
    expect(reg.cameras.size).toBe(0);
  });
});

// ====== Test 4: parseManifest valid manifest ======
describe('Test 4: parseManifest valid seed manifest', () => {
  it('returns success with typed Manifest and empty warnings', () => {
    const manifest = {
      version: '3.0',
      composition: {
        width: 1920, height: 1080, fps: 30,
        audio: { src: './audio/narration.mp3', volume: 1.0 },
      },
      scenes: [
        {
          id: 'scene_001', duration: 8.5, start_time: 0, geometry: 'tunnel',
          camera: 'tunnel_push_forward',
          camera_params: { speed: 1.0, easing: 'ease_in_out' },
          transition_in: { type: 'dip_to_black', duration: 1.0 },
          transition_out: { type: 'dip_to_black', duration: 0.5 },
          planes: {
            floor: { src: './images/scene1_floor.png' },
            ceiling: { src: './images/scene1_ceiling.png' },
            left_wall: { src: './images/scene1_left.png' },
            right_wall: { src: './images/scene1_right.png' },
            end_wall: { src: './images/scene1_end.png' },
          },
        },
        {
          id: 'scene_002', duration: 10.0, start_time: 8.0, geometry: 'stage',
          camera: 'slow_push_forward',
          transition_in: { type: 'crossfade', duration: 1.0 },
          planes: {
            backdrop: { src: './images/scene2_bg.png' },
            floor: { src: './images/scene2_floor.png' },
            subject: { src: './images/scene2_person.png' },
          },
        },
      ],
    };
    const result = parseManifest(manifest);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.manifest).toBeDefined();
      expect(result.manifest.version).toBe('3.0');
      expect(result.manifest.scenes).toHaveLength(2);
      expect(result.warnings).toEqual([]);
    }
  });
});

// ====== Test 5: Defaults applied ======
describe('Test 5: parseManifest defaults', () => {
  it('applies defaults for opacity, scale, volume', () => {
    const manifest = makeValidManifest({
      composition: { width: 1920, height: 1080, fps: 30, audio: { src: './a.mp3' } },
    });
    const result = parseManifest(manifest);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.manifest.scenes[0].planes.floor.opacity).toBe(1.0);
      expect(result.manifest.scenes[0].planes.floor.scale).toBe(1.0);
      expect(result.manifest.composition.audio!.volume).toBe(1.0);
    }
  });
});

// ====== Test 6: Never throws ======
describe('Test 6: parseManifest never throws', () => {
  it('returns success:false for null', () => {
    const r = parseManifest(null);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.length).toBeGreaterThan(0);
  });
  it('returns success:false for undefined', () => {
    const r = parseManifest(undefined);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.length).toBeGreaterThan(0);
  });
  it('returns success:false for number', () => {
    const r = parseManifest(42);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.length).toBeGreaterThan(0);
  });
  it('returns success:false for string', () => {
    const r = parseManifest('string');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.length).toBeGreaterThan(0);
  });
  it('returns success:false for array', () => {
    const r = parseManifest([]);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.length).toBeGreaterThan(0);
  });
});

// ====== Test 7: Missing all three required fields ======
describe('Test 7: missing version, composition, scenes', () => {
  it('reports errors for all three simultaneously', () => {
    const r = parseManifest({});
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.length).toBeGreaterThanOrEqual(3);
      const paths = r.errors.map(e => e.path);
      expect(paths.some(p => p.includes('version'))).toBe(true);
      expect(paths.some(p => p.includes('composition'))).toBe(true);
      expect(paths.some(p => p.includes('scenes'))).toBe(true);
    }
  });
});

// ====== Test 8: All errors have code SCHEMA_VALIDATION ======
describe('Test 8: error code and severity', () => {
  it('all Zod errors have SCHEMA_VALIDATION code', () => {
    const r = parseManifest({});
    expect(r.success).toBe(false);
    if (!r.success) {
      for (const err of r.errors) {
        expect(err.code).toBe('SCHEMA_VALIDATION');
        expect(err.message.length).toBeGreaterThan(0);
        expect(err.severity).toBe('error');
      }
    }
  });
});

// ====== Test 9: Path uses [N] notation ======
describe('Test 9: error path with [N] array indices', () => {
  it('produces path containing scenes[0].duration for type error', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].duration = 'not_a_number';
    const r = parseManifest(m);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.some(e => e.path.includes('scenes[0].duration'))).toBe(true);
    }
  });
});

// ====== Test 10: Deeply nested path ======
describe('Test 10: deeply nested path for plane ref error', () => {
  it('produces path containing scenes[2].planes.floor.opacity', () => {
    const scenes = [
      { id: 's1', duration: 5, start_time: 0, geometry: 'a', camera: 'b', planes: {} },
      { id: 's2', duration: 5, start_time: 5, geometry: 'a', camera: 'b', planes: {} },
      {
        id: 's3', duration: 5, start_time: 10, geometry: 'a', camera: 'b',
        planes: { floor: { src: './x.png', opacity: 'high' } },
      },
    ];
    const m = { version: '3.0', composition: { width: 1920, height: 1080, fps: 30 }, scenes };
    const r = parseManifest(m);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.some(e => e.path.includes('scenes[2].planes.floor.opacity'))).toBe(true);
    }
  });
});

// ====== Test 11: Root-level type error path is '' ======
describe('Test 11: root-level type error path', () => {
  it('produces path empty string for non-object input', () => {
    const r = parseManifest(42);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.some(e => e.path === '')).toBe(true);
    }
  });
});

// ====== Test 12: .strict() rejection with key name ======
describe('Test 12: strict rejection includes key name', () => {
  it('error message contains unknown key name', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].durration = 5;
    const r = parseManifest(m);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.some(e => e.message.includes('durration'))).toBe(true);
    }
  });
});

// ====== Test 13: Semantic validation valid returns empty ======
describe('Test 13: valid manifest semantic validation', () => {
  it('returns empty array', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest();
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors).toEqual([]);
    }
  });
});

// ====== Test 14: UNKNOWN_GEOMETRY ======
describe('Test 14: UNKNOWN_GEOMETRY', () => {
  it('reports unknown geometry with available list', () => {
    const registry = createRegistry();
    registry.registerGeometry({
      name: 'stage', slots: { backdrop: { required: true, description: 'bg' } },
      compatibleCameras: ['static'], defaultCamera: 'static',
    });
    registry.registerCamera({ name: 'static', compatibleGeometries: ['stage'], supportsFovAnimation: false });
    const m = makeValidManifest();
    (m.scenes as any[])[0].geometry = 'nonexistent';
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'UNKNOWN_GEOMETRY');
      expect(e).toBeDefined();
      expect(e!.message).toContain('nonexistent');
      expect(e!.message).toContain('stage');
      expect(e!.severity).toBe('error');
    }
  });
});

// ====== Test 15: UNKNOWN_CAMERA ======
describe('Test 15: UNKNOWN_CAMERA', () => {
  it('reports unknown camera with available list', () => {
    const registry = setupTunnelRegistry();
    registry.registerCamera({ name: 'static', compatibleGeometries: [], supportsFovAnimation: false });
    const m = makeValidManifest();
    (m.scenes as any[])[0].camera = 'flying_cam';
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'UNKNOWN_CAMERA');
      expect(e).toBeDefined();
      expect(e!.message).toContain('flying_cam');
      expect(e!.message).toContain('static');
    }
  });
});

// ====== Test 16: INCOMPATIBLE_CAMERA ======
describe('Test 16: INCOMPATIBLE_CAMERA', () => {
  it('reports incompatible camera naming both camera and geometry', () => {
    const registry = setupTunnelRegistry();
    registry.registerCamera({ name: 'flyover_glide', compatibleGeometries: ['flyover'], supportsFovAnimation: false });
    const m = makeValidManifest();
    (m.scenes as any[])[0].camera = 'flyover_glide';
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'INCOMPATIBLE_CAMERA');
      expect(e).toBeDefined();
      expect(e!.message).toContain('flyover_glide');
      expect(e!.message).toContain('tunnel');
      expect(e!.message).toContain('tunnel_push_forward');
      expect(e!.message).toContain('static');
    }
  });
});

// ====== Test 17: MISSING_REQUIRED_SLOT ======
describe('Test 17: MISSING_REQUIRED_SLOT', () => {
  it('reports each missing required slot', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest();
    (m.scenes as any[])[0].planes = { end_wall: { src: 'x.png' } };
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const missing = errors.filter(e => e.code === 'MISSING_REQUIRED_SLOT');
      expect(missing.length).toBe(3); // floor, left_wall, right_wall
      const slots = missing.map(e => e.message);
      expect(slots.some(m => m.includes('floor'))).toBe(true);
      expect(slots.some(m => m.includes('left_wall'))).toBe(true);
      expect(slots.some(m => m.includes('right_wall'))).toBe(true);
      // ceiling is NOT required
      expect(slots.some(m => m.includes('ceiling'))).toBe(false);
      // All mention tunnel geometry
      for (const e of missing) {
        expect(e.message).toContain('tunnel');
      }
    }
  });
});

// ====== Test 18: UNKNOWN_SLOT ======
describe('Test 18: UNKNOWN_SLOT', () => {
  it('reports unknown slots and lists valid ones', () => {
    const registry = createRegistry();
    registry.registerGeometry({
      name: 'stage',
      slots: {
        backdrop: { required: true, description: 'bg' },
        floor: { required: true, description: 'floor' },
        subject: { required: false, description: 'subj' },
      },
      compatibleCameras: ['static'], defaultCamera: 'static',
    });
    registry.registerCamera({ name: 'static', compatibleGeometries: ['stage'], supportsFovAnimation: false });
    const m = {
      version: '3.0',
      composition: { width: 1920, height: 1080, fps: 30 },
      scenes: [{
        id: 's1', duration: 5, start_time: 0, geometry: 'stage', camera: 'static',
        planes: { backdrop: { src: 'a.png' }, floor: { src: 'b.png' }, ceiling: { src: 'c.png' }, mystery: { src: 'd.png' } },
      }],
    };
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const unknown = errors.filter(e => e.code === 'UNKNOWN_SLOT');
      expect(unknown.length).toBe(2);
      expect(unknown.some(e => e.message.includes('ceiling'))).toBe(true);
      expect(unknown.some(e => e.message.includes('mystery'))).toBe(true);
      for (const e of unknown) {
        expect(e.message).toContain('backdrop');
        expect(e.message).toContain('floor');
        expect(e.message).toContain('subject');
      }
    }
  });
});

// ====== Test 19: FOV_WITHOUT_SUPPORT ======
describe('Test 19: FOV_WITHOUT_SUPPORT warning', () => {
  it('reports warning when fov set on non-FOV camera', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest();
    (m.scenes as any[])[0].camera_params = { fov_start: 50, fov_end: 35 };
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const fovErr = errors.find(e => e.code === 'FOV_WITHOUT_SUPPORT');
      expect(fovErr).toBeDefined();
      expect(fovErr!.severity).toBe('warning');
      expect(fovErr!.message).toContain('tunnel_push_forward');
    }
  });
});

// ====== Test 20: DUPLICATE_SCENE_ID ======
describe('Test 20: DUPLICATE_SCENE_ID', () => {
  it('reports on second and subsequent, not first', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      scenes: [
        { id: 'scene_001', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
        { id: 'scene_001', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
        { id: 'scene_001', duration: 5, start_time: 10, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const dups = errors.filter(e => e.code === 'DUPLICATE_SCENE_ID');
      expect(dups.length).toBe(2);
      expect(dups[0].path).toContain('scenes[1]');
      expect(dups[1].path).toContain('scenes[2]');
      expect(dups[0].message).toContain('scene_001');
    }
  });
});

// ====== Test 21: SCENE_ORDER_MISMATCH ======
describe('Test 21: SCENE_ORDER_MISMATCH', () => {
  it('emitted at most once with path scenes', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 10, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's2', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's3', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const mismatches = errors.filter(e => e.code === 'SCENE_ORDER_MISMATCH');
      expect(mismatches.length).toBe(1);
      expect(mismatches[0].path).toBe('scenes');
      expect(mismatches[0].severity).toBe('warning');
    }
  });
});

// ====== Test 22: SCENE_OVERLAP without transitions ======
describe('Test 22: SCENE_OVERLAP without transitions', () => {
  it('reports overlap with reason', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's_b', duration: 5, start_time: 8, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const overlap = errors.find(e => e.code === 'SCENE_OVERLAP');
      expect(overlap).toBeDefined();
      expect(overlap!.message).toContain('s_a');
      expect(overlap!.message).toContain('s_b');
      expect(overlap!.message).toContain('2');
    }
  });
});

// ====== Test 23: Valid overlap within transitions ======
describe('Test 23: valid overlap within transitions', () => {
  it('no SCENE_OVERLAP when overlap <= transition durations', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_out: { type: 'crossfade', duration: 1.0 } },
        { id: 's_b', duration: 8, start_time: 9.5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_in: { type: 'crossfade', duration: 1.0 } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'SCENE_OVERLAP')).toBeUndefined();
    }
  });
});

// ====== Test 24: SCENE_OVERLAP when exceeding transition ======
describe('Test 24: SCENE_OVERLAP exceeding transition', () => {
  it('reports error when overlap exceeds shorter transition', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_out: { type: 'crossfade', duration: 0.3 } },
        { id: 's_b', duration: 8, start_time: 9.5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_in: { type: 'crossfade', duration: 1.0 } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const overlap = errors.find(e => e.code === 'SCENE_OVERLAP');
      expect(overlap).toBeDefined();
    }
  });
});

// ====== Test 25: SCENE_OVERLAP with cut transition ======
describe('Test 25: SCENE_OVERLAP with cut transition', () => {
  it('cut does not justify overlap', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_out: { type: 'cut' } },
        { id: 's_b', duration: 5, start_time: 9, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_in: { type: 'crossfade', duration: 2.0 } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'SCENE_OVERLAP')).toBeDefined();
    }
  });
});

// ====== Test 26: SCENE_GAP ======
describe('Test 26: SCENE_GAP warning', () => {
  it('reports gap duration and time range', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's_b', duration: 5, start_time: 8, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const gap = errors.find(e => e.code === 'SCENE_GAP');
      expect(gap).toBeDefined();
      expect(gap!.message).toContain('3');
      expect(gap!.message).toContain('5');
      expect(gap!.message).toContain('8');
      expect(gap!.severity).toBe('warning');
    }
  });
});

// ====== Test 27: CROSSFADE_NO_ADJACENT on first scene transition_in ======
describe('Test 27: CROSSFADE_NO_ADJACENT on first scene transition_in', () => {
  it('reports error', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_in: { type: 'crossfade', duration: 1.0 } },
        { id: 's2', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'CROSSFADE_NO_ADJACENT');
      expect(e).toBeDefined();
      expect(e!.message).toContain('s1');
      expect(e!.severity).toBe('error');
    }
  });
});

// ====== Test 28: CROSSFADE_NO_ADJACENT on last scene transition_out ======
describe('Test 28: CROSSFADE_NO_ADJACENT on last scene transition_out', () => {
  it('reports error', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's2', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_out: { type: 'crossfade', duration: 1.0 } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'CROSSFADE_NO_ADJACENT');
      expect(e).toBeDefined();
      expect(e!.message).toContain('s2');
    }
  });
});

// ====== Test 29: AUDIO_DURATION_MISMATCH is warning, loadManifest still success ======
describe('Test 29: AUDIO_DURATION_MISMATCH warning', () => {
  it('loadManifest returns success:true with warning', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      composition: { width: 1920, height: 1080, fps: 30, audio: { src: './a.mp3', duration: 20 } },
      scenes: [
        { id: 's1', duration: 15, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
      ],
    });
    const r = loadManifest(m, registry);
    expect(r.success).toBe(true);
    if (r.success) {
      const w = r.warnings.find(w => w.code === 'AUDIO_DURATION_MISMATCH');
      expect(w).toBeDefined();
      expect(w!.message).toContain('20');
      expect(w!.message).toContain('15');
    }
  });
});

// ====== Test 30: Audio duration within tolerance ======
describe('Test 30: audio duration within tolerance', () => {
  it('no warning for 0.005s difference', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      composition: { width: 1920, height: 1080, fps: 30, audio: { src: './a.mp3', duration: 15.005 } },
      scenes: [
        { id: 's1', duration: 15, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'AUDIO_DURATION_MISMATCH')).toBeUndefined();
    }
  });
});

// ====== Test 31: Audio duration beyond tolerance ======
describe('Test 31: audio duration beyond tolerance', () => {
  it('warning for 0.02s difference', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      composition: { width: 1920, height: 1080, fps: 30, audio: { src: './a.mp3', duration: 15.02 } },
      scenes: [
        { id: 's1', duration: 15, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'AUDIO_DURATION_MISMATCH')).toBeDefined();
    }
  });
});

// ====== Test 32: Collects errors from ALL scenes ======
describe('Test 32: collects errors from all scenes', () => {
  it('3 scenes with unknown geometries produce 3 errors', () => {
    const registry = createRegistry();
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'geo_a', camera: 'cam', planes: {} },
        { id: 's2', duration: 5, start_time: 5, geometry: 'geo_b', camera: 'cam', planes: {} },
        { id: 's3', duration: 5, start_time: 10, geometry: 'geo_c', camera: 'cam', planes: {} },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const geomErrors = errors.filter(e => e.code === 'UNKNOWN_GEOMETRY');
      expect(geomErrors.length).toBeGreaterThanOrEqual(3);
      expect(geomErrors.some(e => e.message.includes('geo_a'))).toBe(true);
      expect(geomErrors.some(e => e.message.includes('geo_b'))).toBe(true);
      expect(geomErrors.some(e => e.message.includes('geo_c'))).toBe(true);
    }
  });
});

// ====== Test 33: Empty registry hint ======
describe('Test 33: empty registry hint', () => {
  it('UNKNOWN_GEOMETRY contains forget hint', () => {
    const registry = createRegistry();
    const m = makeValidManifest();
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'UNKNOWN_GEOMETRY');
      expect(e).toBeDefined();
      expect(e!.message.toLowerCase()).toContain('forget');
    }
  });
});

// ====== Test 34: Non-empty registry lists available without hint ======
describe('Test 34: non-empty registry without hint', () => {
  it('lists available geometries, no forget hint', () => {
    const registry = createRegistry();
    registry.registerGeometry({ name: 'stage', slots: {}, compatibleCameras: [], defaultCamera: '' });
    registry.registerGeometry({ name: 'tunnel', slots: {}, compatibleCameras: [], defaultCamera: '' });
    registry.registerCamera({ name: 'cam', compatibleGeometries: [], supportsFovAnimation: false });
    const m = makeValidManifest();
    (m.scenes as any[])[0].geometry = 'canyon';
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'UNKNOWN_GEOMETRY');
      expect(e).toBeDefined();
      expect(e!.message).toContain('stage');
      expect(e!.message).toContain('tunnel');
      expect(e!.message.toLowerCase()).not.toContain('forget');
    }
  });
});

// ====== Test 35: Path values use original array index ======
describe('Test 35: path uses original array index', () => {
  it('error path references original index, not sorted', () => {
    const registry = createRegistry();
    registry.registerGeometry({ name: 'tunnel', slots: {}, compatibleCameras: ['cam'], defaultCamera: 'cam' });
    registry.registerCamera({ name: 'cam', compatibleGeometries: ['tunnel'], supportsFovAnimation: false });
    const m = makeValidManifest({
      scenes: [
        { id: 'c', duration: 5, start_time: 10, geometry: 'nonexistent', camera: 'cam', planes: {} },
        { id: 'a', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'cam', planes: {} },
        { id: 'b', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'cam', planes: {} },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'UNKNOWN_GEOMETRY');
      expect(e).toBeDefined();
      expect(e!.path).toBe('scenes[0].geometry');
    }
  });
});

// ====== Test 36: Skip-on-unknown geometry ======
describe('Test 36: skip-on-unknown geometry', () => {
  it('no slot or compatibility errors for unknown geometry', () => {
    const registry = createRegistry();
    registry.registerGeometry({
      name: 'stage', slots: { backdrop: { required: true, description: '' } },
      compatibleCameras: ['static'], defaultCamera: 'static',
    });
    registry.registerCamera({ name: 'static', compatibleGeometries: ['stage'], supportsFovAnimation: false });
    const m = makeValidManifest();
    (m.scenes as any[])[0].geometry = 'nonexistent';
    (m.scenes as any[])[0].camera = 'static';
    (m.scenes as any[])[0].planes = { random_key: { src: 'x.png' } };
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'UNKNOWN_GEOMETRY')).toBeDefined();
      expect(errors.find(e => e.code === 'MISSING_REQUIRED_SLOT')).toBeUndefined();
      expect(errors.find(e => e.code === 'UNKNOWN_SLOT')).toBeUndefined();
      expect(errors.find(e => e.code === 'INCOMPATIBLE_CAMERA')).toBeUndefined();
    }
  });
});

// ====== Test 37: Skip-on-unknown camera ======
describe('Test 37: skip-on-unknown camera', () => {
  it('no FOV warning for unknown camera', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest();
    (m.scenes as any[])[0].camera = 'nonexistent_cam';
    (m.scenes as any[])[0].camera_params = { fov_start: 50, fov_end: 35 };
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'UNKNOWN_CAMERA')).toBeDefined();
      expect(errors.find(e => e.code === 'FOV_WITHOUT_SUPPORT')).toBeUndefined();
    }
  });
});

// ====== Test 38: Multiple errors per scene ======
describe('Test 38: multiple errors per scene', () => {
  it('unknown geometry + unknown camera + duplicate ID all reported', () => {
    const registry = createRegistry();
    const m = makeValidManifest({
      scenes: [
        { id: 'dupe', duration: 5, start_time: 0, geometry: 'bad_geo', camera: 'bad_cam', planes: {} },
        { id: 'dupe', duration: 5, start_time: 5, geometry: 'bad_geo2', camera: 'bad_cam2', planes: {} },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.filter(e => e.code === 'DUPLICATE_SCENE_ID').length).toBe(1);
      expect(errors.filter(e => e.code === 'UNKNOWN_GEOMETRY').length).toBe(2);
      expect(errors.filter(e => e.code === 'UNKNOWN_CAMERA').length).toBe(2);
      expect(errors.length).toBeGreaterThanOrEqual(5);
    }
  });
});

// ====== Test 39: Identical start_time overlap ======
describe('Test 39: identical start_time overlap', () => {
  it('produces SCENE_OVERLAP', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's2', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const overlap = errors.find(e => e.code === 'SCENE_OVERLAP');
      expect(overlap).toBeDefined();
      expect(overlap!.message).toContain('5');
    }
  });
});

// ====== Test 40: Single scene crossfade both sides ======
describe('Test 40: single scene crossfade both sides', () => {
  it('produces 2 CROSSFADE_NO_ADJACENT errors', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [{
        id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes,
        transition_in: { type: 'crossfade', duration: 1.0 },
        transition_out: { type: 'crossfade', duration: 1.0 },
      }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const crossfade = errors.filter(e => e.code === 'CROSSFADE_NO_ADJACENT');
      expect(crossfade.length).toBe(2);
    }
  });
});

// ====== Test 41: Empty planes with all optional slots ======
describe('Test 41: empty planes with optional-only geometry', () => {
  it('no errors', () => {
    const registry = createRegistry();
    registry.registerGeometry({
      name: 'close_up',
      slots: { bg: { required: false, description: 'bg' }, subj: { required: false, description: 'subj' } },
      compatibleCameras: ['cam'], defaultCamera: 'cam',
    });
    registry.registerCamera({ name: 'cam', compatibleGeometries: ['close_up'], supportsFovAnimation: false });
    const m = makeValidManifest({
      scenes: [{ id: 's1', duration: 5, start_time: 0, geometry: 'close_up', camera: 'cam', planes: {} }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.filter(e => e.code === 'MISSING_REQUIRED_SLOT').length).toBe(0);
      expect(errors.filter(e => e.code === 'UNKNOWN_SLOT').length).toBe(0);
    }
  });
});

// ====== Test 42: Overlap floating-point tolerance ======
describe('Test 42: overlap floating-point tolerance', () => {
  it('overlap equal to transition duration is valid', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_out: { type: 'crossfade', duration: 0.5 } },
        { id: 's_b', duration: 5, start_time: 9.5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_in: { type: 'crossfade', duration: 0.5 } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'SCENE_OVERLAP')).toBeUndefined();
    }
  });
});

// ====== Test 43: loadManifest Phase 1 failure ======
describe('Test 43: loadManifest Phase 1 failure', () => {
  it('returns structural errors only, no semantic', () => {
    const registry = setupTunnelRegistry();
    const r = loadManifest({}, registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      for (const e of r.errors) {
        expect(e.code).toBe('SCHEMA_VALIDATION');
      }
      expect(r.errors.find(e => e.code === 'UNKNOWN_GEOMETRY')).toBeUndefined();
    }
  });
});

// ====== Test 44: loadManifest Phase 2 failure ======
describe('Test 44: loadManifest Phase 2 failure', () => {
  it('returns semantic errors', () => {
    const registry = createRegistry();
    const m = makeValidManifest();
    const r = loadManifest(m, registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.find(e => e.code === 'UNKNOWN_GEOMETRY')).toBeDefined();
    }
  });
});

// ====== Test 45: loadManifest Phase 2 warnings only ======
describe('Test 45: loadManifest warnings only', () => {
  it('returns success:true with warnings', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      composition: { width: 1920, height: 1080, fps: 30, audio: { src: './a.mp3', duration: 20 } },
    });
    const r = loadManifest(m, registry);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.warnings.length).toBeGreaterThan(0);
      expect(r.warnings.find(w => w.code === 'AUDIO_DURATION_MISMATCH')).toBeDefined();
    }
  });
});

// ====== Test 46: Errors + warnings distinguishable ======
describe('Test 46: errors + warnings in errors array', () => {
  it('both appear, distinguishable by severity', () => {
    const registry = createRegistry();
    // Unknown geometry = error; out of order = warning
    const planes = {};
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 5, geometry: 'bad', camera: 'c', planes },
        { id: 's2', duration: 5, start_time: 0, geometry: 'bad2', camera: 'c', planes },
      ],
    });
    const r = loadManifest(m, registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      const errs = r.errors.filter(e => e.severity === 'error');
      const warns = r.errors.filter(e => e.severity === 'warning');
      expect(errs.length).toBeGreaterThan(0);
      expect(warns.length).toBeGreaterThan(0);
    }
  });
});

// ====== Test 47: success:true only when zero errors ======
describe('Test 47: success:true with zero errors', () => {
  it('valid manifest returns success:true with manifest', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest();
    const r = loadManifest(m, registry);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest).toBeDefined();
      expect(r.manifest.version).toBe('3.0');
      expect(r.warnings.filter(w => w.severity === 'error').length).toBe(0);
    }
  });
});

// ====== Test 48: FILE_NOT_FOUND ======
describe('Test 48: loadManifestFromFile FILE_NOT_FOUND', () => {
  it('returns FILE_NOT_FOUND for nonexistent path', async () => {
    const registry = createRegistry();
    const r = await loadManifestFromFile('/tmp/nonexistent-manifest-xyz.json', registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.length).toBe(1);
      expect(r.errors[0].code).toBe('FILE_NOT_FOUND');
      expect(r.errors[0].message).toContain('nonexistent-manifest-xyz');
      expect(r.errors[0].path).toBe('');
    }
  });
});

// ====== Test 49: INVALID_JSON ======
describe('Test 49: loadManifestFromFile INVALID_JSON', () => {
  it('returns INVALID_JSON with parse error details', async () => {
    const tmpDir = process.env.TMPDIR || '/private/tmp/claude';
    const tmpFile = path.join(tmpDir, 'test-invalid-json.json');
    fs.writeFileSync(tmpFile, '{invalid json content');
    try {
      const registry = createRegistry();
      const r = await loadManifestFromFile(tmpFile, registry);
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.errors[0].code).toBe('INVALID_JSON');
        expect(r.errors[0].message.length).toBeGreaterThan(20); // contains parse error details
        expect(r.errors[0].path).toBe('');
      }
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});

// ====== Test 50: loadManifestFromFile valid JSON ======
describe('Test 50: loadManifestFromFile valid fixture', () => {
  it('passes through loadManifest', async () => {
    const registry = setupFullRegistry();
    const r = await loadManifestFromFile('test/fixtures/valid-manifest.json', registry);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.version).toBe('3.0');
      expect(r.manifest.scenes.length).toBe(2);
    }
  });
});

// ====== Test 51: loadManifestFromFile never throws ======
describe('Test 51: loadManifestFromFile never throws', () => {
  it('resolves without rejection', async () => {
    const registry = createRegistry();
    const r = await loadManifestFromFile('/tmp/nonexistent.json', registry);
    expect(r.success).toBe(false);
  });
});

// ====== Test 52: FILE_READ_ERROR for non-ENOENT ======
describe('Test 52: FILE_READ_ERROR for directory path', () => {
  it('returns FILE_READ_ERROR, not FILE_NOT_FOUND', async () => {
    const registry = createRegistry();
    const r = await loadManifestFromFile('src/', registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors[0].code).toBe('FILE_READ_ERROR');
      expect(r.errors[0].path).toBe('');
    }
  });
});

// ====== Test 53: Empty file ======
describe('Test 53: empty file', () => {
  it('returns INVALID_JSON', async () => {
    const tmpDir = process.env.TMPDIR || '/private/tmp/claude';
    const tmpFile = path.join(tmpDir, 'test-empty.json');
    fs.writeFileSync(tmpFile, '');
    try {
      const registry = createRegistry();
      const r = await loadManifestFromFile(tmpFile, registry);
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.errors[0].code).toBe('INVALID_JSON');
      }
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});

// ====== Test 54: File containing 'null' ======
describe('Test 54: file containing null', () => {
  it('valid JSON but fails Zod (SCHEMA_VALIDATION)', async () => {
    const tmpDir = process.env.TMPDIR || '/private/tmp/claude';
    const tmpFile = path.join(tmpDir, 'test-null.json');
    fs.writeFileSync(tmpFile, 'null');
    try {
      const registry = createRegistry();
      const r = await loadManifestFromFile(tmpFile, registry);
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.errors[0].code).toBe('SCHEMA_VALIDATION');
      }
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});

// ====== Test 55: File containing JSON array ======
describe('Test 55: file containing JSON array', () => {
  it('valid JSON but fails Zod', async () => {
    const tmpDir = process.env.TMPDIR || '/private/tmp/claude';
    const tmpFile = path.join(tmpDir, 'test-array.json');
    fs.writeFileSync(tmpFile, '[1, 2, 3]');
    try {
      const registry = createRegistry();
      const r = await loadManifestFromFile(tmpFile, registry);
      expect(r.success).toBe(false);
      if (!r.success) {
        expect(r.errors.some(e => e.code === 'SCHEMA_VALIDATION')).toBe(true);
      }
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});

// ====== Test 56: Directory path returns FILE_READ_ERROR ======
describe('Test 56: directory path', () => {
  it('returns FILE_READ_ERROR', async () => {
    const registry = createRegistry();
    const r = await loadManifestFromFile('src/', registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors[0].code).toBe('FILE_READ_ERROR');
    }
  });
});

// ====== Tests 57-60: computeTotalDuration ======
describe('Test 57: computeTotalDuration sequential', () => {
  it('returns correct total', () => {
    const m = { scenes: [{ start_time: 0, duration: 5 }, { start_time: 5, duration: 10 }, { start_time: 15, duration: 3 }] } as Manifest;
    expect(computeTotalDuration(m)).toBe(18);
  });
});

describe('Test 58: computeTotalDuration overlapping', () => {
  it('returns max(start+duration)', () => {
    const m = { scenes: [{ start_time: 0, duration: 10 }, { start_time: 8, duration: 10 }] } as Manifest;
    expect(computeTotalDuration(m)).toBe(18);
  });
});

describe('Test 59: computeTotalDuration single scene', () => {
  it('returns start_time + duration', () => {
    const m = { scenes: [{ start_time: 5, duration: 10 }] } as Manifest;
    expect(computeTotalDuration(m)).toBe(15);
  });
});

describe('Test 60: computeTotalDuration non-sequential order', () => {
  it('returns correct max regardless of order', () => {
    const m = { scenes: [{ start_time: 20, duration: 5 }, { start_time: 0, duration: 8 }, { start_time: 10, duration: 3 }] } as Manifest;
    expect(computeTotalDuration(m)).toBe(25);
  });
});

// ====== Tests 61-71: Edge cases for parseManifest ======
describe('Test 61: scene id with spaces rejected', () => {
  it('fails validation', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].id = 'scene 001';
    expect(parseManifest(m).success).toBe(false);
  });
});

describe('Test 62: scene id with hyphen rejected', () => {
  it('fails validation', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].id = 'scene-001';
    expect(parseManifest(m).success).toBe(false);
  });
});

describe('Test 63: empty scenes array rejected', () => {
  it('fails validation', () => {
    const m = makeValidManifest({ scenes: [] });
    const r = parseManifest(m);
    expect(r.success).toBe(false);
  });
});

describe('Test 64: version 2.0 rejected', () => {
  it('only 3.0 accepted', () => {
    const m = makeValidManifest({ version: '2.0' });
    const r = parseManifest(m);
    expect(r.success).toBe(false);
  });
});

describe('Test 65: PlaneRefSchema rejects unknown keys', () => {
  it('error message contains typo key', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].planes.floor = { src: 'x.png', opactiy: 0.5 };
    const r = parseManifest(m);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.some(e => e.message.includes('opactiy'))).toBe(true);
    }
  });
});

describe('Test 66: duration 0 rejected, 0.001 accepted', () => {
  it('boundary values', () => {
    const m1 = makeValidManifest();
    (m1.scenes as any[])[0].duration = 0;
    expect(parseManifest(m1).success).toBe(false);

    const m2 = makeValidManifest();
    (m2.scenes as any[])[0].duration = 0.001;
    expect(parseManifest(m2).success).toBe(true);
  });
});

describe('Test 67: start_time -1 rejected, 0 accepted', () => {
  it('boundary values', () => {
    const m1 = makeValidManifest();
    (m1.scenes as any[])[0].start_time = -1;
    expect(parseManifest(m1).success).toBe(false);

    const m2 = makeValidManifest();
    (m2.scenes as any[])[0].start_time = 0;
    expect(parseManifest(m2).success).toBe(true);
  });
});

describe('Test 68: fov_start bounds', () => {
  it('9 rejected, 10 accepted, 121 rejected', () => {
    const base = () => {
      const m = makeValidManifest();
      (m.scenes as any[])[0].camera_params = { fov_start: 10 };
      return m;
    };
    const m1 = base();
    (m1.scenes as any[])[0].camera_params.fov_start = 9;
    expect(parseManifest(m1).success).toBe(false);

    const m2 = base();
    (m2.scenes as any[])[0].camera_params.fov_start = 10;
    expect(parseManifest(m2).success).toBe(true);

    const m3 = base();
    (m3.scenes as any[])[0].camera_params.fov_start = 121;
    expect(parseManifest(m3).success).toBe(false);
  });
});

describe('Test 69: transition crossfade/dip_to_black with duration 0', () => {
  it('crossfade dur 0 rejected, dip_to_black dur 0 rejected, cut dur 1 accepted', () => {
    const m1 = makeValidManifest();
    (m1.scenes as any[])[0].transition_in = { type: 'crossfade', duration: 0 };
    expect(parseManifest(m1).success).toBe(false);

    const m2 = makeValidManifest();
    (m2.scenes as any[])[0].transition_in = { type: 'dip_to_black', duration: 0 };
    expect(parseManifest(m2).success).toBe(false);

    const m3 = makeValidManifest();
    (m3.scenes as any[])[0].transition_in = { type: 'cut', duration: 1.0 };
    expect(parseManifest(m3).success).toBe(true);
  });
});

describe('Test 70: fps must be integer', () => {
  it('23.976 rejected', () => {
    const m = makeValidManifest({ composition: { width: 1920, height: 1080, fps: 23.976 } });
    expect(parseManifest(m).success).toBe(false);
  });
});

describe('Test 71: width/height must be positive integers', () => {
  it('0, negative, fractional rejected', () => {
    expect(parseManifest(makeValidManifest({ composition: { width: 0, height: 1080, fps: 30 } })).success).toBe(false);
    expect(parseManifest(makeValidManifest({ composition: { width: 1920, height: -1, fps: 30 } })).success).toBe(false);
    expect(parseManifest(makeValidManifest({ composition: { width: 1920.5, height: 1080, fps: 30 } })).success).toBe(false);
  });
});

// ====== Test 72: No audio duration mismatch when no duration ======
describe('Test 72: no warning when audio.duration not provided', () => {
  it('skips check', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      composition: { width: 1920, height: 1080, fps: 30, audio: { src: './audio.mp3' } },
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'AUDIO_DURATION_MISMATCH')).toBeUndefined();
    }
  });
});

// ====== Test 73: No FOV warning when camera supports it ======
describe('Test 73: no FOV warning when supported', () => {
  it('no warning', () => {
    const registry = createRegistry();
    registry.registerGeometry({
      name: 'tunnel', slots: { floor: { required: true, description: '' } },
      compatibleCameras: ['fov_cam'], defaultCamera: 'fov_cam',
    });
    registry.registerCamera({ name: 'fov_cam', compatibleGeometries: ['tunnel'], supportsFovAnimation: true });
    const m = makeValidManifest({
      scenes: [{
        id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'fov_cam',
        camera_params: { fov_start: 60, fov_end: 40 },
        planes: { floor: { src: 'f.png' } },
      }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'FOV_WITHOUT_SUPPORT')).toBeUndefined();
    }
  });
});

// ====== Test 74: dip_to_black allowed on first/last ======
describe('Test 74: dip_to_black on first/last is allowed', () => {
  it('no CROSSFADE_NO_ADJACENT errors', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [{
        id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes,
        transition_in: { type: 'dip_to_black', duration: 1.0 },
        transition_out: { type: 'dip_to_black', duration: 1.0 },
      }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'CROSSFADE_NO_ADJACENT')).toBeUndefined();
    }
  });
});

// ====== Tests 75-79: Error message templates ======
describe('Test 75: UNKNOWN_GEOMETRY message template', () => {
  it('includes scene id, geometry name, and available list', () => {
    const registry = createRegistry();
    registry.registerGeometry({ name: 'stage', slots: {}, compatibleCameras: [], defaultCamera: '' });
    registry.registerCamera({ name: 'cam', compatibleGeometries: [], supportsFovAnimation: false });
    const m = makeValidManifest({
      scenes: [{ id: 'scene_abc', duration: 5, start_time: 0, geometry: 'canyon', camera: 'cam', planes: {} }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'UNKNOWN_GEOMETRY');
      expect(e).toBeDefined();
      expect(e!.message).toContain('scene_abc');
      expect(e!.message).toContain('canyon');
      expect(e!.message).toContain('stage');
    }
  });
});

describe('Test 76: MISSING_REQUIRED_SLOT message template', () => {
  it('includes scene id, slot name, and geometry', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest({
      scenes: [{
        id: 'scene_xyz', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward',
        planes: { left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } },
      }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'MISSING_REQUIRED_SLOT');
      expect(e).toBeDefined();
      expect(e!.message).toContain('floor');
      expect(e!.message).toContain('tunnel');
      expect(e!.message).toContain('scene_xyz');
    }
  });
});

describe('Test 77: DUPLICATE_SCENE_ID message template', () => {
  it('includes index and id', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 'dup_scene', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 'dup_scene', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'DUPLICATE_SCENE_ID');
      expect(e).toBeDefined();
      expect(e!.message).toContain('dup_scene');
      expect(e!.path).toContain('scenes[1]');
    }
  });
});

describe('Test 78: SCENE_GAP message template', () => {
  it('includes gap duration and time range', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's_b', duration: 5, start_time: 8, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'SCENE_GAP');
      expect(e).toBeDefined();
      expect(e!.message).toContain('3');
      expect(e!.message).toContain('5');
      expect(e!.message).toContain('8');
    }
  });
});

describe('Test 79: CROSSFADE_NO_ADJACENT message template', () => {
  it('identifies direction and position', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [{
        id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes,
        transition_in: { type: 'crossfade', duration: 1.0 },
      }],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const e = errors.find(e => e.code === 'CROSSFADE_NO_ADJACENT');
      expect(e).toBeDefined();
      expect(e!.message).toContain('first');
    }
  });
});

// ====== Test 80: Integration test ======
describe('Test 80: Integration loadManifestFromFile', () => {
  it('loads valid-manifest.json with registered geometries/cameras', async () => {
    const registry = setupFullRegistry();
    const r = await loadManifestFromFile('test/fixtures/valid-manifest.json', registry);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.version).toBe('3.0');
      expect(r.manifest.composition.width).toBe(1920);
      expect(r.manifest.scenes.length).toBe(2);
      expect(r.manifest.scenes[0].id).toBe('scene_001');
      expect(r.manifest.scenes[0].geometry).toBe('tunnel');
      expect(r.manifest.scenes[1].geometry).toBe('stage');
    }
  });
});

// ====== Test 81: Type imports compile ======
describe('Test 81: schema types importable', () => {
  it('module compiles', () => {
    // If this test file compiles and runs, the imports work
    expect(typeof parseManifest).toBe('function');
    expect(typeof createRegistry).toBe('function');
  });
});

// ====== Test 82: ManifestError field validation ======
describe('Test 82: ManifestError fields', () => {
  it('structural errors have correct fields', () => {
    const r = parseManifest({});
    expect(r.success).toBe(false);
    if (!r.success) {
      for (const e of r.errors) {
        expect(e.code.length).toBeGreaterThan(0);
        expect(e.message.length).toBeGreaterThan(0);
        expect(['error', 'warning']).toContain(e.severity);
      }
    }
  });
  it('FILE_NOT_FOUND has path empty string', async () => {
    const registry = createRegistry();
    const r = await loadManifestFromFile('/tmp/nonexistent-xyz.json', registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors[0].path).toBe('');
    }
  });
});

// ====== Test 83: Per-scene failure doesnt prevent cross-scene checks ======
describe('Test 83: per-scene failures dont block cross-scene checks', () => {
  it('all check types present', () => {
    const registry = createRegistry();
    const planes = {};
    const m = makeValidManifest({
      scenes: [
        { id: 'dupe', duration: 5, start_time: 10, geometry: 'bad1', camera: 'c', planes },
        { id: 'dupe', duration: 5, start_time: 0, geometry: 'bad2', camera: 'c', planes },
        { id: 'dupe', duration: 5, start_time: 5, geometry: 'bad3', camera: 'c', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.some(e => e.code === 'UNKNOWN_GEOMETRY')).toBe(true);
      expect(errors.some(e => e.code === 'DUPLICATE_SCENE_ID')).toBe(true);
      expect(errors.some(e => e.code === 'SCENE_ORDER_MISMATCH')).toBe(true);
    }
  });
});

// ====== Test 84: Passthrough at top level ======
describe('Test 84: ManifestSchema passthrough', () => {
  it('extra top-level fields preserved', () => {
    const m = makeValidManifest({ custom_field: 'test' });
    const r = parseManifest(m);
    expect(r.success).toBe(true);
    if (r.success) {
      expect((r.manifest as any).custom_field).toBe('test');
    }
  });
});

// ====== Test 85: dip_to_black overlap valid ======
describe('Test 85: dip_to_black overlap valid', () => {
  it('no SCENE_OVERLAP with dip_to_black transitions', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's_a', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_out: { type: 'dip_to_black', duration: 1.0 } },
        { id: 's_b', duration: 8, start_time: 9.2, geometry: 'tunnel', camera: 'tunnel_push_forward', planes, transition_in: { type: 'dip_to_black', duration: 1.0 } },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'SCENE_OVERLAP')).toBeUndefined();
    }
  });
});

// ====== Test 86: No SCENE_ORDER_MISMATCH when in order ======
describe('Test 86: no mismatch when already ordered', () => {
  it('no warning', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's2', duration: 5, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's3', duration: 5, start_time: 10, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'SCENE_ORDER_MISMATCH')).toBeUndefined();
    }
  });
});

// ====== Test 87: Equal start_time no mismatch ======
describe('Test 87: equal start_time no order mismatch', () => {
  it('no warning', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's2', duration: 5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'SCENE_ORDER_MISMATCH')).toBeUndefined();
    }
  });
});

// ====== Test 88: SCENE_OVERLAP path uses original indices ======
describe('Test 88: SCENE_OVERLAP path uses original indices', () => {
  it('references original array index', () => {
    const registry = setupTunnelRegistry();
    const planes = { floor: { src: 'f.png' }, left_wall: { src: 'l.png' }, right_wall: { src: 'r.png' }, end_wall: { src: 'e.png' } };
    // index 0 has start_time 5, index 1 has start_time 0
    // sorted: [1, 0]. Consecutive pair: scene at index 1 (start 0, dur 10) and scene at index 0 (start 5)
    const m = makeValidManifest({
      scenes: [
        { id: 's_late', duration: 10, start_time: 5, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
        { id: 's_early', duration: 10, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes },
      ],
    });
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      const overlap = errors.find(e => e.code === 'SCENE_OVERLAP');
      expect(overlap).toBeDefined();
      // The sorted order is [1, 0]. The first in the pair is index 1 (s_early).
      expect(overlap!.path).toContain('scenes[1]');
    }
  });
});

// ====== Test 89: metadata optional with arbitrary values ======
describe('Test 89: metadata field', () => {
  it('accepts arbitrary key-value pairs', () => {
    const m = makeValidManifest({ metadata: { job_id: '123', topic: 'space', nested: { a: 1 } } });
    const r = parseManifest(m);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.metadata).toBeDefined();
      expect(r.manifest.metadata!.job_id).toBe('123');
    }
  });
});

// ====== Test 90: audio is optional ======
describe('Test 90: audio optional', () => {
  it('no audio field accepted', () => {
    const m = makeValidManifest();
    const r = parseManifest(m);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.composition.audio).toBeUndefined();
    }
  });
});

// ====== Test 91: camera_params optional ======
describe('Test 91: camera_params optional', () => {
  it('no camera_params accepted', () => {
    const m = makeValidManifest();
    const r = parseManifest(m);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.scenes[0].camera_params).toBeUndefined();
    }
  });
});

// ====== Test 92: transitions optional ======
describe('Test 92: transitions optional', () => {
  it('no transition_in/out accepted', () => {
    const m = makeValidManifest();
    const r = parseManifest(m);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.scenes[0].transition_in).toBeUndefined();
      expect(r.manifest.scenes[0].transition_out).toBeUndefined();
    }
  });
});

// ====== Test 93: position/rotation overrides ======
describe('Test 93: position/rotation overrides', () => {
  it('accepts any finite number triples', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].planes.floor = {
      src: 'f.png',
      position_override: [100, -200, 0.5],
      rotation_override: [3.14, -1.57, 0],
    };
    const r = parseManifest(m);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.manifest.scenes[0].planes.floor.position_override).toEqual([100, -200, 0.5]);
      expect(r.manifest.scenes[0].planes.floor.rotation_override).toEqual([3.14, -1.57, 0]);
    }
  });
});

// ====== Test 94: FOV_WITHOUT_SUPPORT only fires with fov fields ======
describe('Test 94: FOV warning only when fov fields set', () => {
  it('no warning with only speed param', () => {
    const registry = setupTunnelRegistry();
    const m = makeValidManifest();
    (m.scenes as any[])[0].camera_params = { speed: 2.0 };
    const pr = parseManifest(m);
    expect(pr.success).toBe(true);
    if (pr.success) {
      const errors = validateManifestSemantics(pr.manifest, registry);
      expect(errors.find(e => e.code === 'FOV_WITHOUT_SUPPORT')).toBeUndefined();
    }
  });
});

// ====== Test 95: TransitionSchema rejects 'wipe' ======
describe('Test 95: transition type wipe rejected', () => {
  it('fails validation', () => {
    const m = makeValidManifest();
    (m.scenes as any[])[0].transition_in = { type: 'wipe', duration: 1.0 };
    expect(parseManifest(m).success).toBe(false);
  });
});

// ====== Test 96: Comprehensive multi-issue ======
describe('Test 96: comprehensive multi-issue', () => {
  it('all errors present simultaneously', () => {
    const registry = createRegistry();
    registry.registerGeometry({
      name: 'stage', slots: { backdrop: { required: true, description: '' }, floor: { required: true, description: '' } },
      compatibleCameras: ['slow_push'], defaultCamera: 'slow_push',
    });
    registry.registerCamera({ name: 'slow_push', compatibleGeometries: ['stage'], supportsFovAnimation: false });
    // Scene 1: unknown geometry
    // Scene 2: unknown camera
    // Scene 3: missing required slot + duplicate id with scene 4
    // Scene 4: duplicate id
    const m = makeValidManifest({
      scenes: [
        { id: 's1', duration: 5, start_time: 0, geometry: 'nonexistent', camera: 'slow_push', planes: {} },
        { id: 's2', duration: 5, start_time: 5, geometry: 'stage', camera: 'bad_cam', planes: { backdrop: { src: 'a.png' }, floor: { src: 'b.png' } } },
        { id: 'dup', duration: 5, start_time: 10, geometry: 'stage', camera: 'slow_push', planes: { backdrop: { src: 'a.png' } } },
        { id: 'dup', duration: 5, start_time: 15, geometry: 'stage', camera: 'slow_push', planes: { backdrop: { src: 'a.png' }, floor: { src: 'b.png' } } },
      ],
    });
    const r = loadManifest(m, registry);
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.errors.some(e => e.code === 'UNKNOWN_GEOMETRY')).toBe(true);
      expect(r.errors.some(e => e.code === 'UNKNOWN_CAMERA')).toBe(true);
      expect(r.errors.some(e => e.code === 'MISSING_REQUIRED_SLOT')).toBe(true);
      expect(r.errors.some(e => e.code === 'DUPLICATE_SCENE_ID')).toBe(true);
    }
  });
});

// ====== Test 97: File placement ======
describe('Test 97: file placement', () => {
  it('loader.ts exists at correct path', () => {
    expect(fs.existsSync('src/manifest/loader.ts')).toBe(true);
  });
});

// ====== Test 98: Test fixtures exist ======
describe('Test 98: test fixtures', () => {
  it('valid-manifest.json exists', () => {
    expect(fs.existsSync('test/fixtures/valid-manifest.json')).toBe(true);
  });
  it('invalid directory with broken manifests', () => {
    expect(fs.existsSync('test/fixtures/invalid')).toBe(true);
    expect(fs.existsSync('test/fixtures/invalid/missing-fields.json')).toBe(true);
    expect(fs.existsSync('test/fixtures/invalid/wrong-types.json')).toBe(true);
    expect(fs.existsSync('test/fixtures/invalid/duplicate-ids.json')).toBe(true);
    expect(fs.existsSync('test/fixtures/invalid/overlapping-scenes.json')).toBe(true);
    expect(fs.existsSync('test/fixtures/invalid/invalid.json')).toBe(true);
  });
});

// ====== Test 99: Sync/async functions ======
describe('Test 99: sync vs async', () => {
  it('parseManifest is sync', () => {
    const r = parseManifest({});
    expect(r).toBeDefined(); // not a promise
    expect(typeof (r as any).then).toBe('undefined');
  });
  it('computeTotalDuration is sync', () => {
    const m = { scenes: [{ start_time: 0, duration: 5 }] } as Manifest;
    const r = computeTotalDuration(m);
    expect(typeof r).toBe('number');
  });
  it('loadManifest is sync', () => {
    const r = loadManifest({}, createRegistry());
    expect(typeof (r as any).then).toBe('undefined');
  });
  it('loadManifestFromFile returns a Promise', () => {
    const r = loadManifestFromFile('/tmp/x.json', createRegistry());
    expect(typeof r.then).toBe('function');
  });
});

// ====== Test 100: audio volume bounds ======
describe('Test 100: audio volume bounds', () => {
  it('2.5 rejected, -0.1 rejected, 2.0 accepted', () => {
    expect(parseManifest(makeValidManifest({ composition: { width: 1920, height: 1080, fps: 30, audio: { src: 'a.mp3', volume: 2.5 } } })).success).toBe(false);
    expect(parseManifest(makeValidManifest({ composition: { width: 1920, height: 1080, fps: 30, audio: { src: 'a.mp3', volume: -0.1 } } })).success).toBe(false);
    expect(parseManifest(makeValidManifest({ composition: { width: 1920, height: 1080, fps: 30, audio: { src: 'a.mp3', volume: 2.0 } } })).success).toBe(true);
  });
});

// ====== Test 101: opacity bounds ======
describe('Test 101: opacity bounds', () => {
  it('1.5 rejected, -0.1 rejected, 0 and 1 accepted', () => {
    const withOpacity = (op: number) => {
      const m = makeValidManifest();
      (m.scenes as any[])[0].planes.floor = { src: 'f.png', opacity: op };
      return m;
    };
    expect(parseManifest(withOpacity(1.5)).success).toBe(false);
    expect(parseManifest(withOpacity(-0.1)).success).toBe(false);
    expect(parseManifest(withOpacity(0)).success).toBe(true);
    expect(parseManifest(withOpacity(1)).success).toBe(true);
  });
});

// ====== Test 102: scale bounds ======
describe('Test 102: scale bounds', () => {
  it('0 rejected, -1 rejected, 0.001 accepted', () => {
    const withScale = (s: number) => {
      const m = makeValidManifest();
      (m.scenes as any[])[0].planes.floor = { src: 'f.png', scale: s };
      return m;
    };
    expect(parseManifest(withScale(0)).success).toBe(false);
    expect(parseManifest(withScale(-1)).success).toBe(false);
    expect(parseManifest(withScale(0.001)).success).toBe(true);
  });
});

// ====== Test 103: easing enum ======
describe('Test 103: easing enum', () => {
  it('bounce rejected, ease_in_out_cubic accepted', () => {
    const withEasing = (e: string) => {
      const m = makeValidManifest();
      (m.scenes as any[])[0].camera_params = { easing: e };
      return m;
    };
    expect(parseManifest(withEasing('bounce')).success).toBe(false);
    expect(parseManifest(withEasing('ease_in_out_cubic')).success).toBe(true);
  });
});

// ====== Test 104: plane src non-empty ======
describe('Test 104: plane src non-empty string', () => {
  it('empty string and number rejected', () => {
    const m1 = makeValidManifest();
    (m1.scenes as any[])[0].planes.floor = { src: '' };
    expect(parseManifest(m1).success).toBe(false);

    const m2 = makeValidManifest();
    (m2.scenes as any[])[0].planes.floor = { src: 42 };
    expect(parseManifest(m2).success).toBe(false);
  });
});

// ====== Test 105: Comprehensive roundtrip ======
describe('Test 105: valid-manifest.json comprehensive roundtrip', () => {
  it('verifies all parsed fields', async () => {
    const registry = setupFullRegistry();
    const r = await loadManifestFromFile('test/fixtures/valid-manifest.json', registry);
    expect(r.success).toBe(true);
    if (r.success) {
      const m = r.manifest;
      expect(m.composition.width).toBe(1920);
      expect(m.composition.height).toBe(1080);
      expect(m.composition.fps).toBe(30);
      expect(m.composition.audio!.src).toBe('./audio/narration.mp3');
      expect(m.composition.audio!.volume).toBe(1.0);
      expect(m.scenes[0].id).toBe('scene_001');
      expect(m.scenes[0].duration).toBe(8.5);
      expect(m.scenes[0].start_time).toBe(0);
      expect(Object.keys(m.scenes[0].planes)).toEqual(expect.arrayContaining(['floor', 'ceiling', 'left_wall', 'right_wall', 'end_wall']));
      expect(m.scenes[1].id).toBe('scene_002');
      expect(m.scenes[1].geometry).toBe('stage');
      expect(m.scenes[1].transition_in!.type).toBe('crossfade');
      expect(m.scenes[0].planes.floor.opacity).toBe(1.0);
      expect(m.scenes[0].planes.floor.scale).toBe(1.0);
    }
  });
});
