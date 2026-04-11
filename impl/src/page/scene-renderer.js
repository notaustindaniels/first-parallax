// src/page/scene-renderer.js
// OBJ-010 — Three.js page shell, scene renderer skeleton
// OBJ-011 — Page-side protocol extensions: setupScene, renderComposite,
//           teardownScene, disposeAll, getActiveSceneIds
// OBJ-039 — Delegates geometry instantiation to geometry-library.js
// Entry point for browser bundle. Imports geometry-library and message-handler.
import * as THREE from 'three';
import { materializeScene, disposeSceneGroup } from './geometry-library.js';
import './message-handler.js';
import {
  loadTexture as _loadTexture,
  loadTextures as _loadTextures,
  getTexture as _getTexture,
  getTextureMetadata as _getTextureMetadata,
  getAllTextureMetadata as _getAllTextureMetadata,
  getTextureCount as _getTextureCount,
  unloadTexture as _unloadTexture,
  unloadAllTextures as _unloadAllTextures,
  _unloadAllTexturesInternal,
} from './texture-loader.js';
import {
  setupHUD as _setupHUD,
  teardownHUD as _teardownHUD,
  updateHUDElement as _updateHUDElement,
  getActiveHUDElements as _getActiveHUDElements,
} from './hud-manager.js';

// Expose THREE globally for downstream page.evaluate() calls
globalThis.THREE = THREE;

/**
 * Internal scene registry. Map<string, PageSceneEntry>
 * JavaScript Map guarantees insertion order.
 */
const _sceneRegistry = new Map();

/**
 * Helper: throw a structured page error that the Node-side protocol
 * can parse into a PageProtocolError.
 */
function throwPageError(code, message, details) {
  const info = { code, message };
  if (details) info.details = details;
  throw new Error(JSON.stringify(info));
}

/**
 * The depthkit page-side API.
 * Exposed as window.depthkit — the single global namespace.
 * Puppeteer interacts exclusively through this namespace via page.evaluate().
 */
const depthkit = {
  renderer: null,
  scene: null,
  camera: null,
  _initialized: false,
  _antialias: false,

  // OBJ-015: Texture loader functions (merged from texture-loader.js)
  loadTexture: _loadTexture,
  loadTextures: _loadTextures,
  getTexture: _getTexture,
  getTextureMetadata: _getTextureMetadata,
  getAllTextureMetadata: _getAllTextureMetadata,
  getTextureCount: _getTextureCount,
  unloadTexture: _unloadTexture,
  unloadAllTextures: _unloadAllTextures,

  // OBJ-043: HUD layer functions
  setupHUD(config) {
    if (!this._initialized) {
      throwPageError('NOT_INITIALIZED', 'depthkit not initialized. Call init() first.');
    }
    _setupHUD(config);
  },
  teardownHUD: _teardownHUD,
  updateHUDElement: _updateHUDElement,
  getActiveHUDElements: _getActiveHUDElements,

  isInitialized() {
    return this._initialized;
  },

  init(config) {
    if (this._initialized) {
      throw new Error('depthkit: already initialized. Call dispose() first.');
    }

    const canvas = document.getElementById('depthkit-canvas');
    if (!canvas) {
      throw new Error("depthkit: canvas element '#depthkit-canvas' not found");
    }

    let width = config.width;
    let height = config.height;
    const origWidth = width;
    const origHeight = height;

    if (!Number.isInteger(width) || !Number.isInteger(height)) {
      width = Math.round(width);
      height = Math.round(height);
      console.warn(
        `depthkit: non-integer dimensions rounded: ${origWidth}x${origHeight} -> ${width}x${height}`
      );
    }

    if (width <= 0 || height <= 0) {
      throw new Error(
        `depthkit: width and height must be positive integers, got ${width}x${height}`
      );
    }

    const fov = config.fov !== undefined ? config.fov : 50;
    const near = config.near !== undefined ? config.near : 0.1;
    const far = config.far !== undefined ? config.far : 100;
    const cameraPosition = config.cameraPosition || [0, 0, 5];
    const cameraLookAt = config.cameraLookAt || [0, 0, 0];
    const clearColor = config.clearColor !== undefined ? config.clearColor : '#000000';
    const clearAlpha = config.clearAlpha !== undefined ? config.clearAlpha : 1;
    const antialias = config.antialias !== undefined ? config.antialias : false;
    const preserveDrawingBuffer = config.preserveDrawingBuffer !== undefined
      ? config.preserveDrawingBuffer : true;

    this._antialias = antialias;

    let contextError = null;
    const errorHandler = (event) => {
      contextError = event.statusMessage || 'unknown error';
    };
    canvas.addEventListener('webglcontextcreationerror', errorHandler);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: antialias,
        preserveDrawingBuffer: preserveDrawingBuffer,
      });
    } catch (e) {
      canvas.removeEventListener('webglcontextcreationerror', errorHandler);
      throw new Error(
        'depthkit: WebGL context creation failed. Ensure headless Chromium has WebGL support (SwiftShader or GPU).'
      );
    }

    canvas.removeEventListener('webglcontextcreationerror', errorHandler);

    if (contextError || !this.renderer.getContext()) {
      if (this.renderer) {
        try { this.renderer.dispose(); } catch (_) {}
      }
      this.renderer = null;
      throw new Error(
        'depthkit: WebGL context creation failed. Ensure headless Chromium has WebGL support (SwiftShader or GPU).'
      );
    }

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(clearColor, clearAlpha);

    this.scene = new THREE.Scene();

    const aspectRatio = width / height;
    this.camera = new THREE.PerspectiveCamera(fov, aspectRatio, near, far);
    this.camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);
    this.camera.lookAt(cameraLookAt[0], cameraLookAt[1], cameraLookAt[2]);

    // Camera helper for debug observer visualization
    this._helperCamera = null;
    this._helperObj = null;

    _sceneRegistry.clear();

    this._initialized = true;
  },

  getRendererInfo() {
    if (!this._initialized || !this.renderer) {
      return {
        initialized: false,
        canvasSize: [0, 0],
        webglVersion: '',
        vendor: 'unknown',
        gpuRenderer: 'unknown',
        maxTextureSize: 0,
        antialias: false,
      };
    }

    const gl = this.renderer.getContext();
    const webglVersion = gl.getParameter(gl.VERSION);

    let vendor = 'unknown';
    let gpuRenderer = 'unknown';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL);
      gpuRenderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    }

    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

    const canvas = this.renderer.domElement;
    return {
      initialized: true,
      canvasSize: [canvas.width, canvas.height],
      webglVersion: webglVersion,
      vendor: vendor,
      gpuRenderer: gpuRenderer,
      maxTextureSize: maxTextureSize,
      antialias: this._antialias,
    };
  },

  renderFrame(cameraState) {
    if (!this._initialized) {
      throw new Error('depthkit: not initialized. Call init() first.');
    }

    if (cameraState) {
      if (cameraState.position) {
        this.camera.position.set(
          cameraState.position[0],
          cameraState.position[1],
          cameraState.position[2]
        );
      }
      if (cameraState.lookAt) {
        this.camera.lookAt(
          cameraState.lookAt[0],
          cameraState.lookAt[1],
          cameraState.lookAt[2]
        );
      }
      if (cameraState.fov !== undefined) {
        this.camera.fov = cameraState.fov;
        this.camera.updateProjectionMatrix();
      }
    }

    this.renderer.render(this.scene, this.camera);
  },

  // ──────────────────────────────────────────────────────────
  // OBJ-011 + OBJ-039: Page-side protocol extensions
  // ──────────────────────────────────────────────────────────

  /**
   * Set up a scene group with textured plane meshes.
   * Delegates mesh creation to geometry-library.js's materializeScene().
   */
  async setupScene(config) {
    if (!this._initialized) {
      throwPageError('NOT_INITIALIZED', 'depthkit not initialized. Call init() first.');
    }

    const sceneId = config.sceneId;
    if (!sceneId || sceneId === '') {
      throwPageError('INVALID_COMMAND', 'sceneId must be non-empty');
    }

    if (_sceneRegistry.has(sceneId)) {
      throwPageError('SCENE_EXISTS', `Scene '${sceneId}' already exists`, { sceneId });
    }

    const fogConfig = config.fog || null;
    const lightingConfig = config.lighting || null;

    // Delegate to geometry-library.js (OBJ-039)
    const result = await materializeScene(sceneId, config.slots, config.materialSide);

    // Add group to the scene
    this.scene.add(result.group);

    // Register in registry (PageSceneEntry)
    _sceneRegistry.set(sceneId, {
      group: result.group,
      meshes: result.meshMap,
      textures: result.textureMap,
      fog: fogConfig,
      lighting: lightingConfig,
    });

    // Map result.slots to SceneSetupResult.slots (SlotLoadResult)
    const slotResults = {};
    for (const [slotName, slotResult] of Object.entries(result.slots)) {
      if (slotResult.status === 'loaded') {
        slotResults[slotName] = {
          status: 'loaded',
          naturalWidth: slotResult.naturalWidth,
          naturalHeight: slotResult.naturalHeight,
        };
      } else {
        slotResults[slotName] = {
          status: 'error',
          error: slotResult.error || 'Unknown error',
        };
      }
    }

    return {
      sceneId,
      slots: slotResults,
      success: result.success,
    };
  },

  /**
   * Render a composited frame from one or more passes.
   */
  async renderComposite(command) {
    if (!this._initialized) {
      throwPageError('NOT_INITIALIZED', 'depthkit not initialized. Call init() first.');
    }

    const passes = command.passes;
    if (!passes || passes.length === 0) {
      throwPageError('INVALID_COMMAND', 'passes must contain at least one entry');
    }

    // Validate all scene IDs exist
    for (const pass of passes) {
      if (!_sceneRegistry.has(pass.sceneId)) {
        throwPageError('SCENE_NOT_FOUND', `Scene '${pass.sceneId}' not found`, { sceneId: pass.sceneId });
      }
    }

    // Clamp opacity values
    for (const pass of passes) {
      if (typeof pass.opacity !== 'number' || isNaN(pass.opacity)) {
        pass.opacity = 0.0;
      } else {
        pass.opacity = Math.max(0.0, Math.min(1.0, pass.opacity));
      }
    }

    const isSinglePassFullOpacity = passes.length === 1 && passes[0].opacity === 1.0;

    // Per-frame fog override (oner mode): command.fog takes priority over entry.fog
    const frameFog = command.fog || null;

    // Hide all scene groups first
    for (const [, entry] of _sceneRegistry) {
      entry.group.visible = false;
    }

    // Check if single pass full opacity AND no per-plane opacities
    const hasPlaneOpacities = passes.length === 1 && passes[0].planeOpacities &&
      Object.keys(passes[0].planeOpacities).length > 0;

    if (isSinglePassFullOpacity && !hasPlaneOpacities) {
      const pass = passes[0];
      const entry = _sceneRegistry.get(pass.sceneId);

      this._applyFog(frameFog || entry.fog);
      this._applyLighting(entry.lighting);
      entry.group.visible = true;
      this._applyCameraState(pass.camera);
      this._updateHelperCamera(pass.helperCamera);

      this.renderer.autoClear = true;
      this.renderer.render(this.scene, this.camera);
    } else {
      // Save original material states for restoration
      const savedStates = new Map();
      for (const pass of passes) {
        const entry = _sceneRegistry.get(pass.sceneId);
        if (!savedStates.has(pass.sceneId)) {
          const states = [];
          entry.group.traverse((child) => {
            if (child.isMesh && child.material) {
              states.push({
                mesh: child,
                opacity: child.material.opacity,
                transparent: child.material.transparent,
              });
            }
          });
          savedStates.set(pass.sceneId, states);
        }
      }

      // Determine primary scene: highest opacity, first wins on tie
      let primaryPass = passes[0];
      for (let i = 1; i < passes.length; i++) {
        if (passes[i].opacity > primaryPass.opacity) {
          primaryPass = passes[i];
        }
      }
      const primaryEntry = _sceneRegistry.get(primaryPass.sceneId);

      this._applyFog(frameFog || primaryEntry.fog);
      this._applyLighting(primaryEntry.lighting);

      this.renderer.autoClear = false;
      this.renderer.clear(true, true, true);

      for (const pass of passes) {
        const entry = _sceneRegistry.get(pass.sceneId);

        this.renderer.clearDepth();

        for (const [, e] of _sceneRegistry) {
          e.group.visible = false;
        }
        entry.group.visible = true;

        entry.group.traverse((child) => {
          if (child.isMesh && child.material) {
            let planeOpacity = 1.0;
            // OBJ-044: Apply per-plane opacity if provided
            if (pass.planeOpacities && child.name && pass.planeOpacities[child.name] !== undefined) {
              planeOpacity = Math.max(0, Math.min(1, pass.planeOpacities[child.name]));
            }
            child.material.opacity = child.material.opacity * pass.opacity * planeOpacity;
            if (pass.opacity < 1.0 || planeOpacity < 1.0) {
              child.material.transparent = true;
              child.material.needsUpdate = true;
            }
          }
        });

        this._applyCameraState(pass.camera);
        this._updateHelperCamera(pass.helperCamera);
        this.renderer.render(this.scene, this.camera);
      }

      // Restore original material states
      for (const [, states] of savedStates) {
        for (const state of states) {
          const mat = state.mesh.material;
          if (mat.transparent !== state.transparent) {
            mat.transparent = state.transparent;
            mat.needsUpdate = true;
          }
          mat.opacity = state.opacity;
        }
      }

      this.renderer.autoClear = true;
    }
  },

  /**
   * Tear down a scene group.
   * Delegates disposal to geometry-library.js's disposeSceneGroup().
   */
  teardownScene(sceneId) {
    if (!this._initialized) {
      throwPageError('NOT_INITIALIZED', 'depthkit not initialized. Call init() first.');
    }

    if (!_sceneRegistry.has(sceneId)) {
      throwPageError('SCENE_NOT_FOUND', `Scene '${sceneId}' not found`, { sceneId });
    }

    const entry = _sceneRegistry.get(sceneId);
    const stats = disposeSceneGroup(entry.group);
    _sceneRegistry.delete(sceneId);

    return {
      sceneId,
      meshesRemoved: stats.meshesRemoved,
      texturesDisposed: stats.texturesDisposed,
    };
  },

  /**
   * Dispose all active scenes and the renderer.
   */
  async disposeAll() {
    for (const [, entry] of _sceneRegistry) {
      disposeSceneGroup(entry.group);
    }
    _sceneRegistry.clear();
    this.dispose();
  },

  getActiveSceneIds() {
    return Array.from(_sceneRegistry.keys());
  },

  /**
   * OBJ-044: Update per-plane opacity for a scene.
   * Accepts a mapping of slot name -> opacity value (number).
   * Non-existent slot names are silently ignored.
   * Sets material.opacity and material.transparent accordingly.
   *
   * @param {string} sceneId - The scene to update.
   * @param {Record<string, number>} opacities - Slot name -> opacity [0, 1].
   */
  updatePlaneOpacities(sceneId, opacities) {
    if (!this._initialized) {
      throwPageError('NOT_INITIALIZED', 'depthkit not initialized. Call init() first.');
    }

    if (!_sceneRegistry.has(sceneId)) {
      throwPageError('SCENE_NOT_FOUND', `Scene '${sceneId}' not found`, { sceneId });
    }

    const entry = _sceneRegistry.get(sceneId);
    for (const [slotName, opacityValue] of Object.entries(opacities)) {
      const mesh = entry.meshes ? entry.meshes.get(slotName) : null;
      if (!mesh || !mesh.material) {
        // Silently ignore non-existent slots
        continue;
      }
      const clamped = Math.max(0, Math.min(1, opacityValue));
      mesh.material.opacity = clamped;
      if (clamped < 1.0) {
        mesh.material.transparent = true;
        mesh.material.needsUpdate = true;
      }
    }
  },


  _applyCameraState(camera) {
    this.camera.position.set(camera.position[0], camera.position[1], camera.position[2]);
    this.camera.lookAt(camera.lookAt[0], camera.lookAt[1], camera.lookAt[2]);
    if (camera.fov !== undefined) {
      this.camera.fov = camera.fov;
      this.camera.updateProjectionMatrix();
    }
  },

  /**
   * Update the camera helper frustum visualization (debug observer mode).
   * Creates the helper on first use, updates position/orientation each frame.
   */
  _updateHelperCamera(helperState) {
    if (!helperState) return;

    if (!this._helperCamera) {
      const hFov = helperState.fov || 50;
      this._helperCamera = new THREE.PerspectiveCamera(hFov, this.camera.aspect, 0.5, 50);
      this._helperObj = new THREE.CameraHelper(this._helperCamera);
      this.scene.add(this._helperObj);
    }

    this._helperCamera.position.set(helperState.position[0], helperState.position[1], helperState.position[2]);
    this._helperCamera.lookAt(helperState.lookAt[0], helperState.lookAt[1], helperState.lookAt[2]);
    if (helperState.fov !== undefined) {
      this._helperCamera.fov = helperState.fov;
    }
    this._helperCamera.updateProjectionMatrix();
    this._helperObj.update();
  },

  _applyFog(fogConfig) {
    if (fogConfig) {
      if (fogConfig.density !== undefined) {
        // Exponential fog — progressive density, no hard cutoff.
        // Better for organic environments (caves, forests) where
        // per-pixel depth variation should create visible haze.
        this.scene.fog = new THREE.FogExp2(fogConfig.color, fogConfig.density);
      } else {
        this.scene.fog = new THREE.Fog(fogConfig.color, fogConfig.near, fogConfig.far);
      }
      // Set scene background to fog color so areas with no geometry
      // show the fog color instead of black (important for oner mode
      // where the camera may move beyond visible geometry extents).
      this.scene.background = new THREE.Color(fogConfig.color);
    } else {
      this.scene.fog = null;
      this.scene.background = null;
    }
  },

  /**
   * OBJ-081: Apply lighting configuration to the scene.
   * Removes any previously added lights before adding new ones.
   * Analogous to _applyFog().
   *
   * @param {Object|null|undefined} lightingConfig - LightConfig or null/undefined for no lights.
   */
  _applyLighting(lightingConfig) {
    // Remove any previously added lights from the scene
    if (this._lights) {
      for (const light of this._lights) {
        this.scene.remove(light);
        // Also remove the target if it was added
        if (light.target && light.target.parent === this.scene) {
          this.scene.remove(light.target);
        }
      }
    }
    this._lights = [];

    if (!lightingConfig) return;

    // Add ambient light
    if (lightingConfig.ambient) {
      const { color, intensity } = lightingConfig.ambient;
      const ambientLight = new THREE.AmbientLight(color, intensity);
      this.scene.add(ambientLight);
      this._lights.push(ambientLight);
    }

    // Add directional light
    if (lightingConfig.directional) {
      const { color, intensity, position, target } = lightingConfig.directional;
      const dirLight = new THREE.DirectionalLight(color, intensity);
      dirLight.position.set(position[0], position[1], position[2]);

      if (target) {
        dirLight.target.position.set(target[0], target[1], target[2]);
        this.scene.add(dirLight.target);
      }

      this.scene.add(dirLight);
      this._lights.push(dirLight);
    }
  },

  dispose() {
    if (!this._initialized) {
      return;
    }

    // OBJ-043: Teardown HUD elements before disposing renderer
    _teardownHUD();

    _unloadAllTexturesInternal();

    if (this.renderer) {
      this.renderer.forceContextLoss();
      this.renderer.dispose();

      const oldCanvas = this.renderer.domElement;
      if (oldCanvas && oldCanvas.parentNode) {
        const newCanvas = document.createElement('canvas');
        newCanvas.id = oldCanvas.id;
        newCanvas.style.cssText = oldCanvas.style.cssText;
        oldCanvas.parentNode.replaceChild(newCanvas, oldCanvas);
      }
    }

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this._initialized = false;
    this._antialias = false;
  },
};

window.depthkit = depthkit;

console.log('depthkit page loaded, THREE revision:', THREE.REVISION);
