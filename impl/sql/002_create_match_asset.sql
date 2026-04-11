-- =============================================================
-- Optional RPC function wrapping the similarity search.
-- File: sql/002_create_match_asset.sql
--
-- This function is OPTIONAL. OBJ-054 may use either this RPC
-- function (via supabase.rpc('match_asset', {...})) or the
-- equivalent raw SQL query (Query 1 in docs/asset-cache-queries.md).
-- The RPC function avoids sending a 1536-dimensional vector
-- through the REST API query string.
-- =============================================================

CREATE OR REPLACE FUNCTION match_asset(
  query_embedding VECTOR(1536),
  query_slot_type TEXT,
  query_embedding_model TEXT DEFAULT 'text-embedding-3-small',
  match_count INT DEFAULT 1
)
RETURNS TABLE (
  id UUID,
  image_url TEXT,
  original_prompt TEXT,
  has_alpha BOOLEAN,
  width INT,
  height INT,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.id,
    a.image_url,
    a.original_prompt,
    a.has_alpha,
    a.width,
    a.height,
    (1 - (a.prompt_embedding <=> query_embedding))::FLOAT AS similarity
  FROM asset_library a
  WHERE a.slot_type = query_slot_type
    AND a.embedding_model = query_embedding_model
  ORDER BY a.prompt_embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
