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
import type { OrchestratorConfig, OrchestratorResult } from './orchestrator.js';
export type VerifyDeterminismError = 'ALL_RUNS_FAILED' | 'INSUFFICIENT_RUNS' | 'FRAME_COUNT_MISMATCH' | 'FFMPEG_ANALYSIS_FAILED';
export declare class DeterminismError extends Error {
    readonly code: VerifyDeterminismError;
    readonly cause?: Error;
    constructor(code: VerifyDeterminismError, message: string, cause?: Error);
}
export interface VerifyDeterminismConfig {
    createConfig: (runIndex: number) => OrchestratorConfig;
    runs?: number;
    deterministicEncoding?: boolean;
    ffmpegPath?: string;
    reportDir?: string;
    onRunComplete?: (runIndex: number, totalRuns: number, result: OrchestratorResult) => void;
}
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
export declare class DeterministicRng {
    private s0;
    private s1;
    private s2;
    private s3;
    private constructor();
    /**
     * Create from a seed string. The string is hashed (SHA-256)
     * to derive the 128-bit internal state.
     */
    static fromSeed(seed: string): DeterministicRng;
    /** Returns a float in [0, 1) deterministically. */
    next(): number;
}
/**
 * Extracts per-frame MD5 checksums from an encoded MP4 using
 * FFmpeg's framemd5 muxer.
 */
export declare function extractFrameMd5s(mp4Path: string, ffmpegPath?: string): Promise<string[]>;
/**
 * Compares frame MD5 arrays across multiple runs (all-pairs comparison).
 */
export declare function compareFrameMd5s(runs: string[][]): FrameComparisonResult;
/**
 * Computes per-frame PSNR between two MP4 files using FFmpeg's psnr filter.
 */
export declare function computePerFramePsnr(mp4Path1: string, mp4Path2: string, ffmpegPath?: string): Promise<number[]>;
/**
 * Generates the human-readable summary string for a report.
 */
export declare function formatSummary(report: VerifyDeterminismReport): string;
/**
 * Runs the full deterministic output verification procedure.
 */
export declare function verifyDeterminism(config: VerifyDeterminismConfig): Promise<VerifyDeterminismReport>;
//# sourceMappingURL=determinism.d.ts.map