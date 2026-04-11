// src/page/geometry-library.js
// OBJ-039 — Three.js page-side geometry instantiation.
//
// Converts serialized slot definitions (from OBJ-011's SceneSetupConfig)
// into Three.js scene graph objects. Internal module — functions are NOT
// exposed on window.depthkit. Called only by scene-renderer.js's
// setupScene() and teardownScene() handlers.

import * as THREE from 'three';
import { getDisplacement } from './simplex-noise.js';

// ── Fresnel Rim Fog Shader ──────────────────────────────────
// For displaced surfaces: grazing-angle edges blend toward fog color,
// making every ridge/spike visually separated from formations behind it.

const DISPLACED_VERTEX_SHADER = `
  varying vec3 vViewPosition;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DISPLACED_FRAGMENT_SHADER = `
  uniform sampler2D map;
  uniform vec3 diffuse;
  uniform float opacity;
  uniform vec3 rimFogColor;
  uniform float rimPower;
  uniform float rimIntensity;

  varying vec3 vViewPosition;
  varying vec3 vNormal;
  varying vec2 vUv;

  #include <fog_pars_fragment>

  void main() {
    vec4 texColor = texture2D(map, vUv);
    vec3 baseColor = texColor.rgb * diffuse;

    // Fresnel rim fog — surfaces at grazing angles blend toward fog color.
    // Displacement bumps facing the camera stay clear; edges/ridges
    // at grazing angles fade into atmospheric haze.
    vec3 viewDir = normalize(vViewPosition);
    float NdotV = abs(dot(viewDir, vNormal));
    float rim = pow(1.0 - NdotV, rimPower);
    vec3 finalColor = mix(baseColor, rimFogColor, rim * rimIntensity);

    gl_FragColor = vec4(finalColor, texColor.a * opacity);

    #include <fog_fragment>
  }
`;

/**
 * Resolves a texture source string to a URL loadable by THREE.TextureLoader.
 *
 * Resolution rules:
 * - Strings starting with '/' -> prepend 'file://' (POSIX absolute path)
 * - Strings starting with 'file://' -> pass through
 * - Strings starting with 'data:' -> pass through
 * - Strings starting with 'http://' -> pass through
 * - Strings starting with 'https://' -> pass through
 * - All other strings -> throw Error
 *
 * @param {string} src - Raw texture source from SlotSetup.textureSrc.
 * @returns {string} Resolved URL string.
 * @throws {Error} if src format is unsupported.
 */
export function resolveTextureUrl(src) {
  if (src.startsWith('/')) {
    return 'file://' + src;
  }
  if (
    src.startsWith('file://') ||
    src.startsWith('data:') ||
    src.startsWith('http://') ||
    src.startsWith('https://')
  ) {
    return src;
  }
  throw new Error(
    `Unsupported texture source format: must be absolute path, file://, data:, http://, or https:// URL. Got: '${src}'`
  );
}

/**
 * Loads a texture from a source string using THREE.TextureLoader,
 * applies standard configuration, and validates against MAX_TEXTURE_SIZE.
 *
 * @param {string} src - The texture source string from SlotSetup.textureSrc.
 * @param {number} maxTextureSize - The WebGL MAX_TEXTURE_SIZE from the renderer.
 * @returns {Promise<{texture: THREE.Texture, naturalWidth: number, naturalHeight: number}>}
 * @throws {Error} if src is empty/falsy, unsupported format, or texture exceeds maxTextureSize.
 */
export async function loadSlotTexture(src, maxTextureSize) {
  if (!src) {
    throw new Error('Texture source is empty');
  }

  const resolvedUrl = resolveTextureUrl(src);

  const loader = new THREE.TextureLoader();
  let texture;
  try {
    texture = await new Promise((resolve, reject) => {
      loader.load(
        resolvedUrl,
        (tex) => resolve(tex),
        undefined,
        (err) => reject(err)
      );
    });
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    throw new Error(`Failed to load texture from '${src}': ${msg}`);
  }

  // Apply texture configuration (matching OBJ-015 conventions)
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  // flipY left at Three.js default: true

  // Read image dimensions with fallback chain (D12)
  const naturalWidth = texture.image.naturalWidth ?? texture.image.width;
  const naturalHeight = texture.image.naturalHeight ?? texture.image.height;

  // Validate dimensions against maxTextureSize (D10)
  if (naturalWidth > maxTextureSize || naturalHeight > maxTextureSize) {
    texture.dispose();
    throw new Error(
      `Texture dimensions ${naturalWidth}x${naturalHeight} exceed WebGL max texture size ${maxTextureSize}`
    );
  }

  return { texture, naturalWidth, naturalHeight };
}

/**
 * Creates a single Three.js mesh from a slot definition and loaded texture.
 *
 * Supports both standard PlaneGeometry (default) and CylinderGeometry
 * (when slot.meshType === 'cylinder') for panoramic backdrop slots (OBJ-203).
 *
 * @param {string} slotName - The slot name (used for mesh.name).
 * @param {Object} slot - The SlotSetup definition from OBJ-011.
 * @param {THREE.Texture|null} texture - The loaded texture, or null for magenta fallback.
 * @returns {THREE.Mesh} The created mesh.
 */
export function createSlotMesh(slotName, slot, texture, materialSideOverride) {
  // 1. Create geometry based on meshType
  const isCylinder = slot.meshType === 'cylinder' && slot.cylinderConfig;
  const isSphere = slot.meshType === 'sphere' && slot.sphereConfig;
  let geometry;

  if (isSphere) {
    // OBJ-204: SphereGeometry for sky dome slots.
    // Three.js SphereGeometry uses equirectangular UV mapping natively,
    // satisfying acceptance criterion 6 (no polar distortion).
    const cfg = slot.sphereConfig;
    geometry = new THREE.SphereGeometry(
      cfg.radius,          // radius
      cfg.widthSegments,   // widthSegments (longitude)
      cfg.heightSegments,  // heightSegments (latitude)
      cfg.phiStart,        // phiStart (horizontal start angle)
      cfg.phiLength,       // phiLength (horizontal sweep angle)
      cfg.thetaStart,      // thetaStart (vertical start angle)
      cfg.thetaLength      // thetaLength (vertical sweep angle)
    );
  } else if (isCylinder) {
    // OBJ-203: CylinderGeometry for cylindrical backdrop slots.
    // Parameters: radiusTop, radiusBottom, height, radialSegments, heightSegments, openEnded
    const { radius, height, segments } = slot.cylinderConfig;
    geometry = new THREE.CylinderGeometry(
      radius,     // radiusTop
      radius,     // radiusBottom (same = true cylinder)
      height,     // height
      segments,   // radialSegments (default 64 for smooth curve)
      1,          // heightSegments
      true        // openEnded (floor and ceiling are separate plane slots)
    );
  } else if (slot.meshType === 'sphere' && !slot.sphereConfig) {
    // OBJ-204: Sphere meshType requested but no sphereConfig provided
    throw new Error(
      `Slot '${slotName}' has meshType 'sphere' but is missing sphereConfig. ` +
      `Provide a sphereConfig with radius, widthSegments, heightSegments, ` +
      `phiStart, phiLength, thetaStart, and thetaLength.`
    );
  } else if (slot.displacementConfig) {
    // CPU-side vertex displacement using simplex noise FBM.
    // Creates a high-poly PlaneGeometry and displaces vertices along Z.
    const cfg = slot.displacementConfig;
    const segs = cfg.segments || 64;
    geometry = new THREE.PlaneGeometry(slot.size[0], slot.size[1], segs, segs);

    const posAttr = geometry.attributes.position;
    let minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = getDisplacement(x, y, cfg);
      posAttr.setZ(i, z);
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();

    // Vertex displacement complete. No vertex colors — fog handles depth separation.
  } else {
    geometry = new THREE.PlaneGeometry(slot.size[0], slot.size[1]);
  }

  // 2. Determine material type
  // OBJ-081: Use MeshStandardMaterial when litMaterial is true,
  // UNLESS fogImmune is also true (fogImmune takes precedence).
  const isTransparent = slot.transparent ?? false;
  const isFogImmune = slot.fogImmune ?? false;
  const useLitMaterial = (slot.litMaterial ?? false) && !isFogImmune;

  // Material side: default DoubleSide (visible from both front and back).
  // Can be overridden to FrontSide for diagnostic debug renders.
  // Exception: cylinder meshes ALWAYS use DoubleSide so the interior is always visible.
  // Exception: sphere meshes ALWAYS use BackSide for interior-facing rendering (OBJ-204).
  const sideMap = { front: THREE.FrontSide, double: THREE.DoubleSide };
  const materialSide = isSphere
    ? THREE.BackSide
    : isCylinder
      ? THREE.DoubleSide
      : (materialSideOverride ? (sideMap[materialSideOverride] ?? THREE.DoubleSide) : THREE.DoubleSide);

  const hasDisplacement = !!slot.displacementConfig;

  let material;
  if (useLitMaterial) {
    // MeshStandardMaterial responds to scene lights (ambient, directional)
    material = new THREE.MeshStandardMaterial({
      map: texture,
      color: texture ? 0xffffff : 0xff00ff,
      transparent: isTransparent,
      alphaTest: isTransparent ? 0.01 : 0,
      side: materialSide,
      fog: !isFogImmune,
      opacity: 1.0,
      roughness: 1.0,
      metalness: 0.0,
    });
  } else {
    // MeshBasicMaterial — unlit, textures display at full brightness
    material = new THREE.MeshBasicMaterial({
      map: texture,
      color: texture ? 0xffffff : 0xff00ff,
      transparent: isTransparent,
      alphaTest: isTransparent ? 0.01 : 0,
      side: materialSide,
      fog: !isFogImmune,
      opacity: 1.0,
    });
  }

  // 2b. Inject Fresnel rim fog into displaced surface materials.
  // Uses onBeforeCompile to modify the standard material's shader,
  // preserving all normal texture/fog handling while adding rim haze
  // at grazing angles (spike edges, ridge silhouettes).
  if (hasDisplacement && !isFogImmune) {
    const cfg = slot.displacementConfig;
    const rimColor = new THREE.Color(cfg.rimFogColor || '#1a1828');
    const rimPow = cfg.rimPower ?? 5.0;
    const rimInt = cfg.rimIntensity ?? 0.3;

    material.onBeforeCompile = (shader) => {
      shader.uniforms.rimFogColor = { value: rimColor };
      shader.uniforms.rimPower = { value: rimPow };
      shader.uniforms.rimIntensity = { value: rimInt };

      // Inject varyings into vertex shader
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        'varying vec3 vRimViewPos;\nvarying vec3 vRimNormal;\nvoid main() {'
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvRimViewPos = -mvPosition.xyz;\nvRimNormal = normalize(normalMatrix * normal);'
      );

      // Inject rim fog into fragment shader — runs BEFORE standard fog
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        'uniform vec3 rimFogColor;\nuniform float rimPower;\nuniform float rimIntensity;\nvarying vec3 vRimViewPos;\nvarying vec3 vRimNormal;\nvoid main() {'
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `// Fresnel rim fog — grazing angles blend toward atmosphere color
        {
          vec3 rimViewDir = normalize(vRimViewPos);
          float rimNdotV = abs(dot(rimViewDir, vRimNormal));
          float rim = pow(1.0 - rimNdotV, rimPower);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, rimFogColor, rim * rimIntensity);
        }
        #include <fog_fragment>`
      );
    };
  }

  // 3. Create Mesh
  const mesh = new THREE.Mesh(geometry, material);

  // 4. Set position
  mesh.position.set(slot.position[0], slot.position[1], slot.position[2]);

  // 5. Set rotation (Three.js default Euler order 'XYZ')
  mesh.rotation.set(slot.rotation[0], slot.rotation[1], slot.rotation[2]);

  // 6. Set renderOrder
  mesh.renderOrder = slot.renderOrder ?? 0;

  // 7. Set name
  mesh.name = slotName;

  return mesh;
}

/**
 * Materializes a complete scene from SlotSetup definitions.
 *
 * @param {string} sceneId - Scene identifier.
 * @param {Object} slots - Record of slot name -> SlotSetup.
 * @returns {Promise<Object>} SceneMaterializationResult.
 */
export async function materializeScene(sceneId, slots, materialSide) {
  const group = new THREE.Group();
  group.visible = false;
  group.name = sceneId;

  const slotsResult = {};
  const meshMap = new Map();
  const textureMap = new Map();

  const slotEntries = Object.entries(slots || {});

  // Get maxTextureSize from renderer (D10)
  const maxTextureSize = window.depthkit && window.depthkit.renderer
    ? window.depthkit.renderer.capabilities.maxTextureSize
    : 4096; // fallback

  // Load all textures concurrently with Promise.allSettled (D6)
  const loadResults = await Promise.allSettled(
    slotEntries.map(async ([slotName, slot]) => {
      let textureResult = null;
      let error = null;

      try {
        textureResult = await loadSlotTexture(slot.textureSrc, maxTextureSize);
      } catch (err) {
        error = err.message || String(err);
      }

      return { slotName, slot, textureResult, error };
    })
  );

  // Process results and create meshes
  for (const result of loadResults) {
    // Promise.allSettled always resolves — our inner promises handle errors internally
    const { slotName, slot, textureResult, error } = result.value;

    let texture = null;
    let status = 'error';
    let naturalWidth, naturalHeight;
    let errorMsg = error;

    if (textureResult) {
      texture = textureResult.texture;
      naturalWidth = textureResult.naturalWidth;
      naturalHeight = textureResult.naturalHeight;
      status = 'loaded';
    }

    // Create mesh (always, even on texture failure)
    const mesh = createSlotMesh(slotName, slot, texture, materialSide);
    group.add(mesh);
    meshMap.set(slotName, mesh);

    if (texture) {
      textureMap.set(slotName, texture);
    }

    // Build slot result
    const slotResult = { slotName, mesh, texture, status };
    if (status === 'loaded') {
      slotResult.naturalWidth = naturalWidth;
      slotResult.naturalHeight = naturalHeight;
    } else {
      slotResult.error = errorMsg || 'Unknown error';
    }
    slotsResult[slotName] = slotResult;
  }

  const success = slotEntries.length === 0 ||
    Object.values(slotsResult).every(r => r.status === 'loaded');

  return {
    group,
    slots: slotsResult,
    meshMap,
    textureMap,
    success,
  };
}

/**
 * Disposes all Three.js resources associated with a scene group.
 *
 * @param {THREE.Group} group - The THREE.Group to dispose.
 * @returns {{ meshesRemoved: number, texturesDisposed: number }}
 */
export function disposeSceneGroup(group) {
  let meshesRemoved = 0;
  let texturesDisposed = 0;

  // Traverse group (D8: handles nested structures)
  group.traverse((child) => {
    if (child.isMesh) {
      // 1. Dispose geometry
      if (child.geometry) {
        child.geometry.dispose();
      }
      // 2. Dispose texture if present
      if (child.material && child.material.map) {
        child.material.map.dispose();
        texturesDisposed++;
      }
      // 3. Dispose material
      if (child.material) {
        child.material.dispose();
      }
      meshesRemoved++;
    }
  });

  // 4. Remove from parent
  group.removeFromParent();

  // 5. Clear children
  group.clear();

  return { meshesRemoved, texturesDisposed };
}
