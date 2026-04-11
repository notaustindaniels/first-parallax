# Asset Cache Query Patterns

This document defines the SQL query patterns that OBJ-054 (semantic caching middleware) will use against the `asset_library` table defined in `sql/001_create_asset_library.sql`. The schema is designed to support these queries efficiently via the IVFFlat vector index, btree indexes on `slot_type`, `embedding_model`, and `last_used_at`.

All queries reference the `asset_library` table. Column names used across queries: `id`, `slot_type`, `original_prompt`, `prompt_embedding`, `image_url`, `has_alpha`, `width`, `height`, `usage_count`, `embedding_model`, `created_at`, `last_used_at`.

---

## Query 1: Similarity Search (Threshold Gate Query)

Used by OBJ-054 on every image request before generation. Returns the single closest cached asset for a given prompt embedding, filtered by slot type and embedding model.

**Parameters:**
- `$1`: `VECTOR(1536)` — the embedded prompt (must be from the same model as `$3`)
- `$2`: `TEXT` — the `slot_type` (a `SlotCacheCategory` value, e.g., `'sky'`, `'subject'`, `'wall'`)
- `$3`: `TEXT` — the `embedding_model` identifier (must match `$1`'s model, e.g., `'text-embedding-3-small'`)

**Returns:** 0 or 1 rows. The caller (OBJ-054) applies the threshold gate: `similarity > 0.92` → cache hit; `similarity <= 0.92` → cache miss.

**Edge cases:**
- On an empty table, returns 0 rows — OBJ-054 should treat this as a cache miss.
- If no rows match the given `slot_type`, returns 0 rows — cache miss.
- The `embedding_model` filter prevents cross-model similarity comparison. If no rows match the current model (e.g., after a model migration), the query returns 0 rows — treated as cache miss. This is correct: cross-model similarity is meaningless since different models produce different vector spaces.

```sql
SELECT
  id,
  image_url,
  original_prompt,
  has_alpha,
  width,
  height,
  1 - (prompt_embedding <=> $1) AS similarity
FROM asset_library
WHERE slot_type = $2
  AND embedding_model = $3
ORDER BY prompt_embedding <=> $1
LIMIT 1;
```

The similarity score is computed as `1 - (prompt_embedding <=> $1)`, where `<=>` is pgvector's cosine distance operator. This yields a value in [0, 1] where 1 = identical and 0 = orthogonal.

---

## Query 2: Cache Hit — Update Usage Stats

Called by OBJ-054 when a similarity search returns a result with `similarity > 0.92` (cache hit). Increments the usage counter and updates the last-used timestamp.

**Parameters:**
- `$1`: `UUID` — the matched row's `id` (from Query 1's result)

```sql
UPDATE asset_library
SET
  usage_count = usage_count + 1,
  last_used_at = now()
WHERE id = $1;
```

---

## Query 3: Cache Miss — Insert New Asset

Called by OBJ-054 after generating a new image (via Flux.1 Schnell or equivalent) and uploading it to R2/S3. Inserts the new asset into the cache for future reuse.

**Parameters:**
- `$1`: `TEXT` — `slot_type`
- `$2`: `TEXT` — `original_prompt`
- `$3`: `VECTOR(1536)` — `prompt_embedding`
- `$4`: `TEXT` — `image_url`
- `$5`: `BOOLEAN` — `has_alpha`
- `$6`: `INT` (nullable) — `width`
- `$7`: `INT` (nullable) — `height`
- `$8`: `TEXT` — `embedding_model`

**Returns:** The generated UUID `id` of the new row.

```sql
INSERT INTO asset_library (
  slot_type, original_prompt, prompt_embedding,
  image_url, has_alpha, width, height, embedding_model
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id;
```

---

## Query 4: Cache Analytics — Hit Rate Estimation

Used for monitoring and threshold tuning (TC-19). Provides per-slot-type aggregate statistics.

**Parameters:** None.

```sql
SELECT
  slot_type,
  COUNT(*) AS total_assets,
  AVG(usage_count) AS avg_reuse,
  SUM(usage_count) - COUNT(*) AS total_cache_hits
FROM asset_library
GROUP BY slot_type
ORDER BY slot_type;
```

The `total_cache_hits` computation: each asset starts with `usage_count = 1` (the initial generation). Every subsequent reuse increments `usage_count` by 1. So `SUM(usage_count) - COUNT(*)` gives the total number of cache hits (reuses) across all assets in that slot type.

---

## Query 5: Cache Eviction — Remove Least-Recently-Used Assets

Optional maintenance query for removing stale, low-usage assets. Not part of the hot path. Not required for V1.

**Parameters:**
- `$1`: `INTERVAL` — age threshold (e.g., `'90 days'`)
- `$2`: `INT` — minimum `usage_count` to protect from eviction (frequently-used assets are preserved)

**Returns:** The `id` and `image_url` of each deleted row, so the caller can also delete the corresponding image from R2/S3.

```sql
DELETE FROM asset_library
WHERE last_used_at < now() - $1
  AND usage_count < $2
RETURNING id, image_url;
```

**Important:** The caller must also delete the image from R2/S3 using the returned `image_url` values. Failing to do so creates orphaned storage objects.

---

## R2/S3 Storage Convention

### Object Key Pattern

```
assets/{slot_type}/{id}.png
```

All cached images are stored as PNG format (with or without alpha channel) for consistent texture loading in Three.js.

### Examples

```
assets/sky/a1b2c3d4-e5f6-7890-abcd-ef1234567890.png
assets/subject/f9e8d7c6-b5a4-3210-fedc-ba9876543210.png
assets/wall/12345678-abcd-ef01-2345-678901234567.png
assets/floor/99887766-5544-3322-1100-aabbccddeeff.png
```

### Full URL Pattern

```
{R2_PUBLIC_URL}/{bucket_name}/assets/{slot_type}/{id}.png
```

Example: `https://pub-xyz.r2.dev/depthkit-assets/assets/sky/a1b2c3d4-e5f6-7890-abcd-ef1234567890.png`

### Rationale

- **`slot_type` prefix** enables per-category R2 lifecycle policies (e.g., `sky/` assets with longer TTL since they're more reusable).
- **UUID filename** aligns with the DB primary key, making orphan cleanup trivial (diff DB ids vs R2 object listing).
- **`.png` extension** is always used — all cached images are PNG (with or without alpha) for consistent texture loading in Three.js.

### Required Environment Variables

| Variable | Description | Default |
|---|---|---|
| `R2_PUBLIC_URL` | The public base URL for the R2 bucket | *(required, no default)* |
| `R2_ACCESS_KEY_ID` | R2 API access key | *(required, no default)* |
| `R2_SECRET_ACCESS_KEY` | R2 API secret key | *(required, no default)* |
| `R2_BUCKET_NAME` | Bucket name | `depthkit-assets` |

OBJ-054 is responsible for implementing the path construction and upload logic using this convention.

### Orphan Reference Handling

If an R2 image is deleted but the `asset_library` row still exists (orphan reference), OBJ-054's cache-hit path should handle HTTP 404 from the image URL gracefully — treat as a cache miss, optionally DELETE the orphan row, then generate a fresh image.
