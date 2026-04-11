import fs from 'fs';

// Test 1: File exists and has correct imports
const p = 'src/cache/semantic-cache.ts';
console.log('=== Test 1 ===');
console.log('exists:', fs.existsSync(p));
console.log('is .ts:', p.endsWith('.ts'));
const c = fs.readFileSync(p, 'utf8');
console.log('imports asset-library.types:', c.includes('./asset-library.types'));
console.log('imports prompts:', c.includes('../prompts'));

// Test 2: Barrel export has primary function
console.log('\n=== Test 2 ===');
const idx = fs.readFileSync('src/cache/index.ts', 'utf8');
console.log('exports resolveAsset:', idx.includes('resolveAsset'));

// Test 3: Config type exported
console.log('\n=== Test 3 ===');
console.log('exports SemanticCacheConfig:', idx.includes('SemanticCacheConfig'));
console.log('has similarityThreshold:', c.includes('similarityThreshold'));
console.log('has embeddingModel:', c.includes('embeddingModel'));
console.log('has embeddingService:', c.includes('embeddingService'));
console.log('has supabaseClient:', c.includes('supabaseClient'));
console.log('has imageGenerationService:', c.includes('imageGenerationService'));
console.log('has r2UploadService:', c.includes('r2UploadService'));
console.log('has backgroundRemovalService:', c.includes('backgroundRemovalService'));

// Test 4: CacheResult type
console.log('\n=== Test 4 ===');
console.log('exports CacheResult:', idx.includes('CacheResult'));
console.log('has image_url:', c.includes('image_url'));
console.log('has cache_hit:', c.includes('cache_hit'));
console.log('has asset_id:', c.includes('asset_id'));
console.log('has similarity:', c.includes('similarity'));

// Test 5: Imports from prompts
console.log('\n=== Test 5 ===');
console.log('imports SlotCacheCategory:', c.includes('SlotCacheCategory'));
console.log('imports getCacheCategory:', c.includes('getCacheCategory'));

// Test 6: Imports from asset-library.types
console.log('\n=== Test 6 ===');
console.log('imports AssetLibraryInsert:', c.includes('AssetLibraryInsert'));
console.log('imports AssetSimilarityResult:', c.includes('AssetSimilarityResult'));

// Test 7: Threshold constant
console.log('\n=== Test 7 ===');
console.log('has DEFAULT_SIMILARITY_THRESHOLD:', c.includes('DEFAULT_SIMILARITY_THRESHOLD'));
console.log('threshold is 0.92:', c.includes('= 0.92'));
console.log('threshold is configurable:', c.includes('config.similarityThreshold'));

// Test 52: Dependency injection
console.log('\n=== Test 52 ===');
console.log('EmbeddingService interface:', c.includes('interface EmbeddingService'));
console.log('ImageGenerationService interface:', c.includes('interface ImageGenerationService'));
console.log('BackgroundRemovalService interface:', c.includes('interface BackgroundRemovalService'));
console.log('R2UploadService interface:', c.includes('interface R2UploadService'));
console.log('SupabaseAssetClient interface:', c.includes('interface SupabaseAssetClient'));

// Test 53: No imports from engine/scenes/spatial
console.log('\n=== Test 53 ===');
console.log('no engine import:', !c.includes("'../engine"));
console.log('no scenes import:', !c.includes("'../scenes"));
console.log('no spatial import:', !c.includes("'../spatial"));

// Test 54: File placement
console.log('\n=== Test 54 ===');
const cacheFiles = fs.readdirSync('src/cache');
console.log('cache dir files:', cacheFiles);

// Test 55: R2 env vars in config
console.log('\n=== Test 55 ===');
console.log('has publicUrl:', c.includes('publicUrl'));
console.log('has bucketName:', c.includes('bucketName'));
console.log('R2_PUBLIC_URL mentioned:', c.includes('R2_PUBLIC_URL') || c.includes('publicUrl'));
console.log('R2_BUCKET_NAME mentioned:', c.includes('R2_BUCKET_NAME') || c.includes('bucketName'));
console.log('no hardcoded R2 URLs:', !c.includes('https://pub-'));

// Test 68: Vocabulary compliance
console.log('\n=== Test 68 ===');
// Check that code uses plane not layer in comments
const lines = c.split('\n');
let usesLayer = false;
for (const line of lines) {
  if (line.includes('* ') && line.toLowerCase().includes(' layer') && !line.includes('AssetLibrary')) {
    // Check it's not referring to HUD layer from seed
    if (!line.includes('HUD') && !line.includes('hud')) {
      usesLayer = true;
      console.log('  Found layer usage:', line.trim());
    }
  }
}
console.log('uses layer inappropriately:', usesLayer);
console.log('uses slot_type:', c.includes('slot_type'));
console.log('uses cache category:', c.includes('cacheCategory') || c.includes('cache category'));

// Test 30: RPC support
console.log('\n=== Test 30 ===');
console.log('has useRpc config:', c.includes('useRpc'));
console.log('has rpc call:', c.includes("rpc('match_asset'") || c.includes('rpc('));
console.log('has SupabaseRpcClient:', c.includes('SupabaseRpcClient'));

// Test 46: Cache analytics
console.log('\n=== Test 46 ===');
console.log('has getCacheStats:', c.includes('getCacheStats'));
console.log('exports getCacheStats:', idx.includes('getCacheStats'));
console.log('references Query 4:', c.includes('Query 4'));

// Test 65: No undeclared deps
console.log('\n=== Test 65 ===');
const importLines = c.split('\n').filter(l => l.startsWith('import '));
console.log('imports:', importLines.map(l => l.trim()));
console.log('uses crypto.randomUUID:', c.includes('crypto.randomUUID'));
