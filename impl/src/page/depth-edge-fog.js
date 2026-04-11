/**
 * Depth Edge Fog — post-processing pass that detects depth discontinuities
 * and injects fog/mist color at those boundaries.
 *
 * Literally paints atmospheric haze between overlapping rock silhouettes
 * by finding where the depth buffer has sharp jumps (a foreground spike
 * in front of a background wall) and softly blending fog color there.
 *
 * Usage:
 *   const depthEdgeFog = new DepthEdgeFog(renderer, width, height);
 *   // In render loop:
 *   depthEdgeFog.render(scene, camera); // renders to default framebuffer
 *
 * @module
 */

import * as THREE from 'three';

const EDGE_FOG_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const EDGE_FOG_FRAGMENT = `
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uResolution;
  uniform float uEdgeThreshold;
  uniform float uEdgeIntensity;
  uniform float uEdgeRadius;
  uniform vec3 uFogColor;
  uniform float uCameraNear;
  uniform float uCameraFar;

  varying vec2 vUv;

  float linearizeDepth(float d) {
    return uCameraNear * uCameraFar / (uCameraFar - d * (uCameraFar - uCameraNear));
  }

  void main() {
    vec4 color = texture2D(tColor, vUv);
    float depth = linearizeDepth(texture2D(tDepth, vUv).x);

    vec2 texel = 1.0 / uResolution;

    // Sample depth at neighboring pixels
    float maxDiff = 0.0;
    for (float x = -1.0; x <= 1.0; x += 1.0) {
      for (float y = -1.0; y <= 1.0; y += 1.0) {
        if (x == 0.0 && y == 0.0) continue;
        float neighborDepth = linearizeDepth(
          texture2D(tDepth, vUv + vec2(x, y) * texel * uEdgeRadius).x
        );
        float diff = abs(depth - neighborDepth);
        maxDiff = max(maxDiff, diff);
      }
    }

    // Detect edge — smooth threshold to avoid hard cutoffs
    float edge = smoothstep(uEdgeThreshold * 0.5, uEdgeThreshold * 2.0, maxDiff);

    // Inject fog color at depth edges
    vec3 result = mix(color.rgb, uFogColor, edge * uEdgeIntensity);

    gl_FragColor = vec4(result, color.a);
  }
`;

export class DepthEdgeFog {
  constructor(renderer, width, height) {
    this.renderer = renderer;

    // Render target with depth texture
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.renderTarget.depthTexture = new THREE.DepthTexture();
    this.renderTarget.depthTexture.type = THREE.UnsignedShortType;

    // Post-processing scene (fullscreen quad)
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMaterial = new THREE.ShaderMaterial({
      vertexShader: EDGE_FOG_VERTEX,
      fragmentShader: EDGE_FOG_FRAGMENT,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        uResolution: { value: new THREE.Vector2(width, height) },
        uEdgeThreshold: { value: 1.5 },    // depth units — how big a jump triggers fog
        uEdgeIntensity: { value: 0.5 },     // how much fog at edges (0-1)
        uEdgeRadius: { value: 1.5 },        // pixel radius for edge detection
        uFogColor: { value: new THREE.Color('#1a1828') },
        uCameraNear: { value: 1 },
        uCameraFar: { value: 4000 },
      },
    });

    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      this.postMaterial,
    );
    this.postScene.add(quad);
  }

  /**
   * Configure edge fog parameters.
   */
  configure({ threshold, intensity, radius, fogColor } = {}) {
    if (threshold !== undefined) this.postMaterial.uniforms.uEdgeThreshold.value = threshold;
    if (intensity !== undefined) this.postMaterial.uniforms.uEdgeIntensity.value = intensity;
    if (radius !== undefined) this.postMaterial.uniforms.uEdgeRadius.value = radius;
    if (fogColor !== undefined) this.postMaterial.uniforms.uFogColor.value.set(fogColor);
  }

  /**
   * Render scene with depth edge fog post-processing.
   * Final output goes to the default framebuffer.
   */
  render(scene, camera) {
    // Update camera uniforms
    this.postMaterial.uniforms.uCameraNear.value = camera.near;
    this.postMaterial.uniforms.uCameraFar.value = camera.far;

    // Pass 1: render scene to texture (captures color + depth)
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);

    // Pass 2: post-process — detect depth edges, inject fog
    this.postMaterial.uniforms.tColor.value = this.renderTarget.texture;
    this.postMaterial.uniforms.tDepth.value = this.renderTarget.depthTexture;
    this.renderer.render(this.postScene, this.postCamera);
  }

  /**
   * Resize render targets.
   */
  setSize(width, height) {
    this.renderTarget.setSize(width, height);
    this.postMaterial.uniforms.uResolution.value.set(width, height);
  }

  dispose() {
    this.renderTarget.dispose();
    this.renderTarget.depthTexture.dispose();
    this.postMaterial.dispose();
  }
}
