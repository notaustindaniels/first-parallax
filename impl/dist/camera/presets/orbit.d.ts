/**
 * OBJ-209: Orbit camera path preset for depthkit.
 *
 * Camera circles around a focal point at configurable radius, elevation,
 * speed, and arc angle. Supports partial orbits (90°, 180°, 270°) and
 * full 360°. Essential for dramatic reveal shots and for long takes
 * inside the cylindrical backdrop.
 *
 * Position at normalized time t:
 *   angle = startAngle + (endAngle - startAngle) × speed × easedT × directionSign
 *   x = centerPoint.x + radius × cos(angle)
 *   z = centerPoint.z + radius × sin(angle)
 *   y = elevation
 *
 * LookAt always points at centerPoint + lookAtOffset when lookAtCenter is true.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * Configuration for an orbit camera path.
 * All fields have defaults; the default config produces a full 360° CCW orbit
 * at radius 8 around center [0, 0, -10] at elevation 0.
 */
export interface OrbitPathConfig {
    /** Orbit center point in world space. Default: [0, 0, -10] */
    centerPoint: [number, number, number];
    /** Orbit radius in world units. Default: 8 */
    radius: number;
    /** Camera Y position (constant throughout orbit). Default: 0 */
    elevation: number;
    /** Start angle in radians. Default: 0 */
    startAngle: number;
    /** End angle in radians. Default: 2π (full orbit) */
    endAngle: number;
    /** Orbit direction: 'cw' (clockwise from above) or 'ccw' (counter-clockwise). Default: 'ccw' */
    direction: 'cw' | 'ccw';
    /** Whether lookAt always points at centerPoint (+ offset). Default: true */
    lookAtCenter: boolean;
    /** Offset from center for lookAt target. Default: [0, 0, 0] */
    lookAtOffset: [number, number, number];
}
/** Default orbit configuration values per OBJ-209 spec.
 *  Wide orbit at radius 15 around origin — clears all inner planes
 *  (subject, near_fg, midground 1-4) with comfortable visual margin.
 *  Verified by sweep-test validator (validateCameraPathClearance). */
export declare const DEFAULT_ORBIT_CONFIG: Readonly<OrbitPathConfig>;
/**
 * Creates an orbit camera path preset with the given configuration.
 *
 * This is the primary mechanism for creating custom orbit variants:
 * partial orbits (90°, 180°), different radii, elevations, center points,
 * clockwise vs counter-clockwise, and lookAt offsets.
 *
 * @param config - Partial orbit configuration. Unspecified fields use defaults.
 * @param name - Optional preset name override. Defaults to 'orbit'.
 * @returns A CameraPathPreset that traces a circular orbit.
 */
export declare function createOrbitPreset(config?: Partial<OrbitPathConfig>, name?: string): CameraPathPreset;
/**
 * The default orbit preset: full 360° counter-clockwise orbit.
 *
 * Camera orbits around center [0, 0, -10] at radius 8, elevation 0.
 * Completes a full circle from angle 0 to 2π, returning to the
 * starting position at t=1.0.
 *
 * Compatible with: cylindrical_backdrop, stage, diorama, close_up.
 */
export declare const orbit: CameraPathPreset;
//# sourceMappingURL=orbit.d.ts.map