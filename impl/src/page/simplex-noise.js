/**
 * 2D Simplex Noise + FBM for CPU-side vertex displacement.
 * Ported from terrain.html's GLSL simplex noise (Ashima Arts).
 *
 * Used by geometry-library.js to displace PlaneGeometry vertices
 * for organic surfaces (cave walls, terrain, etc.).
 *
 * @module
 */

// ── Helpers ─────────────────────────────────────────────────

function mod289(x) {
  return x - Math.floor(x / 289.0) * 289.0;
}

function permute(x) {
  return mod289(((x * 34.0) + 1.0) * x);
}

// ── 2D Simplex Noise ────────────────────────────────────────

/**
 * 2D simplex noise. Returns a value in approximately [-1, 1].
 * Direct port of the Ashima Arts GLSL implementation.
 *
 * @param {number} xin
 * @param {number} yin
 * @returns {number}
 */
export function snoise2D(xin, yin) {
  const C_x = 0.211324865405187;  // (3.0 - sqrt(3.0)) / 6.0
  const C_y = 0.366025403784439;  // 0.5 * (sqrt(3.0) - 1.0)
  const C_z = -0.577350269189626; // -1.0 + 2.0 * C_x
  const C_w = 0.024390243902439;  // 1.0 / 41.0

  // Skew input space to determine simplex cell
  const s = (xin + yin) * C_y;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);

  const t = (i + j) * C_x;
  const X0 = i - t;
  const Y0 = j - t;
  const x0 = xin - X0;
  const y0 = yin - Y0;

  // Determine which simplex we're in
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;

  const x1 = x0 - i1 + C_x;
  const y1 = y0 - j1 + C_x;
  const x2 = x0 + C_z;
  const y2 = y0 + C_z;

  // Permutation
  const ii = mod289(i);
  const jj = mod289(j);

  const p1 = permute(permute(jj) + ii);
  const p2 = permute(permute(jj + j1) + ii + i1);
  const p3 = permute(permute(jj + 1) + ii + 1);

  // Gradients
  let m0 = 0.5 - (x0 * x0 + y0 * y0);
  let m1 = 0.5 - (x1 * x1 + y1 * y1);
  let m2 = 0.5 - (x2 * x2 + y2 * y2);

  m0 = m0 < 0 ? 0 : m0;
  m1 = m1 < 0 ? 0 : m1;
  m2 = m2 < 0 ? 0 : m2;

  m0 *= m0; m0 *= m0;
  m1 *= m1; m1 *= m1;
  m2 *= m2; m2 *= m2;

  // Compute gradient dot products
  const x_p1 = 2.0 * (p1 * C_w - Math.floor(p1 * C_w + 0.5));  // fract * 2 - 1
  const x_p2 = 2.0 * (p2 * C_w - Math.floor(p2 * C_w + 0.5));
  const x_p3 = 2.0 * (p3 * C_w - Math.floor(p3 * C_w + 0.5));

  const h0 = Math.abs(x_p1) - 0.5;
  const h1 = Math.abs(x_p2) - 0.5;
  const h2 = Math.abs(x_p3) - 0.5;

  const ox0 = Math.floor(x_p1 + 0.5);
  const ox1 = Math.floor(x_p2 + 0.5);
  const ox2 = Math.floor(x_p3 + 0.5);

  const a0_0 = x_p1 - ox0;
  const a0_1 = x_p2 - ox1;
  const a0_2 = x_p3 - ox2;

  // Normalize gradients implicitly by scaling m
  m0 *= 1.79284291400159 - 0.85373472095314 * (a0_0 * a0_0 + h0 * h0);
  m1 *= 1.79284291400159 - 0.85373472095314 * (a0_1 * a0_1 + h1 * h1);
  m2 *= 1.79284291400159 - 0.85373472095314 * (a0_2 * a0_2 + h2 * h2);

  // Compute contributions
  const g0 = a0_0 * x0 + h0 * y0;
  const g1 = a0_1 * x1 + h1 * y1;
  const g2 = a0_2 * x2 + h2 * y2;

  return 130.0 * (m0 * g0 + m1 * g1 + m2 * g2);
}

// ── Fractal Brownian Motion ─────────────────────────────────

/**
 * Fractal Brownian Motion using simplex noise.
 * Matches terrain.html's fbm() with configurable roughness.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} roughness - 0 to 1, controls octave persistence
 * @param {number} [octaves=8]
 * @returns {number}
 */
export function fbm(x, y, roughness, octaves = 8) {
  let value = 0.0;
  let amplitude = 1.0;
  let frequency = 1.0;
  let total = 0.0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * snoise2D(x * frequency, y * frequency);
    total += amplitude;
    amplitude *= (0.35 + roughness * 0.25);
    frequency *= (1.9 + roughness * 0.3);
  }

  return value / total;
}

// ── Displacement Function ───────────────────────────────────

/**
 * Compute vertex displacement for a point, matching terrain.html's
 * getHeight() pattern: base FBM + ridge noise + fine detail.
 *
 * @param {number} x - Local-space X coordinate
 * @param {number} y - Local-space Y coordinate
 * @param {{ heightScale: number, roughness: number, rockiness: number, noiseScale: number, seed?: number }} config
 * @returns {number} Displacement value in world units
 */
export function getDisplacement(x, y, config) {
  const { heightScale, roughness, rockiness, noiseScale, seed = 0 } = config;

  // Apply seed offset and noise scale
  const sx = (x + seed) * noiseScale;
  const sy = (y + seed * 0.7) * noiseScale;

  // Base terrain
  const base = fbm(sx, sy, roughness);

  // Ridge noise for rocky peaks/stalactites
  let ridge = 1.0 - Math.abs(snoise2D(sx * 2.5, sy * 2.5));
  ridge = ridge * ridge;
  const rockMask = smoothstep(-0.1, 0.5, base);
  const detail = ridge * rockMask * rockiness * 0.3;

  // Fine detail
  const fine = snoise2D(sx * 8.0, sy * 8.0) * 0.05 * rockiness * rockMask;

  return (base + detail + fine) * heightScale;
}

/**
 * GLSL-style smoothstep.
 * @param {number} edge0
 * @param {number} edge1
 * @param {number} x
 * @returns {number}
 */
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
