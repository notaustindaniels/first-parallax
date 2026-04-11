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
import type { AssetLibraryInsert, AssetSimilarityResult } from './asset-library.types.js';
/**
 * Default cosine similarity threshold for the cache gate.
 * Similarity > threshold = cache hit; similarity <= threshold = cache miss.
 * Per seed Section 4.10: "default: 0.92".
 */
export declare const DEFAULT_SIMILARITY_THRESHOLD = 0.92;
/**
 * Default embedding model identifier.
 * Matches the AssetLibrary schema's default (OBJ-053).
 */
export declare const DEFAULT_EMBEDDING_MODEL = "text-embedding-3-small";
/**
 * Default embedding vector dimension for text-embedding-3-small.
 */
export declare const DEFAULT_EMBEDDING_DIMENSION = 1536;
/**
 * Embeds a text prompt into a vector of numbers.
 * Expected to return a vector of dimension matching the configured model
 * (default: 1536 for text-embedding-3-small).
 */
export interface EmbeddingService {
    embed(prompt: string): Promise<number[]>;
}
/**
 * Generates an image from a text prompt.
 * Returns the raw image data as a Buffer along with optional metadata.
 */
export interface ImageGenerationService {
    generate(prompt: string): Promise<ImageGenerationResult>;
}
export interface ImageGenerationResult {
    /** Raw image data (PNG). */
    readonly data: Buffer;
    /** Image width in pixels, if known. */
    readonly width?: number;
    /** Image height in pixels, if known. */
    readonly height?: number;
}
/**
 * Removes the background from an image, producing a transparent PNG.
 */
export interface BackgroundRemovalService {
    removeBackground(imageData: Buffer): Promise<Buffer>;
}
/**
 * Uploads an image to R2/S3 storage.
 */
export interface R2UploadService {
    /**
     * Upload image data to R2 with the given key.
     * @returns The public URL of the uploaded image.
     */
    upload(key: string, data: Buffer): Promise<string>;
}
/**
 * Supabase client interface for asset library operations.
 * Abstracts the Supabase JS client to enable testing with mocks.
 */
export interface SupabaseAssetClient {
    /**
     * Query for the most similar asset by embedding, filtered by slot_type
     * and embedding_model.
     * Returns null if no results found.
     */
    findSimilar(params: {
        queryEmbedding: number[];
        slotType: string;
        embeddingModel: string;
        matchCount?: number;
    }): Promise<AssetSimilarityResult | null>;
    /**
     * Update usage stats for a cache hit.
     * Increments usage_count and sets last_used_at to now().
     */
    updateUsageStats(id: string): Promise<void>;
    /**
     * Insert a new asset into the cache.
     * Returns the generated id.
     */
    insertAsset(asset: AssetLibraryInsert): Promise<{
        id: string;
    }>;
}
/**
 * Optional: Use the match_asset RPC function instead of raw query.
 */
export interface SupabaseRpcClient extends SupabaseAssetClient {
    /**
     * Calls the match_asset RPC function.
     */
    rpc(functionName: 'match_asset', params: {
        query_embedding: number[];
        query_slot_type: string;
        query_embedding_model: string;
        match_count: number;
    }): Promise<AssetSimilarityResult | null>;
}
/**
 * R2 storage configuration.
 * All values are configurable — no hardcoded URLs or credentials.
 */
export interface R2Config {
    /** Public base URL for the R2 bucket. */
    readonly publicUrl: string;
    /** R2 bucket name (e.g., 'depthkit-assets'). */
    readonly bucketName: string;
}
/**
 * Configuration for the semantic caching middleware.
 */
export interface SemanticCacheConfig {
    /** Cosine similarity threshold. Default: 0.92. */
    readonly similarityThreshold?: number;
    /** Embedding model identifier. Default: 'text-embedding-3-small'. */
    readonly embeddingModel?: string;
    /** Expected embedding vector dimension. Default: 1536. */
    readonly embeddingDimension?: number;
    /** R2 storage configuration for URL construction. */
    readonly r2: R2Config;
    /** Injected embedding service. */
    readonly embeddingService: EmbeddingService;
    /** Injected Supabase client for asset library operations. */
    readonly supabaseClient: SupabaseAssetClient;
    /** Injected image generation service (e.g., Flux.1 Schnell). */
    readonly imageGenerationService: ImageGenerationService;
    /** Injected R2 upload service. */
    readonly r2UploadService: R2UploadService;
    /**
     * Injected background removal service (optional).
     * If not provided, images requiring alpha are used as-is
     * with has_alpha set to false.
     */
    readonly backgroundRemovalService?: BackgroundRemovalService | null;
    /**
     * Whether to use the match_asset RPC function for similarity search.
     * Default: false (uses the standard query interface).
     */
    readonly useRpc?: boolean;
    /**
     * Optional logger for non-fatal warnings (e.g., usage update failures).
     */
    readonly logger?: {
        warn(message: string, ...args: unknown[]): void;
        error(message: string, ...args: unknown[]): void;
    };
}
/**
 * Result of a cache resolve operation.
 * Distinguishes cache hits from cache misses.
 */
export interface CacheResult {
    /** URL to the image (cached or newly generated). */
    readonly image_url: string;
    /** Whether this was a cache hit (true) or miss (false). */
    readonly cache_hit: boolean;
    /** The asset's UUID in the AssetLibrary. */
    readonly asset_id: string;
    /**
     * Cosine similarity score from the cache query.
     * null on cache miss (no match found, or match below threshold).
     */
    readonly similarity: number | null;
}
/**
 * Per-slot-type cache statistics.
 * Corresponds to OBJ-053 Query 4.
 */
export interface SlotCacheStats {
    readonly slot_type: string;
    readonly total_assets: number;
    readonly avg_reuse: number;
    readonly total_cache_hits: number;
}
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
export declare function resolveAsset(prompt: string, geometryName: string, slotName: string, config: SemanticCacheConfig): Promise<CacheResult>;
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
export declare function getCacheStats(supabaseClient: SupabaseAssetClient & {
    getCacheStats?: () => Promise<SlotCacheStats[]>;
}): Promise<SlotCacheStats[]>;
//# sourceMappingURL=semantic-cache.d.ts.map