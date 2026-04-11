/**
 * Browser preview mode — localhost server with real-time requestAnimationFrame
 * playback for human operators.
 *
 * OBJ-082: A --preview CLI flag that serves the Three.js page on localhost
 * for interactive preview of camera motions before committing to a full render.
 * The LLM can't use it, but the human operator can. Addresses OQ-05.
 *
 * This module does NOT use Puppeteer, FFmpeg, or frame capture — it serves
 * files for the human's browser, not headless Chromium.
 *
 * @module
 */

import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Manifest } from '../manifest/schema.js';
import type { GeometryRegistry, SceneGeometry, PlaneSlot } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
import type { CameraPathPreset } from '../camera/types.js';
import { initRegistries } from '../registry.js';
import type { RegistryBundle } from '../registry.js';
import { loadManifest } from '../manifest/loader.js';
import { computeTotalDuration } from '../manifest/loader.js';

// ────────────────────────────────────────────
// Configuration Types
// ────────────────────────────────────────────

/**
 * Configuration for creating a preview server.
 */
export interface PreviewConfig {
  /** The validated manifest to preview. */
  manifest: Manifest;
  /** HTTP server port. 0 for auto-assign. Default: 3000. */
  port: number;
  /** Base directory for resolving relative image paths. Default: process.cwd(). */
  assetsDir: string;
  /** Whether to open the preview in the default browser. Default: false. */
  open: boolean;
}

// ────────────────────────────────────────────
// PreviewServer
// ────────────────────────────────────────────

/**
 * A preview server instance for real-time Three.js scene preview.
 */
export interface PreviewServer {
  /** The Express application. */
  app: Express;
  /** The underlying HTTP server (null before listen). */
  httpServer: http.Server;
  /** Start listening. Returns a promise resolving with the actual port. */
  listen(): Promise<number>;
  /** Gracefully shut down the server. Idempotent. */
  close(): Promise<void>;
  /** The port the server is listening on (0 before listen, actual port after). */
  port: number;
}

// ────────────────────────────────────────────
// Scene Setup Config Types (for API)
// ────────────────────────────────────────────

interface SlotSetupData {
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number];
  textureSrc: string;
  transparent: boolean;
  renderOrder: number;
  fogImmune: boolean;
}

interface SceneSetupData {
  sceneId: string;
  geometry: string;
  camera: string;
  camera_params?: Record<string, unknown>;
  duration: number;
  start_time: number;
  transition_in?: Record<string, unknown>;
  transition_out?: Record<string, unknown>;
  slots: Record<string, SlotSetupData>;
  fog?: { color: string; near: number; far: number } | null;
}

interface CameraPresetData {
  name: string;
  description: string;
  startPosition: [number, number, number];
  endPosition: [number, number, number];
  startLookAt: [number, number, number];
  endLookAt: [number, number, number];
  startFov: number;
  endFov: number;
  defaultEasing: string;
  compatibleGeometries: readonly string[];
  tags: readonly string[];
}

interface GeometryData {
  name: string;
  slots: Record<string, {
    position: [number, number, number];
    rotation: [number, number, number];
    size: [number, number];
    required: boolean;
    description: string;
    transparent?: boolean;
    renderOrder?: number;
    fogImmune?: boolean;
  }>;
  compatible_cameras: readonly string[];
  default_camera: string;
  fog?: { color: string; near: number; far: number } | null;
  description?: string;
}

interface TimelineData {
  totalDuration: number;
  fps: number;
  totalFrames: number;
  scenes: Array<{
    id: string;
    start_time: number;
    duration: number;
    geometry: string;
    camera: string;
    transition_in?: Record<string, unknown>;
    transition_out?: Record<string, unknown>;
  }>;
}

// ────────────────────────────────────────────
// Helper: resolve image src for preview
// ────────────────────────────────────────────

function resolveImageSrc(src: string, assetsDir: string): string {
  // data: URIs and http(s) URLs pass through as-is
  if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }
  // Absolute paths get mapped to /abs-assets/ route
  if (path.isAbsolute(src)) {
    return '/abs-assets' + src;
  }
  // Relative paths get mapped to /assets/ route
  // Normalize: remove leading ./ for cleaner URLs
  const normalized = src.replace(/^\.\//, '');
  return '/assets/' + normalized;
}

// ────────────────────────────────────────────
// Helper: build scene setup data
// ────────────────────────────────────────────

function buildSceneSetups(
  manifest: Manifest,
  geometryRegistry: GeometryRegistry,
  assetsDir: string,
): SceneSetupData[] {
  return manifest.scenes.map((scene) => {
    const geometry = geometryRegistry[scene.geometry];
    if (!geometry) {
      return {
        sceneId: scene.id,
        geometry: scene.geometry,
        camera: scene.camera,
        camera_params: scene.camera_params as Record<string, unknown> | undefined,
        duration: scene.duration,
        start_time: scene.start_time,
        transition_in: scene.transition_in as Record<string, unknown> | undefined,
        transition_out: scene.transition_out as Record<string, unknown> | undefined,
        slots: {},
        fog: null,
      };
    }

    const slots: Record<string, SlotSetupData> = {};
    for (const [slotName, planeRef] of Object.entries(scene.planes)) {
      const geoSlot = geometry.slots[slotName];
      if (!geoSlot) continue;

      const pos = planeRef.position_override
        ? planeRef.position_override as [number, number, number]
        : geoSlot.position as [number, number, number];
      const rot = planeRef.rotation_override
        ? planeRef.rotation_override as [number, number, number]
        : geoSlot.rotation as [number, number, number];
      const scale = planeRef.scale ?? 1.0;
      const size: [number, number] = [
        geoSlot.size[0] * scale,
        geoSlot.size[1] * scale,
      ];

      slots[slotName] = {
        position: pos,
        rotation: rot,
        size,
        textureSrc: resolveImageSrc(planeRef.src, assetsDir),
        transparent: geoSlot.transparent ?? false,
        renderOrder: geoSlot.renderOrder ?? 0,
        fogImmune: geoSlot.fogImmune ?? false,
      };
    }

    return {
      sceneId: scene.id,
      geometry: scene.geometry,
      camera: scene.camera,
      camera_params: scene.camera_params as Record<string, unknown> | undefined,
      duration: scene.duration,
      start_time: scene.start_time,
      transition_in: scene.transition_in as Record<string, unknown> | undefined,
      transition_out: scene.transition_out as Record<string, unknown> | undefined,
      slots,
      fog: geometry.fog ? { ...geometry.fog } : null,
    };
  });
}

// ────────────────────────────────────────────
// Helper: build camera preset data
// ────────────────────────────────────────────

function buildCameraData(cameraRegistry: CameraPathRegistry): Record<string, CameraPresetData> {
  const result: Record<string, CameraPresetData> = {};
  for (const [name, preset] of Object.entries(cameraRegistry)) {
    result[name] = {
      name: preset.name,
      description: preset.description,
      startPosition: [...preset.defaultStartState.position] as [number, number, number],
      endPosition: [...preset.defaultEndState.position] as [number, number, number],
      startLookAt: [...preset.defaultStartState.lookAt] as [number, number, number],
      endLookAt: [...preset.defaultEndState.lookAt] as [number, number, number],
      startFov: preset.defaultStartState.fov,
      endFov: preset.defaultEndState.fov,
      defaultEasing: preset.defaultEasing,
      compatibleGeometries: preset.compatibleGeometries,
      tags: preset.tags,
    };
  }
  return result;
}

// ────────────────────────────────────────────
// Helper: build geometry data
// ────────────────────────────────────────────

function buildGeometryData(geometryRegistry: GeometryRegistry): Record<string, GeometryData> {
  const result: Record<string, GeometryData> = {};
  for (const [name, geo] of Object.entries(geometryRegistry)) {
    const slots: GeometryData['slots'] = {};
    for (const [slotName, slot] of Object.entries(geo.slots)) {
      slots[slotName] = {
        position: [...slot.position] as [number, number, number],
        rotation: [...slot.rotation] as [number, number, number],
        size: [...slot.size] as [number, number],
        required: slot.required,
        description: slot.description,
        transparent: slot.transparent,
        renderOrder: slot.renderOrder,
        fogImmune: slot.fogImmune,
      };
    }
    result[name] = {
      name: geo.name,
      slots,
      compatible_cameras: geo.compatible_cameras,
      default_camera: geo.default_camera,
      fog: geo.fog ? { ...geo.fog } : null,
      description: geo.description,
    };
  }
  return result;
}

// ────────────────────────────────────────────
// Helper: resolve dist/page directory
// ────────────────────────────────────────────

function resolveDistPageDir(): string {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  // From dist/preview/server.js, dist/page is at ../page
  const candidates = [
    path.resolve(__dirname, '..', 'page'),
    path.resolve(__dirname, '..', '..', 'dist', 'page'),
    path.resolve(process.cwd(), 'dist', 'page'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'scene-renderer.js'))) {
      return dir;
    }
  }
  return candidates[0]; // fallback
}

// ────────────────────────────────────────────
// Preview HTML Template
// ────────────────────────────────────────────

function generatePreviewHTML(manifest: Manifest, config: PreviewConfig): string {
  const { width, height, fps } = manifest.composition;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>depthkit preview</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #111; font-family: monospace; color: #fff; position: relative; }
    #depthkit-canvas { display: block; }
    #canvas-container {
      position: relative;
      width: ${width}px;
      height: ${height}px;
      max-width: 100vw;
      max-height: calc(100vh - 80px);
      margin: 0 auto;
      overflow: hidden;
    }
    #controls {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      height: 80px;
      background: rgba(0, 0, 0, 0.85);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 8px 16px;
    }
    #timeline {
      width: 90%;
      height: 8px;
      cursor: pointer;
      margin-bottom: 8px;
      accent-color: #4af;
    }
    #control-bar {
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: 13px;
    }
    #play-btn {
      background: none;
      border: 1px solid #888;
      color: #fff;
      padding: 4px 12px;
      cursor: pointer;
      font-family: monospace;
      font-size: 13px;
      border-radius: 3px;
    }
    #play-btn:hover { background: #333; }
    .scene-btn {
      background: none;
      border: 1px solid #555;
      color: #aaa;
      padding: 2px 8px;
      cursor: pointer;
      font-family: monospace;
      font-size: 11px;
      border-radius: 2px;
    }
    .scene-btn:hover { color: #fff; border-color: #888; }
    .scene-btn.active { color: #4af; border-color: #4af; }
    #fps-display {
      position: fixed;
      top: 8px;
      right: 8px;
      background: rgba(0,0,0,0.7);
      color: #0f0;
      padding: 4px 8px;
      font-size: 12px;
      font-family: monospace;
      z-index: 1001;
      border-radius: 3px;
    }
    #time-display { color: #ccc; }
    #scene-nav { display: flex; gap: 4px; }
  </style>
</head>
<body>
  <div id="fps-display">-- fps</div>
  <div id="canvas-container">
    <canvas id="depthkit-canvas"></canvas>
  </div>
  <div id="controls">
    <input type="range" id="timeline" min="0" max="1000" value="0" step="1">
    <div id="control-bar">
      <button id="play-btn">▶ Play</button>
      <span id="time-display">0.00s / 0.00s</span>
      <div id="scene-nav"></div>
    </div>
  </div>
  <script src="/scene-renderer.js"></script>
  <script src="/preview-client.js"></script>
</body>
</html>`;
}

// ────────────────────────────────────────────
// Preview Client Script
// ────────────────────────────────────────────

function generatePreviewClientScript(): string {
  return `// preview-client.js — Real-time preview playback using requestAnimationFrame
// OBJ-082: Browser preview mode
// This script is distinct from scene-renderer.js (the dumb renderer used by Puppeteer).
// It handles playback controls, timeline, and requestAnimationFrame loop.

(function() {
  'use strict';

  // ── State ──
  let manifestData = null;
  let scenesData = [];
  let camerasData = {};
  let geometriesData = {};
  let totalDuration = 0;
  let fps = 30;
  let isPlaying = false;
  let currentTime = 0;
  let lastFrameTime = 0;
  let animFrameId = null;
  let initialized = false;

  // FPS tracking
  let fpsFrameCount = 0;
  let fpsLastTime = performance.now();
  let currentFps = 0;

  // ── Easing functions ──
  const easings = {
    linear: t => t,
    ease_in: t => t * t,
    ease_out: t => 1 - (1 - t) * (1 - t),
    ease_in_out: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    ease_out_cubic: t => 1 - Math.pow(1 - t, 3),
    ease_in_out_cubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  };

  function getEasing(name) {
    return easings[name] || easings.linear;
  }

  // ── Interpolation ──
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpVec3(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  // ── Data loading ──
  async function loadData() {
    const [manifestRes, scenesRes, camerasRes, geometriesRes] = await Promise.all([
      fetch('/api/manifest'),
      fetch('/api/scenes'),
      fetch('/api/cameras'),
      fetch('/api/geometries'),
    ]);
    manifestData = await manifestRes.json();
    scenesData = await scenesRes.json();
    camerasData = await camerasRes.json();
    geometriesData = await geometriesRes.json();

    totalDuration = 0;
    for (const s of manifestData.scenes) {
      const end = s.start_time + s.duration;
      if (end > totalDuration) totalDuration = end;
    }
    fps = manifestData.composition.fps || 30;
  }

  // ── Scene setup ──
  function setupSceneOnPage(sceneSetup) {
    if (!window.depthkit || !window.depthkit.isInitialized()) return;

    const activeIds = window.depthkit.getActiveSceneIds ? window.depthkit.getActiveSceneIds() : [];
    if (activeIds.includes(sceneSetup.sceneId)) return;

    try {
      window.depthkit.setupScene({
        sceneId: sceneSetup.sceneId,
        slots: sceneSetup.slots,
        fog: sceneSetup.fog,
      });
    } catch (e) {
      console.warn('Scene setup error:', e.message);
    }
  }

  // ── Camera evaluation ──
  function evaluateCamera(cameraName, t, cameraParams) {
    const cam = camerasData[cameraName];
    if (!cam) return null;

    const easingName = (cameraParams && cameraParams.easing) || cam.defaultEasing || 'ease_in_out';
    const speed = (cameraParams && cameraParams.speed) || 1.0;
    const easedT = getEasing(easingName)(Math.min(Math.max(t * speed, 0), 1));

    const position = lerpVec3(cam.startPosition, cam.endPosition, easedT);
    const lookAt = lerpVec3(cam.startLookAt, cam.endLookAt, easedT);
    const fov = lerp(cam.startFov, cam.endFov, easedT);

    // Apply offset
    if (cameraParams && cameraParams.offset) {
      position[0] += cameraParams.offset[0];
      position[1] += cameraParams.offset[1];
      position[2] += cameraParams.offset[2];
    }

    return { position, lookAt, fov };
  }

  // ── Find active scene ──
  function getActiveScene(time) {
    for (const scene of manifestData.scenes) {
      if (time >= scene.start_time && time < scene.start_time + scene.duration) {
        return scene;
      }
    }
    // Check last scene inclusive end
    if (manifestData.scenes.length > 0) {
      const last = manifestData.scenes[manifestData.scenes.length - 1];
      if (time >= last.start_time && time <= last.start_time + last.duration) {
        return last;
      }
    }
    return null;
  }

  // ── Init ──
  async function init() {
    await loadData();

    const { width, height } = manifestData.composition;

    // Initialize depthkit renderer
    if (window.depthkit && !window.depthkit.isInitialized()) {
      window.depthkit.init({ width, height, clearColor: '#000000', clearAlpha: 1, preserveDrawingBuffer: true });
    }

    // Setup all scenes eagerly for preview
    for (const sceneSetup of scenesData) {
      setupSceneOnPage(sceneSetup);
    }

    // Build scene navigation
    buildSceneNav();

    // Update time display
    updateTimeDisplay();

    initialized = true;
    renderCurrentFrame();
  }

  // ── UI ──
  const playBtn = document.getElementById('play-btn');
  const timeline = document.getElementById('timeline');
  const timeDisplay = document.getElementById('time-display');
  const fpsDisplay = document.getElementById('fps-display');
  const sceneNav = document.getElementById('scene-nav');

  function buildSceneNav() {
    if (!sceneNav || !manifestData) return;
    sceneNav.innerHTML = '';
    for (const scene of manifestData.scenes) {
      const btn = document.createElement('button');
      btn.className = 'scene-btn';
      btn.textContent = scene.id;
      btn.onclick = () => {
        currentTime = scene.start_time;
        updateTimeDisplay();
        renderCurrentFrame();
      };
      sceneNav.appendChild(btn);
    }
  }

  function updateTimeDisplay() {
    if (timeDisplay) {
      timeDisplay.textContent = currentTime.toFixed(2) + 's / ' + totalDuration.toFixed(2) + 's';
    }
    if (timeline) {
      timeline.value = String(totalDuration > 0 ? (currentTime / totalDuration) * 1000 : 0);
    }
    // Update active scene button
    if (sceneNav && manifestData) {
      const btns = sceneNav.querySelectorAll('.scene-btn');
      const activeScene = getActiveScene(currentTime);
      btns.forEach((btn, i) => {
        btn.classList.toggle('active', activeScene && manifestData.scenes[i].id === activeScene.id);
      });
    }
  }

  function updateFpsDisplay() {
    fpsFrameCount++;
    const now = performance.now();
    if (now - fpsLastTime >= 1000) {
      currentFps = Math.round(fpsFrameCount * 1000 / (now - fpsLastTime));
      fpsFrameCount = 0;
      fpsLastTime = now;
      if (fpsDisplay) fpsDisplay.textContent = currentFps + ' fps';
    }
  }

  // ── Playback ──
  function renderCurrentFrame() {
    if (!initialized || !window.depthkit || !window.depthkit.isInitialized()) return;

    const scene = getActiveScene(currentTime);
    if (!scene) {
      // Gap frame — just render with current state
      window.depthkit.renderFrame();
      return;
    }

    const t = scene.duration > 0 ? Math.max(0, Math.min(1, (currentTime - scene.start_time) / scene.duration)) : 0;
    const camState = evaluateCamera(scene.camera, t, scene.camera_params);

    if (camState) {
      // Build render command for this scene
      try {
        window.depthkit.renderFrame({
          passes: [{
            sceneId: scene.id,
            camera: { position: camState.position, lookAt: camState.lookAt, fov: camState.fov },
            opacity: 1.0,
          }],
        });
      } catch (e) {
        // Fall back to simple renderFrame
        window.depthkit.renderFrame({
          position: camState.position,
          lookAt: camState.lookAt,
          fov: camState.fov,
        });
      }
    } else {
      window.depthkit.renderFrame();
    }

    updateFpsDisplay();
  }

  function playLoop(timestamp) {
    if (!isPlaying) return;

    if (lastFrameTime === 0) lastFrameTime = timestamp;
    const delta = (timestamp - lastFrameTime) / 1000;
    lastFrameTime = timestamp;

    currentTime += delta;
    if (currentTime >= totalDuration) {
      currentTime = 0; // loop
    }

    updateTimeDisplay();
    renderCurrentFrame();

    animFrameId = requestAnimationFrame(playLoop);
  }

  function togglePlay() {
    isPlaying = !isPlaying;
    if (playBtn) playBtn.textContent = isPlaying ? '⏸ Pause' : '▶ Play';
    if (isPlaying) {
      lastFrameTime = 0;
      animFrameId = requestAnimationFrame(playLoop);
    } else if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  }

  // ── Event listeners ──
  if (playBtn) playBtn.addEventListener('click', togglePlay);

  if (timeline) {
    timeline.addEventListener('input', (e) => {
      const ratio = parseInt(e.target.value, 10) / 1000;
      currentTime = ratio * totalDuration;
      updateTimeDisplay();
      renderCurrentFrame();
    });
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      currentTime = Math.min(currentTime + 1 / fps, totalDuration);
      updateTimeDisplay();
      renderCurrentFrame();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      currentTime = Math.max(currentTime - 1 / fps, 0);
      updateTimeDisplay();
      renderCurrentFrame();
    }
  });

  // ── Start ──
  init().catch(err => console.error('Preview init failed:', err));
})();
`;
}

// ────────────────────────────────────────────
// createPreviewServer
// ────────────────────────────────────────────

/**
 * Create a preview server instance.
 *
 * @param config - Preview configuration (manifest must be pre-validated).
 * @returns PreviewServer instance.
 */
export function createPreviewServer(config: Partial<PreviewConfig> & { manifest: Manifest }): PreviewServer {
  const manifest = config.manifest;
  const requestedPort = config.port ?? 3000;
  const assetsDir = config.assetsDir ?? process.cwd();
  const open = config.open ?? false;

  const fullConfig: PreviewConfig = { manifest, port: requestedPort, assetsDir, open };

  // Initialize registries for geometry/camera data
  const bundle = initRegistries();
  const { geometryRegistry, cameraRegistry } = bundle;

  // Build API data
  const sceneSetups = buildSceneSetups(manifest, geometryRegistry, assetsDir);
  const cameraData = buildCameraData(cameraRegistry);
  const geometryData = buildGeometryData(geometryRegistry);
  const totalDuration = computeTotalDuration(manifest);
  const totalFrames = Math.round(totalDuration * manifest.composition.fps);

  // Resolve dist/page directory for static files
  const distPageDir = resolveDistPageDir();

  // Create Express app
  const app = express();

  // CORS middleware
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // ── Routes ──

  // Root: serve preview HTML
  app.get('/', (_req: Request, res: Response) => {
    const html = generatePreviewHTML(manifest, fullConfig);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  // Preview client script
  app.get('/preview-client.js', (_req: Request, res: Response) => {
    const script = generatePreviewClientScript();
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.send(script);
  });

  // Scene renderer bundle from dist/page
  app.get('/scene-renderer.js', (_req: Request, res: Response) => {
    const filePath = path.join(distPageDir, 'scene-renderer.js');
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.sendFile(filePath);
    } else {
      res.status(404).send('scene-renderer.js not found. Run npm run build first.');
    }
  });

  // ── API endpoints ──

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/manifest', (_req: Request, res: Response) => {
    res.json(manifest);
  });

  app.get('/api/scenes', (_req: Request, res: Response) => {
    res.json(sceneSetups);
  });

  app.get('/api/cameras', (_req: Request, res: Response) => {
    res.json(cameraData);
  });

  app.get('/api/geometries', (_req: Request, res: Response) => {
    res.json(geometryData);
  });

  app.get('/api/timeline', (_req: Request, res: Response) => {
    const timelineData: TimelineData = {
      totalDuration,
      fps: manifest.composition.fps,
      totalFrames,
      scenes: manifest.scenes.map((s) => ({
        id: s.id,
        start_time: s.start_time,
        duration: s.duration,
        geometry: s.geometry,
        camera: s.camera,
        transition_in: s.transition_in as Record<string, unknown> | undefined,
        transition_out: s.transition_out as Record<string, unknown> | undefined,
      })),
    };
    res.json(timelineData);
  });

  // ── Static asset serving ──
  // Use middleware pattern for wildcard path matching (Express 5 compatible)

  // Assets from assetsDir (relative paths)
  app.use('/assets', (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') { next(); return; }
    const requestedPath = decodeURIComponent(req.path).replace(/^\//, '');
    if (!requestedPath) { next(); return; }
    const resolved = path.resolve(assetsDir, requestedPath);

    // Path traversal prevention
    const normalizedAssetsDir = path.resolve(assetsDir);
    if (!resolved.startsWith(normalizedAssetsDir + path.sep) && resolved !== normalizedAssetsDir) {
      res.status(403).send('Forbidden: path traversal detected');
      return;
    }

    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      res.sendFile(resolved);
    } else {
      res.status(404).send('Not found: ' + requestedPath);
    }
  });

  // Absolute path assets
  app.use('/abs-assets', (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET') { next(); return; }
    const requestedPath = decodeURIComponent(req.path);
    if (!requestedPath || requestedPath === '/') { next(); return; }

    if (fs.existsSync(requestedPath) && fs.statSync(requestedPath).isFile()) {
      res.sendFile(requestedPath);
    } else {
      res.status(404).send('Not found: ' + requestedPath);
    }
  });

  // ── 404 fallback ──
  app.use((_req: Request, res: Response) => {
    res.status(404).send('Not found');
  });

  // Create HTTP server
  const httpServer = http.createServer(app);
  let listening = false;

  const server: PreviewServer = {
    app,
    httpServer,
    port: 0,

    async listen(): Promise<number> {
      return new Promise((resolve, reject) => {
        httpServer.once('error', reject);
        httpServer.listen(requestedPort, () => {
          listening = true;
          const addr = httpServer.address();
          if (addr && typeof addr === 'object') {
            server.port = addr.port;
          } else {
            server.port = requestedPort;
          }
          resolve(server.port);
        });
      });
    },

    async close(): Promise<void> {
      if (!listening) return; // no-op if never listened
      return new Promise<void>((resolve) => {
        httpServer.close(() => {
          listening = false;
          resolve();
        });
      });
    },
  };

  return server;
}

// ────────────────────────────────────────────
// startPreview (convenience function)
// ────────────────────────────────────────────

/**
 * Validates the manifest, starts a preview server, and prints the URL.
 *
 * @param manifest - Raw manifest to validate and preview.
 * @param port - Port to listen on (0 for auto-assign). Default: 3000.
 * @param openBrowser - Whether to attempt opening in default browser.
 */
export async function startPreview(
  manifest: unknown,
  port: number = 3000,
  openBrowser: boolean = false,
): Promise<void> {
  // Validate manifest
  const bundle = initRegistries();
  const result = loadManifest(manifest, bundle.manifestRegistry);
  if (!result.success) {
    const errors = result.errors.filter((e: { severity: string }) => e.severity === 'error');
    const messages = (errors.length > 0 ? errors : result.errors).map(
      (e: { message: string }) => e.message,
    );
    throw new Error('Manifest validation failed:\n' + messages.join('\n'));
  }

  const validatedManifest = result.manifest as Manifest;

  const server = createPreviewServer({
    manifest: validatedManifest,
    port,
  });

  const actualPort = await server.listen();
  const url = `http://localhost:${actualPort}`;
  process.stdout.write(`Preview available at ${url}\n`);

  if (openBrowser) {
    try {
      const { exec } = await import('node:child_process');
      const cmd = process.platform === 'darwin' ? 'open' :
        process.platform === 'win32' ? 'start' : 'xdg-open';
      exec(`${cmd} ${url}`);
    } catch {
      // Silently ignore — can't open browser in headless environments
    }
  }

  // Keep the process running until SIGINT
  const shutdown = async () => {
    await server.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Return a never-resolving promise to keep the process alive
  await new Promise<void>(() => {
    // intentionally never resolves — preview runs until killed
  });
}
