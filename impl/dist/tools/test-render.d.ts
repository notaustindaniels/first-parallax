import type { ManifestRegistry } from '../manifest/schema.js';
import type { OrchestratorResult } from '../engine/orchestrator.js';
import type { GeometryRegistry } from '../scenes/geometries/types.js';
import type { CameraPathRegistry } from '../camera/registry.js';
/**
 * Landscape base resolution presets. For portrait manifests
 * (aspect ratio < 1.0), use resolveQualityDimensions() which
 * swaps width and height.
 */
export declare const QUALITY_PRESETS: Readonly<Record<'draft' | 'review' | 'proof', Readonly<{
    width: number;
    height: number;
    crf: number;
    fps: number;
}>>>;
/**
 * Configuration for a test render — optimized for fast
 * Director Agent review, not production quality.
 */
export interface TestRenderConfig {
    /**
     * The manifest to render. Can be a full Manifest object
     * or a path to a JSON file.
     */
    manifest: unknown | string;
    /** ManifestRegistry for validation. */
    registry: ManifestRegistry;
    /** GeometryRegistry for spatial data. */
    geometryRegistry: GeometryRegistry;
    /** CameraPathRegistry for camera presets. */
    cameraRegistry: CameraPathRegistry;
    /** Output path for the rendered MP4. */
    outputPath: string;
    /**
     * Base directory for resolving relative image paths.
     * Default: process.cwd()
     */
    assetsDir?: string;
    /**
     * Render quality preset. Controls resolution and encoding settings.
     *
     * - 'draft': 640x360 (landscape base), crf 28, 24fps. Fastest.
     * - 'review': 1280x720 (landscape base), crf 23, 30fps. For Director Agent review.
     * - 'proof': 1920x1080 (landscape base), crf 20, 30fps. Near-production.
     *
     * For portrait manifests (aspect ratio < 1.0), width and height are
     * swapped automatically via resolveQualityDimensions().
     *
     * Default: 'review'
     */
    quality?: 'draft' | 'review' | 'proof';
    /**
     * Maximum duration in seconds to render. If the manifest
     * is longer, only the first `maxDuration` seconds are rendered.
     *
     * Must be positive. Throws Error if <= 0.
     *
     * Default: 30
     */
    maxDuration?: number;
    /**
     * Scene ID to isolate. If provided, only this scene is rendered.
     * Transitions are stripped since there are no adjacent scenes.
     *
     * Throws OrchestratorError with MANIFEST_INVALID if the scene ID
     * does not exist in the manifest.
     *
     * Default: undefined (render all scenes).
     */
    isolateScene?: string;
    /**
     * Whether to extract keyframe thumbnails alongside the MP4.
     * When true, produces PNG files at 25%, 50%, 75% of duration
     * via FFmpeg post-processing.
     *
     * Default: true
     */
    extractKeyframes?: boolean;
    /**
     * Enable GPU acceleration. Default: false (software WebGL per C-11).
     */
    gpu?: boolean;
    /**
     * Forward browser console to stdout. Default: true
     * (test renders are debug-oriented).
     */
    debug?: boolean;
}
/**
 * Result from a test render, extending OrchestratorResult
 * with review-specific metadata.
 */
export interface TestRenderResult {
    /** The underlying orchestrator result. */
    orchestratorResult: OrchestratorResult;
    /** Quality preset used. */
    quality: 'draft' | 'review' | 'proof';
    /** Resolution rendered at (may differ from manifest). */
    renderedResolution: {
        width: number;
        height: number;
    };
    /**
     * Paths to extracted keyframe PNGs. Empty array if
     * extractKeyframes was false.
     */
    keyframePaths: string[];
    /**
     * Duration actually rendered (may be less than manifest
     * total duration if maxDuration was applied).
     */
    renderedDurationSeconds: number;
    /**
     * Scene IDs that were rendered (all scenes, or just the
     * isolated scene).
     */
    renderedSceneIds: string[];
}
/**
 * Resolves quality preset dimensions for a given manifest aspect ratio.
 * If the manifest's aspect ratio is < 1.0 (portrait), width and height
 * from the base preset are swapped.
 *
 * @param quality - The quality tier.
 * @param manifestWidth - The manifest's composition width.
 * @param manifestHeight - The manifest's composition height.
 * @returns Resolved dimensions, crf, and fps.
 */
export declare function resolveQualityDimensions(quality: 'draft' | 'review' | 'proof', manifestWidth: number, manifestHeight: number): {
    width: number;
    height: number;
    crf: number;
    fps: number;
};
/**
 * Render a test clip for Director Agent review.
 *
 * This is a thin wrapper around OBJ-035's Orchestrator that:
 * 1. Clones the manifest (original is never mutated).
 * 2. Overrides composition resolution/fps with the quality preset.
 * 3. Strips composition.audio (test renders are visual-only).
 * 4. Truncates scenes to maxDuration (per D9 algorithm).
 * 5. Optionally isolates a single scene (per D8).
 * 6. Renders via OBJ-035's Orchestrator.
 * 7. Extracts keyframe thumbnails via FFmpeg post-processing (per D10).
 *
 * @throws OrchestratorError — all errors from the underlying
 *   Orchestrator are propagated without wrapping.
 * @throws Error — if maxDuration <= 0.
 */
export declare function renderTestClip(config: TestRenderConfig): Promise<TestRenderResult>;
//# sourceMappingURL=test-render.d.ts.map