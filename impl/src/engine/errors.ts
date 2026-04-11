/**
 * OBJ-048: Error Handling and Reporting Strategy
 *
 * Provides error classification, structured reporting, suggestion generation,
 * and degradation rules for the depthkit engine. Does NOT define new error
 * classes -- those come from their originating modules. Does NOT provide
 * plain-text CLI formatting -- that is OBJ-046's responsibility.
 */

import type { ManifestError } from '../manifest/schema.js';
import type { OrchestratorErrorCode } from './orchestrator.js';
import { OrchestratorError } from './orchestrator.js';
import { FFmpegEncoderError } from './ffmpeg-encoder.js';
import { AudioMuxerError } from './audio-muxer.js';
import { PageProtocolError } from './page-protocol.js';

// ────────────────────────────────────────────
// Error Classification
// ────────────────────────────────────────────

/**
 * Top-level error categories for programmatic consumers.
 */
export type ErrorCategory =
  | 'validation'
  | 'asset'
  | 'browser'
  | 'render'
  | 'encode'
  | 'audio'
  | 'cancelled'
  | 'internal'
  ;

/**
 * A structured error report suitable for JSON serialization.
 */
export interface ErrorReport {
  /** Whether the operation succeeded. Always false for error reports. */
  success: false;
  /** Top-level error category for routing/switching. */
  category: ErrorCategory;
  /** Machine-readable error code. */
  code: string;
  /** Human-readable summary of the error. One sentence. */
  message: string;
  /** Detailed validation errors, if category is 'validation'. Empty array otherwise. */
  validationErrors: ManifestError[];
  /** Frame number where the error occurred, or -1. */
  frame: number;
  /** Detailed context string, or null. */
  detail: string | null;
  /** Suggested remediation actions. */
  suggestions: string[];
}

// ────────────────────────────────────────────
// Classification
// ────────────────────────────────────────────

const ERROR_CODE_TO_CATEGORY: Record<OrchestratorErrorCode, ErrorCategory> = {
  MANIFEST_INVALID: 'validation',
  SCENE_SETUP_FAILED: 'asset',
  BROWSER_LAUNCH_FAILED: 'browser',
  PAGE_INIT_FAILED: 'browser',
  RENDER_FAILED: 'render',
  CAPTURE_FAILED: 'render',
  ENCODE_FAILED: 'encode',
  AUDIO_MUX_FAILED: 'audio',
  CANCELLED: 'cancelled',
  GEOMETRY_NOT_FOUND: 'validation',
  CAMERA_NOT_FOUND: 'validation',
};

/**
 * Classifies an OrchestratorErrorCode into an ErrorCategory.
 */
export function classifyError(code: OrchestratorErrorCode): ErrorCategory {
  return ERROR_CODE_TO_CATEGORY[code] ?? 'internal';
}

// ────────────────────────────────────────────
// Cause Chain Traversal
// ────────────────────────────────────────────

const MAX_CAUSE_DEPTH = 5;

function buildCauseChainDetail(cause: unknown): string | null {
  if (!cause) return null;

  const messages: string[] = [];
  let current: unknown = cause;
  const visited = new Set<unknown>();

  for (let i = 0; i < MAX_CAUSE_DEPTH; i++) {
    if (!current || visited.has(current)) break;
    visited.add(current);

    if (current instanceof Error) {
      messages.push(current.message);
      current = (current as any).cause;
    } else if (typeof current === 'object' && current !== null && 'message' in current) {
      messages.push(String((current as any).message));
      current = (current as any).cause;
    } else {
      messages.push(String(current));
      break;
    }
  }

  return messages.length > 0 ? messages.join(' -> ') : null;
}

// ────────────────────────────────────────────
// FFmpeg Log Extraction from Cause
// ────────────────────────────────────────────

function extractFfmpegInfoFromCause(cause: unknown): { log: string | null; exitCode: number | null } {
  if (!cause) return { log: null, exitCode: null };

  // instanceof path
  if (cause instanceof FFmpegEncoderError || cause instanceof AudioMuxerError) {
    return { log: cause.ffmpegLog, exitCode: cause.exitCode };
  }

  // Duck-typing fallback
  if (
    typeof cause === 'object' &&
    cause !== null &&
    'ffmpegLog' in cause &&
    typeof (cause as any).ffmpegLog === 'string'
  ) {
    const exitCode = 'exitCode' in cause ? (cause as any).exitCode : null;
    return { log: (cause as any).ffmpegLog, exitCode };
  }

  return { log: null, exitCode: null };
}

// ────────────────────────────────────────────
// Error Report Creation
// ────────────────────────────────────────────

/**
 * Creates a structured ErrorReport from an OrchestratorError.
 */
export function createErrorReport(error: OrchestratorError): ErrorReport {
  const category = classifyError(error.code);
  const validationErrors = error.validationErrors ?? [];
  const frame = error.frame ?? -1;

  // Build detail from cause chain and FFmpeg log
  let detail: string | null = null;
  const cause = error.cause;

  if (cause) {
    const ffmpegInfo = extractFfmpegInfoFromCause(cause);

    if (ffmpegInfo.log !== null) {
      const logTail = extractFFmpegLogTail(ffmpegInfo.log);
      if (logTail === '') {
        detail = 'FFmpeg failed but produced no log output.';
      } else {
        detail = logTail;
      }
    } else {
      detail = buildCauseChainDetail(cause);
    }
  }

  const suggestions = generateSuggestions(error);

  return {
    success: false,
    category,
    code: error.code,
    message: error.message,
    validationErrors,
    frame,
    detail,
    suggestions,
  };
}

/**
 * Creates a structured ErrorReport from standalone ManifestErrors.
 */
export function createValidationErrorReport(errors: ManifestError[]): ErrorReport {
  return {
    success: false,
    category: 'validation',
    code: 'MANIFEST_INVALID',
    message: errors.length > 0
      ? `Manifest validation failed with ${errors.length} error(s).`
      : 'Manifest validation failed.',
    validationErrors: errors,
    frame: -1,
    detail: null,
    suggestions: ["Run 'depthkit validate <manifest>' to see all errors."],
  };
}

/**
 * Creates a structured ErrorReport from an unknown/unexpected error.
 */
export function createUnexpectedErrorReport(error: unknown): ErrorReport {
  let message: string;

  if (error instanceof Error) {
    message = `An unexpected error occurred: ${error.message}`;
  } else if (error === null) {
    message = 'An unexpected error occurred (null)';
  } else if (error === undefined) {
    message = 'An unexpected error occurred (undefined)';
  } else if (typeof error === 'string') {
    message = `An unexpected error occurred: ${error}`;
  } else {
    message = `An unexpected error occurred: ${String(error)}`;
  }

  return {
    success: false,
    category: 'internal',
    code: 'INTERNAL_ERROR',
    message,
    validationErrors: [],
    frame: -1,
    detail: error instanceof Error ? buildCauseChainDetail(error.cause) : null,
    suggestions: [],
  };
}

// ────────────────────────────────────────────
// Suggestion Generation
// ────────────────────────────────────────────

/**
 * Generates actionable remediation suggestions for an OrchestratorError.
 */
export function generateSuggestions(error: OrchestratorError): string[] {
  const suggestions: string[] = [];
  const code = error.code;
  const causeMsg = error.cause?.message?.toLowerCase() ?? '';
  const valErrors = error.validationErrors ?? [];

  switch (code) {
    case 'MANIFEST_INVALID':
      suggestions.push("Run 'depthkit validate <manifest>' to see all errors.");
      // Check for specific nested validation error codes
      for (const ve of valErrors) {
        if (ve.code === 'UNKNOWN_GEOMETRY') {
          suggestions.push('Check the geometry name against the available list in the error message.');
        }
        if (ve.code === 'UNKNOWN_CAMERA') {
          suggestions.push('Check the camera name against the available list in the error message.');
        }
        if (ve.code === 'FILE_NOT_FOUND') {
          suggestions.push('Verify the manifest file path exists and is readable.');
        }
        if (ve.code === 'INVALID_JSON') {
          suggestions.push('Check for syntax errors: trailing commas, unquoted keys, or missing brackets.');
        }
      }
      break;

    case 'SCENE_SETUP_FAILED':
      suggestions.push('Verify that all image files exist at the paths specified in the manifest.');
      if (causeMsg.includes('timeout') || causeMsg.includes('network')) {
        suggestions.push('Check network connectivity for remote image URLs.');
      }
      break;

    case 'BROWSER_LAUNCH_FAILED':
      suggestions.push("Ensure Chromium is installed. Run 'npx puppeteer browsers install chrome' to install.");
      if (causeMsg.includes('enoent') || causeMsg.includes('chrome')) {
        suggestions.push('In Docker, ensure Chromium dependencies are installed (e.g., apt-get install chromium).');
      }
      break;

    case 'PAGE_INIT_FAILED':
      suggestions.push('Ensure headless Chromium supports WebGL. Use --gpu flag for hardware acceleration, or verify SwiftShader is available.');
      break;

    case 'RENDER_FAILED':
      suggestions.push('This may be a Three.js scene error. Re-run with --debug to see browser console output.');
      break;

    case 'CAPTURE_FAILED':
      suggestions.push('Frame capture failed. Re-run with --debug. If persistent, try --capture-strategy viewport-png.');
      break;

    case 'ENCODE_FAILED': {
      suggestions.push("Verify FFmpeg is installed and accessible. Run 'ffmpeg -version' to check.");
      const ffmpegInfo = extractFfmpegInfoFromCause(error.cause);
      if (ffmpegInfo.exitCode !== null && ffmpegInfo.exitCode !== undefined) {
        suggestions.push(`FFmpeg exited with code ${ffmpegInfo.exitCode}. Check the FFmpeg log in the error detail.`);
      }
      if (causeMsg.includes('no such file or directory')) {
        suggestions.push('Ensure the output directory exists.');
      }
      break;
    }

    case 'AUDIO_MUX_FAILED':
      suggestions.push('Verify the audio file exists, is a valid WAV or MP3, and is not corrupted.');
      if (causeMsg.includes('ffprobe')) {
        suggestions.push('Ensure ffprobe is installed alongside FFmpeg.');
      }
      break;

    case 'CANCELLED':
      suggestions.push('Render was cancelled. Re-run to try again.');
      break;

    case 'GEOMETRY_NOT_FOUND':
      suggestions.push('The geometry registry is inconsistent with the manifest registry. Ensure all geometry modules are imported.');
      break;

    case 'CAMERA_NOT_FOUND':
      suggestions.push('The camera registry is inconsistent with the manifest registry. Ensure all camera preset modules are imported.');
      break;
  }

  return suggestions;
}

// ────────────────────────────────────────────
// FFmpeg Log Utility
// ────────────────────────────────────────────

/**
 * Extracts the last N lines from an FFmpeg stderr log string.
 */
export function extractFFmpegLogTail(ffmpegLog: string, maxLines: number = 20): string {
  if (!ffmpegLog || ffmpegLog === '') return '';
  if (maxLines <= 0) return '';

  // Filter out empty trailing lines from a trailing newline
  const lines = ffmpegLog.split('\n');
  // Remove trailing empty string from trailing newline
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  if (lines.length === 0) return '';
  if (lines.length <= maxLines) return lines.join('\n');

  return lines.slice(-maxLines).join('\n');
}

// ────────────────────────────────────────────
// JSON Serialization
// ────────────────────────────────────────────

/**
 * Formats an ErrorReport as a JSON string with 2-space indentation.
 */
export function formatErrorReportJson(report: ErrorReport): string {
  return JSON.stringify(report, null, 2);
}

// ────────────────────────────────────────────
// Degradation Rules
// ────────────────────────────────────────────

export type DegradationAction = 'fail' | 'warn';

export interface DegradationRule {
  action: DegradationAction;
  fallback: string | null;
}

/**
 * The single source of truth for fail-vs-warn boundary.
 */
export const DEGRADATION_RULES: Record<string, DegradationRule> = {
  manifest_structural_error: { action: 'fail', fallback: null },
  manifest_semantic_error: { action: 'fail', fallback: null },
  manifest_scene_gap_warning: { action: 'warn', fallback: 'Engine renders black frames during the gap' },
  manifest_scene_order_warning: { action: 'warn', fallback: 'Engine sorts scenes by start_time internally' },
  manifest_audio_duration_mismatch: { action: 'warn', fallback: 'Engine uses scene durations as specified; audio muxer handles alignment' },
  manifest_fov_without_support: { action: 'warn', fallback: 'FOV values are ignored for this camera preset' },
  optional_plane_slot_missing: { action: 'warn', fallback: 'Slot is not created; geometry renders without it' },
  per_plane_opacity_unsupported: { action: 'warn', fallback: 'Plane renders at full opacity (V1 limitation)' },
  required_plane_slot_missing: { action: 'fail', fallback: null },
  image_file_missing: { action: 'fail', fallback: null },
  texture_load_failure: { action: 'fail', fallback: null },
  http_texture_load_failure: { action: 'fail', fallback: null },
  ffmpeg_crash: { action: 'fail', fallback: null },
  chromium_crash: { action: 'fail', fallback: null },
  audio_file_missing_or_corrupt: { action: 'fail', fallback: null },
  onprogress_throws: { action: 'fail', fallback: null },
  unknown_manifest_keys: { action: 'fail', fallback: null },
};

/**
 * Maps each ManifestError code to its degradation rule key.
 */
export const MANIFEST_CODE_TO_DEGRADATION: Record<string, string> = {
  SCHEMA_VALIDATION: 'manifest_structural_error',
  UNKNOWN_GEOMETRY: 'manifest_semantic_error',
  UNKNOWN_CAMERA: 'manifest_semantic_error',
  INCOMPATIBLE_CAMERA: 'manifest_semantic_error',
  MISSING_REQUIRED_SLOT: 'required_plane_slot_missing',
  UNKNOWN_SLOT: 'manifest_semantic_error',
  DUPLICATE_SCENE_ID: 'manifest_semantic_error',
  SCENE_OVERLAP: 'manifest_semantic_error',
  CROSSFADE_NO_ADJACENT: 'manifest_semantic_error',
  SCENE_GAP: 'manifest_scene_gap_warning',
  SCENE_ORDER_MISMATCH: 'manifest_scene_order_warning',
  AUDIO_DURATION_MISMATCH: 'manifest_audio_duration_mismatch',
  FOV_WITHOUT_SUPPORT: 'manifest_fov_without_support',
  FILE_NOT_FOUND: 'manifest_structural_error',
  FILE_READ_ERROR: 'manifest_structural_error',
  INVALID_JSON: 'manifest_structural_error',
};
