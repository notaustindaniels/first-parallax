// src/page/texture-loader.js
// OBJ-015 — Browser-side texture loading, alpha detection, and cache.
// Merged into window.depthkit namespace by scene-renderer.js.

import * as THREE from 'three';

/**
 * Internal texture cache: Map<string, THREE.Texture>
 */
const _textureMap = new Map();

/**
 * Internal metadata cache: Map<string, TextureMetadata>
 */
const _metadataMap = new Map();

/**
 * Guard: throws if depthkit is not initialized.
 */
function requireInit() {
  if (!window.depthkit || !window.depthkit._initialized) {
    throw new Error('depthkit: not initialized. Call init() first.');
  }
}

/**
 * Detect whether an image has meaningful alpha channel transparency.
 * Uses a temporary 2D canvas to sample pixel data at up to 64x64 resolution.
 *
 * @param {HTMLImageElement} image - The loaded image element.
 * @param {string} id - Texture ID (for CORS warning).
 * @returns {boolean} True if any sampled pixel has alpha < 250.
 */
function detectAlpha(image, id) {
  const sampleWidth = Math.min(image.width, 64);
  const sampleHeight = Math.min(image.height, 64);

  const canvas = document.createElement('canvas');
  canvas.width = sampleWidth;
  canvas.height = sampleHeight;

  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, sampleWidth, sampleHeight);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, sampleWidth, sampleHeight);
  } catch (e) {
    // CORS fallback: getImageData() throws SecurityError on tainted canvas
    console.warn(
      `depthkit: alpha detection failed for texture '${id}' (CORS restriction). Assuming opaque.`
    );
    return false;
  }

  const data = imageData.data;
  // Check every 4th byte (alpha channel) starting at index 3
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      return true;
    }
  }

  return false;
}

/**
 * Load a single texture by URL, detect alpha, cache it by ID, return metadata.
 *
 * @param {string} id - Unique identifier for this texture.
 * @param {string} url - URL to load the image from.
 * @param {Object} [options] - Optional texture settings.
 * @returns {Promise<Object>} TextureMetadata
 */
async function loadTexture(id, url, options) {
  requireInit();

  if (!id) {
    throw new Error('depthkit: texture id is required');
  }
  if (!url) {
    throw new Error(`depthkit: texture url is required for id '${id}'`);
  }

  const opts = options || {};

  // If a texture with the same ID already exists, dispose and replace
  if (_textureMap.has(id)) {
    console.warn(`depthkit: replacing existing texture '${id}'`);
    const oldTexture = _textureMap.get(id);
    oldTexture.dispose();
    _textureMap.delete(id);
    _metadataMap.delete(id);
  }

  // Load texture via THREE.TextureLoader
  const loader = new THREE.TextureLoader();
  let texture;
  try {
    texture = await new Promise((resolve, reject) => {
      loader.load(
        url,
        (tex) => resolve(tex),
        undefined,
        (err) => {
          const errMsg = err && err.message ? err.message : String(err);
          reject(new Error(errMsg));
        }
      );
    });
  } catch (e) {
    throw new Error(
      `depthkit: failed to load texture '${id}' from '${url}': ${e.message || e}`
    );
  }

  // Apply texture settings
  // Color space
  const colorSpace = opts.colorSpace || 'srgb';
  if (colorSpace === 'linear') {
    texture.colorSpace = THREE.LinearSRGBColorSpace;
  } else {
    texture.colorSpace = THREE.SRGBColorSpace;
  }

  // flipY: only set explicitly when caller passes flipY: false
  if (opts.flipY === false) {
    texture.flipY = false;
  }
  // Otherwise, leave Three.js default (true)

  // Hardcoded filters (D10)
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  // Ensure mipmaps are generated
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  // Detect alpha channel
  let hasAlpha = false;
  if (!opts.skipAlphaDetection && texture.image) {
    hasAlpha = detectAlpha(texture.image, id);
  }

  // Read original image dimensions
  const width = texture.image ? texture.image.width : 0;
  const height = texture.image ? texture.image.height : 0;
  const aspectRatio = height > 0 ? width / height : 1;

  // Build metadata
  const metadata = {
    id,
    width,
    height,
    aspectRatio,
    hasAlpha,
  };

  // Store in caches
  _textureMap.set(id, texture);
  _metadataMap.set(id, metadata);

  return metadata;
}

/**
 * Load multiple textures in parallel and return all metadata.
 *
 * @param {Array<{id: string, url: string, options?: Object}>} entries
 * @returns {Promise<Object[]>} Array of TextureMetadata ordered to match input.
 */
async function loadTextures(entries) {
  requireInit();

  if (!entries || entries.length === 0) {
    throw new Error('depthkit: loadTextures requires at least one entry');
  }

  // Check for duplicate IDs in the batch
  const seen = new Set();
  for (const entry of entries) {
    if (seen.has(entry.id)) {
      throw new Error(`depthkit: duplicate texture id '${entry.id}' in batch`);
    }
    seen.add(entry.id);
  }

  // Load all in parallel via Promise.all
  const results = await Promise.all(
    entries.map((entry) => loadTexture(entry.id, entry.url, entry.options))
  );

  return results;
}

/**
 * Retrieve a loaded THREE.Texture by ID.
 * @param {string} id
 * @returns {THREE.Texture|null}
 */
function getTexture(id) {
  requireInit();
  return _textureMap.get(id) || null;
}

/**
 * Retrieve metadata for a loaded texture.
 * @param {string} id
 * @returns {Object|null} TextureMetadata or null.
 */
function getTextureMetadata(id) {
  requireInit();
  return _metadataMap.get(id) || null;
}

/**
 * Returns metadata for all currently loaded textures.
 * @returns {Object[]} Array of TextureMetadata.
 */
function getAllTextureMetadata() {
  requireInit();
  return Array.from(_metadataMap.values());
}

/**
 * Returns the number of currently loaded textures.
 * @returns {number}
 */
function getTextureCount() {
  requireInit();
  return _textureMap.size;
}

/**
 * Unload a single texture by ID.
 * @param {string} id
 * @returns {boolean} true if unloaded, false if not found.
 */
function unloadTexture(id) {
  requireInit();
  const texture = _textureMap.get(id);
  if (!texture) {
    return false;
  }
  texture.dispose();
  _textureMap.delete(id);
  _metadataMap.delete(id);
  return true;
}

/**
 * Unload all textures. Calls texture.dispose() on each.
 */
function unloadAllTextures() {
  requireInit();
  for (const [, texture] of _textureMap) {
    texture.dispose();
  }
  _textureMap.clear();
  _metadataMap.clear();
}

/**
 * Internal: unload all textures without init check.
 * Used by dispose() which runs when _initialized is still true
 * but we need to clean up before setting it to false.
 */
function _unloadAllTexturesInternal() {
  for (const [, texture] of _textureMap) {
    texture.dispose();
  }
  _textureMap.clear();
  _metadataMap.clear();
}

// Export functions for merging into window.depthkit
export {
  loadTexture,
  loadTextures,
  getTexture,
  getTextureMetadata,
  getAllTextureMetadata,
  getTextureCount,
  unloadTexture,
  unloadAllTextures,
  _unloadAllTexturesInternal,
};
