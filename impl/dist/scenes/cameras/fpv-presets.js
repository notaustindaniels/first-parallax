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
/**
 * All FPV drone camera path presets, keyed by preset name.
 * Frozen to prevent mutation of canonical preset definitions.
 */
export const FPV_PRESETS = Object.freeze({
    /**
     * Fast, aggressive push through tunnel with whipping at curves.
     * Accelerates hard on straight sections, overshoots at end wall.
     */
    fpv_tunnel_chase: Object.freeze({
        name: 'fpv_tunnel_chase',
        basePath: 'tunnel_push_forward',
        physicsProfile: 'fpv_aggressive',
        overrides: Object.freeze({ attractorLeadTime: 0.10 }),
        compatibleGeometries: Object.freeze(['tunnel']),
        description: 'Fast, aggressive push through the tunnel with dramatic whipping at curves. Camera accelerates hard on straight sections and overshoots at the end wall.',
    }),
    /**
     * Sweeping cinematic orbit around subject on stage.
     * Camera swings with momentum, settling into a smooth arc.
     */
    fpv_stage_orbit: Object.freeze({
        name: 'fpv_stage_orbit',
        basePath: 'orbit',
        physicsProfile: 'fpv_cinematic',
        overrides: Object.freeze({ lookAtSmoothing: 0.05 }),
        compatibleGeometries: Object.freeze(['stage', 'cylindrical_backdrop']),
        description: 'Sweeping cinematic orbit around the subject on stage. Camera swings with momentum, settling into a smooth arc.',
    }),
    /**
     * Weaving between canyon walls like a drone threading through a gap.
     * Lateral sine wave combined with drone_whip physics creates natural S-curves.
     */
    fpv_canyon_threading: Object.freeze({
        name: 'fpv_canyon_threading',
        basePath: 'slow_push_forward',
        physicsProfile: 'drone_whip',
        overrides: Object.freeze({ mass: 0.6, maxSpeed: 60 }),
        compatibleGeometries: Object.freeze(['canyon']),
        lateralOverlay: Object.freeze({ amplitude: 2.0, frequency: 2.0, axis: 'x' }),
        description: 'Camera weaves between canyon walls like a drone threading through a gap. The lateral sine wave combined with drone_whip physics creates natural S-curves.',
    }),
    /**
     * Slow, heavy drift through the cavern for atmospheric exploration.
     * Camera bobs slightly, as if the drone is struggling in confined space.
     */
    fpv_cavern_explore: Object.freeze({
        name: 'fpv_cavern_explore',
        basePath: 'slow_push_forward',
        physicsProfile: 'fpv_gentle',
        overrides: Object.freeze({ mass: 2.0, lookAtSmoothing: 0.10 }),
        compatibleGeometries: Object.freeze(['cavern']),
        description: 'Slow, heavy drift through the cavern for atmospheric exploration. Camera bobs slightly, as if struggling in confined space. Momentum carries it gently.',
    }),
    /**
     * Controlled spiral descent with cinematic smoothness through vertical shaft.
     * Camera settles into the spiral rhythm with controlled descent speed.
     */
    fpv_shaft_spiral: Object.freeze({
        name: 'fpv_shaft_spiral',
        basePath: 'spiral_descent',
        physicsProfile: 'fpv_cinematic',
        overrides: Object.freeze({ drag: 0.20 }),
        compatibleGeometries: Object.freeze(['vertical_shaft']),
        description: 'Controlled spiral descent through a vertical shaft with cinematic smoothness. Camera settles into the helical rhythm with controlled descent speed.',
    }),
});
/**
 * Get an FPV preset by name. Returns a deep copy to prevent mutation of
 * the canonical preset definitions.
 *
 * @param name - FPV preset name to look up
 * @returns A fresh copy of the FPVPreset object
 * @throws Error if the name is not a valid FPV preset name, with a message
 *         listing all valid preset names
 */
export function getFPVPreset(name) {
    const preset = FPV_PRESETS[name];
    if (!preset) {
        const validNames = listFPVPresets().join(', ');
        throw new Error(`Invalid FPV preset name '${name}'. Valid presets: ${validNames}`);
    }
    // Return a deep copy to prevent mutation of canonical presets
    return {
        name: preset.name,
        basePath: preset.basePath,
        physicsProfile: preset.physicsProfile,
        overrides: { ...preset.overrides },
        compatibleGeometries: [...preset.compatibleGeometries],
        ...(preset.lateralOverlay
            ? { lateralOverlay: { ...preset.lateralOverlay } }
            : {}),
        description: preset.description,
    };
}
/**
 * List all available FPV preset names.
 *
 * @returns Array of all FPV preset name strings
 */
export function listFPVPresets() {
    return Object.keys(FPV_PRESETS);
}
/**
 * Get all FPV presets compatible with a given scene geometry.
 * Returns full FPVPreset objects (deep copies), not just names.
 *
 * @param geometry - Scene geometry name to filter by (e.g., 'tunnel', 'stage')
 * @returns Array of FPVPreset objects compatible with the given geometry.
 *          Returns an empty array if no presets match.
 */
export function getPresetsForGeometry(geometry) {
    const results = [];
    for (const key of Object.keys(FPV_PRESETS)) {
        const preset = FPV_PRESETS[key];
        if (preset.compatibleGeometries.includes(geometry)) {
            results.push(getFPVPreset(key));
        }
    }
    return results;
}
//# sourceMappingURL=fpv-presets.js.map