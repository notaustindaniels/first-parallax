import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  Orchestrator,
  OrchestratorError,
  renderFromFile,
} from '../../src/engine/orchestrator.js';
import type { OrchestratorConfig } from '../../src/engine/orchestrator.js';
import { createRegistry } from '../../src/manifest/schema.js';
import type { ManifestRegistry, Manifest } from '../../src/manifest/schema.js';
import type { GeometryRegistry, SceneGeometry, PlaneSlot } from '../../src/scenes/geometries/types.js';
import type { CameraPathRegistry } from '../../src/camera/registry.js';
import type { CameraPathPreset, CameraFrameState } from '../../src/camera/types.js';

// ── Test Helpers ──

function makeSlot(overrides?: Partial<PlaneSlot>): PlaneSlot {
  return {
    position: [0, 0, -10] as readonly [number, number, number],
    rotation: [0, 0, 0] as readonly [number, number, number],
    size: [20, 11.25] as readonly [number, number],
    required: true,
    description: 'test slot',
    ...overrides,
  };
}

function makeGeometry(name: string, slotNames: string[], overrides?: Partial<SceneGeometry>): SceneGeometry {
  var slots: Record<string, PlaneSlot> = {};
  for (var sn of slotNames) {
    slots[sn] = makeSlot();
  }
  return {
    name,
    slots,
    compatible_cameras: ['static'] as readonly string[],
    default_camera: 'static',
    description: 'test geometry',
    ...overrides,
  };
}

function makeStaticCamera(): CameraPathPreset {
  return {
    name: 'static',
    description: 'Static camera',
    evaluate: (_t: number, _params?: any): CameraFrameState => ({
      position: [0, 0, 5] as [number, number, number],
      lookAt: [0, 0, 0] as [number, number, number],
      fov: 50,
    }),
    defaultStartState: { position: [0, 0, 5] as [number, number, number], lookAt: [0, 0, 0] as [number, number, number], fov: 50 },
    defaultEndState: { position: [0, 0, 5] as [number, number, number], lookAt: [0, 0, 0] as [number, number, number], fov: 50 },
    defaultEasing: 'linear',
    compatibleGeometries: ['test_geo', 'stage', 'geo_a', 'geo_b', 'simple_bg', 'tunnel'] as readonly string[],
    oversizeRequirements: {
      maxDisplacementX: 0, maxDisplacementY: 0, maxDisplacementZ: 0,
      fovRange: [50, 50] as readonly [number, number],
      recommendedOversizeFactor: 1.0,
    },
    tags: [] as readonly string[],
  };
}

function makeRegistry(geoName: string, slotNames: string[], cameraName = 'static'): ManifestRegistry {
  var reg = createRegistry();
  var slotDefs: Record<string, { required: boolean; description: string }> = {};
  for (var sn of slotNames) {
    slotDefs[sn] = { required: true, description: 'test' };
  }
  reg.registerGeometry({
    name: geoName,
    slots: slotDefs,
    compatibleCameras: [cameraName],
    defaultCamera: cameraName,
  });
  reg.registerCamera({
    name: cameraName,
    compatibleGeometries: [geoName],
    supportsFovAnimation: false,
  });
  return reg;
}

function makeManifest(scenes: any[], composition?: any): any {
  return {
    version: '3.0',
    composition: {
      width: 320,
      height: 240,
      fps: 10,
      ...composition,
    },
    scenes,
  };
}

function makeScene(id: string, overrides?: any): any {
  return {
    id,
    duration: 0.5,
    start_time: 0,
    geometry: 'test_geo',
    camera: 'static',
    planes: {
      backdrop: { src: '/tmp/claude/test-img.png' },
    },
    ...overrides,
  };
}

var TMPDIR = '/private/tmp/claude';

// ── Tests ──

describe('OBJ-035 Orchestrator', () => {

  describe('Exports (Tests 1-4)', () => {
    it('Test 1: exports Orchestrator, OrchestratorError, renderFromFile', () => {
      expect(typeof Orchestrator).toBe('function');
      expect(Orchestrator.prototype).toBeDefined();
      expect(typeof OrchestratorError).toBe('function');
      expect(new OrchestratorError('RENDER_FAILED', 'x') instanceof Error).toBe(true);
      expect(typeof renderFromFile).toBe('function');
    });

    it('Test 3: OrchestratorError has code, frame, cause, validationErrors', () => {
      var inner = new Error('inner');
      var err = new OrchestratorError('MANIFEST_INVALID', 'test error', {
        frame: 5, cause: inner,
        validationErrors: [{ path: '', code: 'SCHEMA_VALIDATION', message: 'bad', severity: 'error' }],
      });
      expect(err.code).toBe('MANIFEST_INVALID');
      expect(err.frame).toBe(5);
      expect(err.cause instanceof Error).toBe(true);
      expect(err.cause!.message).toBe('inner');
      expect(err.validationErrors).toHaveLength(1);
      expect(err instanceof Error).toBe(true);
      expect(err instanceof OrchestratorError).toBe(true);
      expect(err.message).toBe('test error');
    });

    it('Test 4: defaults frame to -1 when not provided', () => {
      var err = new OrchestratorError('RENDER_FAILED', 'no frame info');
      expect(err.frame).toBe(-1);
      expect(err.cause).toBeUndefined();
      expect(err.validationErrors).toBeUndefined();
    });
  });

  describe('Validation Gate (Tests 5-9)', () => {
    it('Test 5: unknown geometry throws MANIFEST_INVALID', async () => {
      var reg = makeRegistry('stage', ['backdrop']);
      var manifest = makeManifest([makeScene('s1', { geometry: 'nonexistent_type' })]);
      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      await expect(orch.render()).rejects.toThrow(OrchestratorError);
      try { await orch.render(); } catch (e: any) {
        // already used error
      }
      // Create fresh to test
      var orch2 = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch2.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
      }
    });

    it('Test 6: missing required plane slots throws MANIFEST_INVALID', async () => {
      var reg = createRegistry();
      reg.registerGeometry({
        name: 'tunnel',
        slots: {
          floor: { required: true, description: 'f' },
          left_wall: { required: true, description: 'lw' },
          right_wall: { required: true, description: 'rw' },
          end_wall: { required: true, description: 'ew' },
        },
        compatibleCameras: ['tunnel_push_forward'],
        defaultCamera: 'tunnel_push_forward',
      });
      reg.registerCamera({ name: 'tunnel_push_forward', compatibleGeometries: ['tunnel'], supportsFovAnimation: false });

      var manifest = makeManifest([makeScene('s1', {
        geometry: 'tunnel', camera: 'tunnel_push_forward',
        planes: { floor: { src: './f.png' } },
      })]);

      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
      }
    });

    it('Test 7: includes all validation errors, not just the first', async () => {
      var reg = createRegistry();
      reg.registerGeometry({ name: 'stage', slots: { backdrop: { required: true, description: 'bg' } }, compatibleCameras: ['static'], defaultCamera: 'static' });
      reg.registerCamera({ name: 'static', compatibleGeometries: ['stage'], supportsFovAnimation: false });

      var manifest = makeManifest([
        makeScene('s1', { geometry: 'bad_geo', camera: 'static', planes: { backdrop: { src: './x.png' } } }),
        makeScene('s2', { geometry: 'stage', camera: 'bad_cam', start_time: 0.5, planes: { backdrop: { src: './x.png' } } }),
      ]);

      var orch = new Orchestrator({ manifest, registry: reg, geometryRegistry: {}, cameraRegistry: {}, outputPath: TMPDIR + '/out.mp4' });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
        expect(e.validationErrors.length).toBeGreaterThanOrEqual(2);
        var codes = e.validationErrors.map((v: any) => v.code);
        expect(codes).toContain('UNKNOWN_GEOMETRY');
        expect(codes).toContain('UNKNOWN_CAMERA');
      }
    });

    it('Test 9: skipValidation bypasses manifest validation', async () => {
      // A structurally valid-ish manifest that would fail validation but shouldn't trigger MANIFEST_INVALID
      var manifest = {
        version: '3.0',
        composition: { width: 320, height: 240, fps: 10 },
        scenes: [{ id: 's1', duration: 0.5, start_time: 0, geometry: 'test_geo', camera: 'static', planes: { backdrop: { src: '/tmp/claude/test-img.png', opacity: 1, scale: 1 } } }],
      };
      var orch = new Orchestrator({
        manifest, registry: createRegistry(),
        geometryRegistry: { test_geo: makeGeometry('test_geo', ['backdrop']) },
        cameraRegistry: { static: makeStaticCamera() },
        outputPath: TMPDIR + '/out.mp4',
        skipValidation: true,
      });
      try {
        await orch.render();
      } catch (e: any) {
        // It may fail for other reasons (missing image, browser, etc.)
        // but NOT for MANIFEST_INVALID
        expect(e.code).not.toBe('MANIFEST_INVALID');
      }
    });
  });

  describe('Geometry/Camera Resolution (Tests 33-34)', () => {
    it('Test 33: empty geometryRegistry throws GEOMETRY_NOT_FOUND', async () => {
      var reg = makeRegistry('stage', ['backdrop']);
      var manifest = makeManifest([makeScene('s1', { geometry: 'stage', camera: 'static', planes: { backdrop: { src: '/tmp/claude/test-img.png' } } })]);

      var orch = new Orchestrator({ manifest, registry: reg, geometryRegistry: {}, cameraRegistry: { static: makeStaticCamera() }, outputPath: TMPDIR + '/out.mp4' });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('GEOMETRY_NOT_FOUND');
        expect(e.message).toContain('stage');
      }
    });

    it('Test 34: empty cameraRegistry throws CAMERA_NOT_FOUND', async () => {
      var reg = makeRegistry('stage', ['backdrop']);
      var manifest = makeManifest([makeScene('s1', { geometry: 'stage', camera: 'static', planes: { backdrop: { src: '/tmp/claude/test-img.png' } } })]);

      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: { stage: makeGeometry('stage', ['backdrop']) },
        cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('CAMERA_NOT_FOUND');
        expect(e.message).toContain('static');
      }
    });
  });

  describe('Pre-flight Image Check (Tests 17-18)', () => {
    it('Test 17: missing images cause SCENE_SETUP_FAILED before browser launch', async () => {
      var reg = createRegistry();
      reg.registerGeometry({ name: 'g1', slots: { s1: { required: true, description: 'x' } }, compatibleCameras: ['static'], defaultCamera: 'static' });
      reg.registerGeometry({ name: 'g2', slots: { s2: { required: true, description: 'x' } }, compatibleCameras: ['static'], defaultCamera: 'static' });
      reg.registerCamera({ name: 'static', compatibleGeometries: ['g1', 'g2'], supportsFovAnimation: false });

      var manifest = makeManifest([
        makeScene('s1', { geometry: 'g1', planes: { s1: { src: './images/missing1.png' } } }),
        makeScene('s2', { geometry: 'g2', start_time: 0.5, planes: { s2: { src: './images/missing2.png' } } }),
      ]);

      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: { g1: makeGeometry('g1', ['s1']), g2: makeGeometry('g2', ['s2']) },
        cameraRegistry: { static: makeStaticCamera() },
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('SCENE_SETUP_FAILED');
        expect(e.message).toContain('missing1.png');
        expect(e.message).toContain('missing2.png');
      }
    });

    it('Test 18: protocol-prefixed paths skip filesystem check', async () => {
      var reg = makeRegistry('test_geo', ['backdrop']);
      var manifest = makeManifest([makeScene('s1', {
        planes: { backdrop: { src: 'https://example.com/image.png' } },
      })]);

      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: { test_geo: makeGeometry('test_geo', ['backdrop']) },
        cameraRegistry: { static: makeStaticCamera() },
        outputPath: TMPDIR + '/out.mp4',
      });
      // Use AbortController to cancel before browser launch completes
      var abortCtrl = new AbortController();
      try {
        var renderPromise = orch.render({
          onProgress: () => { abortCtrl.abort(); },
          signal: abortCtrl.signal,
        });
        // Race with a short timeout - we expect it to fail on browser launch, not pre-flight
        var timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('TIMEOUT')), 500));
        await Promise.race([renderPromise, timeoutPromise]);
      } catch (e: any) {
        // Should NOT be SCENE_SETUP_FAILED with "Missing image files"
        // It will fail later (browser launch, timeout, etc.) which is fine
        if (e.code === 'SCENE_SETUP_FAILED') {
          expect(e.message).not.toContain('Missing image files');
        }
        // Any other error (BROWSER_LAUNCH_FAILED, timeout, etc.) is acceptable
      }
    });
  });

  describe('Double Render (Test 32)', () => {
    it('Test 32: render() called twice throws RENDER_FAILED', async () => {
      var reg = makeRegistry('test_geo', ['backdrop']);
      var manifest = makeManifest([makeScene('s1')]);

      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: { test_geo: makeGeometry('test_geo', ['backdrop']) },
        cameraRegistry: { static: makeStaticCamera() },
        outputPath: TMPDIR + '/out.mp4',
      });
      // First call - will fail for some reason (missing image etc.)
      try { await orch.render(); } catch { /* expected */ }

      // Second call should throw 'already used'
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('RENDER_FAILED');
        expect(e.message).toContain('already been used');
      }
    });
  });

  describe('Edge Cases (Tests 48-50)', () => {
    it('Test 48: manifest is null throws MANIFEST_INVALID', async () => {
      var orch = new Orchestrator({
        manifest: null, registry: createRegistry(),
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
      }
    });

    it('Test 49: manifest is a number throws MANIFEST_INVALID', async () => {
      var orch = new Orchestrator({
        manifest: 42, registry: createRegistry(),
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
      }
    });

    it('Test 50: manifest is undefined throws MANIFEST_INVALID', async () => {
      var orch = new Orchestrator({
        manifest: undefined, registry: createRegistry(),
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
      }
    });
  });

  describe('Crossfade Validation (Tests 90-91)', () => {
    it('Test 90: first scene with crossfade transition_in catches CROSSFADE_NO_ADJACENT', async () => {
      var reg = makeRegistry('test_geo', ['backdrop']);
      var manifest = makeManifest([makeScene('s1', {
        transition_in: { type: 'crossfade', duration: 0.5 },
      })]);
      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
        var codes = e.validationErrors.map((v: any) => v.code);
        expect(codes).toContain('CROSSFADE_NO_ADJACENT');
      }
    });

    it('Test 91: last scene with crossfade transition_out catches CROSSFADE_NO_ADJACENT', async () => {
      var reg = makeRegistry('test_geo', ['backdrop']);
      var manifest = makeManifest([
        makeScene('s1', { transition_out: { type: 'cut', duration: 0 } }),
        makeScene('s2', { start_time: 0.5, transition_out: { type: 'crossfade', duration: 0.5 } }),
      ]);
      var orch = new Orchestrator({
        manifest, registry: reg,
        geometryRegistry: {}, cameraRegistry: {},
        outputPath: TMPDIR + '/out.mp4',
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('MANIFEST_INVALID');
        var codes = e.validationErrors.map((v: any) => v.code);
        expect(codes).toContain('CROSSFADE_NO_ADJACENT');
      }
    });
  });

  describe('Vocabulary and Dependency Compliance (Tests 99-100)', () => {
    it('Test 99: uses plane not layer in code', async () => {
      var src = await fs.readFile('src/engine/orchestrator.ts', 'utf8');
      // Should NOT have 'layer' in variable names or comments
      // except HUD Layer references from seed
      var lines = src.split('\n');
      for (var line of lines) {
        if (line.includes('layer') || line.includes('Layer')) {
          // Allow HUD Layer reference and HUD layer
          if (line.includes('HUD') || line.includes('// HUD')) continue;
          // Allow "overlay" which contains "layer" as substring? No, "overlay" doesn't contain "layer"
          // This should not match
          expect(line).not.toMatch(/\blayer\b/i);
        }
      }
      // Uses proper vocabulary
      expect(src).toContain('plane');
      expect(src).toContain('geometry');
    });

    it('Test 100: no restricted dependencies imported', async () => {
      var src = await fs.readFile('src/engine/orchestrator.ts', 'utf8');
      expect(src).not.toContain("'remotion'");
      expect(src).not.toContain("'@remotion/");
      expect(src).not.toContain("'creatomate'");
      expect(src).not.toContain("'shotstack'");
    });
  });

  describe('Source Code Analysis (Test 12)', () => {
    it('Test 12: no requestAnimationFrame, uses FrameClock', async () => {
      var src = await fs.readFile('src/engine/orchestrator.ts', 'utf8');
      expect(src).not.toContain('requestAnimationFrame');
      expect(src).toContain('FrameClock');
      expect(src).toContain('clock.frames()');
      // Date.now() should not be used for frame timing
      // performance.now() is OK for wall-clock elapsed measurement
    });
  });

  describe('skipValidation with geometry not in registry (Test 66)', () => {
    it('Test 66: skipValidation true, geometry not in geometryRegistry -> GEOMETRY_NOT_FOUND', async () => {
      var manifest = {
        version: '3.0',
        composition: { width: 320, height: 240, fps: 10 },
        scenes: [{ id: 's1', duration: 0.5, start_time: 0, geometry: 'missing_geo', camera: 'static', planes: { bg: { src: '/tmp/claude/test.png', opacity: 1, scale: 1 } } }],
      };
      var orch = new Orchestrator({
        manifest, registry: createRegistry(),
        geometryRegistry: {},
        cameraRegistry: { static: makeStaticCamera() },
        outputPath: TMPDIR + '/out.mp4',
        skipValidation: true,
      });
      try {
        await orch.render();
        expect.unreachable('should have thrown');
      } catch (e: any) {
        expect(e).toBeInstanceOf(OrchestratorError);
        expect(e.code).toBe('GEOMETRY_NOT_FOUND');
      }
    });
  });
});
