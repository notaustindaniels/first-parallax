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
/**
 * Produces a coverage analysis report from the two registries.
 */
export declare function analyzeCoverage(geometryRegistry: Readonly<GeometryRegistry>, cameraRegistry: Readonly<CameraPathRegistry>): CoverageAnalysis;
/**
 * Formats the coverage analysis as a human-readable Markdown table.
 */
export declare function formatCoverageMatrix(analysis: CoverageAnalysis): string;
//# sourceMappingURL=coverage-analysis.d.ts.map