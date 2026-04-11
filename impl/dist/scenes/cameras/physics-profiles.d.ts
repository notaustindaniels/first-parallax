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
export type PhysicsProfileName = 'fpv_aggressive' | 'fpv_cinematic' | 'fpv_gentle' | 'drone_whip' | 'crane_heavy';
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
export declare const PHYSICS_PROFILES: Record<PhysicsProfileName, PhysicsCameraConfig>;
/**
 * Get a physics camera profile configuration by name.
 * Returns a fresh copy each time to prevent mutation of the canonical profiles.
 *
 * @param name - Profile name to look up
 * @returns A PhysicsCameraConfig object ready for `new PhysicsCamera(config)`
 * @throws Error if the name is not a valid profile name
 */
export declare function getPhysicsProfile(name: PhysicsProfileName): PhysicsCameraConfig;
/**
 * Type guard: checks whether a value is a valid physics profile name.
 *
 * @param name - Value to check
 * @returns true if the name is one of the 5 valid profile names
 */
export declare function isPhysicsProfileName(name: unknown): name is PhysicsProfileName;
/**
 * List all available physics camera profile names.
 *
 * @returns Array of all 5 profile names
 */
export declare function listPhysicsProfiles(): PhysicsProfileName[];
//# sourceMappingURL=physics-profiles.d.ts.map