// OBJ-016 — Manifest Loader and Validator
// Two-phase validation: structural Zod parsing + semantic registry validation
// All errors collected at once, fail-fast contract per C-10
import { readFile } from 'node:fs/promises';
import { ManifestSchema, } from './schema.js';
import { validateGeometrySlots } from './validate-geometry.js';
/**
 * Maps a single ZodIssue to a ManifestError.
 * Internal to the loader — not exported.
 */
function mapZodIssue(issue) {
    // Format path: join with dots, use [N] for array indices
    const pathParts = [];
    for (const segment of issue.path) {
        if (typeof segment === 'number') {
            // Array index: append [N] to the last part
            if (pathParts.length > 0) {
                pathParts[pathParts.length - 1] += `[${segment}]`;
            }
            else {
                pathParts.push(`[${segment}]`);
            }
        }
        else {
            pathParts.push(String(segment));
        }
    }
    const path = pathParts.join('.');
    return {
        path,
        code: 'SCHEMA_VALIDATION',
        message: issue.message,
        severity: 'error',
    };
}
/**
 * Phase 1: Structural validation via Zod.
 * Parses raw JSON/object against ManifestSchema.
 * Returns Zod-level errors mapped to ManifestError format.
 * Never throws.
 */
export function parseManifest(raw) {
    const result = ManifestSchema.safeParse(raw);
    if (result.success) {
        return { success: true, manifest: result.data, warnings: [] };
    }
    const errors = result.error.issues.map(mapZodIssue);
    return { success: false, errors };
}
/**
 * Computes total video duration from a validated manifest.
 * Returns max(start_time + duration) across all scenes.
 */
export function computeTotalDuration(manifest) {
    return Math.max(...manifest.scenes.map(s => s.start_time + s.duration));
}
/**
 * Phase 2: Semantic validation against a registry.
 * Assumes structural validation has already passed (input is a typed Manifest).
 * Never throws.
 */
export function validateManifestSemantics(manifest, registry) {
    const errors = [];
    // OBJ-219: Oner mode requires oner block
    if (manifest.composition.mode === 'oner' && !manifest.oner) {
        errors.push({
            path: 'composition.mode',
            code: 'ONER_BLOCK_MISSING',
            message: "composition.mode is 'oner' but the required 'oner' configuration block is missing. " +
                'An oner manifest must include a top-level oner block with regions and compositeCamera.',
            severity: 'error',
        });
    }
    // OBJ-017: Geometry-specific slot validation (authoritative source for
    // UNKNOWN_GEOMETRY, MISSING_REQUIRED_SLOT, UNKNOWN_SLOT error codes)
    errors.push(...validateGeometrySlots(manifest, (name) => registry.geometries.get(name), () => [...registry.geometries.keys()]));
    // Per-scene checks for camera and FOV
    for (let i = 0; i < manifest.scenes.length; i++) {
        const scene = manifest.scenes[i];
        const scenePath = `scenes[${i}]`;
        const geometry = registry.geometries.get(scene.geometry);
        // 2. Camera existence
        const camera = registry.cameras.get(scene.camera);
        if (!camera) {
            const availableList = Array.from(registry.cameras.keys());
            let message;
            if (availableList.length === 0) {
                message = `Scene '${scene.id}': camera '${scene.camera}' is not registered. Available cameras: (none).`;
            }
            else {
                message = `Scene '${scene.id}': camera '${scene.camera}' is not registered. Available cameras: ${availableList.join(', ')}.`;
            }
            errors.push({
                path: `${scenePath}.camera`,
                code: 'UNKNOWN_CAMERA',
                message,
                severity: 'error',
            });
        }
        // 3. Camera-geometry compatibility (skip if geometry unknown)
        if (geometry && camera) {
            if (!geometry.compatibleCameras.includes(scene.camera)) {
                errors.push({
                    path: `${scenePath}.camera`,
                    code: 'INCOMPATIBLE_CAMERA',
                    message: `Scene '${scene.id}': camera '${scene.camera}' is not compatible with geometry '${scene.geometry}'. Compatible cameras: ${geometry.compatibleCameras.join(', ')}.`,
                    severity: 'error',
                });
            }
        }
        // 6. FOV support check (skip if camera unknown)
        if (camera && scene.camera_params) {
            if ((scene.camera_params.fov_start !== undefined || scene.camera_params.fov_end !== undefined) &&
                !camera.supportsFovAnimation) {
                errors.push({
                    path: `${scenePath}.camera_params`,
                    code: 'FOV_WITHOUT_SUPPORT',
                    message: `Scene '${scene.id}': fov_start/fov_end is set but camera '${scene.camera}' does not support FOV animation. FOV values will be ignored.`,
                    severity: 'warning',
                });
            }
        }
    }
    // Cross-scene checks
    // 7. Duplicate scene IDs
    const seenIds = new Map();
    for (let i = 0; i < manifest.scenes.length; i++) {
        const scene = manifest.scenes[i];
        if (seenIds.has(scene.id)) {
            errors.push({
                path: `scenes[${i}].id`,
                code: 'DUPLICATE_SCENE_ID',
                message: `Scene at index ${i}: id '${scene.id}' is already used by a previous scene.`,
                severity: 'error',
            });
        }
        else {
            seenIds.set(scene.id, i);
        }
    }
    // 8. Scene ordering — stable sort by start_time preserving array order for equal values
    const sortedIndices = manifest.scenes
        .map((_, i) => i)
        .sort((a, b) => manifest.scenes[a].start_time - manifest.scenes[b].start_time);
    // Check if array order matches sorted order
    let orderMismatch = false;
    for (let i = 0; i < sortedIndices.length; i++) {
        if (sortedIndices[i] !== i) {
            orderMismatch = true;
            break;
        }
    }
    if (orderMismatch) {
        errors.push({
            path: 'scenes',
            code: 'SCENE_ORDER_MISMATCH',
            message: 'Scenes are not ordered by start_time in the array. The engine will sort by start_time internally, but array order should match for clarity.',
            severity: 'warning',
        });
    }
    // 9-10. Scene overlap and gap analysis
    for (let si = 1; si < sortedIndices.length; si++) {
        const prevOrigIdx = sortedIndices[si - 1];
        const currOrigIdx = sortedIndices[si];
        const sceneA = manifest.scenes[prevOrigIdx];
        const sceneB = manifest.scenes[currOrigIdx];
        const aEnd = sceneA.start_time + sceneA.duration;
        const overlap = Math.max(0, aEnd - sceneB.start_time);
        if (overlap > 0) {
            // Check overlap validity per E-03
            const aTransOut = sceneA.transition_out;
            const bTransIn = sceneB.transition_in;
            let validOverlap = false;
            let reason = '';
            if (!aTransOut || aTransOut.type === 'cut') {
                if (!bTransIn || bTransIn.type === 'cut') {
                    reason = `neither scene has a non-cut transition`;
                }
                else if (!aTransOut) {
                    reason = `scene '${sceneA.id}' has no transition_out`;
                }
                else {
                    reason = `scene '${sceneA.id}' has transition_out type 'cut'`;
                }
            }
            else if (!bTransIn || bTransIn.type === 'cut') {
                if (!bTransIn) {
                    reason = `scene '${sceneB.id}' has no transition_in`;
                }
                else {
                    reason = `scene '${sceneB.id}' has transition_in type 'cut'`;
                }
            }
            else {
                // Both have non-cut transitions. Check duration with tolerance.
                const maxAllowed = Math.min(aTransOut.duration, bTransIn.duration);
                if (overlap <= maxAllowed + 0.001) {
                    validOverlap = true;
                }
                else {
                    reason = `overlap (${overlap}s) exceeds the shorter transition duration (${maxAllowed}s)`;
                }
            }
            if (!validOverlap) {
                errors.push({
                    path: `scenes[${prevOrigIdx}]`,
                    code: 'SCENE_OVERLAP',
                    message: `Scenes '${sceneA.id}' and '${sceneB.id}' overlap by ${overlap}s but ${reason}.`,
                    severity: 'error',
                });
            }
        }
        else {
            // Check for gap
            const gap = sceneB.start_time - aEnd;
            if (gap > 0) {
                errors.push({
                    path: `scenes[${prevOrigIdx}]`,
                    code: 'SCENE_GAP',
                    message: `Gap of ${gap}s between scenes '${sceneA.id}' and '${sceneB.id}' (from ${aEnd}s to ${sceneB.start_time}s). The engine will render black frames during the gap.`,
                    severity: 'warning',
                });
            }
        }
    }
    // 11. Crossfade adjacency
    if (sortedIndices.length > 0) {
        const firstIdx = sortedIndices[0];
        const lastIdx = sortedIndices[sortedIndices.length - 1];
        if (manifest.scenes[firstIdx].transition_in?.type === 'crossfade') {
            errors.push({
                path: `scenes[${firstIdx}].transition_in`,
                code: 'CROSSFADE_NO_ADJACENT',
                message: `Scene '${manifest.scenes[firstIdx].id}': crossfade transition_in requires an adjacent scene to blend with, but this is the first scene.`,
                severity: 'error',
            });
        }
        if (manifest.scenes[lastIdx].transition_out?.type === 'crossfade') {
            errors.push({
                path: `scenes[${lastIdx}].transition_out`,
                code: 'CROSSFADE_NO_ADJACENT',
                message: `Scene '${manifest.scenes[lastIdx].id}': crossfade transition_out requires an adjacent scene to blend with, but this is the last scene.`,
                severity: 'error',
            });
        }
    }
    // 12. Audio duration mismatch
    if (manifest.composition.audio?.duration !== undefined) {
        const totalDuration = computeTotalDuration(manifest);
        const diff = Math.abs(manifest.composition.audio.duration - totalDuration);
        if (diff > 0.01) {
            errors.push({
                path: 'composition.audio.duration',
                code: 'AUDIO_DURATION_MISMATCH',
                message: `Audio duration (${manifest.composition.audio.duration}s) differs from total scene duration (${totalDuration}s). The engine will use scene durations as specified.`,
                severity: 'warning',
            });
        }
    }
    return errors;
}
/**
 * Full validation pipeline: parse + semantic validation.
 * This is the primary entry point for consumers.
 */
export function loadManifest(raw, registry) {
    // Phase 1: structural
    const parseResult = parseManifest(raw);
    if (!parseResult.success) {
        return parseResult;
    }
    // Phase 2: semantic
    const semanticResults = validateManifestSemantics(parseResult.manifest, registry);
    const semanticErrors = semanticResults.filter((e) => e.severity === 'error');
    const semanticWarnings = semanticResults.filter((e) => e.severity === 'warning');
    if (semanticErrors.length > 0) {
        // Both errors and warnings appear in the errors array per D-12
        return { success: false, errors: semanticResults };
    }
    return {
        success: true,
        manifest: parseResult.manifest,
        warnings: semanticWarnings,
    };
}
/**
 * Convenience: load from a file path. Reads JSON, then calls loadManifest().
 * This is the only async function in the loader.
 */
export async function loadManifestFromFile(filePath, registry) {
    let content;
    try {
        content = await readFile(filePath, 'utf-8');
    }
    catch (err) {
        const nodeErr = err;
        if (nodeErr.code === 'ENOENT') {
            return {
                success: false,
                errors: [{
                        path: '',
                        code: 'FILE_NOT_FOUND',
                        message: `Manifest file not found: ${filePath}`,
                        severity: 'error',
                    }],
            };
        }
        return {
            success: false,
            errors: [{
                    path: '',
                    code: 'FILE_READ_ERROR',
                    message: `Cannot read manifest file '${filePath}': ${nodeErr.message}`,
                    severity: 'error',
                }],
        };
    }
    let parsed;
    try {
        parsed = JSON.parse(content);
    }
    catch (parseErr) {
        const syntaxError = parseErr;
        return {
            success: false,
            errors: [{
                    path: '',
                    code: 'INVALID_JSON',
                    message: `Manifest file contains invalid JSON: ${syntaxError.message}`,
                    severity: 'error',
                }],
        };
    }
    return loadManifest(parsed, registry);
}
//# sourceMappingURL=loader.js.map