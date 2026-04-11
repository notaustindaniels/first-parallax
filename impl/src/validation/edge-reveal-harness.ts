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
import type {
  CameraPathPreset,
  CameraParams,
  OversizeRequirements,
} from '../camera/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
import type {
  GeometryEdgeRevealReport,
  PlaneEdgeRevealResult,
} from '../spatial/edge-reveal.js';
import type {
  OversizingCheckResult,
  SpatialValidationError,
} from './spatial-compatibility.js';
import type { Vec3, Size2D } from '../spatial/types.js';
import type { Manifest } from '../manifest/schema.js';

import {
  validateGeometryEdgeReveal,
  computeMinimumFacingPlaneSize,
  isFacingCameraRotation,
} from '../spatial/edge-reveal.js';
import {
  checkOversizingSufficiency,
  validateRegistryConsistency,
} from './spatial-compatibility.js';
import { analyzeCoverage } from './coverage-analysis.js';

// ────────────────────────────────────────────
// Configuration
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Results
// ────────────────────────────────────────────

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

// ────────────────────────────────────────────
// Aspect ratio label mapping (D10)
// ────────────────────────────────────────────

const KNOWN_RATIOS: Array<{ ratio: number; label: string }> = [
  { ratio: 16 / 9, label: '16:9' },
  { ratio: 9 / 16, label: '9:16' },
  { ratio: 4 / 3, label: '4:3' },
  { ratio: 3 / 4, label: '3:4' },
  { ratio: 1, label: '1:1' },
  { ratio: 2.35, label: '2.35:1' },
  { ratio: 21 / 9, label: '21:9' },
];

function getAspectRatioLabel(ratio: number): string {
  for (const known of KNOWN_RATIOS) {
    if (Math.abs(ratio - known.ratio) < 0.001) {
      return known.label;
    }
  }
  return `${ratio.toFixed(3)}:1`;
}

// ────────────────────────────────────────────
// Color palette for test manifests (D8)
// ────────────────────────────────────────────

// Deterministic solid-color palette. Each slot name maps to a unique color.
const SLOT_COLORS: Record<string, string> = {};
const COLOR_PALETTE = [
  '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF',
  '#FF8800', '#8800FF', '#00FF88', '#FF0088', '#88FF00', '#0088FF',
  '#FF4444', '#44FF44', '#4444FF', '#FFAA00', '#AA00FF', '#00FFAA',
  '#FF44AA', '#44AAFF', '#AAFF44', '#FF6600', '#6600FF', '#00FF66',
  '#CC0000', '#00CC00', '#0000CC', '#CCCC00', '#CC00CC', '#00CCCC',
];

function getSlotColor(slotName: string): string {
  if (SLOT_COLORS[slotName]) return SLOT_COLORS[slotName];

  // Hash-based deterministic color assignment
  let hash = 0;
  for (let i = 0; i < slotName.length; i++) {
    hash = ((hash << 5) - hash + slotName.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % COLOR_PALETTE.length;
  SLOT_COLORS[slotName] = COLOR_PALETTE[idx];
  return SLOT_COLORS[slotName];
}

/**
 * Generate a minimal 1x1 PNG as a data URI with the given hex color.
 * Returns a data:image/png;base64,... string.
 */
function generateColorDataUri(hexColor: string): string {
  // Parse hex color
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);

  // Minimal 1x1 RGBA PNG
  // PNG structure: signature + IHDR + IDAT + IEND
  // This is a well-known minimal PNG construction

  // Helper to compute CRC32
  const crc32Table: number[] = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crc32Table[i] = c;
  }

  function crc32(data: number[]): number {
    let crc = 0xFFFFFFFF;
    for (const byte of data) {
      crc = crc32Table[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  // Adler32 for zlib
  function adler32(data: number[]): number {
    let a = 1, b = 0;
    for (const byte of data) {
      a = (a + byte) % 65521;
      b = (b + a) % 65521;
    }
    return ((b << 16) | a) >>> 0;
  }

  // Build raw pixel data: filter byte (0) + RGBA
  const rawPixels = [0, r, g, b, 255]; // filter=none, R, G, B, A

  // Deflate: store block (no compression, simplest valid zlib)
  const len = rawPixels.length;
  const deflatedData = [
    0x78, 0x01, // zlib header (CMF, FLG)
    0x01,       // BFINAL=1, BTYPE=00 (no compression)
    len & 0xFF, (len >> 8) & 0xFF, // LEN
    (~len) & 0xFF, ((~len) >> 8) & 0xFF, // NLEN
    ...rawPixels,
  ];
  const adler = adler32(rawPixels);
  deflatedData.push(
    (adler >> 24) & 0xFF, (adler >> 16) & 0xFF,
    (adler >> 8) & 0xFF, adler & 0xFF
  );

  // Build chunks
  function chunk(type: string, data: number[]): number[] {
    const typeBytes = [...type].map(c => c.charCodeAt(0));
    const length = data.length;
    const crcInput = [...typeBytes, ...data];
    const crcVal = crc32(crcInput);
    return [
      (length >> 24) & 0xFF, (length >> 16) & 0xFF,
      (length >> 8) & 0xFF, length & 0xFF,
      ...typeBytes,
      ...data,
      (crcVal >> 24) & 0xFF, (crcVal >> 16) & 0xFF,
      (crcVal >> 8) & 0xFF, crcVal & 0xFF,
    ];
  }

  // PNG signature
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];

  // IHDR: 1x1, 8-bit RGBA
  const ihdrData = [
    0, 0, 0, 1, // width = 1
    0, 0, 0, 1, // height = 1
    8,          // bit depth = 8
    6,          // color type = 6 (RGBA)
    0,          // compression = 0
    0,          // filter = 0
    0,          // interlace = 0
  ];

  const pngBytes = [
    ...signature,
    ...chunk('IHDR', ihdrData),
    ...chunk('IDAT', deflatedData),
    ...chunk('IEND', []),
  ];

  // Convert to base64
  const binaryString = pngBytes.map(b => String.fromCharCode(b)).join('');
  const base64 = btoa(binaryString);

  return `data:image/png;base64,${base64}`;
}

// Ensure unique colors per geometry by tracking used colors per call
function assignSlotColors(slotNames: string[]): Record<string, string> {
  const assigned: Record<string, string> = {};
  const usedIndices = new Set<number>();

  for (const name of slotNames) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
    }
    let idx = Math.abs(hash) % COLOR_PALETTE.length;

    // Ensure uniqueness
    while (usedIndices.has(idx)) {
      idx = (idx + 1) % COLOR_PALETTE.length;
    }
    usedIndices.add(idx);
    assigned[name] = COLOR_PALETTE[idx];
  }
  return assigned;
}

// ────────────────────────────────────────────
// Harness Functions
// ────────────────────────────────────────────

/**
 * Runs the complete edge-reveal validation harness.
 */
export function runEdgeRevealHarness(
  config: EdgeRevealHarnessConfig
): EdgeRevealHarnessReport {
  // Step 1: Validate config
  const speeds = config.speeds ?? [0.5, 1.0, 1.5];
  const aspectRatios = config.aspectRatios ?? [16 / 9, 9 / 16];
  const offsets = config.offsets ?? [[0, 0, 0] as Vec3];
  const sampleCount = config.sampleCount ?? 100;
  const compatibleOnly = config.compatibleOnly ?? true;

  for (const s of speeds) {
    if (s <= 0) {
      throw new RangeError(`All speed values must be > 0, got ${s}`);
    }
  }
  for (const ar of aspectRatios) {
    if (ar <= 0) {
      throw new RangeError(`All aspectRatio values must be > 0, got ${ar}`);
    }
  }
  if (sampleCount < 1) {
    throw new RangeError(`sampleCount must be >= 1, got ${sampleCount}`);
  }

  // Step 2: Registry consistency
  const registryConsistencyErrors = validateRegistryConsistency(
    config.geometryRegistry,
    config.cameraRegistry
  );

  // Step 3: Enumerate pairs using coverage analysis
  const coverage = analyzeCoverage(config.geometryRegistry, config.cameraRegistry);

  // Build list of pairs to test
  const pairsToTest: Array<{ geometryName: string; cameraName: string }> = [];

  if (compatibleOnly) {
    // Only bidirectionally compatible pairs
    for (const entry of coverage.matrix) {
      if (entry.bidirectionallyCompatible) {
        pairsToTest.push({
          geometryName: entry.geometryName,
          cameraName: entry.cameraName,
        });
      }
    }
  } else {
    // All pairs where at least one side declares compatibility
    for (const entry of coverage.matrix) {
      pairsToTest.push({
        geometryName: entry.geometryName,
        cameraName: entry.cameraName,
      });
    }
  }

  // Step 4: Validate each pair
  const pairsMap: Record<string, PairSummary> = {};
  const allVisualReviewItems: Map<string, VisualReviewItem> = new Map();
  const allAdjustments: Record<string, Record<string, {
    currentSize: Size2D;
    maxRecommendedWidth: number;
    maxRecommendedHeight: number;
    triggeringCombinations: string[];
  }>> = {};

  let totalCombinationsTested = 0;
  let totalCombinationsPassed = 0;

  for (const pair of pairsToTest) {
    const { geometryName, cameraName } = pair;
    const pairKey = `${geometryName}::${cameraName}`;
    const geometry = config.geometryRegistry[geometryName];
    const cameraPreset = config.cameraRegistry[cameraName];

    if (!geometry || !cameraPreset) continue;

    const pairResults: PairValidationResult[] = [];

    for (const ar of aspectRatios) {
      for (const speed of speeds) {
        for (const offset of offsets) {
          totalCombinationsTested++;

          const result = validatePairCombination(
            geometry,
            cameraPreset,
            geometryName,
            cameraName,
            speed,
            offset,
            ar,
            sampleCount
          );

          pairResults.push(result);

          if (result.pass) {
            totalCombinationsPassed++;
          }

          // Collect skipped slots for visual review
          for (const skipped of result.skippedSlots) {
            const vrKey = `${geometryName}::${skipped.slotName}`;
            const existing = allVisualReviewItems.get(vrKey);
            if (existing) {
              // Add camera if not already listed
              if (!existing.relevantCameras.includes(cameraName)) {
                existing.relevantCameras.push(cameraName);
              }
              // Use the most informative analyticalCheckPassed value
              if (existing.analyticalCheckPassed === null && skipped.analyticalCheckPassed !== null) {
                existing.analyticalCheckPassed = skipped.analyticalCheckPassed;
              } else if (skipped.analyticalCheckPassed === false) {
                existing.analyticalCheckPassed = false;
              }
            } else {
              allVisualReviewItems.set(vrKey, {
                geometryName,
                slotName: skipped.slotName,
                reason: skipped.reason,
                relevantCameras: [cameraName],
                analyticalCheckPassed: skipped.analyticalCheckPassed,
              });
            }
          }

          // Collect size adjustments for failures
          for (const failure of result.failures) {
            if (failure.recommendedSize === null) continue; // structural, not sizing

            if (!allAdjustments[geometryName]) {
              allAdjustments[geometryName] = {};
            }
            const geoAdj = allAdjustments[geometryName];

            const comboDesc = `${cameraName} speed=${speed} aspect=${getAspectRatioLabel(ar)} offset=[${offset.join(',')}]`;

            if (!geoAdj[failure.slotName]) {
              geoAdj[failure.slotName] = {
                currentSize: failure.currentSize,
                maxRecommendedWidth: failure.recommendedSize[0],
                maxRecommendedHeight: failure.recommendedSize[1],
                triggeringCombinations: [comboDesc],
              };
            } else {
              const adj = geoAdj[failure.slotName];
              adj.maxRecommendedWidth = Math.max(adj.maxRecommendedWidth, failure.recommendedSize[0]);
              adj.maxRecommendedHeight = Math.max(adj.maxRecommendedHeight, failure.recommendedSize[1]);
              adj.triggeringCombinations.push(comboDesc);
            }
          }
        }
      }
    }

    const allPassed = pairResults.every(r => r.pass);
    pairsMap[pairKey] = {
      geometryName,
      cameraName,
      allPassed,
      results: pairResults,
    };
  }

  // Step 5: Aggregate
  const uniquePairs = Object.keys(pairsMap).length;
  const passedPairs = Object.values(pairsMap).filter(p => p.allPassed).length;
  const failedPairs = uniquePairs - passedPairs;

  // Build recommendedAdjustments
  const recommendedAdjustments: Record<string, Record<string, SizeAdjustment>> = {};
  for (const [geoName, slots] of Object.entries(allAdjustments)) {
    recommendedAdjustments[geoName] = {};
    for (const [slotName, adj] of Object.entries(slots)) {
      recommendedAdjustments[geoName][slotName] = {
        slotName,
        currentSize: adj.currentSize,
        recommendedSize: [adj.maxRecommendedWidth, adj.maxRecommendedHeight],
        triggeringCombinations: adj.triggeringCombinations,
      };
    }
  }

  // Also add visual review items for rotated slots that had relevant cameras from ALL compatible cameras
  // Ensure relevantCameras includes all compatible cameras for the geometry
  for (const [, item] of allVisualReviewItems) {
    const geometry = config.geometryRegistry[item.geometryName];
    if (geometry) {
      // Find all bidirectionally compatible cameras for this geometry
      const allCompatible: string[] = [];
      for (const camName of geometry.compatible_cameras) {
        const cam = config.cameraRegistry[camName];
        if (cam && cam.compatibleGeometries.includes(item.geometryName)) {
          allCompatible.push(camName);
        }
      }
      // Merge: item.relevantCameras should include all compatible cameras
      for (const camName of allCompatible) {
        if (!item.relevantCameras.includes(camName)) {
          item.relevantCameras.push(camName);
        }
      }
    }
  }

  return {
    timestamp: new Date().toISOString(),
    registryConsistencyErrors,
    totalPairsTested: uniquePairs,
    totalPairsPassed: passedPairs,
    totalPairsFailed: failedPairs,
    totalCombinationsTested,
    totalCombinationsPassed,
    pairs: pairsMap,
    visualReviewRequired: [...allVisualReviewItems.values()],
    recommendedAdjustments,
  };
}

/**
 * Validates a single geometry+camera+params combination.
 */
function validatePairCombination(
  geometry: SceneGeometry,
  cameraPreset: CameraPathPreset,
  geometryName: string,
  cameraName: string,
  speed: number,
  offset: Vec3,
  aspectRatio: number,
  sampleCount: number
): PairValidationResult {
  const params: CameraParams = { speed, offset };

  // 4a: OBJ-040 sampling-based validation
  const samplingReport = validateGeometryEdgeReveal(
    geometry,
    cameraPreset,
    params,
    aspectRatio,
    sampleCount
  );

  // 4b: OBJ-041 analytical validation
  const oversizingResults = checkOversizingSufficiency(
    geometry,
    cameraPreset,
    speed,
    offset,
    aspectRatio
  );

  // 4c-f: Apply precedence rules and build failures/skipped
  const failures: SlotFailure[] = [];
  const skippedSlots: SkippedSlot[] = [];

  // Build lookup maps
  const samplingBySlot = new Map<string, PlaneEdgeRevealResult>();
  for (const plane of samplingReport.planes) {
    samplingBySlot.set(plane.slotName, plane);
  }

  const oversizingBySlot = new Map<string, OversizingCheckResult>();
  for (const result of oversizingResults) {
    oversizingBySlot.set(result.slotName, result);
  }

  // Process each slot
  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    const samplingResult = samplingBySlot.get(slotName);
    const oversizingResult = oversizingBySlot.get(slotName);
    const facing = isFacingCameraRotation(slot.rotation);

    // Check for non-axis-aligned (skipped by both)
    if (samplingResult?.skipped && oversizingResult?.skippedNonAxisAligned) {
      skippedSlots.push({
        slotName,
        reason: samplingResult.skipReason || 'non-axis-aligned rotation',
        analyticalCheckPassed: null,
      });
      continue;
    }

    // Rotated axis-aligned plane (skipped by OBJ-040, checked by OBJ-041)
    if (samplingResult?.skipped && !oversizingResult?.skippedNonAxisAligned) {
      const analyticalPassed = oversizingResult ? oversizingResult.sufficient : null;

      skippedSlots.push({
        slotName,
        reason: samplingResult.skipReason || 'rotated plane',
        analyticalCheckPassed: analyticalPassed,
      });

      // OBJ-041 is authoritative for rotated axis-aligned planes
      if (oversizingResult && !oversizingResult.sufficient) {
        const cameraPassesThrough = oversizingResult.cameraPassesThrough;

        let recommendedSize: Size2D | null = null;
        if (!cameraPassesThrough) {
          recommendedSize = [
            oversizingResult.requiredSize[0] * 1.05,
            oversizingResult.requiredSize[1] * 1.05,
          ];
        }

        failures.push({
          slotName,
          failedCheck: 'oversizing',
          worstMargin: null,
          worstT: null,
          currentSize: slot.size,
          minimumSafeSize: null,
          recommendedSize,
          cameraPassesThrough,
          message: cameraPassesThrough
            ? `Slot '${slotName}': camera passes through this rotated plane. This is a structural incompatibility.`
            : `Slot '${slotName}': rotated plane is undersized. Required: [${oversizingResult.requiredSize[0].toFixed(2)}, ${oversizingResult.requiredSize[1].toFixed(2)}], actual: [${slot.size[0].toFixed(2)}, ${slot.size[1].toFixed(2)}].`,
        });
      }
      continue;
    }

    // Facing-camera plane — apply precedence rules (D2/D4)
    if (facing) {
      const samplingFailed = samplingResult ? !samplingResult.safe : false;
      const oversizingFailed = oversizingResult
        ? (!oversizingResult.sufficient && !oversizingResult.skippedNonAxisAligned)
        : false;
      const cameraPassesThrough =
        (oversizingResult?.cameraPassesThrough ?? false) ||
        (samplingResult?.worstCheck?.worstMargin === -Infinity && samplingResult?.worstCheck?.distanceToPlane <= 0);

      // D4: OBJ-040 is authoritative for facing-camera planes
      // If OBJ-040 says safe, the plane passes regardless of OBJ-041
      if (samplingResult && samplingResult.safe && !cameraPassesThrough) {
        // OBJ-040 says safe — plane passes. OBJ-041 discrepancy is a note, not a failure.
        continue;
      }

      // Plane fails
      if (samplingFailed || cameraPassesThrough) {
        let failedCheck: 'sampling' | 'oversizing' | 'both';
        if (samplingFailed && oversizingFailed) {
          failedCheck = 'both';
        } else if (samplingFailed) {
          failedCheck = 'sampling';
        } else {
          failedCheck = 'oversizing';
        }

        let minimumSafeSize: Size2D | null = null;
        let recommendedSize: Size2D | null = null;
        const worstMargin = samplingResult?.worstCheck?.worstMargin ?? null;
        const worstT = samplingResult?.worstCheck?.t ?? null;

        if (!cameraPassesThrough) {
          // Compute minimum safe size via OBJ-040
          try {
            minimumSafeSize = computeMinimumFacingPlaneSize(
              slot.position,
              cameraPreset,
              params,
              aspectRatio,
              sampleCount
            );
            recommendedSize = [
              minimumSafeSize[0] * 1.05,
              minimumSafeSize[1] * 1.05,
            ];
          } catch {
            // computeMinimumFacingPlaneSize may throw if camera is behind at all points
            minimumSafeSize = null;
            recommendedSize = null;
          }
        }

        failures.push({
          slotName,
          failedCheck,
          worstMargin,
          worstT,
          currentSize: slot.size,
          minimumSafeSize,
          recommendedSize,
          cameraPassesThrough,
          message: cameraPassesThrough
            ? `Slot '${slotName}': camera passes through this plane. This is a structural incompatibility — no size adjustment can fix it.`
            : `Slot '${slotName}': facing-camera plane edge reveal detected. Worst margin: ${worstMargin?.toFixed(2)} at t=${worstT?.toFixed(3)}. Current size: [${slot.size[0]}, ${slot.size[1]}].`,
        });
      }
    }
  }

  // D4 rule: pass is true only when all checks pass
  const pass = failures.length === 0;

  return {
    geometryName,
    cameraName,
    speed,
    offset,
    aspectRatio,
    aspectRatioLabel: getAspectRatioLabel(aspectRatio),
    samplingReport,
    oversizingResults,
    pass,
    failures,
    skippedSlots,
  };
}

// ────────────────────────────────────────────
// Report Formatting
// ────────────────────────────────────────────

/**
 * Formats the harness report as a human-readable Markdown document.
 */
export function formatEdgeRevealReport(
  report: EdgeRevealHarnessReport
): string {
  const lines: string[] = [];

  lines.push('# Edge Reveal Validation Report');
  lines.push('');
  lines.push(`**Timestamp:** ${report.timestamp}`);
  lines.push('');

  // Executive summary
  lines.push('## Summary');
  lines.push('');
  lines.push(`- **Pairs tested:** ${report.totalPairsTested}`);
  lines.push(`- **Pairs passed (all combos):** ${report.totalPairsPassed}`);
  lines.push(`- **Pairs failed:** ${report.totalPairsFailed}`);
  lines.push(`- **Total combinations tested:** ${report.totalCombinationsTested}`);
  lines.push(`- **Total combinations passed:** ${report.totalCombinationsPassed}`);
  lines.push('');

  // Registry consistency errors
  if (report.registryConsistencyErrors.length > 0) {
    lines.push('## Registry Consistency Errors');
    lines.push('');
    for (const err of report.registryConsistencyErrors) {
      lines.push(`- **${err.category}:** ${err.message}`);
      lines.push(`  - Suggestion: ${err.suggestion}`);
    }
    lines.push('');
  }

  // Per-pair results table
  if (report.totalPairsTested > 0) {
    lines.push('## Per-Pair Results');
    lines.push('');
    lines.push('| Geometry | Camera | All Passed | Combinations |');
    lines.push('| --- | --- | --- | --- |');
    for (const [, summary] of Object.entries(report.pairs)) {
      const passStr = summary.allPassed ? 'PASS' : 'FAIL';
      const passed = summary.results.filter(r => r.pass).length;
      const total = summary.results.length;
      lines.push(`| ${summary.geometryName} | ${summary.cameraName} | ${passStr} | ${passed}/${total} |`);
    }
    lines.push('');
  }

  // Failure details
  const failingPairs = Object.entries(report.pairs).filter(([, s]) => !s.allPassed);
  if (failingPairs.length > 0) {
    lines.push('## Failure Details');
    lines.push('');
    for (const [pairKey, summary] of failingPairs) {
      lines.push(`### ${pairKey}`);
      lines.push('');
      for (const result of summary.results) {
        if (result.pass) continue;
        lines.push(`**${result.aspectRatioLabel} speed=${result.speed}:**`);
        for (const failure of result.failures) {
          lines.push(`- **${failure.slotName}** (${failure.failedCheck}): ${failure.message}`);
          if (failure.recommendedSize) {
            lines.push(`  - Recommended size: [${failure.recommendedSize[0].toFixed(2)}, ${failure.recommendedSize[1].toFixed(2)}]`);
          }
        }
        lines.push('');
      }
    }
  }

  // Visual review checklist
  if (report.visualReviewRequired.length > 0) {
    lines.push('## Visual Review Checklist');
    lines.push('');
    lines.push('The following rotated planes require Director Agent visual review:');
    lines.push('');
    for (const item of report.visualReviewRequired) {
      const analytical = item.analyticalCheckPassed === null
        ? 'N/A'
        : item.analyticalCheckPassed ? 'PASS' : 'FAIL';
      lines.push(`- **${item.geometryName} / ${item.slotName}**: ${item.reason}`);
      lines.push(`  - Analytical check: ${analytical}`);
      lines.push(`  - Relevant cameras: ${item.relevantCameras.join(', ')}`);
    }
    lines.push('');
  }

  // Recommended adjustments
  const hasAdjustments = Object.keys(report.recommendedAdjustments).length > 0;
  if (hasAdjustments) {
    lines.push('## Recommended Size Adjustments');
    lines.push('');
    for (const [geoName, slots] of Object.entries(report.recommendedAdjustments)) {
      lines.push(`### ${geoName}`);
      lines.push('');
      for (const [slotName, adj] of Object.entries(slots)) {
        lines.push(`- **${slotName}**: [${adj.currentSize[0]}, ${adj.currentSize[1]}] -> [${adj.recommendedSize[0].toFixed(2)}, ${adj.recommendedSize[1].toFixed(2)}]`);
        lines.push(`  - Triggered by: ${adj.triggeringCombinations.join('; ')}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

// ────────────────────────────────────────────
// Test Manifest Generation
// ────────────────────────────────────────────

/**
 * Generates a minimal test manifest for visual review of a
 * specific geometry+camera pair.
 */
export function generateTestManifest(
  geometryName: string,
  cameraName: string,
  geometry: SceneGeometry,
  cameraPreset: CameraPathPreset,
  options?: {
    duration?: number;
    fps?: number;
    width?: number;
    height?: number;
    speed?: number;
    offset?: Vec3;
  }
): Manifest {
  const duration = options?.duration ?? 5;
  const fps = options?.fps ?? 30;
  const width = options?.width ?? 1920;
  const height = options?.height ?? 1080;
  const speed = options?.speed ?? 1.0;
  const offset = options?.offset;

  // Assign unique colors per slot
  const slotNames = Object.keys(geometry.slots);
  const slotColors = assignSlotColors(slotNames);

  // Generate planes
  const planes: Record<string, { src: string }> = {};
  for (const slotName of slotNames) {
    planes[slotName] = {
      src: generateColorDataUri(slotColors[slotName]),
    };
  }

  // Build camera_params (schema-valid fields: speed, easing, fov_start, fov_end, offset)
  const camera_params: { speed: number; offset?: Vec3 } = { speed };
  if (offset) {
    camera_params.offset = offset;
  }

  const scene = {
    id: `test_${geometryName}_${cameraName}`,
    duration,
    start_time: 0,
    geometry: geometryName,
    camera: cameraName,
    camera_params,
    planes,
  };

  const manifest = {
    version: '3.0' as const,
    composition: {
      width,
      height,
      fps,
    },
    scenes: [scene],
  };

  return manifest as unknown as Manifest;
}
