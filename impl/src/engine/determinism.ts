/**
 * Deterministic Output Verification — OBJ-073
 *
 * Utility module for deterministic rendering verification.
 * Used programmatically by integration tests and available for
 * future CLI integration (deferred to OBJ-083 or similar).
 *
 * Verification strategy: post-hoc comparison. Render N times to
 * N output MP4s, then compare decoded frame content using FFmpeg's
 * framemd5 muxer and psnr filter. This avoids any modification to
 * the Orchestrator's internals.
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import * as crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';

import type { OrchestratorConfig, OrchestratorResult } from './orchestrator.js';
import { Orchestrator } from './orchestrator.js';
import { resolveFFmpegPath } from './ffmpeg-encoder.js';

// ────────────────────────────────────────────
// Error Types
// ────────────────────────────────────────────

export type VerifyDeterminismError =
  | 'ALL_RUNS_FAILED'
  | 'INSUFFICIENT_RUNS'
  | 'FRAME_COUNT_MISMATCH'
  | 'FFMPEG_ANALYSIS_FAILED';

export class DeterminismError extends Error {
  readonly code: VerifyDeterminismError;
  readonly cause?: Error;

  constructor(code: VerifyDeterminismError, message: string, cause?: Error) {
    super(message);
    this.name = 'DeterminismError';
    this.code = code;
    this.cause = cause;
    Object.setPrototypeOf(this, DeterminismError.prototype);
  }
}

// ────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────

export interface VerifyDeterminismConfig {
  createConfig: (runIndex: number) => OrchestratorConfig;
  runs?: number;
  deterministicEncoding?: boolean;
  ffmpegPath?: string;
  reportDir?: string;
  onRunComplete?: (runIndex: number, totalRuns: number, result: OrchestratorResult) => void;
}

// ────────────────────────────────────────────
// Results
// ────────────────────────────────────────────

export interface FrameComparisonResult {
  totalFrames: number;
  identicalFrames: number;
  divergentFrames: number;
  worstCasePsnrDb?: number;
  divergentFrameIndices: number[];
  verdict: 'byte-identical' | 'visually-indistinguishable' | 'failed';
}

export interface NonDeterminismSource {
  layer: 'rendering' | 'encoding' | 'container-metadata';
  description: string;
  severity: 'blocking' | 'cosmetic';
}

export interface VerifyDeterminismReport {
  timestamp: string;
  runsCompleted: number;
  runsRequested: number;
  config: {
    deterministicEncoding: boolean;
    gpu: boolean;
  };
  encodedComparison: FrameComparisonResult;
  renderDurationsMs: number[];
  outputPaths: string[];
  identifiedSources: NonDeterminismSource[];
  passed: boolean;
  summary: string;
}

// ────────────────────────────────────────────
// Deterministic PRNG — xorshift128
// ────────────────────────────────────────────

export class DeterministicRng {
  private s0: number;
  private s1: number;
  private s2: number;
  private s3: number;

  private constructor(s0: number, s1: number, s2: number, s3: number) {
    this.s0 = s0;
    this.s1 = s1;
    this.s2 = s2;
    this.s3 = s3;
  }

  /**
   * Create from a seed string. The string is hashed (SHA-256)
   * to derive the 128-bit internal state.
   */
  static fromSeed(seed: string): DeterministicRng {
    const hash = crypto.createHash('sha256').update(seed).digest();
    const s0 = hash.readUInt32LE(0) || 1;
    const s1 = hash.readUInt32LE(4) || 1;
    const s2 = hash.readUInt32LE(8) || 1;
    const s3 = hash.readUInt32LE(12) || 1;
    return new DeterministicRng(s0, s1, s2, s3);
  }

  /** Returns a float in [0, 1) deterministically. */
  next(): number {
    // xorshift128 algorithm
    let t = this.s3;
    const s = this.s0;
    this.s3 = this.s2;
    this.s2 = this.s1;
    this.s1 = s;

    t ^= t << 11;
    t ^= t >>> 8;
    t ^= s ^ (s >>> 19);
    this.s0 = t;

    return (t >>> 0) / 4294967296; // divide by 2^32
  }
}

// ────────────────────────────────────────────
// Lower-Level Utilities
// ────────────────────────────────────────────

/**
 * Runs an FFmpeg command and returns { stdout, stderr }.
 */
function runFFmpeg(
  ffmpegBin: string,
  args: string[],
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin, args);
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    proc.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    proc.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      resolve({
        stdout: Buffer.concat(stdoutChunks).toString('utf-8'),
        stderr: Buffer.concat(stderrChunks).toString('utf-8'),
        exitCode: code ?? 1,
      });
    });
  });
}

/**
 * Extracts per-frame MD5 checksums from an encoded MP4 using
 * FFmpeg's framemd5 muxer.
 */
export async function extractFrameMd5s(
  mp4Path: string,
  ffmpegPath?: string,
): Promise<string[]> {
  let ffmpegBin: string;
  try {
    ffmpegBin = ffmpegPath ?? await resolveFFmpegPath();
  } catch (err) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `Failed to resolve FFmpeg path: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  }

  let result: { stdout: string; stderr: string; exitCode: number };
  try {
    result = await runFFmpeg(ffmpegBin, [
      '-i', mp4Path,
      '-an',          // ignore audio
      '-f', 'framemd5',
      '-',
    ]);
  } catch (err) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `Failed to run FFmpeg framemd5: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  }

  if (result.exitCode !== 0) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `FFmpeg framemd5 exited with code ${result.exitCode}: ${result.stderr.slice(0, 500)}`,
    );
  }

  const lines = result.stdout.split('\n');
  const md5s: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // framemd5 format: stream_index, dts, pts, duration, size, md5
    const parts = trimmed.split(',').map(p => p.trim());
    if (parts.length >= 6) {
      const md5 = parts[parts.length - 1].toLowerCase().trim();
      if (/^[0-9a-f]{32}$/.test(md5)) {
        md5s.push(md5);
      }
    }
  }

  if (md5s.length === 0) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      'FFmpeg framemd5 produced no valid frame checksums. The file may not contain a video stream.',
    );
  }

  return md5s;
}

/**
 * Compares frame MD5 arrays across multiple runs (all-pairs comparison).
 */
export function compareFrameMd5s(
  runs: string[][],
): FrameComparisonResult {
  if (runs.length < 2) {
    throw new DeterminismError(
      'INSUFFICIENT_RUNS',
      `Need at least 2 runs for comparison, got ${runs.length}.`,
    );
  }

  const frameCount = runs[0].length;
  for (let i = 1; i < runs.length; i++) {
    if (runs[i].length !== frameCount) {
      throw new DeterminismError(
        'FRAME_COUNT_MISMATCH',
        `Run 0 has ${frameCount} frames but run ${i} has ${runs[i].length} frames.`,
      );
    }
  }

  // Handle zero-frame case
  if (frameCount === 0) {
    return {
      totalFrames: 0,
      identicalFrames: 0,
      divergentFrames: 0,
      worstCasePsnrDb: undefined,
      divergentFrameIndices: [],
      verdict: 'byte-identical',
    };
  }

  const divergentIndices: number[] = [];

  for (let f = 0; f < frameCount; f++) {
    let divergent = false;
    // all-pairs comparison
    for (let i = 0; i < runs.length && !divergent; i++) {
      for (let j = i + 1; j < runs.length && !divergent; j++) {
        if (runs[i][f] !== runs[j][f]) {
          divergent = true;
        }
      }
    }
    if (divergent) {
      divergentIndices.push(f);
    }
  }

  const identicalFrames = frameCount - divergentIndices.length;
  const divergentFrames = divergentIndices.length;

  // Verdict based on MD5 comparison only — PSNR not computed here
  const verdict: FrameComparisonResult['verdict'] =
    divergentFrames === 0 ? 'byte-identical' : 'failed';

  return {
    totalFrames: frameCount,
    identicalFrames,
    divergentFrames,
    worstCasePsnrDb: divergentFrames > 0 ? undefined : undefined,
    divergentFrameIndices: divergentIndices,
    verdict,
  };
}

/**
 * Computes per-frame PSNR between two MP4 files using FFmpeg's psnr filter.
 */
export async function computePerFramePsnr(
  mp4Path1: string,
  mp4Path2: string,
  ffmpegPath?: string,
): Promise<number[]> {
  let ffmpegBin: string;
  try {
    ffmpegBin = ffmpegPath ?? await resolveFFmpegPath();
  } catch (err) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `Failed to resolve FFmpeg path: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  }

  // Create temp stats file
  const statsFile = path.join(os.tmpdir(), `depthkit-psnr-${Date.now()}-${Math.random().toString(36).slice(2)}.log`);

  let result: { stdout: string; stderr: string; exitCode: number };
  try {
    result = await runFFmpeg(ffmpegBin, [
      '-i', mp4Path1,
      '-i', mp4Path2,
      '-lavfi', `psnr=stats_file=${statsFile}`,
      '-f', 'null',
      '-',
    ]);
  } catch (err) {
    // Clean up stats file on error
    try { await fs.unlink(statsFile); } catch { /* ignore */ }
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `Failed to run FFmpeg psnr filter: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  }

  if (result.exitCode !== 0) {
    try { await fs.unlink(statsFile); } catch { /* ignore */ }
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `FFmpeg psnr exited with code ${result.exitCode}: ${result.stderr.slice(0, 500)}`,
    );
  }

  // Parse stats file
  let statsContent: string;
  try {
    statsContent = await fs.readFile(statsFile, 'utf-8');
  } catch (err) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `Failed to read PSNR stats file: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  } finally {
    // Always clean up the stats file
    try { await fs.unlink(statsFile); } catch { /* ignore */ }
  }

  const psnrValues: number[] = [];
  const lines = statsContent.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Format: n:1 mse_avg:0.00 mse_y:0.00 mse_u:0.00 mse_v:0.00 psnr_avg:inf psnr_y:inf psnr_u:inf psnr_v:inf
    const psnrMatch = trimmed.match(/psnr_avg:([\w.]+)/);
    if (psnrMatch) {
      const val = psnrMatch[1];
      if (val === 'inf') {
        psnrValues.push(Infinity);
      } else {
        const num = parseFloat(val);
        if (!isNaN(num)) {
          psnrValues.push(num);
        }
      }
    }
  }

  if (psnrValues.length === 0) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      'FFmpeg psnr filter produced no valid PSNR values.',
    );
  }

  return psnrValues;
}

/**
 * Generates the human-readable summary string for a report.
 */
export function formatSummary(report: VerifyDeterminismReport): string {
  const { encodedComparison, runsCompleted } = report;
  const { verdict, totalFrames, divergentFrames, worstCasePsnrDb } = encodedComparison;

  if (verdict === 'byte-identical') {
    return `Determinism check PASSED: All ${totalFrames} frames byte-identical across ${runsCompleted} runs.`;
  }

  if (verdict === 'visually-indistinguishable') {
    return `Determinism check PASSED: ${divergentFrames} of ${totalFrames} frames diverged (worst PSNR: ${worstCasePsnrDb?.toFixed(1)}dB, visually indistinguishable) across ${runsCompleted} runs.`;
  }

  // failed
  return `Determinism check FAILED: ${divergentFrames} of ${totalFrames} frames diverged (worst PSNR: ${worstCasePsnrDb?.toFixed(1)}dB) across ${runsCompleted} runs.`;
}

// ────────────────────────────────────────────
// Primary Entry Point
// ────────────────────────────────────────────

/**
 * Runs the full deterministic output verification procedure.
 */
export async function verifyDeterminism(
  config: VerifyDeterminismConfig,
): Promise<VerifyDeterminismReport> {
  const runs = config.runs ?? 3;

  // Validate run count synchronously
  if (runs < 2 || runs > 10) {
    throw new RangeError(
      `Run count must be in [2, 10], got ${runs}.`,
    );
  }

  const deterministicEncoding = config.deterministicEncoding ?? true;
  const reportDir = config.reportDir ?? process.cwd();

  let ffmpegBin: string;
  try {
    ffmpegBin = config.ffmpegPath ?? await resolveFFmpegPath();
  } catch (err) {
    throw new DeterminismError(
      'FFMPEG_ANALYSIS_FAILED',
      `Failed to resolve FFmpeg path: ${err instanceof Error ? err.message : String(err)}`,
      err instanceof Error ? err : undefined,
    );
  }

  // Track results
  const successfulRuns: {
    index: number;
    result: OrchestratorResult;
    outputPath: string;
    durationMs: number;
  }[] = [];
  const failedRuns: { index: number; error: unknown }[] = [];

  // Run N renders
  for (let i = 0; i < runs; i++) {
    let orchestratorConfig: OrchestratorConfig;
    try {
      orchestratorConfig = config.createConfig(i);
    } catch (err) {
      failedRuns.push({ index: i, error: err });
      continue;
    }

    try {
      const startMs = performance.now();
      const orchestrator = new Orchestrator(orchestratorConfig);
      const result = await orchestrator.render();
      const durationMs = performance.now() - startMs;

      successfulRuns.push({
        index: i,
        result,
        outputPath: orchestratorConfig.outputPath,
        durationMs,
      });

      if (config.onRunComplete) {
        config.onRunComplete(i, runs, result);
      }
    } catch (err) {
      failedRuns.push({ index: i, error: err });
    }
  }

  // Check minimum successful runs
  if (successfulRuns.length === 0) {
    throw new DeterminismError(
      'ALL_RUNS_FAILED',
      `All ${runs} render runs failed.`,
    );
  }

  if (successfulRuns.length < 2) {
    throw new DeterminismError(
      'INSUFFICIENT_RUNS',
      `Need at least 2 successful runs, got ${successfulRuns.length} of ${runs}.`,
    );
  }

  // Verify frame counts match
  const frameCounts = successfulRuns.map(r => r.result.totalFrames);
  const firstCount = frameCounts[0];
  for (let i = 1; i < frameCounts.length; i++) {
    if (frameCounts[i] !== firstCount) {
      throw new DeterminismError(
        'FRAME_COUNT_MISMATCH',
        `Run 0 produced ${firstCount} frames but run ${successfulRuns[i].index} produced ${frameCounts[i]} frames.`,
      );
    }
  }

  // Extract frame MD5s from each output
  const allMd5s: string[][] = [];
  for (const run of successfulRuns) {
    try {
      const md5s = await extractFrameMd5s(run.outputPath, ffmpegBin);
      allMd5s.push(md5s);
    } catch (err) {
      throw new DeterminismError(
        'FFMPEG_ANALYSIS_FAILED',
        `Failed to extract frame MD5s from run ${run.index}: ${err instanceof Error ? err.message : String(err)}`,
        err instanceof Error ? err : undefined,
      );
    }
  }

  // Compare MD5s
  let comparison = compareFrameMd5s(allMd5s);

  // If divergent, compute PSNR
  const identifiedSources: NonDeterminismSource[] = [];

  if (comparison.divergentFrames > 0) {
    // Compute PSNR between all pairs and find worst case
    let worstPsnr = Infinity;

    for (let i = 0; i < successfulRuns.length; i++) {
      for (let j = i + 1; j < successfulRuns.length; j++) {
        try {
          const psnrValues = await computePerFramePsnr(
            successfulRuns[i].outputPath,
            successfulRuns[j].outputPath,
            ffmpegBin,
          );
          for (const idx of comparison.divergentFrameIndices) {
            if (idx < psnrValues.length) {
              const val = psnrValues[idx];
              if (val < worstPsnr) {
                worstPsnr = val;
              }
            }
          }
        } catch {
          // If PSNR computation fails, treat as worst case
          worstPsnr = 0;
        }
      }
    }

    // Update comparison with PSNR info
    const finalVerdict: FrameComparisonResult['verdict'] =
      worstPsnr >= 60 ? 'visually-indistinguishable' : 'failed';

    comparison = {
      ...comparison,
      worstCasePsnrDb: worstPsnr === Infinity ? undefined : worstPsnr,
      verdict: finalVerdict,
    };

    // Identify non-determinism sources
    identifiedSources.push({
      layer: deterministicEncoding ? 'rendering' : 'encoding',
      description: deterministicEncoding
        ? 'Frame content differs despite deterministic encoding. Source is likely in the rendering layer (WebGL, texture loading, or scene state).'
        : 'Frame content differs. Multi-threaded encoding may be the cause. Try enabling deterministic (single-threaded) encoding.',
      severity: 'blocking',
    });
  }

  // Check if GPU was used (from any config)
  let gpuUsed = false;
  try {
    const testConfig = config.createConfig(0);
    gpuUsed = testConfig.gpu ?? false;
  } catch { /* ignore */ }

  const passed = comparison.verdict === 'byte-identical' || comparison.verdict === 'visually-indistinguishable';

  const report: VerifyDeterminismReport = {
    timestamp: new Date().toISOString(),
    runsCompleted: successfulRuns.length,
    runsRequested: runs,
    config: {
      deterministicEncoding,
      gpu: gpuUsed,
    },
    encodedComparison: comparison,
    renderDurationsMs: successfulRuns.map(r => r.durationMs),
    outputPaths: successfulRuns.map(r => r.outputPath),
    identifiedSources,
    passed,
    summary: '', // filled below
  };

  report.summary = formatSummary(report);

  // Write report
  await fs.mkdir(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, 'determinism-report.json');
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  return report;
}
