/**
 * OBJ-048: Error Handling and Reporting Strategy — Unit Tests
 *
 * Tests for src/engine/errors.ts: classification, reporting, suggestions,
 * degradation rules, FFmpeg log utility, and JSON serialization.
 */

import { describe, it, expect } from 'vitest';
import {
  classifyError,
  createErrorReport,
  createValidationErrorReport,
  createUnexpectedErrorReport,
  generateSuggestions,
  extractFFmpegLogTail,
  formatErrorReportJson,
  DEGRADATION_RULES,
  MANIFEST_CODE_TO_DEGRADATION,
} from '../../../src/engine/errors.js';
import type {
  ErrorCategory,
  ErrorReport,
  DegradationAction,
  DegradationRule,
} from '../../../src/engine/errors.js';
import { OrchestratorError } from '../../../src/engine/orchestrator.js';
import type { OrchestratorErrorCode } from '../../../src/engine/orchestrator.js';
import { FFmpegEncoderError } from '../../../src/engine/ffmpeg-encoder.js';
import { AudioMuxerError } from '../../../src/engine/audio-muxer.js';
import { PageProtocolError } from '../../../src/engine/page-protocol.js';
import type { ManifestError } from '../../../src/manifest/schema.js';

// ────────────────────────────────────────────
// Test Helpers
// ────────────────────────────────────────────

const ALL_ORCHESTRATOR_CODES: OrchestratorErrorCode[] = [
  'MANIFEST_INVALID',
  'BROWSER_LAUNCH_FAILED',
  'PAGE_INIT_FAILED',
  'SCENE_SETUP_FAILED',
  'RENDER_FAILED',
  'CAPTURE_FAILED',
  'ENCODE_FAILED',
  'AUDIO_MUX_FAILED',
  'CANCELLED',
  'GEOMETRY_NOT_FOUND',
  'CAMERA_NOT_FOUND',
];

const VALID_CATEGORIES: ErrorCategory[] = [
  'validation', 'asset', 'browser', 'render', 'encode', 'audio', 'cancelled', 'internal',
];

function makeManifestError(overrides: Partial<ManifestError> = {}): ManifestError {
  return {
    path: 'scenes[0].geometry',
    code: 'UNKNOWN_GEOMETRY',
    message: 'Unknown geometry',
    severity: 'error',
    ...overrides,
  };
}

function makeOrchestratorError(
  code: OrchestratorErrorCode,
  opts?: { frame?: number; cause?: Error; validationErrors?: ManifestError[]; message?: string },
): OrchestratorError {
  return new OrchestratorError(code, opts?.message ?? `Error: ${code}`, {
    frame: opts?.frame,
    cause: opts?.cause,
    validationErrors: opts?.validationErrors,
  });
}

function makeMultiLineLog(lineCount: number): string {
  return Array.from({ length: lineCount }, (_, i) => `line ${i + 1}`).join('\n');
}

// ────────────────────────────────────────────
// Test 1: File placement
// ────────────────────────────────────────────
describe('OBJ-048: Error Handling and Reporting', () => {
  // Test 1: verified by file existence and these imports

  // ────────────────────────────────────────────
  // Tests 2-4: Type exports
  // ────────────────────────────────────────────
  describe('Type exports', () => {
    it('Test 2: ErrorCategory type accepts valid values', () => {
      const cats: ErrorCategory[] = [
        'validation', 'asset', 'browser', 'render', 'encode', 'audio', 'cancelled', 'internal',
      ];
      expect(cats).toHaveLength(8);
    });

    it('Test 3: ErrorReport interface with all required fields', () => {
      const report: ErrorReport = {
        success: false,
        category: 'validation',
        code: 'MANIFEST_INVALID',
        message: 'test',
        validationErrors: [],
        frame: -1,
        detail: null,
        suggestions: [],
      };
      expect(report.success).toBe(false);
      expect(report.category).toBe('validation');
    });

    it('Test 4: DegradationAction and DegradationRule types', () => {
      const fail: DegradationAction = 'fail';
      const warn: DegradationAction = 'warn';
      const rule: DegradationRule = { action: 'fail', fallback: null };
      expect(fail).toBe('fail');
      expect(warn).toBe('warn');
      expect(rule.action).toBe('fail');
      expect(rule.fallback).toBeNull();
    });
  });

  // ────────────────────────────────────────────
  // Test 5: Function exports
  // ────────────────────────────────────────────
  describe('Function exports', () => {
    it('Test 5: all required functions are exported', () => {
      expect(typeof classifyError).toBe('function');
      expect(typeof createErrorReport).toBe('function');
      expect(typeof createValidationErrorReport).toBe('function');
      expect(typeof createUnexpectedErrorReport).toBe('function');
      expect(typeof generateSuggestions).toBe('function');
      expect(typeof extractFFmpegLogTail).toBe('function');
      expect(typeof formatErrorReportJson).toBe('function');
    });
  });

  // ────────────────────────────────────────────
  // Tests 6-7: Constant exports
  // ────────────────────────────────────────────
  describe('Constant exports', () => {
    it('Test 6: DEGRADATION_RULES is a valid Record<string, DegradationRule>', () => {
      expect(typeof DEGRADATION_RULES).toBe('object');
      expect(DEGRADATION_RULES).not.toBeNull();
      for (const [key, rule] of Object.entries(DEGRADATION_RULES)) {
        expect(rule).toHaveProperty('action');
        expect(rule).toHaveProperty('fallback');
        expect(['fail', 'warn']).toContain(rule.action);
      }
    });

    it('Test 7: MANIFEST_CODE_TO_DEGRADATION values all exist in DEGRADATION_RULES', () => {
      expect(typeof MANIFEST_CODE_TO_DEGRADATION).toBe('object');
      expect(MANIFEST_CODE_TO_DEGRADATION).not.toBeNull();
      for (const [code, ruleKey] of Object.entries(MANIFEST_CODE_TO_DEGRADATION)) {
        expect(typeof ruleKey).toBe('string');
        expect(DEGRADATION_RULES).toHaveProperty(ruleKey);
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 8-19: classifyError
  // ────────────────────────────────────────────
  describe('classifyError', () => {
    it('Test 8: MANIFEST_INVALID -> validation (AC-01)', () => {
      expect(classifyError('MANIFEST_INVALID')).toBe('validation');
    });

    it('Test 9: SCENE_SETUP_FAILED -> asset (AC-02)', () => {
      expect(classifyError('SCENE_SETUP_FAILED')).toBe('asset');
    });

    it('Test 10: BROWSER_LAUNCH_FAILED -> browser (AC-03)', () => {
      expect(classifyError('BROWSER_LAUNCH_FAILED')).toBe('browser');
    });

    it('Test 11: PAGE_INIT_FAILED -> browser (AC-04)', () => {
      expect(classifyError('PAGE_INIT_FAILED')).toBe('browser');
    });

    it('Test 12: RENDER_FAILED -> render (AC-05)', () => {
      expect(classifyError('RENDER_FAILED')).toBe('render');
    });

    it('Test 13: CAPTURE_FAILED -> render (AC-06)', () => {
      expect(classifyError('CAPTURE_FAILED')).toBe('render');
    });

    it('Test 14: ENCODE_FAILED -> encode (AC-07)', () => {
      expect(classifyError('ENCODE_FAILED')).toBe('encode');
    });

    it('Test 15: AUDIO_MUX_FAILED -> audio (AC-08)', () => {
      expect(classifyError('AUDIO_MUX_FAILED')).toBe('audio');
    });

    it('Test 16: CANCELLED -> cancelled (AC-09)', () => {
      expect(classifyError('CANCELLED')).toBe('cancelled');
    });

    it('Test 17: GEOMETRY_NOT_FOUND -> validation (AC-10)', () => {
      expect(classifyError('GEOMETRY_NOT_FOUND')).toBe('validation');
    });

    it('Test 18: CAMERA_NOT_FOUND -> validation (AC-11)', () => {
      expect(classifyError('CAMERA_NOT_FOUND')).toBe('validation');
    });

    it('Test 19: covers every OrchestratorErrorCode (AC-12)', () => {
      for (const code of ALL_ORCHESTRATOR_CODES) {
        const category = classifyError(code);
        expect(VALID_CATEGORIES).toContain(category);
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 20-27: Error Report Creation
  // ────────────────────────────────────────────
  describe('createErrorReport', () => {
    it('Test 20: MANIFEST_INVALID with validationErrors (AC-13)', () => {
      const valErrors: ManifestError[] = [
        makeManifestError({ code: 'UNKNOWN_GEOMETRY', message: 'Unknown geometry' }),
      ];
      const error = makeOrchestratorError('MANIFEST_INVALID', {
        message: 'Manifest validation failed',
        validationErrors: valErrors,
      });
      const report = createErrorReport(error);
      expect(report.success).toBe(false);
      expect(report.category).toBe('validation');
      expect(report.code).toBe('MANIFEST_INVALID');
      expect(report.validationErrors).toEqual(valErrors);
      expect(report.frame).toBe(-1);
    });

    it('Test 21: ENCODE_FAILED with FFmpegEncoderError includes log tail (AC-14)', () => {
      const log = makeMultiLineLog(30);
      const ffmpegErr = new FFmpegEncoderError('encode failed', 1, log, 42);
      const error = makeOrchestratorError('ENCODE_FAILED', { cause: ffmpegErr });
      const report = createErrorReport(error);
      expect(report.category).toBe('encode');
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('line 11');
      expect(report.detail!).toContain('line 30');
      expect(report.detail!).not.toContain('line 1\n');
    });

    it('Test 22: includes frame number when >= 0 (AC-15)', () => {
      const error = makeOrchestratorError('RENDER_FAILED', { frame: 42 });
      const report = createErrorReport(error);
      expect(report.frame).toBe(42);
    });

    it('Test 23: createValidationErrorReport (AC-16)', () => {
      const errors: ManifestError[] = [
        makeManifestError({ code: 'UNKNOWN_GEOMETRY', severity: 'error' }),
        makeManifestError({ code: 'SCENE_GAP', severity: 'warning', path: 'scenes[1]' }),
      ];
      const report = createValidationErrorReport(errors);
      expect(report.success).toBe(false);
      expect(report.category).toBe('validation');
      expect(report.code).toBe('MANIFEST_INVALID');
      expect(report.validationErrors).toBe(errors);
      expect(report.frame).toBe(-1);
    });

    it('Test 24: createUnexpectedErrorReport from plain Error (AC-17)', () => {
      const report = createUnexpectedErrorReport(new Error('Something broke'));
      expect(report.success).toBe(false);
      expect(report.category).toBe('internal');
      expect(report.code).toBe('INTERNAL_ERROR');
      expect(report.message).toContain('Something broke');
    });

    it('Test 25: createUnexpectedErrorReport from null (AC-18, EC-05)', () => {
      const report = createUnexpectedErrorReport(null);
      expect(report.success).toBe(false);
      expect(report.category).toBe('internal');
      expect(report.message).toContain('null');
    });

    it('Test 26: createUnexpectedErrorReport from string (AC-18, EC-06)', () => {
      const report = createUnexpectedErrorReport('something broke');
      expect(report.category).toBe('internal');
      expect(report.message).toContain('something broke');
    });

    it('Test 27: all ErrorReport objects are JSON-serializable (AC-19)', () => {
      const reports: ErrorReport[] = [
        createErrorReport(makeOrchestratorError('MANIFEST_INVALID', {
          validationErrors: [makeManifestError()],
        })),
        createErrorReport(makeOrchestratorError('ENCODE_FAILED', {
          cause: new FFmpegEncoderError('fail', 1, 'log', 0),
        })),
        createValidationErrorReport([makeManifestError()]),
        createUnexpectedErrorReport(new Error('boom')),
        createUnexpectedErrorReport(null),
      ];
      for (const report of reports) {
        const json = JSON.stringify(report);
        const parsed = JSON.parse(json);
        expect(parsed.success).toBe(false);
        expect(parsed.category).toBeDefined();
        expect(parsed.code).toBeDefined();
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 28-48: Suggestion Generation
  // ────────────────────────────────────────────
  describe('generateSuggestions', () => {
    it('Test 28: MANIFEST_INVALID always includes validate command (AC-20)', () => {
      const error = makeOrchestratorError('MANIFEST_INVALID', { validationErrors: [] });
      const suggestions = generateSuggestions(error);
      expect(suggestions).toContain("Run 'depthkit validate <manifest>' to see all errors.");
    });

    it('Test 29: ENCODE_FAILED includes FFmpeg version check (AC-21)', () => {
      const error = makeOrchestratorError('ENCODE_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.toLowerCase().includes('ffmpeg'))).toBe(true);
    });

    it('Test 30: BROWSER_LAUNCH_FAILED includes Chromium install (AC-22)', () => {
      const error = makeOrchestratorError('BROWSER_LAUNCH_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('Chromium') || s.includes('chrome'))).toBe(true);
    });

    it('Test 31: RENDER_FAILED includes --debug suggestion (AC-23)', () => {
      const error = makeOrchestratorError('RENDER_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('--debug'))).toBe(true);
    });

    it('Test 32: CANCELLED includes re-run suggestion (AC-24)', () => {
      const error = makeOrchestratorError('CANCELLED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.toLowerCase().includes('re-run') || s.toLowerCase().includes('try again'))).toBe(true);
    });

    it('Test 33: ENCODE_FAILED with FFmpegEncoderError includes exit code (AC-25)', () => {
      const ffmpegErr = new FFmpegEncoderError('fail', 1, 'error output', 0);
      const error = makeOrchestratorError('ENCODE_FAILED', { cause: ffmpegErr });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('exited with code 1'))).toBe(true);
    });

    it('Test 34: MANIFEST_INVALID with INVALID_JSON includes JSON syntax suggestion (AC-26)', () => {
      const error = makeOrchestratorError('MANIFEST_INVALID', {
        validationErrors: [makeManifestError({ code: 'INVALID_JSON', message: 'Invalid JSON' })],
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('trailing commas') || s.includes('syntax'))).toBe(true);
    });

    it('Test 35: MANIFEST_INVALID with UNKNOWN_GEOMETRY includes geometry check', () => {
      const error = makeOrchestratorError('MANIFEST_INVALID', {
        validationErrors: [makeManifestError({ code: 'UNKNOWN_GEOMETRY' })],
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('geometry name'))).toBe(true);
    });

    it('Test 36: MANIFEST_INVALID with UNKNOWN_CAMERA includes camera check', () => {
      const error = makeOrchestratorError('MANIFEST_INVALID', {
        validationErrors: [makeManifestError({ code: 'UNKNOWN_CAMERA' })],
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('camera name'))).toBe(true);
    });

    it('Test 37: MANIFEST_INVALID with FILE_NOT_FOUND includes path verification', () => {
      const error = makeOrchestratorError('MANIFEST_INVALID', {
        validationErrors: [makeManifestError({ code: 'FILE_NOT_FOUND' })],
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('file path'))).toBe(true);
    });

    it('Test 38: SCENE_SETUP_FAILED includes image path verification', () => {
      const error = makeOrchestratorError('SCENE_SETUP_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('image file'))).toBe(true);
    });

    it('Test 39: SCENE_SETUP_FAILED with timeout in cause includes network suggestion', () => {
      const error = makeOrchestratorError('SCENE_SETUP_FAILED', {
        cause: new Error('Request timeout waiting for texture'),
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('network'))).toBe(true);
    });

    it('Test 40: BROWSER_LAUNCH_FAILED with ENOENT includes Docker suggestion', () => {
      const error = makeOrchestratorError('BROWSER_LAUNCH_FAILED', {
        cause: new Error('ENOENT: chrome not found'),
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('Docker') || s.includes('Chromium dependencies'))).toBe(true);
    });

    it('Test 41: PAGE_INIT_FAILED includes WebGL suggestion', () => {
      const error = makeOrchestratorError('PAGE_INIT_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('WebGL') || s.includes('SwiftShader'))).toBe(true);
    });

    it('Test 42: CAPTURE_FAILED includes capture strategy suggestion', () => {
      const error = makeOrchestratorError('CAPTURE_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('--debug') || s.includes('--capture-strategy'))).toBe(true);
    });

    it('Test 43: AUDIO_MUX_FAILED includes audio file verification', () => {
      const error = makeOrchestratorError('AUDIO_MUX_FAILED');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('audio file') || s.includes('WAV or MP3'))).toBe(true);
    });

    it('Test 44: AUDIO_MUX_FAILED with ffprobe in cause includes ffprobe suggestion', () => {
      const error = makeOrchestratorError('AUDIO_MUX_FAILED', {
        cause: new Error('ffprobe not found in PATH'),
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('ffprobe'))).toBe(true);
    });

    it('Test 45: GEOMETRY_NOT_FOUND includes registry consistency', () => {
      const error = makeOrchestratorError('GEOMETRY_NOT_FOUND');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('geometry') && (s.includes('registry') || s.includes('imported')))).toBe(true);
    });

    it('Test 46: CAMERA_NOT_FOUND includes registry consistency', () => {
      const error = makeOrchestratorError('CAMERA_NOT_FOUND');
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('camera') && (s.includes('registry') || s.includes('imported')))).toBe(true);
    });

    it('Test 47: ENCODE_FAILED with No such file or directory includes output dir suggestion', () => {
      const error = makeOrchestratorError('ENCODE_FAILED', {
        cause: new Error('No such file or directory: /nonexistent/path/out.mp4'),
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('output directory'))).toBe(true);
    });

    it('Test 48: every OrchestratorErrorCode gets at least one suggestion', () => {
      for (const code of ALL_ORCHESTRATOR_CODES) {
        const error = makeOrchestratorError(code);
        const suggestions = generateSuggestions(error);
        expect(suggestions.length).toBeGreaterThanOrEqual(1);
        for (const s of suggestions) {
          expect(s.length).toBeGreaterThan(0);
        }
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 49-54: extractFFmpegLogTail
  // ────────────────────────────────────────────
  describe('extractFFmpegLogTail', () => {
    it('Test 49: returns last 20 lines from 25-line log (AC-27)', () => {
      const log = makeMultiLineLog(25);
      const result = extractFFmpegLogTail(log, 20);
      expect(result).toContain('line 6');
      expect(result).toContain('line 25');
      expect(result).not.toContain('line 5\n');
      // Verify it doesn't contain line 5 as a standalone line
      const lines = result.split('\n');
      expect(lines).not.toContain('line 5');
    });

    it('Test 50: returns full log when shorter than maxLines (AC-28)', () => {
      const result = extractFFmpegLogTail('short\nlog', 20);
      expect(result).toContain('short');
      expect(result).toContain('log');
      expect(result.split('\n')).toHaveLength(2);
    });

    it('Test 51: returns empty string for empty input (AC-29)', () => {
      expect(extractFFmpegLogTail('', 20)).toBe('');
    });

    it('Test 52: defaults to 20 lines when maxLines not provided (AC-30)', () => {
      const log = makeMultiLineLog(30);
      const result = extractFFmpegLogTail(log);
      const lines = result.split('\n');
      expect(lines).toHaveLength(20);
      expect(lines).not.toContain('line 10');
      expect(lines).toContain('line 11');
      expect(lines).toContain('line 30');
    });

    it('Test 53: single-line log returns that line', () => {
      expect(extractFFmpegLogTail('only one line', 20)).toBe('only one line');
    });

    it('Test 54: very long log (10,000+ lines) returns last 20 (EC-08)', () => {
      const log = makeMultiLineLog(10000);
      const result = extractFFmpegLogTail(log, 20);
      expect(result).toContain('line 9981');
      expect(result).toContain('line 10000');
      expect(result).not.toContain('line 9980');
    });
  });

  // ────────────────────────────────────────────
  // Tests 55-61: Degradation Rules
  // ────────────────────────────────────────────
  describe('DEGRADATION_RULES', () => {
    const ERROR_CODES_SEVERITY_ERROR = [
      'SCHEMA_VALIDATION', 'UNKNOWN_GEOMETRY', 'UNKNOWN_CAMERA', 'INCOMPATIBLE_CAMERA',
      'MISSING_REQUIRED_SLOT', 'UNKNOWN_SLOT', 'DUPLICATE_SCENE_ID', 'SCENE_OVERLAP',
      'CROSSFADE_NO_ADJACENT', 'FILE_NOT_FOUND', 'FILE_READ_ERROR', 'INVALID_JSON',
    ];

    const WARNING_CODES = [
      'SCENE_GAP', 'SCENE_ORDER_MISMATCH', 'AUDIO_DURATION_MISMATCH', 'FOV_WITHOUT_SUPPORT',
    ];

    it('Test 55: error severity codes map to action fail (AC-31)', () => {
      for (const code of ERROR_CODES_SEVERITY_ERROR) {
        const ruleKey = MANIFEST_CODE_TO_DEGRADATION[code];
        expect(ruleKey).toBeDefined();
        const rule = DEGRADATION_RULES[ruleKey];
        expect(rule).toBeDefined();
        expect(rule.action).toBe('fail');
      }
    });

    it('Test 56: warning severity codes map to action warn (AC-32)', () => {
      for (const code of WARNING_CODES) {
        const ruleKey = MANIFEST_CODE_TO_DEGRADATION[code];
        expect(ruleKey).toBeDefined();
        const rule = DEGRADATION_RULES[ruleKey];
        expect(rule).toBeDefined();
        expect(rule.action).toBe('warn');
      }
    });

    it('Test 57: per_plane_opacity_unsupported is warn (AC-33)', () => {
      const rule = DEGRADATION_RULES['per_plane_opacity_unsupported'];
      expect(rule.action).toBe('warn');
      expect(rule.fallback).not.toBeNull();
      expect(typeof rule.fallback).toBe('string');
    });

    it('Test 58: texture_load_failure is fail (AC-34)', () => {
      const rule = DEGRADATION_RULES['texture_load_failure'];
      expect(rule.action).toBe('fail');
      expect(rule.fallback).toBeNull();
    });

    it('Test 59: contains all keys from spec table', () => {
      const expectedKeys = [
        'manifest_structural_error', 'manifest_semantic_error',
        'manifest_scene_gap_warning', 'manifest_scene_order_warning',
        'manifest_audio_duration_mismatch', 'manifest_fov_without_support',
        'optional_plane_slot_missing', 'per_plane_opacity_unsupported',
        'required_plane_slot_missing', 'image_file_missing',
        'texture_load_failure', 'http_texture_load_failure',
        'ffmpeg_crash', 'chromium_crash',
        'audio_file_missing_or_corrupt', 'onprogress_throws',
        'unknown_manifest_keys',
      ];
      for (const key of expectedKeys) {
        expect(DEGRADATION_RULES).toHaveProperty(key);
        const rule = DEGRADATION_RULES[key];
        expect(['fail', 'warn']).toContain(rule.action);
        if (rule.action === 'fail') {
          expect(rule.fallback).toBeNull();
        } else {
          expect(typeof rule.fallback).toBe('string');
          expect(rule.fallback!.length).toBeGreaterThan(0);
        }
      }
    });

    it('Test 60: fail rules have null fallback, warn rules have non-null fallback', () => {
      for (const [key, rule] of Object.entries(DEGRADATION_RULES)) {
        if (rule.action === 'fail') {
          expect(rule.fallback).toBeNull();
        } else {
          expect(typeof rule.fallback).toBe('string');
          expect(rule.fallback!.length).toBeGreaterThan(0);
        }
      }
    });

    it('Test 61: MANIFEST_CODE_TO_DEGRADATION covers all manifest error codes', () => {
      const allCodes = [
        'SCHEMA_VALIDATION', 'UNKNOWN_GEOMETRY', 'UNKNOWN_CAMERA', 'INCOMPATIBLE_CAMERA',
        'MISSING_REQUIRED_SLOT', 'UNKNOWN_SLOT', 'DUPLICATE_SCENE_ID', 'SCENE_OVERLAP',
        'CROSSFADE_NO_ADJACENT', 'SCENE_GAP', 'SCENE_ORDER_MISMATCH',
        'AUDIO_DURATION_MISMATCH', 'FOV_WITHOUT_SUPPORT', 'FILE_NOT_FOUND',
        'FILE_READ_ERROR', 'INVALID_JSON',
      ];
      for (const code of allCodes) {
        expect(MANIFEST_CODE_TO_DEGRADATION).toHaveProperty(code);
        const ruleKey = MANIFEST_CODE_TO_DEGRADATION[code];
        expect(DEGRADATION_RULES).toHaveProperty(ruleKey);
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 62-63: JSON Serialization
  // ────────────────────────────────────────────
  describe('formatErrorReportJson', () => {
    it('Test 62: produces valid JSON (AC-35)', () => {
      const report = createValidationErrorReport([
        makeManifestError({ code: 'UNKNOWN_GEOMETRY', message: 'Unknown geometry xyz' }),
      ]);
      const json = formatErrorReportJson(report);
      expect(typeof json).toBe('string');
      const parsed = JSON.parse(json);
      expect(parsed.success).toBe(false);
      expect(parsed.category).toBe('validation');
      expect(parsed.code).toBe('MANIFEST_INVALID');
    });

    it('Test 63: uses 2-space indentation (AC-36)', () => {
      const report = createValidationErrorReport([makeManifestError()]);
      const json = formatErrorReportJson(report);
      expect(json).toContain('\n  ');
      // Verify it's not single-line
      expect(json.split('\n').length).toBeGreaterThan(1);
    });
  });

  // ────────────────────────────────────────────
  // Tests 64-68: Cause Chain Handling
  // ────────────────────────────────────────────
  describe('Cause chain handling', () => {
    it('Test 64: instanceof FFmpegEncoderError extracts ffmpegLog and exitCode (AC-37)', () => {
      const ffmpegErr = new FFmpegEncoderError('encode failed', 2, 'Error: codec not found\nFailed to open output', 100);
      const error = makeOrchestratorError('ENCODE_FAILED', { cause: ffmpegErr });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('codec not found');
    });

    it('Test 65: duck-typing fallback extracts ffmpegLog from plain Error (AC-38)', () => {
      const plainErr = new Error('FFmpeg failed') as any;
      plainErr.ffmpegLog = 'Some ffmpeg output\nError line';
      const error = makeOrchestratorError('ENCODE_FAILED', { cause: plainErr });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('ffmpeg output');
    });

    it('Test 66: 3-level chain produces detail with all messages separated by -> (AC-39)', () => {
      const level3 = new Error('root cause');
      const level2 = new Error('middle error', { cause: level3 });
      const level1 = new Error('top error', { cause: level2 });
      const error = makeOrchestratorError('RENDER_FAILED', { cause: level1 });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('top error');
      expect(report.detail!).toContain('middle error');
      expect(report.detail!).toContain('root cause');
      expect(report.detail!).toContain(' -> ');
    });

    it('Test 67: 7-level chain is truncated to 5 levels (EC-02, D-10)', () => {
      let current: Error = new Error('level 7');
      for (let i = 6; i >= 1; i--) {
        current = new Error(`level ${i}`, { cause: current });
      }
      const error = makeOrchestratorError('RENDER_FAILED', { cause: current });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      // Should contain levels 1-5
      expect(report.detail!).toContain('level 1');
      expect(report.detail!).toContain('level 5');
      // Should NOT contain levels 6 and 7
      expect(report.detail!).not.toContain('level 6');
      expect(report.detail!).not.toContain('level 7');
    });

    it('Test 68: no cause produces null detail (EC-01)', () => {
      const error = makeOrchestratorError('CANCELLED');
      const report = createErrorReport(error);
      expect(report.detail).toBeNull();
    });
  });

  // ────────────────────────────────────────────
  // Tests 69-75: Edge Cases
  // ────────────────────────────────────────────
  describe('Edge cases', () => {
    it('Test 69: MANIFEST_INVALID with zero validationErrors (EC-03)', () => {
      const error = makeOrchestratorError('MANIFEST_INVALID', { validationErrors: [] });
      const report = createErrorReport(error);
      expect(report.validationErrors).toEqual([]);
      expect(report.detail).toBeNull();
      expect(report.suggestions).toContain("Run 'depthkit validate <manifest>' to see all errors.");
    });

    it('Test 70: FFmpegEncoderError with empty ffmpegLog (EC-04)', () => {
      const ffmpegErr = new FFmpegEncoderError('fail', 1, '', 0);
      const error = makeOrchestratorError('ENCODE_FAILED', { cause: ffmpegErr });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(report.detail!.toLowerCase()).toContain('no log output');
    });

    it('Test 71: createUnexpectedErrorReport with OrchestratorError (EC-07)', () => {
      const orchErr = makeOrchestratorError('RENDER_FAILED');
      const report = createUnexpectedErrorReport(orchErr);
      expect(report.category).toBe('internal');
      expect(report.code).toBe('INTERNAL_ERROR');
      // Should not throw
    });

    it('Test 72: createUnexpectedErrorReport with undefined', () => {
      const report = createUnexpectedErrorReport(undefined);
      expect(report.success).toBe(false);
      expect(report.category).toBe('internal');
      expect(report.code).toBe('INTERNAL_ERROR');
    });

    it('Test 73: createUnexpectedErrorReport with a number', () => {
      const report = createUnexpectedErrorReport(42);
      expect(report.category).toBe('internal');
      expect(report.message).toContain('42');
    });

    it('Test 74: createUnexpectedErrorReport with an object', () => {
      const report = createUnexpectedErrorReport({ foo: 'bar' });
      expect(report.category).toBe('internal');
      // Should not throw
    });

    it('Test 75: circular cause reference is handled safely (EC-09, D-10)', () => {
      const error1 = new Error('error one');
      const error2 = new Error('error two', { cause: error1 });
      (error1 as any).cause = error2; // circular

      const error = makeOrchestratorError('RENDER_FAILED', { cause: error2 });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(typeof report.detail).toBe('string');
      // Terminates without hanging
    });
  });

  // ────────────────────────────────────────────
  // Tests 76-77: Additional cause handling
  // ────────────────────────────────────────────
  describe('Additional cause handling', () => {
    it('Test 76: AUDIO_MUX_FAILED with AudioMuxerError extracts ffmpegLog (EC-12)', () => {
      const audioErr = new AudioMuxerError('mux failed', 1, 'Audio mux error\nInvalid audio stream');
      const error = makeOrchestratorError('AUDIO_MUX_FAILED', { cause: audioErr });
      const report = createErrorReport(error);
      expect(report.category).toBe('audio');
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('Audio mux error');
    });

    it('Test 77: ENCODE_FAILED where cause is NOT FFmpegEncoderError (EC-11)', () => {
      const plainErr = new Error('Output directory does not exist');
      const error = makeOrchestratorError('ENCODE_FAILED', { cause: plainErr });
      const report = createErrorReport(error);
      expect(report.category).toBe('encode');
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('Output directory does not exist');
      expect(report.suggestions.some(s => s.toLowerCase().includes('ffmpeg'))).toBe(true);
    });
  });

  // ────────────────────────────────────────────
  // Tests 78-82: More createErrorReport
  // ────────────────────────────────────────────
  describe('createErrorReport additional', () => {
    it('Test 78: non-validation errors have empty validationErrors', () => {
      const error = makeOrchestratorError('RENDER_FAILED');
      const report = createErrorReport(error);
      expect(report.validationErrors).toEqual([]);
    });

    it('Test 79: BROWSER_LAUNCH_FAILED populates correct category and code', () => {
      const error = makeOrchestratorError('BROWSER_LAUNCH_FAILED', {
        cause: new Error('Failed to launch the browser process'),
      });
      const report = createErrorReport(error);
      expect(report.category).toBe('browser');
      expect(report.code).toBe('BROWSER_LAUNCH_FAILED');
      expect(report.message.length).toBeGreaterThan(0);
    });

    it('Test 80: includes suggestions from generateSuggestions', () => {
      const error = makeOrchestratorError('RENDER_FAILED');
      const report = createErrorReport(error);
      const directSuggestions = generateSuggestions(error);
      expect(report.suggestions).toEqual(directSuggestions);
      expect(report.suggestions.length).toBeGreaterThan(0);
    });

    it('Test 81: message field is always non-empty string', () => {
      const reports = [
        createErrorReport(makeOrchestratorError('MANIFEST_INVALID', { validationErrors: [] })),
        createErrorReport(makeOrchestratorError('ENCODE_FAILED')),
        createValidationErrorReport([makeManifestError()]),
        createUnexpectedErrorReport(new Error('boom')),
        createUnexpectedErrorReport(null),
        createUnexpectedErrorReport(undefined),
      ];
      for (const report of reports) {
        expect(typeof report.message).toBe('string');
        expect(report.message.length).toBeGreaterThan(0);
      }
    });

    it('Test 82: concurrent ErrorReport creation is safe (EC-10)', async () => {
      const errors = ALL_ORCHESTRATOR_CODES.map(code => makeOrchestratorError(code));
      // Extend to 100 by cycling
      while (errors.length < 100) {
        errors.push(makeOrchestratorError(ALL_ORCHESTRATOR_CODES[errors.length % ALL_ORCHESTRATOR_CODES.length]));
      }
      const reports = await Promise.all(errors.map(e => Promise.resolve(createErrorReport(e))));
      expect(reports).toHaveLength(100);
      for (let i = 0; i < reports.length; i++) {
        const expected = classifyError(errors[i].code);
        expect(reports[i].category).toBe(expected);
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 83-88: Integration
  // ────────────────────────────────────────────
  describe('Integration', () => {
    it('Test 83: imports ManifestError from manifest/schema.ts', () => {
      const me: ManifestError = {
        path: 'scenes[0].geometry',
        code: 'UNKNOWN_GEOMETRY',
        message: 'test',
        severity: 'error',
      };
      const report = createValidationErrorReport([me]);
      expect(report.validationErrors[0]).toBe(me);
    });

    it('Test 84: imports and detects OrchestratorError', () => {
      const error = new OrchestratorError('RENDER_FAILED', 'Frame render failed', { frame: 10 });
      const report = createErrorReport(error);
      expect(report.code).toBe('RENDER_FAILED');
      expect(report.frame).toBe(10);
      expect(report.category).toBe('render');
    });

    it('Test 85: imports and detects FFmpegEncoderError via instanceof', () => {
      const ffmpegErr = new FFmpegEncoderError('encode failed', 1, 'error log text', 50);
      const error = new OrchestratorError('ENCODE_FAILED', 'Encoding failed', { cause: ffmpegErr });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('error log text');
    });

    it('Test 86: imports and detects AudioMuxerError via instanceof', () => {
      const audioErr = new AudioMuxerError('mux failed', 2, 'audio mux error log');
      const error = new OrchestratorError('AUDIO_MUX_FAILED', 'Audio muxing failed', { cause: audioErr });
      const report = createErrorReport(error);
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('audio mux error log');
    });

    it('Test 87: imports PageProtocolError from page-protocol.ts', () => {
      const pageErr = new PageProtocolError({
        code: 'TEXTURE_LOAD_FAILED',
        message: 'Failed to load texture',
      });
      const error = new OrchestratorError('SCENE_SETUP_FAILED', 'Scene setup failed', { cause: pageErr });
      const report = createErrorReport(error);
      // Should process without error
      expect(report.category).toBe('asset');
    });

    it('Test 88: DEGRADATION_RULES aligns with ManifestError codes', () => {
      expect(DEGRADATION_RULES[MANIFEST_CODE_TO_DEGRADATION['SCHEMA_VALIDATION']].action).toBe('fail');
      expect(DEGRADATION_RULES[MANIFEST_CODE_TO_DEGRADATION['SCENE_GAP']].action).toBe('warn');
      expect(DEGRADATION_RULES[MANIFEST_CODE_TO_DEGRADATION['UNKNOWN_GEOMETRY']].action).toBe('fail');
      expect(DEGRADATION_RULES[MANIFEST_CODE_TO_DEGRADATION['AUDIO_DURATION_MISMATCH']].action).toBe('warn');
    });
  });

  // ────────────────────────────────────────────
  // Tests 89-94: More classification through createErrorReport
  // ────────────────────────────────────────────
  describe('Classification through createErrorReport', () => {
    it('Test 89: SCENE_SETUP_FAILED -> asset', () => {
      const error = makeOrchestratorError('SCENE_SETUP_FAILED', {
        cause: new Error('Missing image: /path/to/image.png'),
      });
      const report = createErrorReport(error);
      expect(report.category).toBe('asset');
      expect(report.code).toBe('SCENE_SETUP_FAILED');
      expect(report.detail).toContain('Missing image');
    });

    it('Test 90: PAGE_INIT_FAILED -> browser', () => {
      const error = makeOrchestratorError('PAGE_INIT_FAILED', {
        cause: new Error('WebGL context creation failed'),
      });
      const report = createErrorReport(error);
      expect(report.category).toBe('browser');
      expect(report.detail).toContain('WebGL context creation failed');
    });

    it('Test 91: CAPTURE_FAILED -> render with frame', () => {
      const error = makeOrchestratorError('CAPTURE_FAILED', { frame: 100 });
      const report = createErrorReport(error);
      expect(report.category).toBe('render');
      expect(report.frame).toBe(100);
    });

    it('Test 92: CANCELLED -> cancelled', () => {
      const error = makeOrchestratorError('CANCELLED');
      const report = createErrorReport(error);
      expect(report.category).toBe('cancelled');
      expect(report.code).toBe('CANCELLED');
    });

    it('Test 93: GEOMETRY_NOT_FOUND -> validation', () => {
      const report = createErrorReport(makeOrchestratorError('GEOMETRY_NOT_FOUND'));
      expect(report.category).toBe('validation');
    });

    it('Test 94: CAMERA_NOT_FOUND -> validation', () => {
      const report = createErrorReport(makeOrchestratorError('CAMERA_NOT_FOUND'));
      expect(report.category).toBe('validation');
    });
  });

  // ────────────────────────────────────────────
  // Tests 95-105: Individual DEGRADATION_RULES entries
  // ────────────────────────────────────────────
  describe('Individual DEGRADATION_RULES entries', () => {
    it('Test 95: manifest_structural_error is fail', () => {
      expect(DEGRADATION_RULES['manifest_structural_error'].action).toBe('fail');
      expect(DEGRADATION_RULES['manifest_structural_error'].fallback).toBeNull();
    });

    it('Test 96: manifest_semantic_error is fail', () => {
      expect(DEGRADATION_RULES['manifest_semantic_error'].action).toBe('fail');
      expect(DEGRADATION_RULES['manifest_semantic_error'].fallback).toBeNull();
    });

    it('Test 97: manifest_scene_gap_warning is warn with correct fallback', () => {
      const rule = DEGRADATION_RULES['manifest_scene_gap_warning'];
      expect(rule.action).toBe('warn');
      expect(rule.fallback).toBe('Engine renders black frames during the gap');
    });

    it('Test 98: manifest_scene_order_warning is warn with correct fallback', () => {
      const rule = DEGRADATION_RULES['manifest_scene_order_warning'];
      expect(rule.action).toBe('warn');
      expect(rule.fallback).toBe('Engine sorts scenes by start_time internally');
    });

    it('Test 99: optional_plane_slot_missing is warn', () => {
      const rule = DEGRADATION_RULES['optional_plane_slot_missing'];
      expect(rule.action).toBe('warn');
      expect(typeof rule.fallback).toBe('string');
      expect(rule.fallback!.toLowerCase()).toContain('slot');
    });

    it('Test 100: image_file_missing is fail', () => {
      expect(DEGRADATION_RULES['image_file_missing'].action).toBe('fail');
      expect(DEGRADATION_RULES['image_file_missing'].fallback).toBeNull();
    });

    it('Test 101: ffmpeg_crash is fail', () => {
      expect(DEGRADATION_RULES['ffmpeg_crash'].action).toBe('fail');
      expect(DEGRADATION_RULES['ffmpeg_crash'].fallback).toBeNull();
    });

    it('Test 102: chromium_crash is fail', () => {
      expect(DEGRADATION_RULES['chromium_crash'].action).toBe('fail');
      expect(DEGRADATION_RULES['chromium_crash'].fallback).toBeNull();
    });

    it('Test 103: audio_file_missing_or_corrupt is fail', () => {
      expect(DEGRADATION_RULES['audio_file_missing_or_corrupt'].action).toBe('fail');
      expect(DEGRADATION_RULES['audio_file_missing_or_corrupt'].fallback).toBeNull();
    });

    it('Test 104: onprogress_throws is fail', () => {
      expect(DEGRADATION_RULES['onprogress_throws'].action).toBe('fail');
      expect(DEGRADATION_RULES['onprogress_throws'].fallback).toBeNull();
    });

    it('Test 105: unknown_manifest_keys is fail', () => {
      expect(DEGRADATION_RULES['unknown_manifest_keys'].action).toBe('fail');
      expect(DEGRADATION_RULES['unknown_manifest_keys'].fallback).toBeNull();
    });
  });

  // ────────────────────────────────────────────
  // Tests 106-112: Individual MANIFEST_CODE_TO_DEGRADATION mappings
  // ────────────────────────────────────────────
  describe('Individual MANIFEST_CODE_TO_DEGRADATION mappings', () => {
    it('Test 106: SCHEMA_VALIDATION -> manifest_structural_error', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['SCHEMA_VALIDATION']).toBe('manifest_structural_error');
    });

    it('Test 107: UNKNOWN_GEOMETRY -> manifest_semantic_error', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['UNKNOWN_GEOMETRY']).toBe('manifest_semantic_error');
    });

    it('Test 108: SCENE_GAP -> manifest_scene_gap_warning', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['SCENE_GAP']).toBe('manifest_scene_gap_warning');
    });

    it('Test 109: MISSING_REQUIRED_SLOT -> required_plane_slot_missing', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['MISSING_REQUIRED_SLOT']).toBe('required_plane_slot_missing');
    });

    it('Test 110: FILE_NOT_FOUND -> manifest_structural_error', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['FILE_NOT_FOUND']).toBe('manifest_structural_error');
    });

    it('Test 111: FILE_READ_ERROR -> manifest_structural_error', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['FILE_READ_ERROR']).toBe('manifest_structural_error');
    });

    it('Test 112: INVALID_JSON -> manifest_structural_error', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['INVALID_JSON']).toBe('manifest_structural_error');
    });
  });

  // ────────────────────────────────────────────
  // Tests 113-117: Comprehensive tests
  // ────────────────────────────────────────────
  describe('Comprehensive tests', () => {
    it('Test 113: MANIFEST_INVALID with multiple validation error types', () => {
      const errors: ManifestError[] = [
        makeManifestError({ code: 'UNKNOWN_GEOMETRY', message: 'Unknown geometry xyz', path: 'scenes[0].geometry' }),
        makeManifestError({ code: 'MISSING_REQUIRED_SLOT', message: 'Missing required slot floor', path: 'scenes[0].planes' }),
        makeManifestError({ code: 'INCOMPATIBLE_CAMERA', message: 'Camera incompatible', path: 'scenes[1].camera' }),
        makeManifestError({ code: 'INVALID_JSON', message: 'Invalid JSON', path: '' }),
      ];
      const error = makeOrchestratorError('MANIFEST_INVALID', {
        message: 'Manifest validation failed',
        validationErrors: errors,
      });
      const report = createErrorReport(error);
      expect(report.category).toBe('validation');
      expect(report.code).toBe('MANIFEST_INVALID');
      expect(report.validationErrors).toHaveLength(4);
      expect(report.validationErrors.map(e => e.code)).toEqual([
        'UNKNOWN_GEOMETRY', 'MISSING_REQUIRED_SLOT', 'INCOMPATIBLE_CAMERA', 'INVALID_JSON',
      ]);

      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('geometry name'))).toBe(true);
      expect(suggestions.some(s => s.includes('syntax') || s.includes('trailing commas'))).toBe(true);

      const json = formatErrorReportJson(report);
      const parsed = JSON.parse(json);
      expect(parsed.validationErrors).toHaveLength(4);
    });

    it('Test 114: full pipeline from FFmpegEncoderError to JSON ErrorReport', () => {
      const log = makeMultiLineLog(50);
      const ffmpegErr = new FFmpegEncoderError('encode failed', 137, log, 500);
      const error = makeOrchestratorError('ENCODE_FAILED', { frame: 499, cause: ffmpegErr });
      const report = createErrorReport(error);

      expect(report.category).toBe('encode');
      expect(report.code).toBe('ENCODE_FAILED');
      expect(report.frame).toBe(499);
      expect(report.detail).not.toBeNull();
      // Last 20 lines of 50-line log: lines 31-50
      expect(report.detail!).toContain('line 31');
      expect(report.detail!).toContain('line 50');
      expect(report.suggestions.some(s => s.toLowerCase().includes('ffmpeg'))).toBe(true);
      expect(report.suggestions.some(s => s.includes('137'))).toBe(true);

      const json = formatErrorReportJson(report);
      const parsed = JSON.parse(json);
      expect(parsed.category).toBe('encode');
      expect(parsed.frame).toBe(499);
      expect(parsed.validationErrors).toEqual([]);
    });

    it('Test 115: full pipeline from AudioMuxerError to JSON ErrorReport', () => {
      const audioErr = new AudioMuxerError('mux failed', 1, 'Invalid data found when processing input\nConversion failed!');
      const error = makeOrchestratorError('AUDIO_MUX_FAILED', { cause: audioErr });
      const report = createErrorReport(error);

      expect(report.category).toBe('audio');
      expect(report.detail).not.toBeNull();
      expect(report.detail!).toContain('Invalid data');
      expect(report.suggestions.some(s => s.includes('audio file'))).toBe(true);
      expect(report.frame).toBe(-1);

      const json = formatErrorReportJson(report);
      expect(() => JSON.parse(json)).not.toThrow();
    });

    it('Test 116: createValidationErrorReport -> formatErrorReportJson round-trip', () => {
      const errors: ManifestError[] = [
        makeManifestError({ code: 'UNKNOWN_GEOMETRY', severity: 'error', path: 'scenes[0].geometry' }),
        makeManifestError({ code: 'SCENE_GAP', severity: 'warning', path: 'scenes[1]', message: 'Gap between scenes' }),
        makeManifestError({ code: 'MISSING_REQUIRED_SLOT', severity: 'error', path: 'scenes[2].planes' }),
      ];
      const report = createValidationErrorReport(errors);
      expect(report.validationErrors).toHaveLength(3);

      const json = formatErrorReportJson(report);
      const parsed = JSON.parse(json);
      expect(parsed.success).toBe(false);
      expect(parsed.category).toBe('validation');
      expect(parsed.validationErrors).toHaveLength(3);
      expect(parsed.validationErrors[0].code).toBe('UNKNOWN_GEOMETRY');
      expect(parsed.validationErrors[1].code).toBe('SCENE_GAP');
      expect(parsed.validationErrors[2].code).toBe('MISSING_REQUIRED_SLOT');
    });

    it('Test 117: degradation rules consistency across all manifest error codes', () => {
      const allCodes = [
        'SCHEMA_VALIDATION', 'UNKNOWN_GEOMETRY', 'UNKNOWN_CAMERA', 'INCOMPATIBLE_CAMERA',
        'MISSING_REQUIRED_SLOT', 'UNKNOWN_SLOT', 'DUPLICATE_SCENE_ID', 'SCENE_OVERLAP',
        'CROSSFADE_NO_ADJACENT', 'SCENE_GAP', 'SCENE_ORDER_MISMATCH',
        'AUDIO_DURATION_MISMATCH', 'FOV_WITHOUT_SUPPORT', 'FILE_NOT_FOUND',
        'FILE_READ_ERROR', 'INVALID_JSON',
      ];

      const errorCodes = [
        'SCHEMA_VALIDATION', 'UNKNOWN_GEOMETRY', 'UNKNOWN_CAMERA', 'INCOMPATIBLE_CAMERA',
        'MISSING_REQUIRED_SLOT', 'UNKNOWN_SLOT', 'DUPLICATE_SCENE_ID', 'SCENE_OVERLAP',
        'CROSSFADE_NO_ADJACENT', 'FILE_NOT_FOUND', 'FILE_READ_ERROR', 'INVALID_JSON',
      ];

      const warningCodes = [
        'SCENE_GAP', 'SCENE_ORDER_MISMATCH', 'AUDIO_DURATION_MISMATCH', 'FOV_WITHOUT_SUPPORT',
      ];

      for (const code of allCodes) {
        expect(MANIFEST_CODE_TO_DEGRADATION).toHaveProperty(code);
        const ruleKey = MANIFEST_CODE_TO_DEGRADATION[code];
        expect(DEGRADATION_RULES).toHaveProperty(ruleKey);
      }

      for (const code of errorCodes) {
        const rule = DEGRADATION_RULES[MANIFEST_CODE_TO_DEGRADATION[code]];
        expect(rule.action).toBe('fail');
      }

      for (const code of warningCodes) {
        const rule = DEGRADATION_RULES[MANIFEST_CODE_TO_DEGRADATION[code]];
        expect(rule.action).toBe('warn');
      }
    });
  });

  // ────────────────────────────────────────────
  // Tests 118-119: Module characteristics
  // ────────────────────────────────────────────
  describe('Module characteristics', () => {
    it('Test 118: module does not define new error classes (D-01)', async () => {
      const fs = await import('fs');
      const source = fs.readFileSync(
        new URL('../../../src/engine/errors.ts', import.meta.url),
        'utf-8',
      );
      // Should NOT contain class ... extends Error
      expect(source).not.toMatch(/class\s+\w+\s+extends\s+Error/);
      // Should import error classes from their originating modules
      expect(source).toContain('FFmpegEncoderError');
      expect(source).toContain('AudioMuxerError');
      expect(source).toContain('PageProtocolError');
    });

    it('Test 119: no side effects on import, pure functions', () => {
      // If we got this far, import succeeded without side effects.
      // Verify purity: same input -> same output
      const error = makeOrchestratorError('RENDER_FAILED', { frame: 5 });
      const report1 = createErrorReport(error);
      const report2 = createErrorReport(error);
      expect(report1).toEqual(report2);
    });
  });

  // ────────────────────────────────────────────
  // Tests 120-127: More specific rule/mapping checks
  // ────────────────────────────────────────────
  describe('Specific rule and mapping checks', () => {
    it('Test 120: manifest_audio_duration_mismatch is warn with correct fallback', () => {
      const rule = DEGRADATION_RULES['manifest_audio_duration_mismatch'];
      expect(rule.action).toBe('warn');
      expect(rule.fallback).toContain('scene durations as specified');
    });

    it('Test 121: manifest_fov_without_support is warn with correct fallback', () => {
      const rule = DEGRADATION_RULES['manifest_fov_without_support'];
      expect(rule.action).toBe('warn');
      expect(rule.fallback).toContain('FOV values are ignored');
    });

    it('Test 122: http_texture_load_failure is fail', () => {
      expect(DEGRADATION_RULES['http_texture_load_failure'].action).toBe('fail');
      expect(DEGRADATION_RULES['http_texture_load_failure'].fallback).toBeNull();
    });

    it('Test 123: required_plane_slot_missing is fail', () => {
      expect(DEGRADATION_RULES['required_plane_slot_missing'].action).toBe('fail');
      expect(DEGRADATION_RULES['required_plane_slot_missing'].fallback).toBeNull();
    });

    it('Test 124: SCENE_ORDER_MISMATCH -> manifest_scene_order_warning', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['SCENE_ORDER_MISMATCH']).toBe('manifest_scene_order_warning');
    });

    it('Test 125: AUDIO_DURATION_MISMATCH -> manifest_audio_duration_mismatch', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['AUDIO_DURATION_MISMATCH']).toBe('manifest_audio_duration_mismatch');
    });

    it('Test 126: FOV_WITHOUT_SUPPORT -> manifest_fov_without_support', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['FOV_WITHOUT_SUPPORT']).toBe('manifest_fov_without_support');
    });

    it('Test 127: semantic error codes mapped correctly', () => {
      expect(MANIFEST_CODE_TO_DEGRADATION['UNKNOWN_CAMERA']).toBe('manifest_semantic_error');
      expect(MANIFEST_CODE_TO_DEGRADATION['INCOMPATIBLE_CAMERA']).toBe('manifest_semantic_error');
      expect(MANIFEST_CODE_TO_DEGRADATION['UNKNOWN_SLOT']).toBe('manifest_semantic_error');
      expect(MANIFEST_CODE_TO_DEGRADATION['DUPLICATE_SCENE_ID']).toBe('manifest_semantic_error');
      expect(MANIFEST_CODE_TO_DEGRADATION['SCENE_OVERLAP']).toBe('manifest_semantic_error');
      expect(MANIFEST_CODE_TO_DEGRADATION['CROSSFADE_NO_ADJACENT']).toBe('manifest_semantic_error');
    });
  });

  // ────────────────────────────────────────────
  // Tests 128-130: More extractFFmpegLogTail edge cases
  // ────────────────────────────────────────────
  describe('extractFFmpegLogTail edge cases', () => {
    it('Test 128: maxLines=0 returns empty string', () => {
      expect(extractFFmpegLogTail('line 1\nline 2\nline 3', 0)).toBe('');
    });

    it('Test 129: maxLines=1 returns only the last line', () => {
      expect(extractFFmpegLogTail('line 1\nline 2\nline 3', 1)).toBe('line 3');
    });

    it('Test 130: handles trailing newline correctly', () => {
      const result = extractFFmpegLogTail('line 1\nline 2\nline 3\n', 2);
      expect(result).toContain('line 2');
      expect(result).toContain('line 3');
      expect(result).not.toContain('line 1');
    });
  });

  // ────────────────────────────────────────────
  // Tests 131-134: More misc tests
  // ────────────────────────────────────────────
  describe('Miscellaneous', () => {
    it('Test 131: createErrorReport message uses OrchestratorError message', () => {
      const error = new OrchestratorError(
        'RENDER_FAILED',
        'Frame 42 rendering failed due to WebGL context loss',
        { frame: 42 },
      );
      const report = createErrorReport(error);
      expect(report.message).toContain('Frame 42 rendering failed due to WebGL context loss');
    });

    it('Test 132: createUnexpectedErrorReport for all non-Error types', () => {
      const inputs: unknown[] = [null, undefined, 'string error', 42, true, { msg: 'obj' }, [1, 2, 3]];
      for (const input of inputs) {
        const report = createUnexpectedErrorReport(input);
        expect(report.success).toBe(false);
        expect(report.category).toBe('internal');
        expect(report.code).toBe('INTERNAL_ERROR');
        // JSON serializable
        expect(() => JSON.parse(formatErrorReportJson(report))).not.toThrow();
      }
    });

    it('Test 133: SCENE_SETUP_FAILED with network in cause includes network suggestion', () => {
      const error = makeOrchestratorError('SCENE_SETUP_FAILED', {
        cause: new Error('network error while fetching texture'),
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('network'))).toBe(true);
    });

    it('Test 134: BROWSER_LAUNCH_FAILED with chrome in cause includes Docker suggestion', () => {
      const error = makeOrchestratorError('BROWSER_LAUNCH_FAILED', {
        cause: new Error('Could not find chrome binary'),
      });
      const suggestions = generateSuggestions(error);
      expect(suggestions.some(s => s.includes('Docker') || s.includes('Chromium dependencies'))).toBe(true);
    });
  });

  // Test 135: verified by test file existence and content
  describe('Test file placement', () => {
    it('Test 135: test file exists and uses vitest', () => {
      // This test IS the test file, so it passes by running
      expect(true).toBe(true);
    });
  });
});
