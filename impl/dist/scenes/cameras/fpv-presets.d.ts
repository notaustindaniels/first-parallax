/**
 * OBJ-217: FPV Drone Camera Path Presets Per Geometry
 *
 * Defines geometry-specific FPV drone camera path presets that combine existing
 * camera paths with physics profiles tuned for each geometry's spatial
 * characteristics. Each preset is a named combination of path + physics profile
 * + geometry-specific parameter overrides.
 *
 * These are the named presets that make FPV cameras blind-authorable. An LLM
 * selects 'fpv_tunnel_chase' and gets a dramatic physics-driven flythrough
 * without specifying any parameters.
 *
 * Pure configuration module — no Three.js runtime dependency. Uses "plane"
 * terminology per seed vocabulary.
 */
import type { PhysicsCameraConfig } from './physics-camera.js';
/**
 * An FPV drone camera path preset. Combines a base camera path with a physics
 * profile and geometry-specific parameter overrides to create a distinct
 * camera motion character for a specific scene geometry.
 */
export interface FPVPreset {
    /** Unique preset name (matches key in FPV_PRESETS). */
    name: string;
    /** Name of the base camera path preset this FPV preset wraps. */
    basePath: string;
    /** Name of the physics profile from OBJ-202 to use as the base config. */
    physicsProfile: string;
    /** Geometry-specific overrides to merge on top of the base physics profile. */
    overrides: Partial<PhysicsCameraConfig>;
    /** Scene geometry names this preset is compatible with. */
    compatibleGeometries: string[];
    /** Optional lateral sine wave overlay for weaving/S-curve motion. */
    lateralOverlay?: {
        amplitude: number;
        frequency: number;
        axis: 'x' | 'y';
    };
    /** Human-readable description of the preset's camera motion character. */
    description: string;
}
/**
 * All FPV drone camera path presets, keyed by preset name.
 * Frozen to prevent mutation of canonical preset definitions.
 */
export declare const FPV_PRESETS: Readonly<Record<string, FPVPreset>>;
/**
 * Get an FPV preset by name. Returns a deep copy to prevent mutation of
 * the canonical preset definitions.
 *
 * @param name - FPV preset name to look up
 * @returns A fresh copy of the FPVPreset object
 * @throws Error if the name is not a valid FPV preset name, with a message
 *         listing all valid preset names
 */
export declare function getFPVPreset(name: string): FPVPreset;
/**
 * List all available FPV preset names.
 *
 * @returns Array of all FPV preset name strings
 */
export declare function listFPVPresets(): string[];
/**
 * Get all FPV presets compatible with a given scene geometry.
 * Returns full FPVPreset objects (deep copies), not just names.
 *
 * @param geometry - Scene geometry name to filter by (e.g., 'tunnel', 'stage')
 * @returns Array of FPVPreset objects compatible with the given geometry.
 *          Returns an empty array if no presets match.
 */
export declare function getPresetsForGeometry(geometry: string): FPVPreset[];
//# sourceMappingURL=fpv-presets.d.ts.map