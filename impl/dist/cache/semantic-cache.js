/**
 * OBJ-054: Semantic Caching Middleware
 *
 * Implements the threshold gate logic for the AssetLibrary semantic cache.
 * Embeds prompts, queries Supabase filtered by slot_type, applies the
 * cosine similarity threshold (default 0.92), and routes to either
 * cache-hit (return cached URL) or cache-miss (generate, upload, insert).
 *
 * All external services are injected — no hardcoded API calls.
 * Imports only from './asset-library.types' (OBJ-053) and '../prompts' (OBJ-051).
 *
 * Vocabulary: Uses "plane" not "layer", "slot_type" not "z-level",
 * per seed document Section 2.
 */
import { getCacheCategory, resolvePromptGuidance } from '../prompts/slot-prompt-registry.js';
// ─── Constants ──────────────────────────────────────────────────────
/**
 * Default cosine similarity threshold for the cache gate.
 * Similarity > threshold = cache hit; similarity <= threshold = cache miss.
 * Per seed Section 4.10: "default: 0.92".
 */
export const DEFAULT_SIMILARITY_THRESHOLD = 0.92;
/**
 * Default embedding model identifier.
 * Matches the AssetLibrary schema's default (OBJ-053).
 */
export const DEFAULT_EMBEDDING_MODEL = 'text-embedding-3-small';
/**
 * Default embedding vector dimension for text-embedding-3-small.
 */
export const DEFAULT_EMBEDDING_DIMENSION = 1536;
// ─── Middleware Implementation ───────────────────────────────────────
/**
 * Resolves an image asset through the semantic cache.
 *
 * Flow:
 * 1. Validate inputs (prompt non-empty, cache category resolvable).
 * 2. Embed the prompt.
 * 3. Query Supabase for the most similar asset (filtered by slot_type + embedding_model).
 * 4. If similarity > threshold: cache hit — update usage stats, return cached URL.
 * 5. If similarity <= threshold or no results: cache miss — generate image,
 *    optionally remove background, upload to R2, insert into AssetLibrary, return new URL.
 *
 * @param prompt - The image generation prompt.
 * @param geometryName - The scene geometry name (e.g., 'tunnel', 'stage').
 * @param slotName - The slot name within the geometry (e.g., 'floor', 'left_wall').
 * @param config - The middleware configuration with injected dependencies.
 * @returns CacheResult with image URL and cache hit/miss status.
 */
export async function resolveAsset(prompt, geometryName, slotName, config) {
    // ── Validate inputs ────────────────────────────────────
    if (!prompt || prompt.length === 0) {
        throw new Error('Prompt cannot be empty');
    }
    // Resolve cache category via OBJ-051's getCacheCategory
    const cacheCategory = getCacheCategory(geometryName, slotName);
    if (cacheCategory === undefined) {
        throw new Error(`No cache category could be resolved for geometry='${geometryName}', slot='${slotName}'. ` +
            `Ensure the geometry and slot name are registered in the prompt guidance registry.`);
    }
    // Validate prompt length (AssetLibrary CHECK: max 2000 chars)
    if (prompt.length > 2000) {
        throw new Error(`Prompt exceeds maximum length of 2000 characters (got ${prompt.length}). ` +
            `Truncate the prompt before calling resolveAsset.`);
    }
    const threshold = config.similarityThreshold ?? DEFAULT_SIMILARITY_THRESHOLD;
    const embeddingModel = config.embeddingModel ?? DEFAULT_EMBEDDING_MODEL;
    const expectedDimension = config.embeddingDimension ?? DEFAULT_EMBEDDING_DIMENSION;
    // ── Step 1: Embed the prompt ───────────────────────────
    let embedding;
    try {
        embedding = await config.embeddingService.embed(prompt);
    }
    catch (err) {
        throw new Error(`Failed to embed prompt: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
    }
    // Validate embedding dimension
    if (embedding.length !== expectedDimension) {
        throw new Error(`Embedding dimension mismatch: expected ${expectedDimension}, got ${embedding.length}. ` +
            `Ensure the embedding service returns vectors matching the configured embedding model '${embeddingModel}'.`);
    }
    // ── Step 2: Query Supabase for similar assets ──────────
    let match;
    try {
        if (config.useRpc && 'rpc' in config.supabaseClient) {
            match = await config.supabaseClient.rpc('match_asset', {
                query_embedding: embedding,
                query_slot_type: cacheCategory,
                query_embedding_model: embeddingModel,
                match_count: 1,
            });
        }
        else {
            match = await config.supabaseClient.findSimilar({
                queryEmbedding: embedding,
                slotType: cacheCategory,
                embeddingModel: embeddingModel,
                matchCount: 1,
            });
        }
    }
    catch (err) {
        throw new Error(`Failed to query asset cache: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
    }
    // ── Step 3: Apply threshold gate ───────────────────────
    if (match !== null && match.similarity > threshold) {
        // ── CACHE HIT ──────────────────────────────────────
        // Update usage stats (non-fatal if it fails)
        try {
            await config.supabaseClient.updateUsageStats(match.id);
        }
        catch (err) {
            // Non-fatal: log but still return the cached result
            if (config.logger) {
                config.logger.warn(`Failed to update usage stats for asset ${match.id}: ${err instanceof Error ? err.message : String(err)}`);
            }
        }
        return {
            image_url: match.image_url,
            cache_hit: true,
            asset_id: match.id,
            similarity: match.similarity,
        };
    }
    // ── CACHE MISS ─────────────────────────────────────────
    // Step 4: Generate the image
    let generationResult;
    try {
        generationResult = await config.imageGenerationService.generate(prompt);
    }
    catch (err) {
        throw new Error(`Failed to generate image: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
    }
    // Step 5: Apply background removal if needed
    let finalImageData = generationResult.data;
    let hasAlpha = false;
    // Determine if this slot requires alpha via OBJ-051's resolvePromptGuidance
    const guidance = resolvePromptGuidance(geometryName, slotName);
    const requiresAlpha = guidance?.requiresAlpha ?? false;
    if (requiresAlpha && config.backgroundRemovalService) {
        try {
            finalImageData = await config.backgroundRemovalService.removeBackground(generationResult.data);
            hasAlpha = true;
        }
        catch (err) {
            // If background removal fails, use original image
            if (config.logger) {
                config.logger.warn(`Background removal failed for slot '${slotName}': ${err instanceof Error ? err.message : String(err)}`);
            }
        }
    }
    // Step 6: Generate UUID for the new asset
    const assetId = crypto.randomUUID();
    // Step 7: Upload to R2 with the storage convention pattern
    // Pattern: assets/{slot_type}/{id}.png
    const r2Key = `assets/${cacheCategory}/${assetId}.png`;
    let imageUrl;
    try {
        imageUrl = await config.r2UploadService.upload(r2Key, finalImageData);
    }
    catch (err) {
        throw new Error(`Failed to upload image to R2: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
    }
    // Step 8: Insert into AssetLibrary
    const insertPayload = {
        slot_type: cacheCategory,
        original_prompt: prompt,
        prompt_embedding: embedding,
        image_url: imageUrl,
        has_alpha: hasAlpha,
        width: generationResult.width ?? null,
        height: generationResult.height ?? null,
        embedding_model: embeddingModel,
    };
    let insertedId;
    try {
        const result = await config.supabaseClient.insertAsset(insertPayload);
        insertedId = result.id;
    }
    catch (err) {
        throw new Error(`Failed to insert asset into database: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
    }
    return {
        image_url: imageUrl,
        cache_hit: false,
        asset_id: insertedId,
        similarity: null,
    };
}
/**
 * Retrieves cache analytics (per-slot-type statistics).
 * This function documents and wraps OBJ-053 Query 4.
 *
 * Note: This requires the Supabase client to support a raw query
 * or an RPC function that returns analytics data. The implementation
 * depends on the Supabase client's capabilities. If the client does
 * not support analytics queries, use Query 4 from OBJ-053 directly:
 *
 * ```sql
 * SELECT
 *   slot_type,
 *   COUNT(*) AS total_assets,
 *   AVG(usage_count) AS avg_reuse,
 *   SUM(usage_count) - COUNT(*) AS total_cache_hits
 * FROM asset_library
 * GROUP BY slot_type
 * ORDER BY slot_type;
 * ```
 *
 * See: sql/001_create_asset_library.sql, Query 4
 */
export async function getCacheStats(supabaseClient) {
    if (supabaseClient.getCacheStats) {
        return supabaseClient.getCacheStats();
    }
    // If the client does not support analytics, return empty array.
    // Callers should use Query 4 from OBJ-053 directly.
    return [];
}
//# sourceMappingURL=semantic-cache.js.map