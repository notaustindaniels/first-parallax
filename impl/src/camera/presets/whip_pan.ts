/**
 * OBJ-211: Whip pan camera path presets for depthkit.
 *
 * Defines `whip_pan_right`, `whip_pan_left`, and `whip_pan_reveal` —
 * fast lateral rotation of the camera's lookAt target within a scene,
 * creating dramatic swinging/whipping motion. A whip pan in film is
 * when the camera rotates so fast the frame blurs — in 2.5D, this
 * creates dramatic transition moments that can mask scene composition
 * changes.
 *
 * The whip pan is an overlay on a base movement. The camera performs
 * its base movement (e.g., push forward), and at `whipStartT` the
 * lookAt target rapidly rotates by `whipAngle`, then settles into
 * the new orientation.
 *
 * Without the PhysicsCamera wrapper, the evaluate function produces
 * a clean rotation without overshoot — overshoot only comes from
 * the PhysicsCamera wrapper (OBJ-200).
 *
 * Three-phase motion:
 *   Phase 1 (t < whipStartT): Base movement only, lookAt follows
 *     the base direction.
 *   Phase 2 (whipStartT <= t < whipStartT + whipDuration): Rapid
 *     lookAt rotation by whipAngle in the specified direction.
 *   Phase 3 (t >= whipStartT + whipDuration): Camera settles at the
 *     new orientation and continues base movement.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraFrameState, CameraParams } from '../types.js';
import { resolveCameraParams } from '../types.js';

// ─── WhipPanConfig Interface ────────────────────────────────────────────────

/**
 * Configuration for a whip pan camera path.
 */
export interface WhipPanConfig {
  /** Total rotation in radians. Default: Math.PI/2 (90 degrees) */
  whipAngle: number;
  /** Direction of the whip rotation. Default: 'right' */
  whipDirection: 'left' | 'right' | 'up' | 'down';
  /** When in the path timeline the whip begins (0-1). Default: 0.4 */
  whipStartT: number;
  /** Duration of the whip as fraction of total. Default: 0.15 */
  whipDuration: number;
  /** How long to settle after whip. Default: 0.2 */
  settleTime: number;
  /** What the camera does outside the whip. Default: 'push_forward' */
  baseMovement: 'push_forward' | 'static' | 'lateral_track';
}

// ─── Constants ──────────────────────────────────────────────────────────────

/** Static FOV — no animation. Seed Section 8.2 default. */
const FOV = 50;

/** Default easing for whip pan motion. */
const DEFAULT_EASING = 'ease_in_out' as const;

/** Compatible geometries per OBJ-211 spec. */
const COMPATIBLE_GEOMETRIES: readonly string[] = [
  'tunnel',
  'stage',
  'cylindrical_backdrop',
];

// ─── Base Movement Parameters ───────────────────────────────────────────────

/** Base Z position for push_forward (camera start). */
const BASE_Z = 5;

/** Base Y elevation — above near_fg plane Y ranges to avoid clipping during push. */
const BASE_Y = 4;

/** Total Z displacement for push_forward at speed=1.0 (4 world units — stays clear of inner planes). */
const PUSH_DISPLACEMENT = 4;

/**
 * LookAt distance from camera position along the current gaze direction.
 * The lookAt target is always this far from the camera, regardless
 * of the whip rotation.
 */
const LOOK_AT_DISTANCE = 30;

// ─── Internal Helpers ───────────────────────────────────────────────────────

/**
 * Smooth step (hermite interpolation): 3t^2 - 2t^3
 * Produces acceleration/deceleration for smooth whip rotation.
 */
function smoothstep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Computes the base camera position based on movement type.
 */
function computeBasePosition(
  t: number,
  easedT: number,
  speed: number,
  baseMovement: WhipPanConfig['baseMovement'],
): [number, number, number] {
  switch (baseMovement) {
    case 'push_forward': {
      const z = BASE_Z - PUSH_DISPLACEMENT * speed * easedT;
      return [0, BASE_Y, z];
    }
    case 'static':
      return [0, BASE_Y, BASE_Z];
    case 'lateral_track': {
      const x = -3 * speed + 6 * speed * easedT;
      return [x, BASE_Y, BASE_Z];
    }
  }
}

/**
 * Computes the lookAt target based on camera position and the current
 * whip rotation angle.
 *
 * The lookAt target is computed by projecting LOOK_AT_DISTANCE along
 * the current gaze direction (base forward + whip rotation).
 *
 * For horizontal whip (left/right): rotates around Y axis.
 * The base gaze direction is [0, 0, -1] (forward into scene).
 *
 * At currentAngle = 0 (no rotation):
 *   lookAt = [pos.x, pos.y, pos.z - DISTANCE]  (forward along -Z)
 *
 * For 'right' whip at currentAngle = theta:
 *   lookAt.x = pos.x + sin(theta) * DISTANCE   (moves toward +X = right)
 *   lookAt.z = pos.z - cos(theta) * DISTANCE
 *
 * For 'left' whip at currentAngle = theta:
 *   lookAt.x = pos.x - sin(theta) * DISTANCE   (moves toward -X = left)
 *   lookAt.z = pos.z - cos(theta) * DISTANCE
 */
function computeLookAt(
  position: [number, number, number],
  currentAngle: number,
  whipDirection: WhipPanConfig['whipDirection'],
): [number, number, number] {
  // Direction sign: +1 for right (+X direction), -1 for left (-X direction)
  const dirSign = (whipDirection === 'right' || whipDirection === 'up') ? 1 : -1;

  const offsetX = dirSign * Math.sin(currentAngle) * LOOK_AT_DISTANCE;
  const offsetZ = -Math.cos(currentAngle) * LOOK_AT_DISTANCE;

  return [
    position[0] + offsetX,
    position[1],
    position[2] + offsetZ,
  ];
}

/**
 * Computes the whip rotation progress at normalized time t.
 * Returns a value from 0 (no rotation) to 1 (full whipAngle rotation).
 *
 * Three phases:
 * - Phase 1 (t < whipStartT): rotation = 0
 * - Phase 2 (whipStartT <= t < whipStartT + whipDuration):
 *     rotation progresses from 0 to 1 using smoothstep easing
 * - Phase 3 (t >= whipStartT + whipDuration): rotation = 1 (settled)
 */
function computeWhipProgress(t: number, config: WhipPanConfig): number {
  if (t < config.whipStartT) {
    return 0;
  }

  const whipEnd = config.whipStartT + config.whipDuration;

  if (t >= whipEnd) {
    return 1;
  }

  // During whip window: smoothstep from 0 to 1
  const localT = (t - config.whipStartT) / config.whipDuration;
  return smoothstep(localT);
}

// ─── Factory Function ───────────────────────────────────────────────────────

/**
 * Creates a whip pan camera path preset with the given configuration.
 *
 * This is the primary mechanism for creating custom whip pan variants
 * with different angles, directions, timing, and base movements.
 *
 * @param config - Whip pan configuration.
 * @param name - Preset name.
 * @param description - Human-readable description.
 * @returns A CameraPathPreset implementing the whip pan.
 */
export function createWhipPanPreset(
  config: WhipPanConfig,
  name: string,
  description: string,
): CameraPathPreset {
  const cfg = { ...config };

  /**
   * Internal evaluate: computes camera state at normalized time t.
   */
  function evaluate(t: number, params?: CameraParams): CameraFrameState {
    const resolved = resolveCameraParams(params, DEFAULT_EASING);

    // Clamp t to [0, 1]
    const clampedT = Math.max(0, Math.min(1, t));

    // Apply easing to base movement
    const easedT = resolved.easing(clampedT);

    // Compute base position
    const position = computeBasePosition(clampedT, easedT, resolved.speed, cfg.baseMovement);

    // Compute whip rotation progress (0 to 1, using smoothstep)
    const whipProgress = computeWhipProgress(clampedT, cfg);

    // Current rotation angle
    const currentAngle = cfg.whipAngle * whipProgress;

    // Compute lookAt based on position and current rotation
    const lookAt = computeLookAt(position, currentAngle, cfg.whipDirection);

    return {
      position: [position[0], position[1], position[2]],
      lookAt: [lookAt[0], lookAt[1], lookAt[2]],
      fov: FOV,
    };
  }

  // Compute default start and end states
  const defaultStartState = evaluate(0);
  const defaultEndState = evaluate(1);

  // Compute oversize requirements based on whip angle
  // A whip pan causes the camera to sweep laterally, requiring wider planes
  // For angles > PI/2, the max lateral displacement is at PI/2 (sin=1)
  // For angles <= PI/2, the max lateral displacement is at the whip angle
  const maxSinAngle = cfg.whipAngle >= Math.PI / 2 ? 1 : Math.sin(cfg.whipAngle);
  const lateralSweep = maxSinAngle * LOOK_AT_DISTANCE;
  const zDisplacement = cfg.baseMovement === 'push_forward' ? PUSH_DISPLACEMENT : 0;
  const xDisplacement = cfg.baseMovement === 'lateral_track' ? 6 : lateralSweep;

  // Larger whip angles need more oversize factor
  const oversizeFactor = 1.0 + (cfg.whipAngle / Math.PI) * 2.0;

  const oversizeRequirements = {
    maxDisplacementX: Math.max(lateralSweep, xDisplacement),
    maxDisplacementY: 0,
    maxDisplacementZ: zDisplacement,
    fovRange: [FOV, FOV] as readonly [number, number],
    recommendedOversizeFactor: Math.max(2.0, oversizeFactor),
  };

  // Build tags
  const tags: string[] = ['whip', 'pan', 'fast', 'cinematic'];
  if (cfg.whipDirection === 'right') tags.push('right');
  if (cfg.whipDirection === 'left') tags.push('left');
  if (cfg.whipAngle >= Math.PI - 0.01) tags.push('reveal');

  return {
    name,
    description,
    evaluate,
    defaultStartState,
    defaultEndState,
    defaultEasing: DEFAULT_EASING,
    compatibleGeometries: COMPATIBLE_GEOMETRIES,
    oversizeRequirements,
    tags,
  };
}

// ─── Preset Instances ───────────────────────────────────────────────────────

/**
 * whip_pan_right — 90-degree whip right at t=0.4, on a slow push forward base.
 *
 * The camera pushes forward along Z (like slow_push_forward), then at t=0.4
 * the lookAt target rapidly rotates 90 degrees to the right. The camera
 * settles at the new orientation and continues forward motion.
 *
 * With the PhysicsCamera (drone_whip profile), the camera body overshoots
 * past the 90-degree target and oscillates back, creating dramatic whip
 * motion. Without physics, the rotation is clean and smooth.
 */
export const whipPanRight: CameraPathPreset = createWhipPanPreset(
  {
    whipAngle: Math.PI / 2,
    whipDirection: 'right',
    whipStartT: 0.4,
    whipDuration: 0.15,
    settleTime: 0.2,
    baseMovement: 'push_forward',
  },
  'whip_pan_right',
  'Fast 90-degree whip right on a push-forward base. Creates dramatic lateral sweep at t=0.4. With physics camera, produces overshoot and organic settling.',
);

/**
 * whip_pan_left — Mirror of whip_pan_right. 90-degree whip left at t=0.4.
 *
 * Identical to whip_pan_right but the lookAt target rotates 90 degrees
 * to the left instead. The base forward push is the same.
 */
export const whipPanLeft: CameraPathPreset = createWhipPanPreset(
  {
    whipAngle: Math.PI / 2,
    whipDirection: 'left',
    whipStartT: 0.4,
    whipDuration: 0.15,
    settleTime: 0.2,
    baseMovement: 'push_forward',
  },
  'whip_pan_left',
  'Fast 90-degree whip left on a push-forward base. Mirror of whip_pan_right. Creates dramatic lateral sweep at t=0.4.',
);

/**
 * whip_pan_reveal — 180-degree whip (half turn) on a static base.
 *
 * The camera stays in place (static base) and performs a 180-degree
 * rotation of the lookAt target, revealing what was behind.
 * Ideal for dramatic reveal moments or transition points.
 */
export const whipPanReveal: CameraPathPreset = createWhipPanPreset(
  {
    whipAngle: Math.PI,
    whipDirection: 'right',
    whipStartT: 0.4,
    whipDuration: 0.15,
    settleTime: 0.2,
    baseMovement: 'static',
  },
  'whip_pan_reveal',
  'Fast 180-degree whip reveal on a static base. Camera stays in place and reverses gaze direction, revealing what was behind. Masks scene composition changes.',
);
