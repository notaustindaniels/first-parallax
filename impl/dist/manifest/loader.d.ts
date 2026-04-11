import { type Manifest, type ManifestError, type ManifestResult, type ManifestRegistry } from './schema.js';
/**
 * Phase 1: Structural validation via Zod.
 * Parses raw JSON/object against ManifestSchema.
 * Returns Zod-level errors mapped to ManifestError format.
 * Never throws.
 */
export declare function parseManifest(raw: unknown): ManifestResult;
/**
 * Computes total video duration from a validated manifest.
 * Returns max(start_time + duration) across all scenes.
 */
export declare function computeTotalDuration(manifest: Manifest): number;
/**
 * Phase 2: Semantic validation against a registry.
 * Assumes structural validation has already passed (input is a typed Manifest).
 * Never throws.
 */
export declare function validateManifestSemantics(manifest: Manifest, registry: ManifestRegistry): ManifestError[];
/**
 * Full validation pipeline: parse + semantic validation.
 * This is the primary entry point for consumers.
 */
export declare function loadManifest(raw: unknown, registry: ManifestRegistry): ManifestResult;
/**
 * Convenience: load from a file path. Reads JSON, then calls loadManifest().
 * This is the only async function in the loader.
 */
export declare function loadManifestFromFile(filePath: string, registry: ManifestRegistry): Promise<ManifestResult>;
//# sourceMappingURL=loader.d.ts.map