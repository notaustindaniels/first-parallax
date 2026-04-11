/**
 * Output formatting for depthkit CLI.
 * Handles render results, validation output, progress bars, and error formatting.
 *
 * @module
 */
import type { OrchestratorResult, RenderProgress } from '../engine/orchestrator.js';
import { OrchestratorError } from '../engine/orchestrator.js';
import type { Manifest, ManifestError } from '../manifest/schema.js';
/**
 * Formats a file size in bytes into a human-readable string.
 * e.g., 1024 → "1.0 KB", 13042688 → "12.4 MB"
 */
export declare function formatFileSize(bytes: number): string;
/**
 * Formats a duration in milliseconds into a human-readable string.
 * e.g., 512000 → "8m 32s", 1500 → "1.5s", 45 → "45ms"
 */
export declare function formatDuration(ms: number): string;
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
export declare function formatRenderResult(result: OrchestratorResult, fileSizeBytes: number, verbose: boolean, color: boolean, verboseInfo?: VerboseRenderInfo): string;
/**
 * Formats a successful validation result into a human-readable summary.
 */
export declare function formatValidationSuccess(manifest: Manifest, warnings: ManifestError[], color: boolean): string;
/**
 * Formats validation errors into a human-readable error report.
 */
export declare function formatValidationErrors(errors: ManifestError[], color: boolean): string;
/**
 * Formats an OrchestratorError into a human-readable error message.
 */
export declare function formatOrchestratorError(error: OrchestratorError, verbose: boolean, color: boolean): string;
/**
 * Formats a render progress update for terminal display.
 * Returns a single-line string suitable for overwriting via \r.
 */
export declare function formatProgress(progress: RenderProgress, color: boolean): string;
//# sourceMappingURL=format.d.ts.map