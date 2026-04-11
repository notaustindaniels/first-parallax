#!/usr/bin/env node

/**
 * depthkit CLI — Commander-based CLI with render, validate, and preview commands.
 * OBJ-046 — CLI Interface
 *
 * @module
 */

import { Command, CommanderError } from 'commander';
import * as fs from 'node:fs';
import * as fsPromises from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  Orchestrator,
  OrchestratorError,
} from './engine/orchestrator.js';
import type {
  OrchestratorConfig,
  RenderProgress,
} from './engine/orchestrator.js';
import { loadManifestFromFile } from './manifest/loader.js';
import type { Manifest } from './manifest/schema.js';
import { initRegistries } from './cli/registry-init.js';
import {
  formatRenderResult,
  formatValidationSuccess,
  formatValidationErrors,
  formatOrchestratorError,
  formatProgress,
} from './cli/format.js';
import { setColorEnabled } from './cli/colors.js';
import { resolveRenderingConfig } from './engine/rendering-config.js';
import type { GpuMode } from './engine/rendering-config.js';

// ────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────

const VALID_GPU_MODES = ['software', 'hardware', 'auto'] as const;
const VALID_PRESETS = [
  'ultrafast', 'superfast', 'veryfast', 'faster', 'fast',
  'medium', 'slow', 'slower', 'veryslow',
] as const;

// ────────────────────────────────────────────
// Version reading
// ────────────────────────────────────────────

function readPackageVersion(): string {
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const candidates = [
      path.resolve(__dirname, '..', 'package.json'),
      path.resolve(__dirname, 'package.json'),
      path.resolve(__dirname, '..', '..', 'package.json'),
    ];
    for (const candidate of candidates) {
      try {
        const content = fs.readFileSync(candidate, 'utf-8');
        const pkg = JSON.parse(content);
        if (pkg.version) return pkg.version;
      } catch {
        // try next
      }
    }
  } catch {
    // fallback
  }
  return '0.1.0';
}

// ────────────────────────────────────────────
// GPU mode mapping (D4)
// ────────────────────────────────────────────

function mapGpuMode(mode: string): boolean {
  switch (mode) {
    case 'hardware': return true;
    case 'software': return false;
    case 'auto': return false; // V1 simplification
    default: return false;
  }
}

// ────────────────────────────────────────────
// Argument validation helpers
// ────────────────────────────────────────────

function parseWidth(value: string): number {
  const num = parseInt(value, 10);
  if (isNaN(num) || num <= 0 || !Number.isInteger(num)) {
    throw new CommanderError(1, 'INVALID_WIDTH', `Width must be a positive integer. Got: ${value}`);
  }
  return num;
}

function parseHeight(value: string): number {
  const num = parseInt(value, 10);
  if (isNaN(num) || num <= 0 || !Number.isInteger(num)) {
    throw new CommanderError(1, 'INVALID_HEIGHT', `Height must be a positive integer. Got: ${value}`);
  }
  return num;
}

function parseFps(value: string): number {
  const num = parseInt(value, 10);
  if (isNaN(num) || num < 1 || num > 120 || !Number.isInteger(num)) {
    throw new CommanderError(1, 'INVALID_FPS', `FPS must be an integer between 1 and 120. Got: ${value}`);
  }
  return num;
}

function parseCrf(value: string): number {
  const num = parseInt(value, 10);
  if (isNaN(num) || num < 0 || num > 51) {
    throw new CommanderError(1, 'INVALID_CRF', `CRF must be between 0 and 51. Got: ${value}`);
  }
  return num;
}

function parseGpu(value: string): string {
  if (!(VALID_GPU_MODES as readonly string[]).includes(value)) {
    throw new CommanderError(1, 'INVALID_GPU', `GPU mode must be one of: ${VALID_GPU_MODES.join(', ')}. Got: ${value}`);
  }
  return value;
}

function parsePreset(value: string): string {
  if (!(VALID_PRESETS as readonly string[]).includes(value)) {
    throw new CommanderError(1, 'INVALID_PRESET', `Encoding preset must be one of: ${VALID_PRESETS.join(', ')}. Got: ${value}`);
  }
  return value;
}

// ────────────────────────────────────────────
// SIGINT handling (D10)
// ────────────────────────────────────────────

let sigintCount = 0;
let cancelRequested = false;
let sigintHandler: (() => void) | null = null;

function installSigintHandler(): void {
  sigintCount = 0;
  cancelRequested = false;

  sigintHandler = () => {
    sigintCount++;
    if (sigintCount === 1) {
      cancelRequested = true;
      process.stderr.write('\nGracefully cancelling... (press Ctrl+C again to force)\n');
    } else {
      process.exit(1);
    }
  };

  process.on('SIGINT', sigintHandler);
}

function removeSigintHandler(): void {
  if (sigintHandler) {
    process.removeListener('SIGINT', sigintHandler);
    sigintHandler = null;
  }
}

// ────────────────────────────────────────────
// createProgram (exported for testability, AC-30)
// ────────────────────────────────────────────

/**
 * Creates and configures the Commander program instance.
 * Exported for testing — allows invoking CLI commands programmatically
 * without spawning a child process.
 *
 * The returned program has exitOverride() enabled. Instead of calling
 * process.exit(), Commander throws a CommanderError with exitCode and
 * message.
 *
 * @returns Configured Commander.Command instance with all commands registered.
 */
export function createProgram(): Command {
  const version = readPackageVersion();

  const program = new Command();
  program
    .name('depthkit')
    .description('2.5D parallax video engine')
    .version(version)
    .exitOverride();

  // Global options
  program
    .option('-v, --verbose', 'Enable verbose output', false)
    .option('--debug', 'Enable debug output (implies verbose)', false)
    .option('--color', 'Force color output')
    .option('--no-color', 'Disable color output');

  // ── render command ────────────────────────
  program
    .command('render')
    .description('Render a manifest to an MP4 file')
    .argument('<manifest>', 'Path to the manifest JSON file')
    .option('-o, --output <path>', 'Output MP4 file path', './output.mp4')
    .option('-W, --width <n>', 'Override composition width', parseWidth)
    .option('-H, --height <n>', 'Override composition height', parseHeight)
    .option('--fps <n>', 'Override composition FPS', parseFps)
    .option('-a, --assets-dir <path>', 'Base directory for resolving relative image paths')
    .option('--gpu <mode>', 'GPU mode: software, hardware, auto', parseGpu, 'software')
    .option('--preset <name>', 'H.264 encoding preset', parsePreset, 'medium')
    .option('--crf <n>', 'Constant Rate Factor (0-51)', parseCrf, 23)
    .option('--ffmpeg-path <path>', 'Path to FFmpeg binary')
    .option('--chromium-path <path>', 'Path to Chromium executable')
    .option('--material-side <side>', 'Material side: front or double (default: double)')
    .action(async (manifestPath: string, options: Record<string, unknown>) => {
      const globalOpts = program.opts();
      const isDebug = !!(globalOpts.debug || options.debug);
      const isVerbose = isDebug || !!(globalOpts.verbose || options.verbose);
      const useColor = resolveColor(globalOpts);
      setColorEnabled(useColor);

      try {
        await handleRender(manifestPath, { ...options, verbose: isVerbose, debug: isDebug }, useColor);
      } catch (err) {
        if (err instanceof CommanderError) throw err;
        handleFatalError(err, isVerbose, useColor);
      }
    });

  // ── validate command ──────────────────────
  program
    .command('validate')
    .description('Validate a manifest without rendering')
    .argument('<manifest>', 'Path to the manifest JSON file')
    .action(async (manifestPath: string) => {
      const globalOpts = program.opts();
      const isDebug = !!(globalOpts.debug);
      const isVerbose = isDebug || !!(globalOpts.verbose);
      const useColor = resolveColor(globalOpts);
      setColorEnabled(useColor);

      try {
        await handleValidate(manifestPath, { verbose: isVerbose }, useColor);
      } catch (err) {
        if (err instanceof CommanderError) throw err;
        handleFatalError(err, isVerbose, useColor);
      }
    });

  // ── preview command ───────────────────────
  program
    .command('preview')
    .description('Serve the Three.js scene for real-time preview')
    .argument('<manifest>', 'Path to the manifest JSON file')
    .option('-p, --port <n>', 'HTTP server port', (v: string) => parseInt(v, 10), 3000)
    .option('--open', 'Open preview in default browser', false)
    .action(async (manifestPath: string, options: Record<string, unknown>) => {
      const globalOpts = program.opts();
      const isDebug = !!(globalOpts.debug);
      const isVerbose = isDebug || !!(globalOpts.verbose);
      const useColor = resolveColor(globalOpts);
      setColorEnabled(useColor);

      try {
        await handlePreview(manifestPath, { ...options, verbose: isVerbose }, useColor);
      } catch (err) {
        if (err instanceof CommanderError) throw err;
        handleFatalError(err, isVerbose, useColor);
      }
    });

  return program;
}

// ────────────────────────────────────────────
// Color resolution
// ────────────────────────────────────────────

function resolveColor(opts: Record<string, unknown>): boolean {
  if (opts.color === false) return false;
  if (opts.color === true) return true;
  return process.stdout.isTTY === true;
}

// ────────────────────────────────────────────
// Command handlers
// ────────────────────────────────────────────

async function handleRender(
  manifestPath: string,
  options: Record<string, unknown>,
  color: boolean,
): Promise<void> {
  const verbose = !!(options.verbose);
  const debug = !!(options.debug);

  // Initialize registries
  const bundle = initRegistries();

  // Resolve manifest path
  const resolvedManifestPath = path.resolve(manifestPath);

  // Check manifest file existence
  try {
    await fsPromises.access(resolvedManifestPath, fs.constants.R_OK);
  } catch {
    const msg = `Manifest file not found: ${resolvedManifestPath}`;
    process.stderr.write(msg + '\n');
    throw new CommanderError(1, 'MANIFEST_NOT_FOUND', msg);
  }

  // Load and validate manifest
  const result = await loadManifestFromFile(resolvedManifestPath, bundle.manifestRegistry);
  if (!result.success) {
    const formatted = formatValidationErrors(
      result.errors.filter(e => e.severity === 'error'),
      color,
    );
    process.stderr.write(formatted + '\n');
    throw new CommanderError(1, 'VALIDATION_FAILED', 'Manifest validation failed');
  }

  const manifest = result.manifest;

  // Apply overrides (D2: post-validation)
  if (options.width !== undefined) {
    (manifest.composition as Record<string, unknown>).width = options.width as number;
  }
  if (options.height !== undefined) {
    (manifest.composition as Record<string, unknown>).height = options.height as number;
  }
  if (options.fps !== undefined) {
    (manifest.composition as Record<string, unknown>).fps = options.fps as number;
  }

  // Resolve assets dir (D9)
  const assetsDir = options.assetsDir
    ? path.resolve(options.assetsDir as string)
    : path.dirname(resolvedManifestPath);

  const outputPath = path.resolve(options.output as string || './output.mp4');
  const gpuMode = (options.gpu as string || 'software') as GpuMode;
  const preset = options.preset as string || 'medium';
  const crf = options.crf as number ?? 23;

  // Resolve rendering config (software/hardware/auto flags)
  const renderingConfig = resolveRenderingConfig(gpuMode);

  // Build orchestrator config
  const config: OrchestratorConfig = {
    manifest,
    registry: bundle.manifestRegistry,
    geometryRegistry: bundle.geometryRegistry,
    cameraRegistry: bundle.cameraRegistry,
    outputPath,
    assetsDir,
    gpu: renderingConfig.bridgeGpu,
    extraArgs: renderingConfig.extraArgs,
    encodingPreset: preset as OrchestratorConfig['encodingPreset'],
    crf,
    debug,
    skipValidation: true, // Already validated above
    ffmpegPath: options.ffmpegPath as string | undefined,
    chromiumPath: options.chromiumPath as string | undefined,
    onProgress: createProgressCallback(color),
    materialSide: (options.materialSide as 'front' | 'double' | undefined),
  };

  // Install SIGINT handler
  installSigintHandler();

  try {
    // Render
    const orchestrator = new Orchestrator(config);
    const renderResult = await orchestrator.render();

    // Clear progress line
    if (process.stderr.isTTY) {
      process.stderr.write('\r\x1b[K');
    }

    // Get file size
    let fileSizeBytes = 0;
    try {
      const stat = await fsPromises.stat(renderResult.outputPath);
      fileSizeBytes = stat.size;
    } catch {
      // File might not exist in edge cases
    }

    // Gather verbose info
    const geometryTypes = [...new Set(manifest.scenes.map((s: { geometry: string }) => s.geometry))];
    const verboseInfo = {
      encodingPreset: preset,
      crf,
      sceneCount: manifest.scenes.length,
      geometryTypes,
    };

    // Format and output result
    const formatted = formatRenderResult(renderResult, fileSizeBytes, verbose, color, verboseInfo);
    process.stdout.write(formatted + '\n');
  } finally {
    removeSigintHandler();
  }
}

async function handleValidate(
  manifestPath: string,
  options: Record<string, unknown>,
  color: boolean,
): Promise<void> {
  // Initialize registries
  const bundle = initRegistries();

  // Resolve manifest path
  const resolvedManifestPath = path.resolve(manifestPath);

  // Load and validate manifest
  const result = await loadManifestFromFile(resolvedManifestPath, bundle.manifestRegistry);
  if (!result.success) {
    const errors = result.errors.filter(e => e.severity === 'error');
    const formatted = formatValidationErrors(
      errors.length > 0 ? errors : result.errors,
      color,
    );
    process.stderr.write(formatted + '\n');
    throw new CommanderError(1, 'VALIDATION_FAILED', 'Manifest validation failed');
  }

  const manifest = result.manifest;
  const warnings = result.warnings;

  // Format and output
  const formatted = formatValidationSuccess(manifest, warnings, color);
  process.stdout.write(formatted + '\n');
}

async function handlePreview(
  manifestPath: string,
  options: Record<string, unknown>,
  color: boolean,
): Promise<void> {
  // Initialize registries
  const bundle = initRegistries();

  // Resolve manifest path
  const resolvedManifestPath = path.resolve(manifestPath);

  // Load and validate manifest
  const result = await loadManifestFromFile(resolvedManifestPath, bundle.manifestRegistry);
  if (!result.success) {
    const errors = result.errors.filter(e => e.severity === 'error');
    const formatted = formatValidationErrors(
      errors.length > 0 ? errors : result.errors,
      color,
    );
    process.stderr.write(formatted + '\n');
    throw new CommanderError(1, 'VALIDATION_FAILED', 'Manifest validation failed');
  }

  // Attempt to dynamically import preview server (OBJ-082)
  try {
    // Dynamic import: from dist/cli.js -> dist/preview/server.js
    const modulePath = './preview/server.js';
    const previewModule = await import(/* webpackIgnore: true */ modulePath) as Record<string, unknown>;
    if (previewModule && typeof previewModule.startPreview === 'function') {
      const port = typeof options.port === 'number' ? options.port : 3000;
      await (previewModule.startPreview as (m: unknown, p: number, o: boolean) => Promise<void>)(
        result.manifest, port, !!(options.open),
      );
      return;
    }
  } catch {
    // Module doesn't exist — print stub message
  }

  process.stdout.write('ℹ Preview server not yet implemented. Use \'depthkit render\' for full rendering.\n');
}

// ────────────────────────────────────────────
// Progress callback (D5)
// ────────────────────────────────────────────

function createProgressCallback(color: boolean): (progress: RenderProgress) => boolean | void {
  return (progress: RenderProgress): boolean | void => {
    if (cancelRequested) {
      return false;
    }

    if (process.stderr.isTTY) {
      const line = formatProgress(progress, color);
      process.stderr.write(`\r${line}`);
    }
  };
}

// ────────────────────────────────────────────
// Error handling
// ────────────────────────────────────────────

function handleFatalError(err: unknown, verbose: boolean, color: boolean): never {
  setColorEnabled(color);

  if (err instanceof OrchestratorError) {
    const formatted = formatOrchestratorError(err, verbose, color);
    process.stderr.write(formatted + '\n');

    if (err.code === 'CANCELLED') {
      process.stderr.write('Render cancelled.\n');
    }

    throw new CommanderError(1, err.code, err.message);
  }

  // Unexpected error
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Unexpected error: ${message}\n`);
  if (verbose && err instanceof Error && err.stack) {
    process.stderr.write(err.stack + '\n');
  }
  throw new CommanderError(1, 'UNEXPECTED_ERROR', message);
}

// ────────────────────────────────────────────
// Entry point (runs when executed directly)
// ────────────────────────────────────────────

// Only run entry-point parse when this module is the main entry
// This check avoids running parse() when imported for testing
const isMainModule = (() => {
  try {
    const currentFile = fileURLToPath(import.meta.url);
    const mainFile = process.argv[1];
    if (!mainFile) return false;
    return path.resolve(currentFile) === path.resolve(mainFile);
  } catch {
    return false;
  }
})();

if (isMainModule) {
  const program = createProgram();
  try {
    await program.parseAsync(process.argv);
  } catch (err) {
    if (err instanceof CommanderError) {
      process.exit(err.exitCode);
    }
    process.exit(1);
  }
}
