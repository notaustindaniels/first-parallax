import type { PlaneTransform } from '../../spatial/types.js';
/**
 * Configuration for ambient lighting in a scene.
 * Ambient light illuminates all surfaces equally regardless of orientation.
 */
export interface AmbientLightConfig {
    /**
     * CSS-style 6-digit hex color string for the ambient light (e.g., '#ffffff').
     * Constrained to #RRGGBB format for manifest serialization predictability.
     */
    color: string;
    /**
     * Light intensity multiplier. Typically 0.0 to 1.0, but not clamped —
     * Three.js allows overbright lighting (values > 1.0).
     * Must be >= 0.
     */
    intensity: number;
}
/**
 * Configuration for directional lighting in a scene.
 * Directional light simulates a distant light source (like the sun),
 * shining from a position toward a target.
 */
export interface DirectionalLightConfig {
    /**
     * CSS-style 6-digit hex color string for the directional light (e.g., '#ffffff').
     * Constrained to #RRGGBB format for manifest serialization predictability.
     */
    color: string;
    /**
     * Light intensity multiplier. Must be >= 0.
     * Three.js allows overbright lighting (values > 1.0).
     */
    intensity: number;
    /**
     * Position of the directional light in world units [x, y, z].
     * The light shines from this position toward the target (or scene origin).
     */
    position: [number, number, number];
    /**
     * Optional explicit target position [x, y, z].
     * When omitted, defaults to [0, 0, 0] (Three.js default).
     */
    target?: [number, number, number];
}
/**
 * Configuration for scene lighting. When present on a SceneGeometry,
 * enables lit rendering for slots that opt in via litMaterial: true.
 * Both fields are optional — a LightConfig with neither means no lights
 * (unlit, backward-compatible).
 */
export interface LightConfig {
    /** Optional ambient light configuration. */
    ambient?: AmbientLightConfig;
    /** Optional directional light configuration. */
    directional?: DirectionalLightConfig;
}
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
    /**
     * Whether this plane's material should use MeshStandardMaterial (lit)
     * instead of the default MeshBasicMaterial (unlit).
     * When true, the renderer creates a MeshStandardMaterial that responds
     * to scene lights (ambient, directional).
     * When false or omitted, MeshBasicMaterial is used (backward-compatible).
     * Note: fogImmune takes precedence — if both fogImmune and litMaterial
     * are true, MeshBasicMaterial is used regardless.
     * Defaults to false.
     */
    litMaterial?: boolean;
    /**
     * Mesh type for this slot. Defaults to 'plane' (standard PlaneGeometry).
     * When set to 'cylinder', the renderer creates a CylinderGeometry
     * with BackSide material for interior-facing panoramic backdrops.
     * OBJ-203: Cylindrical backdrop geometry support.
     */
    meshType?: 'plane' | 'cylinder' | 'sphere';
    /**
     * Configuration for cylinder mesh type. Only used when meshType is 'cylinder'.
     * Specifies radius, height, and segment count for THREE.CylinderGeometry.
     * OBJ-203: Cylindrical backdrop geometry support.
     */
    cylinderConfig?: CylinderMeshConfig;
    /**
     * Configuration for sphere mesh type. Only used when meshType is 'sphere'.
     * Specifies radius, segments, and angular range for THREE.SphereGeometry.
     * OBJ-204: Spherical sky dome geometry support.
     */
    sphereConfig?: SphereMeshConfig;
    /**
     * Vertex displacement configuration using simplex noise FBM.
     * When present, the page-side renderer creates a high-poly PlaneGeometry
     * and displaces vertices along the local Z axis using procedural noise.
     * Creates organic, irregular surfaces (cave walls, terrain, etc.).
     */
    displacementConfig?: DisplacementConfig;
}
/**
 * Configuration for a cylindrical mesh slot.
 * Used by the page-side renderer to create THREE.CylinderGeometry
 * with interior-facing textures (BackSide rendering).
 * OBJ-203: Cylindrical backdrop geometry.
 */
export interface CylinderMeshConfig {
    /** Cylinder radius in world units. Must be >= 20 for acceptable curvature at FOV=50. */
    radius: number;
    /** Cylinder height in world units. */
    height: number;
    /** Number of radial segments for smooth curvature. Default: 64. */
    segments: number;
}
/**
 * Configuration for a spherical mesh slot.
 * Used by the page-side renderer to create THREE.SphereGeometry
 * with interior-facing textures (BackSide rendering).
 * OBJ-204: Spherical sky dome geometry.
 */
export interface SphereMeshConfig {
    /** Sphere radius in world units. */
    radius: number;
    /** Number of horizontal segments (longitude). Default: 32. */
    widthSegments: number;
    /** Number of vertical segments (latitude). Default: 16. */
    heightSegments: number;
    /** Horizontal start angle in radians. Default: 0. */
    phiStart: number;
    /** Horizontal sweep angle in radians. Default: Math.PI * 2 (full 360°). */
    phiLength: number;
    /** Vertical start angle in radians. Default: 0 (top pole). */
    thetaStart: number;
    /** Vertical sweep angle in radians. Default: Math.PI / 2 (upper hemisphere). */
    thetaLength: number;
}
/**
 * Configuration for CPU-side vertex displacement using simplex noise FBM.
 * Applied to PlaneGeometry vertices at mesh creation time.
 * Ported from terrain.html's displacement model.
 */
export interface DisplacementConfig {
    /** Displacement amplitude in world units. */
    heightScale: number;
    /** Noise persistence (0-1). Higher = rougher, more high-frequency detail. */
    roughness: number;
    /** Ridge detail intensity (0-3). Higher = more prominent rocky/stalactite features. */
    rockiness: number;
    /** Frequency multiplier for noise sampling. ~0.1-0.2 for cave-scale features. */
    noiseScale: number;
    /** Geometry subdivision count. E.g., 96 creates a 96x96 vertex grid. */
    segments: number;
    /** Seed offset for unique noise per slot. Different seeds = different patterns. */
    seed?: number;
    /** Hex color for Fresnel rim fog (e.g., '#1a1828'). Defaults to scene fog color. */
    rimFogColor?: string;
    /** Fresnel exponent — higher = narrower rim. Default: 3.0. */
    rimPower?: number;
    /** Rim fog strength 0-1. Default: 0.6. */
    rimIntensity?: number;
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
     * Optional lighting configuration for this geometry.
     * When present, enables lit rendering for slots that opt in via
     * litMaterial: true on their PlaneSlot definitions.
     * Analogous to the existing fog?: FogConfig field.
     * When null or omitted, the scene has no lighting
     * (uses MeshBasicMaterial everywhere, backward-compatible).
     */
    lighting?: LightConfig;
    /**
     * Human-readable description of this geometry's visual character.
     * Must be non-empty.
     */
    description: string;
    /**
     * Suggested aspect ratio for this geometry. Advisory only.
     */
    preferred_aspect?: 'landscape' | 'portrait' | 'both';
    /**
     * Optional dynamic slot groups that allow variable numbers of
     * plane instances per geometry. Keys are group names matching
     * /^[a-z][a-z0-9_]*$/. Each group defines a template, count
     * range, naming pattern, and Z-spacing for generated instances.
     * Addresses OQ-08 from the seed document.
     */
    dynamic_slots?: Record<string, DynamicSlotDefinition>;
}
/**
 * Definition for a dynamic (variable-count) slot group within a geometry.
 * Allows a geometry to support a variable number of slots of the same type
 * (e.g., 1-3 background planes at varying Z-depths).
 * Addresses OQ-08 from the seed document.
 */
export interface DynamicSlotDefinition {
    /**
     * The spatial template for each generated slot instance.
     * The first instance uses this template's position exactly;
     * subsequent instances have their Z offset by zSpacing.
     */
    template: PlaneSlot;
    /**
     * Minimum number of slot instances. Must be >= 0.
     * When 0, no instances are required (fully optional group).
     */
    min: number;
    /**
     * Maximum number of slot instances. Must be >= min and >= 1.
     */
    max: number;
    /**
     * Pattern for generated slot names. Must contain '{n}' placeholder
     * which is replaced by 1-based index. E.g., 'backdrop_{n}' generates
     * 'backdrop_1', 'backdrop_2', etc.
     */
    namePattern: string;
    /**
     * Z-axis spacing between consecutive instances in world units.
     * Must be > 0.
     */
    zSpacing: number;
    /**
     * Direction of Z-axis offset for successive instances.
     * 'recede' (default): each successive instance is placed at a more negative Z.
     * 'approach': each successive instance is placed at a less negative Z (closer to camera).
     */
    zDirection?: 'recede' | 'approach';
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