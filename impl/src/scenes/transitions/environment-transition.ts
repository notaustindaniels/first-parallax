/**
 * Cross-environment scene transitions for depthkit (OBJ-214).
 *
 * Implements smooth visual transitions between fundamentally different environments
 * (above-ground ↔ underground, outdoor ↔ indoor, surface ↔ underwater).
 * Uses the vertical shaft geometry (OBJ-208) and vertical camera paths (OBJ-210)
 * for physical transitions, plus atmospheric property blending for environment changes.
 *
 * Three transition types:
 * - `descent`: Above-ground scene transitions to underground via shaft geometry.
 *   Fog color interpolates from sky-blue to cave-dark over transition duration.
 *   The shaft geometry's textured plane surfaces are visible during the descent.
 * - `ascent`: Reverse of descent. Camera rises through shaft from underground to surface.
 * - `environment_morph`: Gradual atmospheric shift without a physical shaft.
 *   Fog, lighting color, and plane opacity animate over a configurable duration.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 * Pure math/data, no Three.js or platform dependencies.
 *
 * @module
 */

/**
 * Configuration for a cross-environment scene transition.
 *
 * Defines the transition type, duration, atmospheric start/end states,
 * and optional shaft geometry and camera path references for physical transitions.
 */
export interface EnvironmentTransitionConfig {
  /** The type of environment transition. */
  type: 'descent' | 'ascent' | 'environment_morph';

  /** Duration of the transition in seconds. Must be > 0. */
  duration: number;

  /** Fog configuration at the start of the transition (t=0). */
  fogFrom: { color: string; near: number; far: number };

  /** Fog configuration at the end of the transition (t=1). */
  fogTo: { color: string; near: number; far: number };

  /** Shaft geometry name for descent/ascent transitions (e.g., 'vertical_shaft'). */
  shaftGeometry?: string;

  /** Camera path to use during the transition (e.g., 'vertical_descent', 'spiral_descent'). */
  cameraPath?: string;

  /** Ambient light hex color at the start of the transition. */
  ambientLightFrom?: string;

  /** Ambient light hex color at the end of the transition. */
  ambientLightTo?: string;
}

/**
 * Result of evaluating an environment transition at a given normalized time.
 * Contains interpolated fog, lighting, and opacity values for that instant.
 */
export interface EnvironmentTransitionState {
  /** Interpolated fog color as a 6-digit hex string (#RRGGBB). */
  fogColor: string;

  /** Interpolated fog near distance. */
  fogNear: number;

  /** Interpolated fog far distance. */
  fogFar: number;

  /** Interpolated ambient light color as a 6-digit hex string (#RRGGBB). */
  ambientLight: string;

  /** Opacity of the outgoing (previous) scene. Range [0, 1]. */
  outgoingSceneOpacity: number;

  /** Opacity of the incoming (next) scene. Range [0, 1]. */
  incomingSceneOpacity: number;
}

// ─── Hex Color Utilities ─────────────────────────────────────────

/** Regex for validating 6-digit hex color strings. */
const HEX6_PATTERN = /^#[0-9a-fA-F]{6}$/;

/** Regex for validating 3-digit shorthand hex color strings. */
const HEX3_PATTERN = /^#[0-9a-fA-F]{3}$/;

/**
 * Parses a hex color string into RGB components.
 * Accepts 6-digit (#RRGGBB) format. Rejects 3-digit shorthand.
 * @returns [r, g, b] each in [0, 255]
 * @throws Error if the color is not a valid 6-digit hex string.
 */
function parseHex(hex: string): [number, number, number] {
  if (HEX3_PATTERN.test(hex)) {
    throw new Error(
      `Invalid fog color '${hex}': 3-digit shorthand hex is not supported. Use 6-digit format (e.g., '#AABBCC' instead of '#ABC').`
    );
  }
  if (!HEX6_PATTERN.test(hex)) {
    throw new Error(
      `Invalid fog color '${hex}': expected a 6-digit hex string matching #RRGGBB (e.g., '#87CEEB').`
    );
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

/**
 * Converts RGB components [0,255] to a lowercase 6-digit hex string.
 */
function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const rr = clamp(r).toString(16).padStart(2, '0');
  const gg = clamp(g).toString(16).padStart(2, '0');
  const bb = clamp(b).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`;
}

/**
 * Linearly interpolates between two hex colors at parameter t in [0,1].
 * Returns a 6-digit lowercase hex string.
 */
function lerpColor(fromHex: string, toHex_: string, t: number): string {
  const [r1, g1, b1] = parseHex(fromHex);
  const [r2, g2, b2] = parseHex(toHex_);
  const r = r1 + (r2 - r1) * t;
  const g = g1 + (g2 - g1) * t;
  const b = b1 + (b2 - b1) * t;
  return toHex(r, g, b);
}

// ─── Easing ──────────────────────────────────────────────────────

/**
 * Smooth ease-in-out (quadratic) for atmospheric transitions.
 * Boundary-exact: f(0)===0, f(1)===1. Monotonically non-decreasing on [0,1].
 */
function smoothEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < 0.5) {
    return 2 * t * t;
  }
  const v = -2 * t + 2;
  return 1 - (v * v) / 2;
}

// ─── Validation Helpers ──────────────────────────────────────────

const VALID_TYPES: readonly string[] = ['descent', 'ascent', 'environment_morph'];

/**
 * Validates the EnvironmentTransitionConfig. Throws with descriptive errors.
 */
function validateConfig(config: EnvironmentTransitionConfig): void {
  // Validate type
  if (!VALID_TYPES.includes(config.type)) {
    throw new Error(
      `Invalid environment transition type '${config.type}'. Valid types: ${VALID_TYPES.join(', ')}`
    );
  }

  // Validate duration
  if (typeof config.duration !== 'number' || !isFinite(config.duration) || config.duration <= 0) {
    throw new Error(
      `Environment transition duration must be a positive number, got ${config.duration}. ` +
      `Unlike 'cut' transitions, environment transitions always require duration > 0.`
    );
  }

  // Validate fog colors
  parseHex(config.fogFrom.color); // throws if invalid
  parseHex(config.fogTo.color);   // throws if invalid

  // Validate ambient light colors if provided
  if (config.ambientLightFrom !== undefined) {
    parseHex(config.ambientLightFrom);
  }
  if (config.ambientLightTo !== undefined) {
    parseHex(config.ambientLightTo);
  }
}

// ─── EnvironmentTransition Class ─────────────────────────────────

/**
 * Implements cross-environment scene transitions with smooth atmospheric blending.
 *
 * Evaluates interpolated fog, ambient lighting, and scene opacity at any
 * normalized time t ∈ [0, 1]. Pure function — same t always produces same result.
 * Works with the virtualized clock model (C-03 deterministic rendering).
 *
 * Usage:
 * ```typescript
 * const transition = new EnvironmentTransition({
 *   type: 'descent',
 *   duration: 4,
 *   fogFrom: { color: '#87CEEB', near: 20, far: 60 },
 *   fogTo: { color: '#0a0a0f', near: 3, far: 20 },
 *   shaftGeometry: 'vertical_shaft',
 *   cameraPath: 'spiral_descent',
 *   ambientLightFrom: '#FFFFFF',
 *   ambientLightTo: '#1a1a2e',
 * });
 *
 * // At any frame during the transition:
 * const state = transition.evaluate(0.5); // midpoint
 * // state.fogColor, state.fogNear, state.fogFar,
 * // state.ambientLight, state.outgoingSceneOpacity, state.incomingSceneOpacity
 * ```
 */
export class EnvironmentTransition {
  /** The transition configuration (immutable after construction). */
  readonly config: Readonly<EnvironmentTransitionConfig>;

  /** The transition type. */
  readonly type: EnvironmentTransitionConfig['type'];

  /** Duration of the transition in seconds. */
  readonly duration: number;

  /** Shaft geometry name, if applicable. */
  readonly shaftGeometry: string | undefined;

  /** Camera path name, if applicable. */
  readonly cameraPath: string | undefined;

  // Pre-parsed fog color components for fast interpolation
  private readonly _fogFromRGB: [number, number, number];
  private readonly _fogToRGB: [number, number, number];
  private readonly _ambientFromRGB: [number, number, number];
  private readonly _ambientToRGB: [number, number, number];
  private readonly _ambientFromHex: string;
  private readonly _ambientToHex: string;

  /**
   * Constructs a new EnvironmentTransition.
   *
   * @param config - The transition configuration.
   * @throws Error if the configuration is invalid (bad type, non-positive duration,
   *   invalid hex colors).
   */
  constructor(config: EnvironmentTransitionConfig) {
    validateConfig(config);

    // Deep copy the config to prevent external mutation
    this.config = Object.freeze({
      type: config.type,
      duration: config.duration,
      fogFrom: Object.freeze({ ...config.fogFrom }),
      fogTo: Object.freeze({ ...config.fogTo }),
      shaftGeometry: config.shaftGeometry,
      cameraPath: config.cameraPath,
      ambientLightFrom: config.ambientLightFrom,
      ambientLightTo: config.ambientLightTo,
    });

    this.type = config.type;
    this.duration = config.duration;
    this.shaftGeometry = config.shaftGeometry;
    this.cameraPath = config.cameraPath;

    // Pre-parse fog colors
    this._fogFromRGB = parseHex(config.fogFrom.color);
    this._fogToRGB = parseHex(config.fogTo.color);

    // Resolve ambient light: if only one is provided, use it for both (constant).
    // If neither is provided, default to fog colors (atmospheric tracking).
    const resolvedAmbientFrom = config.ambientLightFrom ?? config.ambientLightTo ?? config.fogFrom.color;
    const resolvedAmbientTo = config.ambientLightTo ?? config.ambientLightFrom ?? config.fogTo.color;
    this._ambientFromHex = resolvedAmbientFrom;
    this._ambientToHex = resolvedAmbientTo;
    this._ambientFromRGB = parseHex(resolvedAmbientFrom);
    this._ambientToRGB = parseHex(resolvedAmbientTo);
  }

  /**
   * Evaluates the transition state at normalized time t.
   *
   * @param t - Normalized time in [0, 1]. 0 = start of transition, 1 = end.
   *   Values outside [0, 1] are clamped. NaN and Infinity are clamped to boundaries.
   * @returns The interpolated atmospheric state at time t.
   */
  evaluate(t: number): EnvironmentTransitionState {
    // Clamp t to [0, 1], handling NaN and Infinity
    let clamped: number;
    if (!isFinite(t) || isNaN(t)) {
      // NaN → 0, +Infinity → 1, -Infinity → 0
      clamped = isNaN(t) ? 0 : (t > 0 ? 1 : 0);
    } else {
      clamped = Math.max(0, Math.min(1, t));
    }

    // Apply smooth easing for organic atmospheric transition
    const eased = smoothEase(clamped);

    // Interpolate fog near/far linearly on eased t
    const fogNear = this.config.fogFrom.near + (this.config.fogTo.near - this.config.fogFrom.near) * eased;
    const fogFar = this.config.fogFrom.far + (this.config.fogTo.far - this.config.fogFrom.far) * eased;

    // Interpolate fog color in RGB space
    const fogR = this._fogFromRGB[0] + (this._fogToRGB[0] - this._fogFromRGB[0]) * eased;
    const fogG = this._fogFromRGB[1] + (this._fogToRGB[1] - this._fogFromRGB[1]) * eased;
    const fogB = this._fogFromRGB[2] + (this._fogToRGB[2] - this._fogFromRGB[2]) * eased;
    const fogColor = toHex(fogR, fogG, fogB);

    // Interpolate ambient light color in RGB space
    const ambR = this._ambientFromRGB[0] + (this._ambientToRGB[0] - this._ambientFromRGB[0]) * eased;
    const ambG = this._ambientFromRGB[1] + (this._ambientToRGB[1] - this._ambientFromRGB[1]) * eased;
    const ambB = this._ambientFromRGB[2] + (this._ambientToRGB[2] - this._ambientFromRGB[2]) * eased;
    const ambientLight = toHex(ambR, ambG, ambB);

    // Scene opacity crossfade: outgoing fades out, incoming fades in.
    // Use the same eased t for complementary crossfade.
    // outgoing + incoming = 1.0 at all points.
    const outgoingSceneOpacity = 1 - eased;
    const incomingSceneOpacity = eased;

    return {
      fogColor,
      fogNear,
      fogFar,
      ambientLight,
      outgoingSceneOpacity,
      incomingSceneOpacity,
    };
  }
}
