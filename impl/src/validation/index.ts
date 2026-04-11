/**
 * Validation module for depthkit.
 *
 * Barrel export for spatial compatibility validation and coverage analysis.
 *
 * @module
 */

export type {
  SpatialValidationError,
  OversizingCheckResult,
} from './spatial-compatibility.js';

export {
  validateSceneSpatialCompatibility,
  validateRegistryConsistency,
  checkOversizingSufficiency,
  validateOversizing,
} from './spatial-compatibility.js';

export type {
  CompatibilityMatrixEntry,
  CoverageAnalysis,
} from './coverage-analysis.js';

export {
  analyzeCoverage,
  formatCoverageMatrix,
} from './coverage-analysis.js';

export type {
  EdgeRevealHarnessConfig,
  PairValidationResult,
  SlotFailure,
  SkippedSlot,
  EdgeRevealHarnessReport,
  PairSummary,
  VisualReviewItem,
  SizeAdjustment,
} from './edge-reveal-harness.js';

export {
  runEdgeRevealHarness,
  formatEdgeRevealReport,
  generateTestManifest,
} from './edge-reveal-harness.js';
