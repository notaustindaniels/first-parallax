/**
 * OBJ-074 — Performance Benchmark Runner
 *
 * Provides a reproducible procedure for measuring depthkit's rendering
 * performance. Measures per-frame timing breakdown, compares software
 * WebGL vs. GPU acceleration, identifies bottlenecks, and validates
 * compliance with C-08 (under 15 minutes) and TC-02 (under 500ms/frame).
 *
 * The benchmark is invocable programmatically and produces a structured
 * BenchmarkReport JSON for analysis, regression tracking, and CI gating.
 */

import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { performance } from 'node:perf_hooks';
import { execSync } from 'node:child_process';

import type { OrchestratorResult, RenderProgress } from '../engine/orchestrator.js';
import { Orchestrator, OrchestratorError } from '../engine/orchestrator.js';
import type { RendererInfo } from '../engine/protocol-types.js';
import type { CaptureStats, CaptureStrategy } from '../engine/frame-capture.js';
import type { GpuMode } from '../engine/rendering-config.js';
import { resolveRenderingConfig, isSoftwareRendererString } from '../engine/rendering-config.js';
import type { Manifest, ManifestRegistry } from '../manifest/schema.js';
import { createRegistry } from '../manifest/schema.js';
import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
import { resolveFFmpegPath } from '../engine/ffmpeg-encoder.js';
import { generateBenchmarkAssets } from './fixtures/generate-assets.js';

// Re-export generateBenchmarkAssets
export { generateBenchmarkAssets } from './fixtures/generate-assets.js';

// ────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────

/** C-08 threshold: 15 minutes in milliseconds */
const C08_THRESHOLD_MS = 900_000;

/** TC-02 threshold: 500ms per frame */
const TC02_THRESHOLD_MS = 500;

/** Default output directory */
const DEFAULT_OUTPUT_DIR = './benchmark-results';

// ────────────────────────────────────────────
// Error
// ────────────────────────────────────────────

export type BenchmarkErrorCode =
  | 'ENVIRONMENT_PROBE_FAILED'
  | 'ASSET_GENERATION_FAILED'
  | 'RENDER_FAILED'
  | 'REPORT_WRITE_FAILED'
  ;

export class BenchmarkError extends Error {
  readonly code: BenchmarkErrorCode;
  readonly cause?: Error;

  constructor(
    code: BenchmarkErrorCode,
    message: string,
    cause?: Error,
  ) {
    super(message);
    this.name = 'BenchmarkError';
    this.code = code;
    this.cause = cause;
    Object.setPrototypeOf(this, BenchmarkError.prototype);
  }
}

// ────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────

export interface BenchmarkConfig {
  gpuMode?: GpuMode;
  outputDir?: string;
  collectFrameTimings?: boolean;
  ffmpegPath?: string;
  chromiumPath?: string;
  registry?: ManifestRegistry;
  geometryRegistry?: GeometryRegistry;
  cameraRegistry?: CameraPathRegistry;
  onProgress?: (progress: RenderProgress) => boolean | void;

  /**
   * Override manifest parameters for scaled-down integration tests.
   * When provided, the benchmark generates a manifest with these
   * parameters instead of the reference C-08/TC-02 parameters.
   * Compliance assessment still uses reference thresholds.
   * The report's `parameters` field reflects the actual parameters used.
   */
  parametersOverride?: Partial<BenchmarkParameters>;
}

// ────────────────────────────────────────────
// Benchmark Parameters
// ────────────────────────────────────────────

export interface BenchmarkParameters {
  width: number;
  height: number;
  fps: number;
  durationSeconds: number;
  totalFrames: number;
  sceneCount: number;
  planesPerScene: number;
  geometry: string;
  cameraPreset: string;
}

const REFERENCE_PARAMS: Readonly<BenchmarkParameters> = Object.freeze({
  width: 1920,
  height: 1080,
  fps: 30,
  durationSeconds: 60,
  totalFrames: 1800,
  sceneCount: 5,
  planesPerScene: 6,
  geometry: 'stage',
  cameraPreset: 'slow_push_forward',
});

export function getReferenceBenchmarkParameters(): Readonly<BenchmarkParameters> {
  return REFERENCE_PARAMS;
}

// ────────────────────────────────────────────
// Reference Manifest
// ────────────────────────────────────────────

/**
 * Generates the reference benchmark manifest as a typed Manifest object.
 * Uses placeholder image paths that must be replaced with actual paths
 * from generateBenchmarkAssets() before rendering.
 */
export function generateReferenceManifest(assetDir?: string, customParams?: Partial<BenchmarkParameters>): Manifest {
  const params = customParams ? { ...REFERENCE_PARAMS, ...customParams } : REFERENCE_PARAMS;
  const sceneDuration = params.durationSeconds / params.sceneCount;
  const slotNames = ['sky', 'backdrop', 'floor', 'midground', 'subject', 'near_fg'];
  // Use absolute path to avoid double-resolution issues with orchestrator's assetsDir
  const baseDir = assetDir ? path.resolve(assetDir) : './benchmark-assets';

  const scenes = [];
  for (let i = 0; i < params.sceneCount; i++) {
    const sceneId = `scene_${String(i + 1).padStart(3, '0')}`;
    const planes: Record<string, { src: string; opacity: number; scale: number }> = {};

    for (const slot of slotNames) {
      planes[slot] = {
        src: path.join(baseDir, `benchmark_${slot}.png`),
        opacity: 1.0,
        scale: 1.0,
      };
    }

    scenes.push({
      id: sceneId,
      duration: sceneDuration,
      start_time: i * sceneDuration,
      geometry: params.geometry,
      camera: params.cameraPreset,
      transition_in: { type: 'cut' as const, duration: 0 },
      transition_out: { type: 'cut' as const, duration: 0 },
      planes,
      continuous_with_previous: false,
    });
  }

  return {
    version: '3.0' as const,
    composition: {
      width: params.width,
      height: params.height,
      fps: params.fps,
      mode: 'standard' as const,
    },
    scenes,
  };
}

// ────────────────────────────────────────────
// Per-Frame Timing
// ────────────────────────────────────────────

export interface FrameTiming {
  frame: number;
  totalMs: number;
  activeSceneIds: string[];
}

// ────────────────────────────────────────────
// Environment Info
// ────────────────────────────────────────────

export interface EnvironmentInfo {
  nodeVersion: string;
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalMemoryMb: number;
  freeMemoryMb: number;
  ffmpegVersion: string;
  chromiumVersion: string;
}

// ────────────────────────────────────────────
// Timing Results
// ────────────────────────────────────────────

export interface TimingResults {
  totalBenchmarkMs: number;
  renderLoopMs: number;
  orchestratorTotalMs: number;
  averageFrameMs: number;
  medianFrameMs: number | null;
  p95FrameMs: number | null;
  p99FrameMs: number | null;
  maxFrameMs: number | null;
  minFrameMs: number | null;
  stddevFrameMs: number | null;
  throughputFps: number;
  assetGenerationMs: number;
  totalCaptureMs: number;
  averageCaptureMs: number;
}

// ────────────────────────────────────────────
// Compliance Result
// ────────────────────────────────────────────

export interface ComplianceResult {
  c08: {
    passed: boolean;
    thresholdMs: number;
    measuredMs: number;
    headroom: number;
  };
  tc02: {
    passed: boolean;
    thresholdMs: number;
    measuredMs: number;
    headroom: number;
  };
}

// ────────────────────────────────────────────
// Benchmark Report
// ────────────────────────────────────────────

export interface BenchmarkReport {
  timestamp: string;
  version: string;
  parameters: BenchmarkParameters;
  environment: EnvironmentInfo;
  rendererInfo: RendererInfo;
  isSoftwareRenderer: boolean;
  gpuMode: {
    requested: GpuMode;
    actual: 'software' | 'hardware';
  };
  timing: TimingResults;
  captureStats: CaptureStats;
  frameTimings?: FrameTiming[];
  compliance: ComplianceResult;
  outputVideoPath: string;
  frameTimingsCsvPath: string | null;
}

// ────────────────────────────────────────────
// Comparison Report
// ────────────────────────────────────────────

export interface ComparisonReport {
  software: BenchmarkReport;
  hardware: BenchmarkReport | null;
  hardwareError?: string;
  hardwareFellBackToSoftware: boolean;
  speedupRatio: number | null;
  frameSummary: {
    softwareAvgMs: number;
    hardwareAvgMs: number | null;
    softwareP95Ms: number;
    hardwareP95Ms: number | null;
  } | null;
}

// ────────────────────────────────────────────
// Statistical Helpers
// ────────────────────────────────────────────

export function computePercentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const index = (p / 100) * (sortedValues.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sortedValues[lower];
  const fraction = index - lower;
  return sortedValues[lower] + fraction * (sortedValues[upper] - sortedValues[lower]);
}

export function computeStddev(values: number[], mean: number): number {
  if (values.length <= 1) return 0;
  const squaredDiffs = values.map(v => (v - mean) ** 2);
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(variance);
}

export function computeStatistics(frameTimings: FrameTiming[]): {
  median: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  stddev: number;
} {
  const times = frameTimings.map(ft => ft.totalMs).sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  return {
    median: computePercentile(times, 50),
    p95: computePercentile(times, 95),
    p99: computePercentile(times, 99),
    min: times[0],
    max: times[times.length - 1],
    stddev: computeStddev(times, mean),
  };
}

export function computeCompliance(
  orchestratorTotalMs: number,
  averageFrameMs: number,
): ComplianceResult {
  return {
    c08: {
      passed: orchestratorTotalMs < C08_THRESHOLD_MS,
      thresholdMs: C08_THRESHOLD_MS,
      measuredMs: orchestratorTotalMs,
      headroom: (C08_THRESHOLD_MS - orchestratorTotalMs) / C08_THRESHOLD_MS,
    },
    tc02: {
      passed: averageFrameMs < TC02_THRESHOLD_MS,
      thresholdMs: TC02_THRESHOLD_MS,
      measuredMs: averageFrameMs,
      headroom: (TC02_THRESHOLD_MS - averageFrameMs) / TC02_THRESHOLD_MS,
    },
  };
}

export function deriveSoftwareRenderer(gpuRenderer: string): boolean {
  if (!gpuRenderer || gpuRenderer === 'unknown') return false;
  const lower = gpuRenderer.toLowerCase();
  return lower.includes('swiftshader') || lower.includes('llvmpipe') || lower.includes('softpipe');
}

// ────────────────────────────────────────────
// Environment Collection
// ────────────────────────────────────────────

async function collectEnvironmentInfo(
  ffmpegPath?: string,
): Promise<Omit<EnvironmentInfo, 'chromiumVersion'>> {
  const cpus = os.cpus();

  let ffmpegVersion = 'unknown';
  try {
    const resolvedPath = ffmpegPath ?? await resolveFFmpegPath();
    const output = execSync(`"${resolvedPath}" -version`, { timeout: 5000, encoding: 'utf8' });
    const firstLine = output.split('\n')[0] ?? '';
    ffmpegVersion = firstLine.trim() || 'unknown';
  } catch {
    ffmpegVersion = 'unknown';
  }

  return {
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    cpuModel: cpus[0]?.model ?? 'unknown',
    cpuCores: cpus.length,
    totalMemoryMb: Math.round(os.totalmem() / (1024 * 1024)),
    freeMemoryMb: Math.round(os.freemem() / (1024 * 1024)),
    ffmpegVersion,
  };
}

async function readPackageVersion(): Promise<string> {
  // Try multiple resolution strategies
  const candidates = [
    path.resolve(process.cwd(), 'package.json'),
    path.resolve(import.meta.url.replace('file://', ''), '..', '..', '..', 'package.json'),
  ];

  for (const candidate of candidates) {
    try {
      const content = await fsp.readFile(candidate, 'utf8');
      const pkg = JSON.parse(content);
      if (pkg.version) return pkg.version;
    } catch {
      // continue to next candidate
    }
  }

  throw new BenchmarkError(
    'ENVIRONMENT_PROBE_FAILED',
    'Could not read version from package.json',
  );
}

// ────────────────────────────────────────────
// CSV Writer
// ────────────────────────────────────────────

function frameTimingsToCsv(timings: FrameTiming[]): string {
  const lines = ['frame,totalMs,activeSceneIds'];
  for (const ft of timings) {
    const sceneIds = ft.activeSceneIds.length > 0
      ? `"${ft.activeSceneIds.join(',')}"`
      : '""';
    lines.push(`${ft.frame},${ft.totalMs.toFixed(1)},${sceneIds}`);
  }
  return lines.join('\n') + '\n';
}

// ────────────────────────────────────────────
// Registry Setup Helpers
// ────────────────────────────────────────────

async function getDefaultGeometryRegistry(): Promise<GeometryRegistry> {
  // Import triggers self-registration
  const { getGeometryRegistry } = await import('../scenes/geometries/index.js');
  return getGeometryRegistry();
}

async function getDefaultCameraRegistry(): Promise<CameraPathRegistry> {
  const presets = await import('../camera/presets/index.js');
  const registry: Record<string, any> = {};
  // Each preset is a CameraPathPreset object with a .name property
  for (const [_key, preset] of Object.entries(presets)) {
    if (preset && typeof preset === 'object' && 'name' in preset && 'evaluate' in preset) {
      registry[preset.name as string] = preset;
    }
  }
  return registry as CameraPathRegistry;
}

function createDefaultManifestRegistry(
  geometryRegistry: GeometryRegistry,
  cameraRegistry: CameraPathRegistry,
): ManifestRegistry {
  const registry = createRegistry();

  // Register all geometries
  for (const [name, geom] of Object.entries(geometryRegistry)) {
    const slots: Record<string, { required: boolean; description: string }> = {};
    for (const [slotName, slot] of Object.entries(geom.slots)) {
      slots[slotName] = { required: slot.required, description: slot.description };
    }
    registry.registerGeometry({
      name,
      slots,
      compatibleCameras: [...geom.compatible_cameras],
      defaultCamera: geom.default_camera,
    });
  }

  // Register all cameras
  for (const [name, cam] of Object.entries(cameraRegistry)) {
    registry.registerCamera({
      name,
      compatibleGeometries: [...cam.compatibleGeometries],
      supportsFovAnimation: !!(cam.defaultStartState && cam.defaultEndState &&
        cam.defaultStartState.fov !== cam.defaultEndState.fov),
    });
  }

  return registry;
}

// ────────────────────────────────────────────
// Format Functions
// ────────────────────────────────────────────

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  if (minutes > 0) {
    return `${ms.toLocaleString()} ms  (${minutes}m ${String(remSec).padStart(2, '0')}s)`;
  }
  return `${ms.toLocaleString()} ms  (${seconds}s)`;
}

export function formatBenchmarkReport(report: BenchmarkReport): string {
  const t = report.timing;
  const c = report.compliance;
  const e = report.environment;
  const p = report.parameters;

  const c08Status = c.c08.passed ? 'PASS' : 'FAIL';
  const tc02Status = c.tc02.passed ? 'PASS' : 'FAIL';
  const c08Headroom = (c.c08.headroom * 100).toFixed(1);
  const tc02Headroom = (c.tc02.headroom * 100).toFixed(1);

  const gpuInfo = report.isSoftwareRenderer
    ? `${report.rendererInfo.gpuRenderer} (software)`
    : report.rendererInfo.gpuRenderer;

  let result = '';
  result += '===================================================\n';
  result += ' DEPTHKIT PERFORMANCE BENCHMARK\n';
  result += '===================================================\n';
  result += ` Parameters: ${p.width}x${p.height}, ${p.fps}fps, ${p.durationSeconds}s (${p.totalFrames} frames)\n`;
  result += ` Geometry: ${p.geometry} (${p.planesPerScene} planes) x ${p.sceneCount} scenes\n`;
  result += ` GPU Mode: ${report.gpuMode.actual} (${gpuInfo})\n`;
  result += '---------------------------------------------------\n';
  result += ' TIMING\n';
  result += ` Orchestrator total: ${formatDuration(t.orchestratorTotalMs)}\n`;
  result += ` Render loop:        ${formatDuration(t.renderLoopMs)}\n`;
  result += ` Avg frame:          ${Math.round(t.averageFrameMs)} ms\n`;
  if (t.medianFrameMs !== null) {
    result += ` Median frame:       ${Math.round(t.medianFrameMs)} ms\n`;
  }
  if (t.p95FrameMs !== null) {
    result += ` P95 frame:          ${Math.round(t.p95FrameMs)} ms\n`;
  }
  if (t.p99FrameMs !== null) {
    result += ` P99 frame:          ${Math.round(t.p99FrameMs)} ms\n`;
  }
  result += ` Throughput:         ${t.throughputFps.toFixed(2)} fps\n`;
  result += ` Capture avg:        ${Math.round(t.averageCaptureMs)} ms\n`;
  result += '---------------------------------------------------\n';
  result += ' COMPLIANCE\n';
  result += ` C-08 (< 15 min):    ${c08Status}  (headroom: ${c08Headroom}%)\n`;
  result += ` TC-02 (< 500ms/fr): ${tc02Status}  (headroom: ${tc02Headroom}%)\n`;
  result += '---------------------------------------------------\n';
  result += ' ENVIRONMENT\n';
  result += ` Node: ${e.nodeVersion} | ${e.platform} ${e.arch}\n`;
  result += ` CPU: ${e.cpuModel} (${e.cpuCores} cores)\n`;
  result += ` Memory: ${e.totalMemoryMb} MB total, ${e.freeMemoryMb} MB free\n`;
  result += ` Chromium: ${e.chromiumVersion}\n`;
  result += ` FFmpeg: ${e.ffmpegVersion}\n`;
  result += ` WebGL: ${gpuInfo}\n`;
  result += '===================================================\n';

  return result;
}

export function formatComparisonReport(report: ComparisonReport): string {
  let result = '';
  result += '===================================================\n';
  result += ' DEPTHKIT COMPARISON BENCHMARK\n';
  result += '===================================================\n\n';

  result += '--- SOFTWARE ---\n';
  result += formatBenchmarkReport(report.software);
  result += '\n';

  if (report.hardware) {
    result += '--- HARDWARE ---\n';
    result += formatBenchmarkReport(report.hardware);
    result += '\n';
  } else {
    result += '--- HARDWARE ---\n';
    result += `Hardware benchmark unavailable: ${report.hardwareError ?? 'unknown error'}\n\n`;
  }

  if (report.hardwareFellBackToSoftware) {
    result += 'WARNING: Hardware mode fell back to SwiftShader -- comparison\n';
    result += ' is not GPU vs CPU.\n\n';
  }

  if (report.speedupRatio !== null) {
    result += `Speedup ratio: ${report.speedupRatio.toFixed(2)}x\n`;
    if (report.speedupRatio > 1) {
      result += '(Hardware is faster)\n';
    } else {
      result += '(Software is faster or equal)\n';
    }
  }

  if (report.frameSummary) {
    result += '\nFrame Summary:\n';
    result += ` Software avg: ${report.frameSummary.softwareAvgMs.toFixed(1)} ms\n`;
    if (report.frameSummary.hardwareAvgMs !== null) {
      result += ` Hardware avg: ${report.frameSummary.hardwareAvgMs.toFixed(1)} ms\n`;
    }
    result += ` Software P95: ${report.frameSummary.softwareP95Ms.toFixed(1)} ms\n`;
    if (report.frameSummary.hardwareP95Ms !== null) {
      result += ` Hardware P95: ${report.frameSummary.hardwareP95Ms.toFixed(1)} ms\n`;
    }
  }

  result += '===================================================\n';
  return result;
}

// ────────────────────────────────────────────
// Main Runner
// ────────────────────────────────────────────

export async function runBenchmark(
  config?: BenchmarkConfig,
): Promise<BenchmarkReport> {
  const benchmarkStart = performance.now();
  const gpuMode: GpuMode = config?.gpuMode ?? 'software';
  const outputDir = config?.outputDir ?? DEFAULT_OUTPUT_DIR;
  const collectFrameTimings = config?.collectFrameTimings ?? true;

  // 1. Read version from package.json
  let version: string;
  try {
    version = await readPackageVersion();
  } catch (err) {
    throw err instanceof BenchmarkError
      ? err
      : new BenchmarkError('ENVIRONMENT_PROBE_FAILED', 'Failed to read package.json', err instanceof Error ? err : undefined);
  }

  // 2. Collect environment info
  let envInfo: Omit<EnvironmentInfo, 'chromiumVersion'>;
  try {
    envInfo = await collectEnvironmentInfo(config?.ffmpegPath);
  } catch (err) {
    throw new BenchmarkError(
      'ENVIRONMENT_PROBE_FAILED',
      'Failed to collect environment info',
      err instanceof Error ? err : undefined,
    );
  }

  // 3. Create output directory
  try {
    await fsp.mkdir(outputDir, { recursive: true });
  } catch (err) {
    throw new BenchmarkError(
      'REPORT_WRITE_FAILED',
      `Cannot create output directory: ${outputDir}`,
      err instanceof Error ? err : undefined,
    );
  }

  // Verify output directory is writable
  try {
    const testFile = path.join(outputDir, '.write-test');
    await fsp.writeFile(testFile, 'test');
    await fsp.unlink(testFile);
  } catch (err) {
    throw new BenchmarkError(
      'REPORT_WRITE_FAILED',
      `Output directory is not writable: ${outputDir}`,
      err instanceof Error ? err : undefined,
    );
  }

  // 4. Generate test assets
  const assetStart = performance.now();
  const assetDir = path.join(outputDir, 'benchmark-assets');
  let assetMap: Map<string, string>;
  try {
    assetMap = await generateBenchmarkAssets(assetDir);
  } catch (err) {
    if (err instanceof BenchmarkError) throw err;
    throw new BenchmarkError(
      'ASSET_GENERATION_FAILED',
      'Failed to generate benchmark assets',
      err instanceof Error ? err : undefined,
    );
  }
  const assetGenerationMs = performance.now() - assetStart;

  // 5. Generate manifest with actual asset paths
  let effectiveParams: BenchmarkParameters;
  if (config?.parametersOverride) {
    const merged = { ...REFERENCE_PARAMS, ...config.parametersOverride };
    merged.totalFrames = merged.fps * merged.durationSeconds;
    effectiveParams = merged;
  } else {
    effectiveParams = { ...REFERENCE_PARAMS };
  }
  const manifest = generateReferenceManifest(assetDir, config?.parametersOverride);

  // 6. Set up registries
  let geometryRegistry: GeometryRegistry;
  let cameraRegistry: CameraPathRegistry;
  let manifestRegistry: ManifestRegistry;

  try {
    geometryRegistry = config?.geometryRegistry ?? await getDefaultGeometryRegistry();
    cameraRegistry = config?.cameraRegistry ?? await getDefaultCameraRegistry();
    manifestRegistry = config?.registry ?? createDefaultManifestRegistry(geometryRegistry, cameraRegistry);
  } catch (err) {
    throw new BenchmarkError(
      'RENDER_FAILED',
      'Failed to set up registries',
      err instanceof Error ? err : undefined,
    );
  }

  // 7. Resolve rendering config
  const renderingConfig = resolveRenderingConfig(gpuMode);

  // 8. Set up frame timing collection
  const frameTimings: FrameTiming[] = [];
  let lastFrameTime = 0;

  const outputVideoPath = path.resolve(outputDir, 'benchmark-output.mp4');

  // 9. Create and run orchestrator
  let orchestratorResult: OrchestratorResult;
  try {
    const orchestrator = new Orchestrator({
      manifest,
      registry: manifestRegistry,
      geometryRegistry,
      cameraRegistry,
      outputPath: outputVideoPath,
      assetsDir: assetDir,
      gpu: renderingConfig.bridgeGpu,
      ffmpegPath: config?.ffmpegPath,
      chromiumPath: config?.chromiumPath,
      skipValidation: false,
      debug: false,
      onProgress: (progress: RenderProgress) => {
        if (collectFrameTimings) {
          const currentTime = progress.elapsedMs;
          const frameDuration = progress.frame === 0
            ? currentTime
            : currentTime - lastFrameTime;
          lastFrameTime = currentTime;

          frameTimings.push({
            frame: progress.frame,
            totalMs: frameDuration,
            activeSceneIds: [...progress.activeSceneIds],
          });
        }

        // Forward to caller's onProgress
        if (config?.onProgress) {
          return config.onProgress(progress);
        }
      },
    });

    orchestratorResult = await orchestrator.render();
  } catch (err) {
    if (err instanceof OrchestratorError) {
      throw new BenchmarkError(
        'RENDER_FAILED',
        `Benchmark render failed: ${err.message}`,
        err,
      );
    }
    throw new BenchmarkError(
      'RENDER_FAILED',
      'Benchmark render failed with unexpected error',
      err instanceof Error ? err : undefined,
    );
  }

  // 10. Extract Chromium version from rendererInfo
  const chromiumVersion = orchestratorResult.rendererInfo.webglVersion || 'unknown';

  // Try to get actual browser version - we'll use webglVersion as fallback
  const environment: EnvironmentInfo = {
    ...envInfo,
    chromiumVersion,
  };

  // 11. Compute statistics
  const isSoftware = deriveSoftwareRenderer(orchestratorResult.rendererInfo.gpuRenderer);

  let medianFrameMs: number | null = null;
  let p95FrameMs: number | null = null;
  let p99FrameMs: number | null = null;
  let maxFrameMs: number | null = null;
  let minFrameMs: number | null = null;
  let stddevFrameMs: number | null = null;

  if (collectFrameTimings && frameTimings.length > 0) {
    const stats = computeStatistics(frameTimings);
    medianFrameMs = stats.median;
    p95FrameMs = stats.p95;
    p99FrameMs = stats.p99;
    maxFrameMs = stats.max;
    minFrameMs = stats.min;
    stddevFrameMs = stats.stddev;
  }

  const totalFrames = orchestratorResult.totalFrames;
  const renderLoopMs = orchestratorResult.renderDurationMs;

  const timing: TimingResults = {
    totalBenchmarkMs: performance.now() - benchmarkStart,
    renderLoopMs,
    orchestratorTotalMs: orchestratorResult.totalDurationMs,
    averageFrameMs: orchestratorResult.averageFrameMs,
    medianFrameMs,
    p95FrameMs,
    p99FrameMs,
    maxFrameMs,
    minFrameMs,
    stddevFrameMs,
    throughputFps: totalFrames / (renderLoopMs / 1000),
    assetGenerationMs,
    totalCaptureMs: orchestratorResult.captureStats.totalCaptureMs,
    averageCaptureMs: orchestratorResult.captureStats.averageCaptureMs,
  };

  // 12. Compliance assessment
  const compliance = computeCompliance(timing.orchestratorTotalMs, timing.averageFrameMs);

  // 13. Build report
  const report: BenchmarkReport = {
    timestamp: new Date().toISOString(),
    version,
    parameters: { ...effectiveParams },
    environment,
    rendererInfo: orchestratorResult.rendererInfo,
    isSoftwareRenderer: isSoftware,
    gpuMode: {
      requested: gpuMode,
      actual: isSoftware ? 'software' : 'hardware',
    },
    timing,
    captureStats: orchestratorResult.captureStats,
    compliance,
    outputVideoPath: path.resolve(outputVideoPath),
    frameTimingsCsvPath: null,
  };

  if (collectFrameTimings && frameTimings.length > 0) {
    report.frameTimings = frameTimings;
  }

  // 14. Write frame timings CSV
  if (collectFrameTimings && frameTimings.length > 0) {
    const csvPath = path.resolve(outputDir, 'frame-timings.csv');
    try {
      await fsp.writeFile(csvPath, frameTimingsToCsv(frameTimings));
      report.frameTimingsCsvPath = csvPath;
    } catch (err) {
      // Non-fatal: CSV write failure doesn't invalidate the benchmark
    }
  }

  // 15. Write report JSON
  try {
    const reportPath = path.resolve(outputDir, 'benchmark-report.json');
    // Update totalBenchmarkMs to final value
    report.timing.totalBenchmarkMs = performance.now() - benchmarkStart;
    await fsp.writeFile(reportPath, JSON.stringify(report, null, 2));
  } catch (err) {
    throw new BenchmarkError(
      'REPORT_WRITE_FAILED',
      `Failed to write benchmark report: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  }

  return report;
}

// ────────────────────────────────────────────
// Comparison Benchmark
// ────────────────────────────────────────────

export async function runComparisonBenchmark(
  config?: Omit<BenchmarkConfig, 'gpuMode'>,
): Promise<ComparisonReport> {
  const baseOutputDir = config?.outputDir ?? DEFAULT_OUTPUT_DIR;

  // Run software first (always succeeds)
  const softwareReport = await runBenchmark({
    ...config,
    gpuMode: 'software',
    outputDir: path.join(baseOutputDir, 'software'),
  });

  // Attempt hardware
  let hardwareReport: BenchmarkReport | null = null;
  let hardwareError: string | undefined;

  try {
    hardwareReport = await runBenchmark({
      ...config,
      gpuMode: 'hardware',
      outputDir: path.join(baseOutputDir, 'hardware'),
    });
  } catch (err) {
    hardwareError = err instanceof Error ? err.message : String(err);
  }

  const hardwareFellBackToSoftware = hardwareReport !== null && hardwareReport.isSoftwareRenderer;

  const speedupRatio = hardwareReport !== null
    ? softwareReport.timing.renderLoopMs / hardwareReport.timing.renderLoopMs
    : null;

  // Frame summary
  let frameSummary: ComparisonReport['frameSummary'] = null;
  if (softwareReport.timing.p95FrameMs !== null) {
    frameSummary = {
      softwareAvgMs: softwareReport.timing.averageFrameMs,
      hardwareAvgMs: hardwareReport?.timing.averageFrameMs ?? null,
      softwareP95Ms: softwareReport.timing.p95FrameMs,
      hardwareP95Ms: hardwareReport?.timing.p95FrameMs ?? null,
    };
  }

  return {
    software: softwareReport,
    hardware: hardwareReport,
    hardwareError,
    hardwareFellBackToSoftware,
    speedupRatio,
    frameSummary,
  };
}
