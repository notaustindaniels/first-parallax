/**
 * Coverage analysis utility for depthkit geometry-camera compatibility.
 *
 * Provides tooling for TC-08 evaluation (do 8 geometries cover the design space)
 * and SKILL.md generation. Development/documentation utility, not runtime.
 *
 * @module
 */

import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * A compatibility matrix entry showing which cameras work with
 * which geometries.
 */
export interface CompatibilityMatrixEntry {
  geometryName: string;
  cameraName: string;
  /** true if both sides declare compatibility */
  bidirectionallyCompatible: boolean;
  /** true if only the geometry lists the camera (but not vice versa) */
  geometryOnly: boolean;
  /** true if only the camera lists the geometry (but not vice versa) */
  cameraOnly: boolean;
}

/**
 * Coverage analysis summary for TC-08.
 */
export interface CoverageAnalysis {
  /** Total number of registered geometries */
  totalGeometries: number;

  /** Total number of registered camera presets */
  totalCameraPresets: number;

  /** Number of valid (bidirectionally compatible) geometry-camera pairs */
  totalCompatiblePairs: number;

  /** Geometries with no bidirectionally compatible cameras */
  orphanedGeometries: string[];

  /** Camera presets with no bidirectionally compatible geometries */
  orphanedCameras: string[];

  /**
   * The full compatibility matrix.
   * Only includes entries where at least one side declares compatibility.
   */
  matrix: CompatibilityMatrixEntry[];

  /**
   * Per-geometry summary: how many cameras are bidirectionally compatible.
   */
  geometryCoverage: Record<string, {
    compatibleCameraCount: number;
    compatibleCameras: string[];
  }>;

  /**
   * Per-camera summary: how many geometries are bidirectionally compatible.
   */
  cameraCoverage: Record<string, {
    compatibleGeometryCount: number;
    compatibleGeometries: string[];
  }>;
}

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

/**
 * Produces a coverage analysis report from the two registries.
 */
export function analyzeCoverage(
  geometryRegistry: Readonly<GeometryRegistry>,
  cameraRegistry: Readonly<CameraPathRegistry>
): CoverageAnalysis {
  const geoNames = Object.keys(geometryRegistry).sort();
  const camNames = Object.keys(cameraRegistry).sort();

  const matrix: CompatibilityMatrixEntry[] = [];
  const geometryCoverage: CoverageAnalysis['geometryCoverage'] = {};
  const cameraCoverage: CoverageAnalysis['cameraCoverage'] = {};

  // Initialize per-geometry and per-camera summaries
  for (const geoName of geoNames) {
    geometryCoverage[geoName] = { compatibleCameraCount: 0, compatibleCameras: [] };
  }
  for (const camName of camNames) {
    cameraCoverage[camName] = { compatibleGeometryCount: 0, compatibleGeometries: [] };
  }

  let totalCompatiblePairs = 0;

  // Build compatibility matrix
  for (const geoName of geoNames) {
    const geometry = geometryRegistry[geoName];
    const geoCamSet = new Set(geometry.compatible_cameras);

    for (const camName of camNames) {
      const camera = cameraRegistry[camName];
      const geoListsCam = geoCamSet.has(camName);
      const camListsGeo = camera.compatibleGeometries.includes(geoName);

      // Only include entry if at least one side declares compatibility
      if (!geoListsCam && !camListsGeo) continue;

      const bidirectional = geoListsCam && camListsGeo;

      matrix.push({
        geometryName: geoName,
        cameraName: camName,
        bidirectionallyCompatible: bidirectional,
        geometryOnly: geoListsCam && !camListsGeo,
        cameraOnly: !geoListsCam && camListsGeo,
      });

      if (bidirectional) {
        totalCompatiblePairs++;
        geometryCoverage[geoName].compatibleCameraCount++;
        geometryCoverage[geoName].compatibleCameras.push(camName);
        cameraCoverage[camName].compatibleGeometryCount++;
        cameraCoverage[camName].compatibleGeometries.push(geoName);
      }
    }
  }

  // Orphans
  const orphanedGeometries = geoNames.filter(
    (g) => geometryCoverage[g].compatibleCameraCount === 0
  );
  const orphanedCameras = camNames.filter(
    (c) => cameraCoverage[c].compatibleGeometryCount === 0
  );

  return {
    totalGeometries: geoNames.length,
    totalCameraPresets: camNames.length,
    totalCompatiblePairs,
    orphanedGeometries,
    orphanedCameras,
    matrix,
    geometryCoverage,
    cameraCoverage,
  };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/**
 * Formats the coverage analysis as a human-readable Markdown table.
 */
export function formatCoverageMatrix(analysis: CoverageAnalysis): string {
  if (analysis.totalGeometries === 0 || analysis.totalCameraPresets === 0) {
    return '| (empty) |\n|---|\n';
  }

  // Collect all unique geometry and camera names from coverage
  const geoNames = Object.keys(analysis.geometryCoverage).sort();
  const camNames = Object.keys(analysis.cameraCoverage).sort();

  // Build lookup for matrix entries
  const lookup = new Map<string, CompatibilityMatrixEntry>();
  for (const entry of analysis.matrix) {
    lookup.set(`${entry.geometryName}:${entry.cameraName}`, entry);
  }

  // Header row
  const header = `| Geometry | ${camNames.join(' | ')} |`;
  const separator = `| --- | ${camNames.map(() => '---').join(' | ')} |`;

  // Data rows
  const rows: string[] = [];
  for (const geoName of geoNames) {
    const cells: string[] = [];
    for (const camName of camNames) {
      const entry = lookup.get(`${geoName}:${camName}`);
      if (!entry) {
        cells.push(' ');
      } else if (entry.bidirectionallyCompatible) {
        cells.push('✓');
      } else if (entry.geometryOnly) {
        cells.push('G->');
      } else if (entry.cameraOnly) {
        cells.push('->C');
      } else {
        cells.push(' ');
      }
    }
    rows.push(`| ${geoName} | ${cells.join(' | ')} |`);
  }

  return [header, separator, ...rows].join('\n');
}
