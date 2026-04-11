/**
 * OBJ-076: Semantic Cache Validation Plan
 *
 * Threshold tuning methodology for the 0.92 cosine similarity cutoff (TC-17),
 * cross-slot contamination test procedure (TC-18), cache hit rate measurement
 * at steady state (TC-19), and embedding+query latency benchmark (TC-20).
 *
 * Vocabulary: Uses "plane" not "layer", "slot_type" not "z-level",
 * per seed document Section 2.
 */
import type { CacheResult, EmbeddingService, SupabaseAssetClient } from '../semantic-cache.js';
import type { SlotCacheCategory } from '../../prompts/types.js';
export type { ThresholdTuningConfig, ThresholdTuningResult, CrossSlotContaminationResult, CrossSlotContaminationDetail, CacheHitRateResult, LatencyBenchmarkResult, ValidationReport, PromptPair, ConfusablePrompt, ManifestForValidation, ManifestScene, ManifestPlane, };
export { runThresholdTuning, runCrossSlotContaminationTest, runCacheHitRateMeasurement, runLatencyBenchmark, runFullValidation, findOptimalThreshold, cosineSimilarity, DEFAULT_PROMPT_PAIRS, DEFAULT_CONFUSABLE_PROMPTS, generateSampleManifests, };
/**
 * Configuration for threshold tuning tests.
 */
interface ThresholdTuningConfig {
    /** Array of thresholds to test, e.g. [0.85, 0.88, 0.90, 0.92, 0.94, 0.96]. */
    readonly thresholds: number[];
    /** Minimum number of prompt pairs to test. */
    readonly sampleSize: number;
    /** Optional callback to record human accept/reject per pair. */
    readonly humanJudgmentCallback?: (promptA: string, promptB: string, similarity: number, threshold: number) => boolean;
}
/**
 * Result of threshold tuning for a single threshold value.
 */
interface ThresholdTuningResult {
    /** The threshold value tested. */
    readonly threshold: number;
    /** Total number of prompt pairs evaluated. */
    readonly totalPairs: number;
    /** Number of pairs where similarity > threshold (would be cache hits). */
    readonly acceptedCount: number;
    /** Number of pairs where similarity <= threshold (would be cache misses). */
    readonly rejectedCount: number;
    /** Acceptance rate: acceptedCount / totalPairs. 0 if totalPairs is 0. */
    readonly acceptanceRate: number;
    /** Breakdown by slot type. */
    readonly perSlotBreakdown: Record<string, {
        accepted: number;
        rejected: number;
        rate: number;
    }>;
}
/**
 * Detail of a single contamination event.
 */
interface CrossSlotContaminationDetail {
    readonly querySlot: string;
    readonly queryPrompt: string;
    readonly returnedSlot: string;
    readonly returnedPrompt: string;
    readonly similarity: number;
}
/**
 * Result of cross-slot contamination testing (TC-18).
 * Success condition: contaminations === 0.
 */
interface CrossSlotContaminationResult {
    /** Total number of queries executed. */
    readonly totalTests: number;
    /** Number of contamination events (wrong slot returned). */
    readonly contaminations: number;
    /** Contamination rate: contaminations / totalTests. */
    readonly contaminationRate: number;
    /** Detailed contamination events. */
    readonly details: CrossSlotContaminationDetail[];
}
/**
 * Result of cache hit rate measurement (TC-19).
 */
interface CacheHitRateResult {
    /** Total number of asset resolution requests. */
    readonly totalRequests: number;
    /** Number of cache hits. */
    readonly cacheHits: number;
    /** Number of cache misses. */
    readonly cacheMisses: number;
    /** Hit rate: cacheHits / totalRequests. 0 if totalRequests is 0. */
    readonly hitRate: number;
    /** Per-slot hit rate breakdown. */
    readonly perSlotHitRates: Record<string, {
        hits: number;
        misses: number;
        rate: number;
    }>;
    /** Number of video manifests processed. */
    readonly videoCount: number;
}
/**
 * Result of latency benchmarking (TC-20).
 */
interface LatencyBenchmarkResult {
    /** Total number of queries executed. */
    readonly totalQueries: number;
    /** Mean latency in milliseconds. */
    readonly meanLatencyMs: number;
    /** Median latency in milliseconds. */
    readonly medianLatencyMs: number;
    /** 95th percentile latency in milliseconds. */
    readonly p95LatencyMs: number;
    /** 99th percentile latency in milliseconds. */
    readonly p99LatencyMs: number;
    /** Maximum latency in milliseconds. */
    readonly maxLatencyMs: number;
    /** Minimum latency in milliseconds. */
    readonly minLatencyMs: number;
    /** True if p95LatencyMs < 500 (TC-20 pass criterion). */
    readonly passesTC20: boolean;
}
/**
 * A prompt pair for threshold tuning.
 */
interface PromptPair {
    readonly promptA: string;
    readonly promptB: string;
    readonly slotType: SlotCacheCategory;
}
/**
 * A confusable prompt for cross-slot contamination testing.
 */
interface ConfusablePrompt {
    readonly prompt: string;
    readonly correctSlot: SlotCacheCategory;
}
/**
 * Simplified manifest structure for validation testing.
 */
interface ManifestPlane {
    readonly slotName: string;
    readonly slotType: SlotCacheCategory;
    readonly prompt: string;
}
interface ManifestScene {
    readonly geometry: string;
    readonly planes: ManifestPlane[];
}
interface ManifestForValidation {
    readonly scenes: ManifestScene[];
}
/**
 * Full validation report aggregating all four test results.
 */
interface ValidationReport {
    /** ISO 8601 timestamp of when validation was run. */
    readonly timestamp: string;
    /** Threshold tuning results (one per threshold tested). */
    readonly thresholdTuning: ThresholdTuningResult[];
    /** Cross-slot contamination test result. */
    readonly crossSlotContamination: CrossSlotContaminationResult;
    /** Cache hit rate measurement result. */
    readonly cacheHitRate: CacheHitRateResult;
    /** Latency benchmark result. */
    readonly latencyBenchmark: LatencyBenchmarkResult;
    /**
     * True only if ALL four testable claims pass:
     * TC-17: acceptance rate >= 0.90 at configured threshold
     * TC-18: contaminations === 0
     * TC-19: hitRate >= 0.30 AND videoCount >= 50
     * TC-20: p95LatencyMs < 500
     */
    readonly passesAllCriteria: boolean;
    /** Configuration metadata. */
    readonly config: {
        readonly threshold: number;
        readonly embeddingModel: string;
        readonly promptPairCount: number;
        readonly videoManifestCount: number;
    };
}
/**
 * Computes cosine similarity between two vectors.
 * Returns 0 for zero vectors (avoids NaN from division by zero).
 */
declare function cosineSimilarity(a: number[], b: number[]): number;
/**
 * Runs threshold tuning across multiple thresholds and prompt pairs.
 * For each pair, embeds both prompts and computes cosine similarity.
 * For each threshold, classifies pairs as accepted (similarity > threshold)
 * or rejected (similarity <= threshold).
 *
 * TC-17: Acceptance rate >= 0.90 at the configured threshold.
 */
declare function runThresholdTuning(promptPairs: PromptPair[], config: {
    embeddingService: EmbeddingService;
}, thresholdConfig: ThresholdTuningConfig): Promise<ThresholdTuningResult[]>;
/**
 * Finds the optimal threshold from tuning results.
 * Returns the highest threshold whose acceptanceRate >= minAcceptanceRate.
 * Returns null if no threshold meets the criterion.
 */
declare function findOptimalThreshold(results: ThresholdTuningResult[], minAcceptanceRate: number): number | null;
/**
 * Tests whether slot_type filtering prevents cross-category cache matches.
 * For each confusable prompt, queries the cache with the correct slot type
 * and checks whether the returned asset (if any) belongs to the correct slot.
 *
 * TC-18: Zero contaminations.
 */
declare function runCrossSlotContaminationTest(confusablePrompts: ConfusablePrompt[], supabaseClient: SupabaseAssetClient, embeddingService: EmbeddingService): Promise<CrossSlotContaminationResult>;
/**
 * Measures cache hit rate across multiple video manifests.
 *
 * TC-19: Hit rate >= 0.30 after 50+ videos.
 */
declare function runCacheHitRateMeasurement(manifests: ManifestForValidation[], resolveAssetFn: (prompt: string, geometryName: string, slotName: string) => Promise<CacheResult>, _config?: {
    similarityThreshold?: number;
}): Promise<CacheHitRateResult>;
/**
 * Measures the embed + query cycle time per request.
 *
 * TC-20: p95 latency under 500ms.
 */
declare function runLatencyBenchmark(queryCount: number | undefined, embeddingService: EmbeddingService, supabaseClient: SupabaseAssetClient, _config?: Record<string, unknown>): Promise<LatencyBenchmarkResult>;
interface FullValidationConfig {
    readonly embeddingService: EmbeddingService;
    readonly supabaseClient: SupabaseAssetClient;
    readonly resolveAssetFn: (prompt: string, geometryName: string, slotName: string) => Promise<CacheResult>;
    readonly threshold?: number;
    readonly embeddingModel?: string;
    readonly promptPairs?: PromptPair[];
    readonly confusablePrompts?: ConfusablePrompt[];
    readonly manifests?: ManifestForValidation[];
    readonly latencyQueryCount?: number;
    readonly thresholds?: number[];
}
/**
 * Runs all four validation tests and produces a ValidationReport.
 */
declare function runFullValidation(fullConfig: FullValidationConfig): Promise<ValidationReport>;
/**
 * Default set of 54 prompt pairs for threshold tuning.
 * Covers all 9 SlotCacheCategory values with both similar and dissimilar pairs.
 */
declare const DEFAULT_PROMPT_PAIRS: PromptPair[];
/**
 * Default confusable prompts for cross-slot contamination testing.
 * These pairs are deliberately similar across different slot categories
 * to test whether the slot_type filter prevents cross-category matches.
 */
declare const DEFAULT_CONFUSABLE_PROMPTS: ConfusablePrompt[];
/**
 * Generates sample manifests for cache hit rate testing.
 * Each manifest has 2-4 scenes with diverse geometries.
 */
declare function generateSampleManifests(count: number): ManifestForValidation[];
//# sourceMappingURL=index.d.ts.map