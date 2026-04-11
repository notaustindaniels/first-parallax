import type { PlaneTransform } from '../../spatial/types.js';
/**
 * Configuration for Three.js fog, providing depth-based atmospheric fading.
 * Enhances the 2.5D effect by hiding hard edges on distant planes
 * and creating atmospheric perspective (seed Section 8.10).
 */
export interface FogConfig {
    /**
     * CSS-style 6-digit hex color string for the fog (e.g., '#000000').
     * Constrained to #RRGGBB format for manifest serialization predictability
     * and LLM authorability. The renderer converts to THREE.Color at the boundary.
     */
    color: string;
    /** Distance from camera (in world units) where fog begins. Must be >= 0. */
    near: number;
    /** Distance from camera (in world units) where fog is fully opaque. Must be > near. */
    far: number;
}
/**
 * A single named position in a scene geometry's spatial layout.
 * Defines where a plane (textured mesh) is placed in 3D space.
 *
 * Extends PlaneTransform from OBJ-003, adding metadata fields specific
 * to the geometry contract (required, description, rendering hints).
 * Any function accepting PlaneTransform also accepts PlaneSlot.
 */
export interface PlaneSlot extends PlaneTransform {
    /**
     * Whether the manifest MUST provide an image for this slot.
     * If true, manifest validation (OBJ-017) rejects manifests that
     * omit this slot. If false, the slot is available but the geometry
     * renders correctly without it.
     */
    required: boolean;
    /**
     * Human-readable description of this slot's purpose.
     * Used in SKILL.md documentation and in validation error messages.
     * Must be non-empty.
     */
    description: string;
    /**
     * Render order hint. Planes with higher values render on top of
     * planes with lower values when they overlap from the camera's
     * perspective. Default: 0.
     */
    renderOrder?: number;
    /**
     * Whether this plane's material should be created with
     * transparent: true and expect an alpha channel in its texture.
     * Defaults to false. Typically true for subject and near_fg slots.
     */
    transparent?: boolean;
    /**
     * Whether this plane should be excluded from fog calculations.
     * When true, the plane uses meshBasicMaterial regardless of scene fog.
     * Defaults to false. Typically true only for sky/backdrop planes.
     */
    fogImmune?: boolean;
}
/**
 * A complete scene geometry definition — the 3D spatial structure
 * of a scene type.
 */
export interface SceneGeometry {
    /**
     * Unique identifier for this geometry. Must match /^[a-z][a-z0-9_]*$/.
     */
    name: string;
    /**
     * The named plane slots that make up this geometry.
     * Keys are slot names matching /^[a-z][a-z0-9_]*$/.
     */
    slots: Record<string, PlaneSlot>;
    /**
     * Camera path preset names validated to work with this geometry.
     * Must contain at least one entry. Must include default_camera.
     */
    compatible_cameras: readonly string[];
    /**
     * The camera path preset used when the manifest omits the camera field.
     * Must be a member of compatible_cameras.
     */
    default_camera: string;
    /**
     * Optional Three.js fog configuration for this geometry.
     */
    fog?: FogConfig;
    /**
     * Human-readable description of this geometry's visual character.
     * Must be non-empty.
     */
    description: string;
    /**
     * Suggested aspect ratio for this geometry. Advisory only.
     */
    preferred_aspect?: 'landscape' | 'portrait' | 'both';
}
/**
 * The geometry registry: a map from geometry name to its definition.
 */
export type GeometryRegistry = Record<string, SceneGeometry>;
/**
 * Structural self-consistency errors found in a geometry definition.
 */
export interface GeometryValidationError {
    /** Which field or slot has the problem */
    path: string;
    /** Human-readable description of the problem */
    message: string;
}
//# sourceMappingURL=types.d.ts.map