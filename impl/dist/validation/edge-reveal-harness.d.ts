/**
 * OBJ-069: Edge Reveal Systematic Validation Harness for depthkit.
 *
 * Enumerates every bidirectionally-compatible geometry+camera pair,
 * runs both OBJ-040 sampling-based and OBJ-041 analytical edge-reveal
 * checks, and produces structured reports with actionable size adjustments.
 *
 * Pure validation module — no Three.js, Puppeteer, or Node.js-specific APIs.
 *
 * @module
 */
import type { SceneGeometry, GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathPreset } from '../camera/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
import type { GeometryEdgeRevealReport } from '../spatial/edge-reveal.js';
import type { OversizingCheckResult, SpatialValidationError } from './spatial-compatibility.js';
import type { Vec3, Size2D } from '../spatial/types.js';
import type { Manifest } from '../manifest/schema.js';
/**
 * Configuration for a single validation run.
 */
export interface EdgeRevealHarnessConfig {
    geometryRegistry: Readonly<GeometryRegistry>;
    cameraRegistry: Readonly<CameraPathRegistry>;
    aspectRatios?: number[];
    speeds?: number[];
    offsets?: Vec3[];
    sampleCount?: number;
    compatibleOnly?: boolean;
}
export interface PairValidationResult {
    geometryName: string;
    cameraName: string;
    speed: number;
    offset: Vec3;
    aspectRatio: number;
    aspectRatioLabel: string;
    samplingReport: GeometryEdgeRevealReport | null;
    oversizingResults: OversizingCheckResult[];
    pass: boolean;
    failures: SlotFailure[];
    skippedSlots: SkippedSlot[];
}
export interface SlotFailure {
    slotName: string;
    failedCheck: 'sampling' | 'oversizing' | 'both';
    worstMargin: number | null;
    worstT: number | null;
    currentSize: Size2D;
    minimumSafeSize: Size2D | null;
    recommendedSize: Size2D | null;
    cameraPassesThrough: boolean;
    message: string;
}
export interface SkippedSlot {
    slotName: string;
    reason: string;
    analyticalCheckPassed: boolean | null;
}
export interface EdgeRevealHarnessReport {
    timestamp: string;
    registryConsistencyErrors: SpatialValidationError[];
    totalPairsTested: number;
    totalPairsPassed: number;
    totalPairsFailed: number;
    totalCombinationsTested: number;
    totalCombinationsPassed: number;
    pairs: Record<string, PairSummary>;
    visualReviewRequired: VisualReviewItem[];
    recommendedAdjustments: Record<string, Record<string, SizeAdjustment>>;
}
export interface PairSummary {
    geometryName: string;
    cameraName: string;
    allPassed: boolean;
    results: PairValidationResult[];
}
export interface VisualReviewItem {
    geometryName: string;
    slotName: string;
    reason: string;
    relevantCameras: string[];
    analyticalCheckPassed: boolean | null;
}
export interface SizeAdjustment {
    slotName: string;
    currentSize: Size2D;
    recommendedSize: Size2D;
    triggeringCombinations: string[];
}
/**
 * Runs the complete edge-reveal validation harness.
 */
export declare function runEdgeRevealHarness(config: EdgeRevealHarnessConfig): EdgeRevealHarnessReport;
/**
 * Formats the harness report as a human-readable Markdown document.
 */
export declare function formatEdgeRevealReport(report: EdgeRevealHarnessReport): string;
/**
 * Generates a minimal test manifest for visual review of a
 * specific geometry+camera pair.
 */
export declare function generateTestManifest(geometryName: string, cameraName: string, geometry: SceneGeometry, cameraPreset: CameraPathPreset, options?: {
    duration?: number;
    fps?: number;
    width?: number;
    height?: number;
    speed?: number;
    offset?: Vec3;
}): Manifest;
//# sourceMappingURL=edge-reveal-harness.d.ts.map