/**
 * Output formatting for depthkit CLI.
 * Handles render results, validation output, progress bars, and error formatting.
 *
 * @module
 */

import type { OrchestratorResult, RenderProgress } from '../engine/orchestrator.js';
import { OrchestratorError } from '../engine/orchestrator.js';
import type { Manifest, ManifestError } from '../manifest/schema.js';
import { red, green, yellow, cyan, bold, dim } from './colors.js';

// Braille dot spinner characters
const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

/**
 * Formats a file size in bytes into a human-readable string.
 * e.g., 1024 → "1.0 KB", 13042688 → "12.4 MB"
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  let unitIndex = 0;
  let value = bytes;
  while (value >= k && unitIndex < units.length - 1) {
    value /= k;
    unitIndex++;
  }
  if (unitIndex === 0) {
    return `${Math.round(value)} B`;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * Formats a duration in milliseconds into a human-readable string.
 * e.g., 512000 → "8m 32s", 1500 → "1.5s", 45 → "45ms"
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }

  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  // Less than a minute, show decimal seconds
  const secs = ms / 1000;
  return `${secs.toFixed(1)}s`;
}

/**
 * Optional verbose metadata not available in OrchestratorResult itself.
 */
export interface VerboseRenderInfo {
  encodingPreset?: string;
  crf?: number;
  sceneCount?: number;
  geometryTypes?: string[];
}

/**
 * Formats an OrchestratorResult into a human-readable summary string.
 */
export function formatRenderResult(
  result: OrchestratorResult,
  fileSizeBytes: number,
  verbose: boolean,
  color: boolean,
  verboseInfo?: VerboseRenderInfo,
): string {
  const lines: string[] = [];

  const check = color ? green('✓') : '✓';
  const outputPath = result.outputPath;
  const durationStr = formatDuration(result.totalDurationMs);
  const fileSizeStr = formatFileSize(fileSizeBytes);
  const fps = Math.round(result.videoDurationSeconds > 0
    ? result.totalFrames / result.videoDurationSeconds
    : 30);

  lines.push(
    `${check} Rendered ${result.totalFrames} frames in ${durationStr} → ${outputPath}`,
  );

  // Derive width/height from rendererInfo
  const canvasSize = result.rendererInfo.canvasSize;
  const width = canvasSize[0];
  const height = canvasSize[1];

  lines.push(
    `  Duration: ${result.videoDurationSeconds.toFixed(2)}s | Resolution: ${width}×${height} | FPS: ${fps}`,
  );
  lines.push(
    `  Avg frame: ${Math.round(result.averageFrameMs)}ms | File size: ${fileSizeStr}`,
  );

  if (verbose) {
    const preset = verboseInfo?.encodingPreset ?? 'medium';
    const crf = verboseInfo?.crf ?? 23;

    if (verboseInfo?.sceneCount !== undefined || verboseInfo?.geometryTypes) {
      const geoStr = verboseInfo?.geometryTypes?.join(', ') ?? '';
      if (verboseInfo?.sceneCount !== undefined) {
        lines.push(`  Scenes: ${verboseInfo.sceneCount}${geoStr ? ` | Geometry types: ${geoStr}` : ''}`);
      }
    }

    lines.push(
      `  Capture strategy: ${result.captureStats.strategy} | Encoding preset: ${preset} | CRF: ${crf}`,
    );

    const rendererStr = result.rendererInfo.gpuRenderer;
    const renderMode = rendererStr.toLowerCase().includes('swiftshader') ? 'software' : 'hardware';
    lines.push(
      `  WebGL: ${rendererStr} (${renderMode}) | ${result.rendererInfo.webglVersion}`,
    );

    if (result.audioResult) {
      lines.push(`  Audio: muxed`);
    } else {
      lines.push(`  Audio: none`);
    }

    lines.push(`  Warnings: ${result.warnings.length}`);
  }

  return lines.join('\n');
}

/**
 * Formats a successful validation result into a human-readable summary.
 */
export function formatValidationSuccess(
  manifest: Manifest,
  warnings: ManifestError[],
  color: boolean,
): string {
  const lines: string[] = [];
  const check = color ? green('✓') : '✓';
  const sceneCount = manifest.scenes.length;

  // Compute total duration
  let totalDuration = 0;
  for (const scene of manifest.scenes) {
    const end = scene.start_time + scene.duration;
    if (end > totalDuration) totalDuration = end;
  }

  // Count geometry usage
  const geoCounts = new Map<string, number>();
  const camCounts = new Map<string, number>();
  for (const scene of manifest.scenes) {
    geoCounts.set(scene.geometry, (geoCounts.get(scene.geometry) ?? 0) + 1);
    camCounts.set(scene.camera, (camCounts.get(scene.camera) ?? 0) + 1);
  }

  const geoSummary = Array.from(geoCounts.entries())
    .map(([name, count]) => `${name} (${count})`)
    .join(', ');
  const camSummary = Array.from(camCounts.entries())
    .map(([name, count]) => `${name} (${count})`)
    .join(', ');

  if (warnings.length > 0) {
    lines.push(
      `${check} Manifest valid with ${warnings.length} warning(s): ${sceneCount} scenes, ${totalDuration.toFixed(2)}s total duration`,
    );
    for (const w of warnings) {
      const warnPrefix = color ? yellow('⚠') : '⚠';
      lines.push(`  ${warnPrefix} ${w.path}: ${w.message} (${w.code})`);
    }
  } else {
    lines.push(
      `${check} Manifest valid: ${sceneCount} scenes, ${totalDuration.toFixed(2)}s total duration`,
    );
  }

  lines.push(`  Geometries: ${geoSummary}`);
  lines.push(`  Cameras: ${camSummary}`);

  return lines.join('\n');
}

/**
 * Formats validation errors into a human-readable error report.
 */
export function formatValidationErrors(
  errors: ManifestError[],
  color: boolean,
): string {
  const lines: string[] = [];

  const errorPrefix = color ? red('✗') : '✗';
  lines.push(
    `${errorPrefix} Manifest validation failed (${errors.length} error(s)):`,
  );

  for (const err of errors) {
    lines.push(
      `  ${errorPrefix} ${err.path}: ${err.message} (${err.code})`,
    );
  }

  return lines.join('\n');
}

/**
 * Formats an OrchestratorError into a human-readable error message.
 */
export function formatOrchestratorError(
  error: OrchestratorError,
  verbose: boolean,
  color: boolean,
): string {
  const lines: string[] = [];
  const errorPrefix = color ? red('✗') : '✗';

  if (error.code === 'MANIFEST_INVALID' && error.validationErrors) {
    lines.push(formatValidationErrors(error.validationErrors, color));
  } else {
    lines.push(`${errorPrefix} ${error.code}: ${error.message}`);

    if (error.frame >= 0) {
      lines.push(`  Frame: ${error.frame}`);
    }

    if (verbose && error.cause) {
      lines.push(`  Cause: ${error.cause.message}`);
      if (error.cause.stack) {
        lines.push(dim(`  ${error.cause.stack}`));
      }
    }
  }

  return lines.join('\n');
}

/**
 * Formats a render progress update for terminal display.
 * Returns a single-line string suitable for overwriting via \r.
 */
export function formatProgress(
  progress: RenderProgress,
  color: boolean,
): string {
  const { frame, totalFrames, ratio, estimatedRemainingMs } = progress;

  // Spinner
  const spinnerIdx = frame % SPINNER_FRAMES.length;
  const spinner = SPINNER_FRAMES[spinnerIdx];

  // Progress bar (16 chars wide)
  const barWidth = 16;
  const filled = Math.round(ratio * barWidth);
  const empty = barWidth - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);

  // Percentage
  const pct = Math.round(ratio * 100);

  // Frame counter
  const frameStr = `Frame ${frame}/${totalFrames}`;

  // ETA
  let eta: string;
  if (frame === 0 && totalFrames > 1) {
    eta = 'calculating...';
  } else if (estimatedRemainingMs <= 0 || pct >= 100) {
    eta = '0s remaining';
  } else {
    eta = `${formatDuration(estimatedRemainingMs)} remaining`;
  }

  return `${spinner} Rendering [${bar}] ${pct}% | ${frameStr} | ${eta}`;
}
