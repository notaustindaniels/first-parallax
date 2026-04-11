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
/**
 * Top-level error categories for programmatic consumers.
 */
export type ErrorCategory = 'validation' | 'asset' | 'browser' | 'render' | 'encode' | 'audio' | 'cancelled' | 'internal';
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
/**
 * Classifies an OrchestratorErrorCode into an ErrorCategory.
 */
export declare function classifyError(code: OrchestratorErrorCode): ErrorCategory;
/**
 * Creates a structured ErrorReport from an OrchestratorError.
 */
export declare function createErrorReport(error: OrchestratorError): ErrorReport;
/**
 * Creates a structured ErrorReport from standalone ManifestErrors.
 */
export declare function createValidationErrorReport(errors: ManifestError[]): ErrorReport;
/**
 * Creates a structured ErrorReport from an unknown/unexpected error.
 */
export declare function createUnexpectedErrorReport(error: unknown): ErrorReport;
/**
 * Generates actionable remediation suggestions for an OrchestratorError.
 */
export declare function generateSuggestions(error: OrchestratorError): string[];
/**
 * Extracts the last N lines from an FFmpeg stderr log string.
 */
export declare function extractFFmpegLogTail(ffmpegLog: string, maxLines?: number): string;
/**
 * Formats an ErrorReport as a JSON string with 2-space indentation.
 */
export declare function formatErrorReportJson(report: ErrorReport): string;
export type DegradationAction = 'fail' | 'warn';
export interface DegradationRule {
    action: DegradationAction;
    fallback: string | null;
}
/**
 * The single source of truth for fail-vs-warn boundary.
 */
export declare const DEGRADATION_RULES: Record<string, DegradationRule>;
/**
 * Maps each ManifestError code to its degradation rule key.
 */
export declare const MANIFEST_CODE_TO_DEGRADATION: Record<string, string>;
//# sourceMappingURL=errors.d.ts.map