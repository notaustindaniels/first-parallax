/**
 * TypeScript representation of the asset_library table in Supabase
 * (PostgreSQL + pgvector). This is the authoritative schema-level
 * contract for OBJ-053.
 *
 * NOTE: This module has zero imports from OBJ-051 or any other module.
 * Type narrowing of slot_type to SlotCacheCategory happens in OBJ-054,
 * which depends on both OBJ-053 and OBJ-051.
 */
/**
 * TypeScript representation of a row in the asset_library table.
 * This type mirrors the SQL schema exactly and is the authoritative
 * schema-level contract for OBJ-053.
 *
 * NOTE: slot_type is typed as `string`, not as OBJ-051's
 * SlotCacheCategory. OBJ-053 depends only on OBJ-007; the
 * type narrowing to SlotCacheCategory happens in OBJ-054,
 * which depends on both OBJ-053 and OBJ-051. Valid slot_type
 * values are documented in the SQL DDL comments.
 *
 * NOTE: Supabase JS client returns TIMESTAMPTZ columns as
 * ISO 8601 strings, not Date objects. The string type here
 * reflects the actual runtime representation.
 */
export interface AssetLibraryRow {
    /** UUID primary key. Auto-generated on INSERT. */
    readonly id: string;
    /**
     * Canonical slot category. Valid values are defined by
     * OBJ-051's SlotCacheCategory union type:
     * 'sky' | 'backdrop' | 'floor' | 'ceiling' | 'wall' |
     * 'midground' | 'subject' | 'foreground' | 'landmark'
     *
     * Typed as string here; OBJ-054 narrows to SlotCacheCategory.
     */
    readonly slot_type: string;
    /** The exact prompt used to generate this image. */
    readonly original_prompt: string;
    /**
     * Vector embedding of original_prompt.
     * Represented as number[] in TypeScript (pgvector returns
     * arrays via the Supabase JS client).
     * Dimension: 1536 (text-embedding-3-small).
     */
    readonly prompt_embedding: number[];
    /** R2/S3 URL to the cached PNG image. */
    readonly image_url: string;
    /** Whether background removal was applied. */
    readonly has_alpha: boolean;
    /** Source image width in pixels. Nullable. */
    readonly width: number | null;
    /** Source image height in pixels. Nullable. */
    readonly height: number | null;
    /** Number of times this asset has been reused. Minimum 1. */
    readonly usage_count: number;
    /** Identifier of the embedding model used. */
    readonly embedding_model: string;
    /**
     * Timestamp of initial creation.
     * ISO 8601 string (Supabase JS returns TIMESTAMPTZ as ISO 8601 strings).
     */
    readonly created_at: string;
    /**
     * Timestamp of most recent cache hit.
     * ISO 8601 string (Supabase JS returns TIMESTAMPTZ as ISO 8601 strings).
     */
    readonly last_used_at: string;
}
/**
 * RECOMMENDED CONSUMPTION TYPE — guidance for OBJ-054.
 *
 * Fields required when inserting a new asset into the cache.
 * id, created_at, last_used_at, and usage_count have SQL defaults.
 *
 * OBJ-054 may define its own insert type if its needs differ.
 */
export interface AssetLibraryInsert {
    readonly slot_type: string;
    readonly original_prompt: string;
    readonly prompt_embedding: number[];
    readonly image_url: string;
    readonly has_alpha: boolean;
    readonly width?: number | null;
    readonly height?: number | null;
    /** Defaults to 'text-embedding-3-small' in the database. */
    readonly embedding_model?: string;
}
/**
 * RECOMMENDED CONSUMPTION TYPE — guidance for OBJ-054.
 *
 * Fields returned by the similarity search query (Query 1)
 * or the match_asset RPC function.
 *
 * OBJ-054 may define its own result type if its needs differ.
 */
export interface AssetSimilarityResult {
    readonly id: string;
    readonly image_url: string;
    readonly original_prompt: string;
    readonly has_alpha: boolean;
    readonly width: number | null;
    readonly height: number | null;
    /**
     * Cosine similarity score: 1 - (prompt_embedding <=> query_embedding).
     * Range [0, 1] where 1 = identical, 0 = orthogonal.
     * The threshold gate (OBJ-054) compares this against 0.92 (seed default).
     */
    readonly similarity: number;
}
//# sourceMappingURL=asset-library.types.d.ts.map