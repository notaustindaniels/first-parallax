-- =============================================================
-- AssetLibrary table — semantic cache for generated image assets
-- Requires: pgvector extension enabled in Supabase project
-- File: sql/001_create_asset_library.sql
-- =============================================================

-- Ensure pgvector is available
CREATE EXTENSION IF NOT EXISTS vector;

-- =============================================================
-- Core table
-- =============================================================

CREATE TABLE asset_library (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Canonical slot category (not raw geometry slot name).
  -- Valid values are defined by OBJ-051's SlotCacheCategory union:
  -- 'sky' | 'backdrop' | 'floor' | 'ceiling' | 'wall' |
  -- 'midground' | 'subject' | 'foreground' | 'landmark'
  -- TEXT (not ENUM) to allow additive expansion without migrations.
  slot_type       TEXT NOT NULL
                  CHECK (char_length(slot_type) > 0 AND char_length(slot_type) <= 50),

  -- The exact prompt used to generate this image.
  original_prompt TEXT NOT NULL
                  CHECK (char_length(original_prompt) > 0 AND char_length(original_prompt) <= 2000),

  -- Embedding of original_prompt. Dimension 1536 matches
  -- OpenAI text-embedding-3-small. If a different embedding model
  -- is used, the dimension must match. The column dimension is
  -- enforced by pgvector at INSERT time — inserting a vector with
  -- the wrong dimension (e.g., 768-d into VECTOR(1536)) will be
  -- rejected with a dimension mismatch error.
  prompt_embedding VECTOR(1536) NOT NULL,

  -- URL to the cached image in R2/S3.
  image_url       TEXT NOT NULL
                  CHECK (char_length(image_url) > 0 AND char_length(image_url) <= 2048),

  -- Whether background removal was applied (rembg or equivalent).
  has_alpha       BOOLEAN NOT NULL DEFAULT false,

  -- Source image dimensions for sizing validation.
  -- Nullable: may not always be known at insert time.
  width           INT CHECK (width IS NULL OR width > 0),
  height          INT CHECK (height IS NULL OR height > 0),

  -- Tracks reuse frequency for analytics and cache eviction heuristics.
  usage_count     INT NOT NULL DEFAULT 1
                  CHECK (usage_count >= 1),

  -- The embedding model identifier used to generate prompt_embedding.
  -- Enables safe re-embedding or mixed-model queries during migration.
  -- If the embedding model is ever changed (e.g., upgrading from
  -- text-embedding-3-small to text-embedding-3-large), existing
  -- embeddings become incomparable — different models produce
  -- different vector spaces. This column enables safe mixed-model
  -- queries: filter by embedding_model to only compare embeddings
  -- from the same model. Migration path: re-embed old entries
  -- without downtime, then swap the query filter. Changing to a
  -- model with a different vector dimension requires:
  -- ALTER TABLE asset_library ALTER COLUMN prompt_embedding TYPE VECTOR(new_dim)
  -- plus re-embedding all existing rows.
  embedding_model TEXT NOT NULL DEFAULT 'text-embedding-3-small'
                  CHECK (char_length(embedding_model) > 0 AND char_length(embedding_model) <= 100),

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- Indexes
-- =============================================================

-- Primary similarity search index: IVFFlat on prompt_embedding
-- using cosine distance. lists=100 is appropriate for up to ~100k rows;
-- should be increased if the table grows significantly.
--
-- NOTE: IVFFlat requires training data to build the index.
-- For an empty or small table (<1000 rows), pgvector falls back
-- to sequential scan, which is acceptable for cold-start.
CREATE INDEX idx_asset_embedding ON asset_library
  USING ivfflat (prompt_embedding vector_cosine_ops)
  WITH (lists = 100);

-- Btree index on slot_type for the WHERE filter in similarity queries.
CREATE INDEX idx_asset_slot_type ON asset_library (slot_type);

-- Composite index for the most common query pattern:
-- filter by slot_type + embedding_model, then vector search.
CREATE INDEX idx_asset_slot_model ON asset_library (slot_type, embedding_model);

-- Index on last_used_at for cache eviction queries (LRU).
CREATE INDEX idx_asset_last_used ON asset_library (last_used_at);

-- =============================================================
-- Row-Level Security (RLS)
-- =============================================================
-- Supabase requires RLS to be enabled for tables accessed via
-- the REST API. The pipeline uses the service_role key, which
-- bypasses RLS, but RLS must still be enabled.

ALTER TABLE asset_library ENABLE ROW LEVEL SECURITY;

-- Service role can do everything (n8n pipeline uses service_role key)
CREATE POLICY "service_role_all" ON asset_library
  FOR ALL
  USING (true)
  WITH CHECK (true);
