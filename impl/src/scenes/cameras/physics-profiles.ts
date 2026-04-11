/**
 * OBJ-202: Physics Camera Profiles (Named Presets)
 *
 * Named physics camera profiles that make the physics system blind-authorable.
 * An LLM selects a profile name (e.g., `fpv_aggressive`) instead of tuning
 * mass, stiffness, damping, and drag manually. Each profile is a validated
 * PhysicsCameraConfig preset.
 *
 * Pure configuration module — no Three.js runtime dependency. Uses "plane"
 * terminology per seed vocabulary.
 */

import type { PhysicsCameraConfig } from './physics-camera.js';

/**
 * Union type of all valid physics camera profile names.
 */
export type PhysicsProfileName =
  | 'fpv_aggressive'
  | 'fpv_cinematic'
  | 'fpv_gentle'
  | 'drone_whip'
  | 'crane_heavy';

/**
 * Internal profile definition — stores the spec values before mapping
 * to PhysicsCameraConfig field names.
 */
interface ProfileDef {
  mass: number;
  stiffness: number;
  mode: 'critical' | 'underdamped' | 'overdamped';
  drag: number;
  lookAtSmoothing: number;
  maxSpeed: number;
  attractorLeadTime: number;
  description: string;
}

/** All profile definitions with exact spec values. */
const PROFILE_DEFS: Record<PhysicsProfileName, ProfileDef> = Object.freeze({
  /**
   * Fast, reactive FPV drone. Low mass, high stiffness, under-damped spring.
   * Whips around corners hard, settles quickly. For action/chase sequences.
   */
  fpv_aggressive: Object.freeze({
    mass: 0.5,
    stiffness: 250,
    mode: 'underdamped' as const,
    drag: 0.08,
    lookAtSmoothing: 0.04,
    maxSpeed: 80,
    attractorLeadTime: 0.08,
    description: 'Fast, reactive FPV drone for action/chase sequences',
  }),
  /**
   * Smooth cinematic FPV. Medium mass, critically-damped. Follows path
   * faithfully with organic momentum but no oscillation. The default for most scenes.
   */
  fpv_cinematic: Object.freeze({
    mass: 1.0,
    stiffness: 180,
    mode: 'critical' as const,
    drag: 0.15,
    lookAtSmoothing: 0.07,
    maxSpeed: 50,
    attractorLeadTime: 0.05,
    description: 'Smooth cinematic FPV, critically-damped, default for most scenes',
  }),
  /**
   * Slow, heavy, dreamlike. High mass, over-damped. Drifts through scenes
   * like a heavy aerial platform. For atmospheric/ambient sequences.
   */
  fpv_gentle: Object.freeze({
    mass: 3.0,
    stiffness: 100,
    mode: 'overdamped' as const,
    drag: 0.25,
    lookAtSmoothing: 0.12,
    maxSpeed: 20,
    attractorLeadTime: 0.03,
    description: 'Slow, heavy, dreamlike drift for atmospheric/ambient sequences',
  }),
  /**
   * Extremely low damping ratio for dramatic whip-around-corners effect.
   * Camera swings wide, overshoots dramatically, then corrects.
   * Use sparingly for punctuation moments.
   */
  drone_whip: Object.freeze({
    mass: 0.8,
    stiffness: 300,
    mode: 'underdamped' as const,
    drag: 0.03,
    lookAtSmoothing: 0.03,
    maxSpeed: 100,
    attractorLeadTime: 0.10,
    description: 'Dramatic whip-around-corners effect for punctuation moments',
  }),
  /**
   * Like a heavy studio crane. Very smooth, very slow to change direction.
   * No oscillation. For majestic establishing shots.
   */
  crane_heavy: Object.freeze({
    mass: 5.0,
    stiffness: 60,
    mode: 'overdamped' as const,
    drag: 0.30,
    lookAtSmoothing: 0.15,
    maxSpeed: 15,
    attractorLeadTime: 0.02,
    description: 'Heavy studio crane for majestic establishing shots',
  }),
});

/**
 * All physics camera profiles, keyed by profile name.
 * Each value is a PhysicsCameraConfig-compatible object ready to pass
 * to `new PhysicsCamera(config)`.
 *
 * The profiles map the spec's `mode` field to PhysicsCameraConfig's `springMode` field
 * and include `stiffness` for spring dynamics integration. The `attractorStrength`
 * field is not used when springMode is active, but is included at its default (300)
 * for backward compatibility.
 */
export const PHYSICS_PROFILES: Record<PhysicsProfileName, PhysicsCameraConfig> = Object.freeze({
  fpv_aggressive: Object.freeze(defToConfig(PROFILE_DEFS.fpv_aggressive)),
  fpv_cinematic: Object.freeze(defToConfig(PROFILE_DEFS.fpv_cinematic)),
  fpv_gentle: Object.freeze(defToConfig(PROFILE_DEFS.fpv_gentle)),
  drone_whip: Object.freeze(defToConfig(PROFILE_DEFS.drone_whip)),
  crane_heavy: Object.freeze(defToConfig(PROFILE_DEFS.crane_heavy)),
});

/** Convert internal profile definition to PhysicsCameraConfig */
function defToConfig(def: ProfileDef): PhysicsCameraConfig {
  return {
    mass: def.mass,
    attractorStrength: 300, // default, not used with spring mode
    drag: def.drag,
    lookAtSmoothing: def.lookAtSmoothing,
    maxSpeed: def.maxSpeed,
    attractorLeadTime: def.attractorLeadTime,
    springMode: def.mode,
    stiffness: def.stiffness,
  };
}

const VALID_NAMES: ReadonlySet<string> = new Set<string>(Object.keys(PROFILE_DEFS));

/**
 * Get a physics camera profile configuration by name.
 * Returns a fresh copy each time to prevent mutation of the canonical profiles.
 *
 * @param name - Profile name to look up
 * @returns A PhysicsCameraConfig object ready for `new PhysicsCamera(config)`
 * @throws Error if the name is not a valid profile name
 */
export function getPhysicsProfile(name: PhysicsProfileName): PhysicsCameraConfig {
  if (!isPhysicsProfileName(name)) {
    const validNames = listPhysicsProfiles().join(', ');
    throw new Error(
      `Invalid physics profile name '${String(name)}'. Valid profiles: ${validNames}`,
    );
  }
  // Return a fresh copy to prevent external mutation
  return { ...PHYSICS_PROFILES[name] };
}

/**
 * Type guard: checks whether a value is a valid physics profile name.
 *
 * @param name - Value to check
 * @returns true if the name is one of the 5 valid profile names
 */
export function isPhysicsProfileName(name: unknown): name is PhysicsProfileName {
  if (typeof name !== 'string') return false;
  return VALID_NAMES.has(name);
}

/**
 * List all available physics camera profile names.
 *
 * @returns Array of all 5 profile names
 */
export function listPhysicsProfiles(): PhysicsProfileName[] {
  return Object.keys(PROFILE_DEFS) as PhysicsProfileName[];
}
