// OBJ-004 — Manifest Schema Core: Zod schemas, TypeScript types, registry interfaces
// OBJ-213 — Extended Manifest Schema for Advanced Features
import { z } from 'zod';
import { ObjectPoolConfigSchema } from '../scenes/object-pool.js';
/**
 * Factory function — creates a fresh, empty registry.
 */
export function createRegistry() {
    const geometries = new Map();
    const cameras = new Map();
    return {
        geometries,
        cameras,
        registerGeometry(def) {
            geometries.set(def.name, def);
        },
        registerCamera(def) {
            cameras.set(def.name, def);
        },
    };
}
// === Zod Schemas ===
/** Audio configuration */
export const AudioSchema = z.object({
    src: z.string().min(1),
    volume: z.number().min(0).max(2).default(1.0),
    duration: z.number().positive().optional(),
}).strict();
/** Composition (global video settings) — OBJ-213: added mode field */
export const CompositionSchema = z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().min(1).max(120),
    audio: AudioSchema.optional(),
    mode: z.enum(['standard', 'oner']).default('standard'),
}).strict();
/** Fog configuration for environment transitions (OBJ-214) */
export const FogTransitionSchema = z.object({
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Fog color must be a 6-digit hex string (#RRGGBB)'),
    near: z.number(),
    far: z.number(),
}).strict();
/** Transition preset — OBJ-214: extended with descent, ascent, environment_morph types and fog fields */
export const TransitionSchema = z.object({
    type: z.enum(['cut', 'crossfade', 'dip_to_black', 'descent', 'ascent', 'environment_morph']),
    duration: z.number().nonnegative().default(0),
    /** Fog at the start of an environment transition (OBJ-214). */
    fogFrom: FogTransitionSchema.optional(),
    /** Fog at the end of an environment transition (OBJ-214). */
    fogTo: FogTransitionSchema.optional(),
    /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
    shaftGeometry: z.string().min(1).optional(),
    /** Camera path to use during the transition (OBJ-214). */
    cameraPath: z.string().min(1).optional(),
    /** Ambient light hex color at the start of the transition (OBJ-214). */
    ambientLightFrom: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    /** Ambient light hex color at the end of the transition (OBJ-214). */
    ambientLightTo: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
}).strict().superRefine((data, ctx) => {
    if ((data.type === 'crossfade' || data.type === 'dip_to_black') && data.duration <= 0) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Transition type '${data.type}' requires duration > 0`,
            path: ['duration'],
        });
    }
    // OBJ-214: Environment transition types require duration > 0
    if ((data.type === 'descent' || data.type === 'ascent' || data.type === 'environment_morph') && data.duration <= 0) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Transition type '${data.type}' requires duration > 0`,
            path: ['duration'],
        });
    }
});
/** Physics camera configuration (optional attractor system) — OBJ-213: added profile, stiffness, springMode */
export const PhysicsCameraSchema = z.object({
    enabled: z.boolean().default(false),
    profile: z.enum(['fpv_aggressive', 'fpv_cinematic', 'fpv_gentle', 'drone_whip', 'crane_heavy']).optional(),
    mass: z.number().positive().optional(),
    stiffness: z.number().positive().optional(),
    attractorStrength: z.number().optional(),
    drag: z.number().min(0).optional(),
    lookAtSmoothing: z.number().min(0).max(1).optional(),
    maxSpeed: z.number().positive().optional(),
    attractorLeadTime: z.number().min(0).max(0.5).optional(),
    springMode: z.enum(['critical', 'underdamped', 'overdamped', 'custom']).optional(),
}).strict();
/** Composite camera path segment — OBJ-213 */
export const PathSegmentSchema = z.object({
    path: z.string().min(1),
    pathConfig: z.record(z.any()).optional(),
    startT: z.number().min(0).max(1),
    endT: z.number().min(0).max(1),
    blendIn: z.number().min(0).default(0.5),
    blendOut: z.number().min(0).default(0.5),
}).strict().refine(d => d.endT > d.startT, {
    message: 'endT must be greater than startT',
    path: ['endT'],
});
/** Camera parameters (per-scene overrides) — OBJ-213: added composite_path */
export const CameraParamsSchema = z.object({
    speed: z.number().positive().default(1.0),
    easing: z.enum([
        'linear',
        'ease_in',
        'ease_out',
        'ease_in_out',
        'ease_out_cubic',
        'ease_in_out_cubic',
    ]).default('ease_in_out'),
    fov_start: z.number().min(10).max(120).optional(),
    fov_end: z.number().min(10).max(120).optional(),
    offset: z.tuple([z.number(), z.number(), z.number()]).optional(),
    visualize_camera: z.string().optional(),
    physics: PhysicsCameraSchema.optional(),
    composite_path: z.array(PathSegmentSchema).min(1).optional(),
    orbitCenter: z.tuple([z.number(), z.number(), z.number()]).optional(),
    lookAtTarget: z.tuple([z.number(), z.number(), z.number()]).optional(),
    orbitRadius: z.number().positive().optional(),
    elevationOffset: z.number().optional(),
}).strict();
/** HUD style properties */
export const HUDStyleSchema = z.object({
    fontFamily: z.string().optional(),
    fontSize: z.number().positive().optional(),
    fontWeight: z.string().optional(),
    color: z.string().optional(),
    backgroundColor: z.string().optional(),
    padding: z.string().optional(),
    borderRadius: z.number().nonnegative().optional(),
    opacity: z.number().min(0).max(1).optional(),
    textAlign: z.string().optional(),
    maxWidth: z.number().positive().optional(),
    lineHeight: z.number().positive().optional(),
    textShadow: z.string().optional(),
}).strict();
/** HUD element anchor positions */
const HUDAnchorSchema = z.enum([
    'top-left',
    'top-center',
    'top-right',
    'center-left',
    'center',
    'center-right',
    'bottom-left',
    'bottom-center',
    'bottom-right',
]);
/** A single HUD overlay element */
export const HUDElementSchema = z.object({
    id: z.string().min(1),
    content: z.string(),
    anchor: HUDAnchorSchema.optional(),
    offsetX: z.number().optional(),
    offsetY: z.number().optional(),
    style: HUDStyleSchema.optional(),
}).strict();
/** Easing enum used across animation keyframes */
const EasingEnum = z.enum([
    'linear',
    'ease_in',
    'ease_out',
    'ease_in_out',
    'ease_out_cubic',
    'ease_in_out_cubic',
]);
/** Opacity keyframe for per-frame plane opacity animation (OBJ-044) */
export const OpacityKeyframeSchema = z.object({
    /** Normalized time within the scene [0, 1]. */
    time: z.number().min(0).max(1),
    /** Opacity value [0, 1]. */
    value: z.number().min(0).max(1),
    /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
    easing: EasingEnum.default('linear'),
}).strict();
// === OBJ-213: Per-Plane Animation Keyframes ===
/** Base keyframe with time and easing */
const AnimationKeyframeBase = z.object({
    time: z.number().min(0),
    easing: EasingEnum.default('linear'),
});
/** Position keyframe: value is a [x, y, z] 3-tuple */
const PositionKeyframeSchema = AnimationKeyframeBase.extend({
    value: z.tuple([z.number(), z.number(), z.number()]),
}).strict();
/** Rotation keyframe: value is a [rx, ry, rz] 3-tuple (radians) */
const RotationKeyframeSchema = AnimationKeyframeBase.extend({
    value: z.tuple([z.number(), z.number(), z.number()]),
}).strict();
/** Opacity animation keyframe: value in [0, 1] */
const AnimationOpacityKeyframeSchema = AnimationKeyframeBase.extend({
    value: z.number().min(0).max(1),
}).strict();
/** Scale keyframe: value is either a positive number (uniform) or a [sx, sy, sz] 3-tuple */
const ScaleKeyframeSchema = AnimationKeyframeBase.extend({
    value: z.union([z.number().positive(), z.tuple([z.number(), z.number(), z.number()])]),
}).strict();
/** Per-plane animation block with position, rotation, opacity, and scale tracks.
 *  At least one keyframe track must be present. */
export const PlaneAnimationSchema = z.object({
    position: z.array(PositionKeyframeSchema).min(1).optional(),
    rotation: z.array(RotationKeyframeSchema).min(1).optional(),
    opacity: z.array(AnimationOpacityKeyframeSchema).min(1).optional(),
    scale: z.array(ScaleKeyframeSchema).min(1).optional(),
}).strict().refine(data => data.position || data.rotation || data.opacity || data.scale, { message: 'Animation must have at least one keyframe track (position, rotation, opacity, or scale)' });
/** Plane reference (image source + optional overrides) — OBJ-213: added animation block */
export const PlaneRefSchema = z.object({
    src: z.string().min(1),
    opacity: z.number().min(0).max(1).default(1.0),
    position_override: z.tuple([z.number(), z.number(), z.number()]).optional(),
    rotation_override: z.tuple([z.number(), z.number(), z.number()]).optional(),
    scale: z.number().positive().default(1.0),
    /** Per-frame opacity keyframes. Must have at least 2 entries, sorted by ascending time, no duplicate times. */
    opacity_keyframes: z.array(OpacityKeyframeSchema)
        .min(2)
        .superRefine((keyframes, ctx) => {
        for (let i = 1; i < keyframes.length; i++) {
            if (keyframes[i].time < keyframes[i - 1].time) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `opacity_keyframes must be sorted by ascending time: time ${keyframes[i].time} at index ${i} is less than ${keyframes[i - 1].time} at index ${i - 1}`,
                    path: [i, 'time'],
                });
            }
            else if (keyframes[i].time === keyframes[i - 1].time) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `opacity_keyframes must not have duplicate time values: time ${keyframes[i].time} appears at index ${i - 1} and ${i}`,
                    path: [i, 'time'],
                });
            }
        }
    })
        .optional(),
    /** OBJ-213: Per-plane animation keyframes (position, rotation, opacity, scale tracks) */
    animation: PlaneAnimationSchema.optional(),
}).strict();
/** A single scene — OBJ-213: added scene_group, narrative_tag, continuous_with_previous */
export const SceneSchema = z.object({
    id: z.string().min(1).regex(/^[a-zA-Z0-9_]+$/),
    duration: z.number().positive(),
    start_time: z.number().nonnegative(),
    geometry: z.string().min(1),
    camera: z.string().min(1),
    camera_params: CameraParamsSchema.optional(),
    transition_in: TransitionSchema.optional(),
    transition_out: TransitionSchema.optional(),
    planes: z.record(z.string(), PlaneRefSchema),
    hud: z.array(HUDElementSchema).optional(),
    object_pool: ObjectPoolConfigSchema.optional(),
    scene_group: z.string().optional(),
    narrative_tag: z.string().optional(),
    continuous_with_previous: z.boolean().default(false),
}).strict();
// === OBJ-215: Oner / Long Take Schemas ===
/** Fog configuration within an oner region */
export const OnerFogConfigSchema = z.object({
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Fog color must be a 6-digit hex string (#RRGGBB)'),
    near: z.number(),
    far: z.number(),
}).strict();
/** Pool object definition within an oner region (mirrors PooledObjectDef but with manifest-level field names) */
export const OnerPoolObjectSchema = z.object({
    src: z.string().min(1),
    slot_type: z.string().min(1),
    count: z.number().int().min(1).max(50),
}).strict();
/** A sub-environment region within a oner */
export const OnerRegionSchema = z.object({
    id: z.string().min(1),
    startT: z.number().min(0).max(1),
    endT: z.number().min(0).max(1),
    panoramaTexture: z.string().min(1),
    fogConfig: OnerFogConfigSchema,
    poolObjects: z.array(OnerPoolObjectSchema),
    floorTexture: z.string().min(1).optional(),
    ambientColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
}).strict().refine(d => d.endT > d.startT, {
    message: 'endT must be greater than startT',
    path: ['endT'],
});
/** Oner configuration block at the top level of the manifest */
export const OnerSchema = z.object({
    backdropRadius: z.number().positive().default(25),
    transitionDuration: z.number().nonnegative().default(2.0),
    physicsProfile: z.string().min(1).optional(),
    compositeCamera: z.object({
        segments: z.array(PathSegmentSchema).min(1),
        blendEasing: z.string().default('ease_in_out'),
    }).strict(),
    regions: z.array(OnerRegionSchema).min(1),
}).strict();
/** Top-level manifest — OBJ-215: added optional oner block */
export const ManifestSchema = z.object({
    version: z.literal('3.0'),
    composition: CompositionSchema,
    scenes: z.array(SceneSchema).min(1),
    metadata: z.record(z.string(), z.unknown()).optional(),
    oner: OnerSchema.optional(),
}).passthrough();
//# sourceMappingURL=schema.js.map