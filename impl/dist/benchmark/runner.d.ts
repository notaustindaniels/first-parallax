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
import type { RenderProgress } from '../engine/orchestrator.js';
import type { RendererInfo } from '../engine/protocol-types.js';
import type { CaptureStats } from '../engine/frame-capture.js';
import type { GpuMode } from '../engine/rendering-config.js';
import type { Manifest, ManifestRegistry } from '../manifest/schema.js';
import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
export { generateBenchmarkAssets } from './fixtures/generate-assets.js';
export type BenchmarkErrorCode = 'ENVIRONMENT_PROBE_FAILED' | 'ASSET_GENERATION_FAILED' | 'RENDER_FAILED' | 'REPORT_WRITE_FAILED';
export declare class BenchmarkError extends Error {
    readonly code: BenchmarkErrorCode;
    readonly cause?: Error;
    constructor(code: BenchmarkErrorCode, message: string, cause?: Error);
}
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
export declare function getReferenceBenchmarkParameters(): Readonly<BenchmarkParameters>;
/**
 * Generates the reference benchmark manifest as a typed Manifest object.
 * Uses placeholder image paths that must be replaced with actual paths
 * from generateBenchmarkAssets() before rendering.
 */
export declare function generateReferenceManifest(assetDir?: string, customParams?: Partial<BenchmarkParameters>): Manifest;
export interface FrameTiming {
    frame: number;
    totalMs: number;
    activeSceneIds: string[];
}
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
export declare function computePercentile(sortedValues: number[], p: number): number;
export declare function computeStddev(values: number[], mean: number): number;
export declare function computeStatistics(frameTimings: FrameTiming[]): {
    median: number;
    p95: number;
    p99: number;
    min: number;
    max: number;
    stddev: number;
};
export declare function computeCompliance(orchestratorTotalMs: number, averageFrameMs: number): ComplianceResult;
export declare function deriveSoftwareRenderer(gpuRenderer: string): boolean;
export declare function formatBenchmarkReport(report: BenchmarkReport): string;
export declare function formatComparisonReport(report: ComparisonReport): string;
export declare function runBenchmark(config?: BenchmarkConfig): Promise<BenchmarkReport>;
export declare function runComparisonBenchmark(config?: Omit<BenchmarkConfig, 'gpuMode'>): Promise<ComparisonReport>;
//# sourceMappingURL=runner.d.ts.map