import { z } from 'zod';
/**
 * Describes a single plane slot within a scene geometry.
 */
export interface PlaneSlotDef {
    required: boolean;
    description: string;
}
/**
 * A registered scene geometry definition.
 */
export interface GeometryRegistration {
    name: string;
    slots: Record<string, PlaneSlotDef>;
    compatibleCameras: string[];
    defaultCamera: string;
}
/**
 * A registered camera path definition.
 */
export interface CameraRegistration {
    name: string;
    compatibleGeometries: string[];
    supportsFovAnimation: boolean;
}
/**
 * The mutable registry that geometry and camera objectives populate.
 */
export interface ManifestRegistry {
    geometries: Map<string, GeometryRegistration>;
    cameras: Map<string, CameraRegistration>;
    registerGeometry(def: GeometryRegistration): void;
    registerCamera(def: CameraRegistration): void;
}
/**
 * Factory function — creates a fresh, empty registry.
 */
export declare function createRegistry(): ManifestRegistry;
/**
 * A single validation error with an actionable message.
 */
export interface ManifestError {
    path: string;
    code: string;
    message: string;
    severity: 'error' | 'warning';
}
/**
 * The result of manifest validation.
 */
export type ManifestResult = {
    success: true;
    manifest: Manifest;
    warnings: ManifestError[];
} | {
    success: false;
    errors: ManifestError[];
};
/** Audio configuration */
export declare const AudioSchema: z.ZodObject<{
    src: z.ZodString;
    volume: z.ZodDefault<z.ZodNumber>;
    duration: z.ZodOptional<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    src: string;
    volume: number;
    duration?: number | undefined;
}, {
    src: string;
    volume?: number | undefined;
    duration?: number | undefined;
}>;
export type Audio = z.infer<typeof AudioSchema>;
/** Composition (global video settings) — OBJ-213: added mode field */
export declare const CompositionSchema: z.ZodObject<{
    width: z.ZodNumber;
    height: z.ZodNumber;
    fps: z.ZodNumber;
    audio: z.ZodOptional<z.ZodObject<{
        src: z.ZodString;
        volume: z.ZodDefault<z.ZodNumber>;
        duration: z.ZodOptional<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        src: string;
        volume: number;
        duration?: number | undefined;
    }, {
        src: string;
        volume?: number | undefined;
        duration?: number | undefined;
    }>>;
    mode: z.ZodDefault<z.ZodEnum<["standard", "oner"]>>;
}, "strict", z.ZodTypeAny, {
    width: number;
    height: number;
    fps: number;
    mode: "standard" | "oner";
    audio?: {
        src: string;
        volume: number;
        duration?: number | undefined;
    } | undefined;
}, {
    width: number;
    height: number;
    fps: number;
    audio?: {
        src: string;
        volume?: number | undefined;
        duration?: number | undefined;
    } | undefined;
    mode?: "standard" | "oner" | undefined;
}>;
export type Composition = z.infer<typeof CompositionSchema>;
/** Fog configuration for environment transitions (OBJ-214) */
export declare const FogTransitionSchema: z.ZodObject<{
    color: z.ZodString;
    near: z.ZodNumber;
    far: z.ZodNumber;
}, "strict", z.ZodTypeAny, {
    color: string;
    near: number;
    far: number;
}, {
    color: string;
    near: number;
    far: number;
}>;
/** Transition preset — OBJ-214: extended with descent, ascent, environment_morph types and fog fields */
export declare const TransitionSchema: z.ZodEffects<z.ZodObject<{
    type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
    duration: z.ZodDefault<z.ZodNumber>;
    /** Fog at the start of an environment transition (OBJ-214). */
    fogFrom: z.ZodOptional<z.ZodObject<{
        color: z.ZodString;
        near: z.ZodNumber;
        far: z.ZodNumber;
    }, "strict", z.ZodTypeAny, {
        color: string;
        near: number;
        far: number;
    }, {
        color: string;
        near: number;
        far: number;
    }>>;
    /** Fog at the end of an environment transition (OBJ-214). */
    fogTo: z.ZodOptional<z.ZodObject<{
        color: z.ZodString;
        near: z.ZodNumber;
        far: z.ZodNumber;
    }, "strict", z.ZodTypeAny, {
        color: string;
        near: number;
        far: number;
    }, {
        color: string;
        near: number;
        far: number;
    }>>;
    /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
    shaftGeometry: z.ZodOptional<z.ZodString>;
    /** Camera path to use during the transition (OBJ-214). */
    cameraPath: z.ZodOptional<z.ZodString>;
    /** Ambient light hex color at the start of the transition (OBJ-214). */
    ambientLightFrom: z.ZodOptional<z.ZodString>;
    /** Ambient light hex color at the end of the transition (OBJ-214). */
    ambientLightTo: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
    duration: number;
    fogFrom?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    fogTo?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    shaftGeometry?: string | undefined;
    cameraPath?: string | undefined;
    ambientLightFrom?: string | undefined;
    ambientLightTo?: string | undefined;
}, {
    type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
    duration?: number | undefined;
    fogFrom?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    fogTo?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    shaftGeometry?: string | undefined;
    cameraPath?: string | undefined;
    ambientLightFrom?: string | undefined;
    ambientLightTo?: string | undefined;
}>, {
    type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
    duration: number;
    fogFrom?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    fogTo?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    shaftGeometry?: string | undefined;
    cameraPath?: string | undefined;
    ambientLightFrom?: string | undefined;
    ambientLightTo?: string | undefined;
}, {
    type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
    duration?: number | undefined;
    fogFrom?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    fogTo?: {
        color: string;
        near: number;
        far: number;
    } | undefined;
    shaftGeometry?: string | undefined;
    cameraPath?: string | undefined;
    ambientLightFrom?: string | undefined;
    ambientLightTo?: string | undefined;
}>;
export type Transition = z.infer<typeof TransitionSchema>;
/** Physics camera configuration (optional attractor system) — OBJ-213: added profile, stiffness, springMode */
export declare const PhysicsCameraSchema: z.ZodObject<{
    enabled: z.ZodDefault<z.ZodBoolean>;
    profile: z.ZodOptional<z.ZodEnum<["fpv_aggressive", "fpv_cinematic", "fpv_gentle", "drone_whip", "crane_heavy"]>>;
    mass: z.ZodOptional<z.ZodNumber>;
    stiffness: z.ZodOptional<z.ZodNumber>;
    attractorStrength: z.ZodOptional<z.ZodNumber>;
    drag: z.ZodOptional<z.ZodNumber>;
    lookAtSmoothing: z.ZodOptional<z.ZodNumber>;
    maxSpeed: z.ZodOptional<z.ZodNumber>;
    attractorLeadTime: z.ZodOptional<z.ZodNumber>;
    springMode: z.ZodOptional<z.ZodEnum<["critical", "underdamped", "overdamped", "custom"]>>;
}, "strict", z.ZodTypeAny, {
    enabled: boolean;
    profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
    mass?: number | undefined;
    stiffness?: number | undefined;
    attractorStrength?: number | undefined;
    drag?: number | undefined;
    lookAtSmoothing?: number | undefined;
    maxSpeed?: number | undefined;
    attractorLeadTime?: number | undefined;
    springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
}, {
    enabled?: boolean | undefined;
    profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
    mass?: number | undefined;
    stiffness?: number | undefined;
    attractorStrength?: number | undefined;
    drag?: number | undefined;
    lookAtSmoothing?: number | undefined;
    maxSpeed?: number | undefined;
    attractorLeadTime?: number | undefined;
    springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
}>;
export type PhysicsCameraParams = z.infer<typeof PhysicsCameraSchema>;
/** Composite camera path segment — OBJ-213 */
export declare const PathSegmentSchema: z.ZodEffects<z.ZodObject<{
    path: z.ZodString;
    pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    startT: z.ZodNumber;
    endT: z.ZodNumber;
    blendIn: z.ZodDefault<z.ZodNumber>;
    blendOut: z.ZodDefault<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    path: string;
    startT: number;
    endT: number;
    blendIn: number;
    blendOut: number;
    pathConfig?: Record<string, any> | undefined;
}, {
    path: string;
    startT: number;
    endT: number;
    pathConfig?: Record<string, any> | undefined;
    blendIn?: number | undefined;
    blendOut?: number | undefined;
}>, {
    path: string;
    startT: number;
    endT: number;
    blendIn: number;
    blendOut: number;
    pathConfig?: Record<string, any> | undefined;
}, {
    path: string;
    startT: number;
    endT: number;
    pathConfig?: Record<string, any> | undefined;
    blendIn?: number | undefined;
    blendOut?: number | undefined;
}>;
export type PathSegment = z.infer<typeof PathSegmentSchema>;
/** Camera parameters (per-scene overrides) — OBJ-213: added composite_path */
export declare const CameraParamsSchema: z.ZodObject<{
    speed: z.ZodDefault<z.ZodNumber>;
    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    fov_start: z.ZodOptional<z.ZodNumber>;
    fov_end: z.ZodOptional<z.ZodNumber>;
    offset: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
    visualize_camera: z.ZodOptional<z.ZodString>;
    physics: z.ZodOptional<z.ZodObject<{
        enabled: z.ZodDefault<z.ZodBoolean>;
        profile: z.ZodOptional<z.ZodEnum<["fpv_aggressive", "fpv_cinematic", "fpv_gentle", "drone_whip", "crane_heavy"]>>;
        mass: z.ZodOptional<z.ZodNumber>;
        stiffness: z.ZodOptional<z.ZodNumber>;
        attractorStrength: z.ZodOptional<z.ZodNumber>;
        drag: z.ZodOptional<z.ZodNumber>;
        lookAtSmoothing: z.ZodOptional<z.ZodNumber>;
        maxSpeed: z.ZodOptional<z.ZodNumber>;
        attractorLeadTime: z.ZodOptional<z.ZodNumber>;
        springMode: z.ZodOptional<z.ZodEnum<["critical", "underdamped", "overdamped", "custom"]>>;
    }, "strict", z.ZodTypeAny, {
        enabled: boolean;
        profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
        mass?: number | undefined;
        stiffness?: number | undefined;
        attractorStrength?: number | undefined;
        drag?: number | undefined;
        lookAtSmoothing?: number | undefined;
        maxSpeed?: number | undefined;
        attractorLeadTime?: number | undefined;
        springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
    }, {
        enabled?: boolean | undefined;
        profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
        mass?: number | undefined;
        stiffness?: number | undefined;
        attractorStrength?: number | undefined;
        drag?: number | undefined;
        lookAtSmoothing?: number | undefined;
        maxSpeed?: number | undefined;
        attractorLeadTime?: number | undefined;
        springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
    }>>;
    composite_path: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
        path: z.ZodString;
        pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
        startT: z.ZodNumber;
        endT: z.ZodNumber;
        blendIn: z.ZodDefault<z.ZodNumber>;
        blendOut: z.ZodDefault<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        path: string;
        startT: number;
        endT: number;
        blendIn: number;
        blendOut: number;
        pathConfig?: Record<string, any> | undefined;
    }, {
        path: string;
        startT: number;
        endT: number;
        pathConfig?: Record<string, any> | undefined;
        blendIn?: number | undefined;
        blendOut?: number | undefined;
    }>, {
        path: string;
        startT: number;
        endT: number;
        blendIn: number;
        blendOut: number;
        pathConfig?: Record<string, any> | undefined;
    }, {
        path: string;
        startT: number;
        endT: number;
        pathConfig?: Record<string, any> | undefined;
        blendIn?: number | undefined;
        blendOut?: number | undefined;
    }>, "many">>;
    orbitCenter: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
    lookAtTarget: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
    orbitRadius: z.ZodOptional<z.ZodNumber>;
    elevationOffset: z.ZodOptional<z.ZodNumber>;
}, "strict", z.ZodTypeAny, {
    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    speed: number;
    fov_start?: number | undefined;
    fov_end?: number | undefined;
    offset?: [number, number, number] | undefined;
    visualize_camera?: string | undefined;
    physics?: {
        enabled: boolean;
        profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
        mass?: number | undefined;
        stiffness?: number | undefined;
        attractorStrength?: number | undefined;
        drag?: number | undefined;
        lookAtSmoothing?: number | undefined;
        maxSpeed?: number | undefined;
        attractorLeadTime?: number | undefined;
        springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
    } | undefined;
    composite_path?: {
        path: string;
        startT: number;
        endT: number;
        blendIn: number;
        blendOut: number;
        pathConfig?: Record<string, any> | undefined;
    }[] | undefined;
    orbitCenter?: [number, number, number] | undefined;
    lookAtTarget?: [number, number, number] | undefined;
    orbitRadius?: number | undefined;
    elevationOffset?: number | undefined;
}, {
    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    speed?: number | undefined;
    fov_start?: number | undefined;
    fov_end?: number | undefined;
    offset?: [number, number, number] | undefined;
    visualize_camera?: string | undefined;
    physics?: {
        enabled?: boolean | undefined;
        profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
        mass?: number | undefined;
        stiffness?: number | undefined;
        attractorStrength?: number | undefined;
        drag?: number | undefined;
        lookAtSmoothing?: number | undefined;
        maxSpeed?: number | undefined;
        attractorLeadTime?: number | undefined;
        springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
    } | undefined;
    composite_path?: {
        path: string;
        startT: number;
        endT: number;
        pathConfig?: Record<string, any> | undefined;
        blendIn?: number | undefined;
        blendOut?: number | undefined;
    }[] | undefined;
    orbitCenter?: [number, number, number] | undefined;
    lookAtTarget?: [number, number, number] | undefined;
    orbitRadius?: number | undefined;
    elevationOffset?: number | undefined;
}>;
export type CameraParams = z.infer<typeof CameraParamsSchema>;
/** HUD style properties */
export declare const HUDStyleSchema: z.ZodObject<{
    fontFamily: z.ZodOptional<z.ZodString>;
    fontSize: z.ZodOptional<z.ZodNumber>;
    fontWeight: z.ZodOptional<z.ZodString>;
    color: z.ZodOptional<z.ZodString>;
    backgroundColor: z.ZodOptional<z.ZodString>;
    padding: z.ZodOptional<z.ZodString>;
    borderRadius: z.ZodOptional<z.ZodNumber>;
    opacity: z.ZodOptional<z.ZodNumber>;
    textAlign: z.ZodOptional<z.ZodString>;
    maxWidth: z.ZodOptional<z.ZodNumber>;
    lineHeight: z.ZodOptional<z.ZodNumber>;
    textShadow: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    opacity?: number | undefined;
    color?: string | undefined;
    fontFamily?: string | undefined;
    fontSize?: number | undefined;
    fontWeight?: string | undefined;
    backgroundColor?: string | undefined;
    padding?: string | undefined;
    borderRadius?: number | undefined;
    textAlign?: string | undefined;
    maxWidth?: number | undefined;
    lineHeight?: number | undefined;
    textShadow?: string | undefined;
}, {
    opacity?: number | undefined;
    color?: string | undefined;
    fontFamily?: string | undefined;
    fontSize?: number | undefined;
    fontWeight?: string | undefined;
    backgroundColor?: string | undefined;
    padding?: string | undefined;
    borderRadius?: number | undefined;
    textAlign?: string | undefined;
    maxWidth?: number | undefined;
    lineHeight?: number | undefined;
    textShadow?: string | undefined;
}>;
export type HUDStyle = z.infer<typeof HUDStyleSchema>;
/** A single HUD overlay element */
export declare const HUDElementSchema: z.ZodObject<{
    id: z.ZodString;
    content: z.ZodString;
    anchor: z.ZodOptional<z.ZodEnum<["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"]>>;
    offsetX: z.ZodOptional<z.ZodNumber>;
    offsetY: z.ZodOptional<z.ZodNumber>;
    style: z.ZodOptional<z.ZodObject<{
        fontFamily: z.ZodOptional<z.ZodString>;
        fontSize: z.ZodOptional<z.ZodNumber>;
        fontWeight: z.ZodOptional<z.ZodString>;
        color: z.ZodOptional<z.ZodString>;
        backgroundColor: z.ZodOptional<z.ZodString>;
        padding: z.ZodOptional<z.ZodString>;
        borderRadius: z.ZodOptional<z.ZodNumber>;
        opacity: z.ZodOptional<z.ZodNumber>;
        textAlign: z.ZodOptional<z.ZodString>;
        maxWidth: z.ZodOptional<z.ZodNumber>;
        lineHeight: z.ZodOptional<z.ZodNumber>;
        textShadow: z.ZodOptional<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        opacity?: number | undefined;
        color?: string | undefined;
        fontFamily?: string | undefined;
        fontSize?: number | undefined;
        fontWeight?: string | undefined;
        backgroundColor?: string | undefined;
        padding?: string | undefined;
        borderRadius?: number | undefined;
        textAlign?: string | undefined;
        maxWidth?: number | undefined;
        lineHeight?: number | undefined;
        textShadow?: string | undefined;
    }, {
        opacity?: number | undefined;
        color?: string | undefined;
        fontFamily?: string | undefined;
        fontSize?: number | undefined;
        fontWeight?: string | undefined;
        backgroundColor?: string | undefined;
        padding?: string | undefined;
        borderRadius?: number | undefined;
        textAlign?: string | undefined;
        maxWidth?: number | undefined;
        lineHeight?: number | undefined;
        textShadow?: string | undefined;
    }>>;
}, "strict", z.ZodTypeAny, {
    id: string;
    content: string;
    anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
    offsetX?: number | undefined;
    offsetY?: number | undefined;
    style?: {
        opacity?: number | undefined;
        color?: string | undefined;
        fontFamily?: string | undefined;
        fontSize?: number | undefined;
        fontWeight?: string | undefined;
        backgroundColor?: string | undefined;
        padding?: string | undefined;
        borderRadius?: number | undefined;
        textAlign?: string | undefined;
        maxWidth?: number | undefined;
        lineHeight?: number | undefined;
        textShadow?: string | undefined;
    } | undefined;
}, {
    id: string;
    content: string;
    anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
    offsetX?: number | undefined;
    offsetY?: number | undefined;
    style?: {
        opacity?: number | undefined;
        color?: string | undefined;
        fontFamily?: string | undefined;
        fontSize?: number | undefined;
        fontWeight?: string | undefined;
        backgroundColor?: string | undefined;
        padding?: string | undefined;
        borderRadius?: number | undefined;
        textAlign?: string | undefined;
        maxWidth?: number | undefined;
        lineHeight?: number | undefined;
        textShadow?: string | undefined;
    } | undefined;
}>;
export type HUDElement = z.infer<typeof HUDElementSchema>;
/** Opacity keyframe for per-frame plane opacity animation (OBJ-044) */
export declare const OpacityKeyframeSchema: z.ZodObject<{
    /** Normalized time within the scene [0, 1]. */
    time: z.ZodNumber;
    /** Opacity value [0, 1]. */
    value: z.ZodNumber;
    /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
}, "strict", z.ZodTypeAny, {
    value: number;
    time: number;
    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
}, {
    value: number;
    time: number;
    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
}>;
export type OpacityKeyframe = z.infer<typeof OpacityKeyframeSchema>;
/** Per-plane animation block with position, rotation, opacity, and scale tracks.
 *  At least one keyframe track must be present. */
export declare const PlaneAnimationSchema: z.ZodEffects<z.ZodObject<{
    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
    }, "strict", z.ZodTypeAny, {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
    }, "strict", z.ZodTypeAny, {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodNumber;
    }, "strict", z.ZodTypeAny, {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
        time: z.ZodNumber;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    } & {
        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
    }, "strict", z.ZodTypeAny, {
        value: number | [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: number | [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">>;
}, "strict", z.ZodTypeAny, {
    position?: {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    rotation?: {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    opacity?: {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    scale?: {
        value: number | [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
}, {
    position?: {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    rotation?: {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    opacity?: {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    scale?: {
        value: number | [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
}>, {
    position?: {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    rotation?: {
        value: [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    opacity?: {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    scale?: {
        value: number | [number, number, number];
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
}, {
    position?: {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    rotation?: {
        value: [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    opacity?: {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    scale?: {
        value: number | [number, number, number];
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
}>;
export type PlaneAnimation = z.infer<typeof PlaneAnimationSchema>;
/** Plane reference (image source + optional overrides) — OBJ-213: added animation block */
export declare const PlaneRefSchema: z.ZodObject<{
    src: z.ZodString;
    opacity: z.ZodDefault<z.ZodNumber>;
    position_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
    rotation_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
    scale: z.ZodDefault<z.ZodNumber>;
    /** Per-frame opacity keyframes. Must have at least 2 entries, sorted by ascending time, no duplicate times. */
    opacity_keyframes: z.ZodOptional<z.ZodEffects<z.ZodArray<z.ZodObject<{
        /** Normalized time within the scene [0, 1]. */
        time: z.ZodNumber;
        /** Opacity value [0, 1]. */
        value: z.ZodNumber;
        /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
    }, "strict", z.ZodTypeAny, {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }, {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }>, "many">, {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[], {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[]>>;
    /** OBJ-213: Per-plane animation keyframes (position, rotation, opacity, scale tracks) */
    animation: z.ZodOptional<z.ZodEffects<z.ZodObject<{
        position: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        }, "strict", z.ZodTypeAny, {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
        }, "strict", z.ZodTypeAny, {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
        scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
            time: z.ZodNumber;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        } & {
            value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
        }, "strict", z.ZodTypeAny, {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    }, {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    }>, {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    }, {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    }>>;
}, "strict", z.ZodTypeAny, {
    src: string;
    opacity: number;
    scale: number;
    position_override?: [number, number, number] | undefined;
    rotation_override?: [number, number, number] | undefined;
    opacity_keyframes?: {
        value: number;
        time: number;
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
    }[] | undefined;
    animation?: {
        position?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
    } | undefined;
}, {
    src: string;
    opacity?: number | undefined;
    scale?: number | undefined;
    position_override?: [number, number, number] | undefined;
    rotation_override?: [number, number, number] | undefined;
    opacity_keyframes?: {
        value: number;
        time: number;
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
    }[] | undefined;
    animation?: {
        position?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        rotation?: {
            value: [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        opacity?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        scale?: {
            value: number | [number, number, number];
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
    } | undefined;
}>;
export type PlaneRef = z.infer<typeof PlaneRefSchema>;
/** A single scene — OBJ-213: added scene_group, narrative_tag, continuous_with_previous */
export declare const SceneSchema: z.ZodObject<{
    id: z.ZodString;
    duration: z.ZodNumber;
    start_time: z.ZodNumber;
    geometry: z.ZodString;
    camera: z.ZodString;
    camera_params: z.ZodOptional<z.ZodObject<{
        speed: z.ZodDefault<z.ZodNumber>;
        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        fov_start: z.ZodOptional<z.ZodNumber>;
        fov_end: z.ZodOptional<z.ZodNumber>;
        offset: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        visualize_camera: z.ZodOptional<z.ZodString>;
        physics: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            profile: z.ZodOptional<z.ZodEnum<["fpv_aggressive", "fpv_cinematic", "fpv_gentle", "drone_whip", "crane_heavy"]>>;
            mass: z.ZodOptional<z.ZodNumber>;
            stiffness: z.ZodOptional<z.ZodNumber>;
            attractorStrength: z.ZodOptional<z.ZodNumber>;
            drag: z.ZodOptional<z.ZodNumber>;
            lookAtSmoothing: z.ZodOptional<z.ZodNumber>;
            maxSpeed: z.ZodOptional<z.ZodNumber>;
            attractorLeadTime: z.ZodOptional<z.ZodNumber>;
            springMode: z.ZodOptional<z.ZodEnum<["critical", "underdamped", "overdamped", "custom"]>>;
        }, "strict", z.ZodTypeAny, {
            enabled: boolean;
            profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
            mass?: number | undefined;
            stiffness?: number | undefined;
            attractorStrength?: number | undefined;
            drag?: number | undefined;
            lookAtSmoothing?: number | undefined;
            maxSpeed?: number | undefined;
            attractorLeadTime?: number | undefined;
            springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
        }, {
            enabled?: boolean | undefined;
            profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
            mass?: number | undefined;
            stiffness?: number | undefined;
            attractorStrength?: number | undefined;
            drag?: number | undefined;
            lookAtSmoothing?: number | undefined;
            maxSpeed?: number | undefined;
            attractorLeadTime?: number | undefined;
            springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
        }>>;
        composite_path: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
            path: z.ZodString;
            pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
            startT: z.ZodNumber;
            endT: z.ZodNumber;
            blendIn: z.ZodDefault<z.ZodNumber>;
            blendOut: z.ZodDefault<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }, {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }>, {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }, {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }>, "many">>;
        orbitCenter: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        lookAtTarget: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        orbitRadius: z.ZodOptional<z.ZodNumber>;
        elevationOffset: z.ZodOptional<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        speed: number;
        fov_start?: number | undefined;
        fov_end?: number | undefined;
        offset?: [number, number, number] | undefined;
        visualize_camera?: string | undefined;
        physics?: {
            enabled: boolean;
            profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
            mass?: number | undefined;
            stiffness?: number | undefined;
            attractorStrength?: number | undefined;
            drag?: number | undefined;
            lookAtSmoothing?: number | undefined;
            maxSpeed?: number | undefined;
            attractorLeadTime?: number | undefined;
            springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
        } | undefined;
        composite_path?: {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }[] | undefined;
        orbitCenter?: [number, number, number] | undefined;
        lookAtTarget?: [number, number, number] | undefined;
        orbitRadius?: number | undefined;
        elevationOffset?: number | undefined;
    }, {
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        speed?: number | undefined;
        fov_start?: number | undefined;
        fov_end?: number | undefined;
        offset?: [number, number, number] | undefined;
        visualize_camera?: string | undefined;
        physics?: {
            enabled?: boolean | undefined;
            profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
            mass?: number | undefined;
            stiffness?: number | undefined;
            attractorStrength?: number | undefined;
            drag?: number | undefined;
            lookAtSmoothing?: number | undefined;
            maxSpeed?: number | undefined;
            attractorLeadTime?: number | undefined;
            springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
        } | undefined;
        composite_path?: {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }[] | undefined;
        orbitCenter?: [number, number, number] | undefined;
        lookAtTarget?: [number, number, number] | undefined;
        orbitRadius?: number | undefined;
        elevationOffset?: number | undefined;
    }>>;
    transition_in: z.ZodOptional<z.ZodEffects<z.ZodObject<{
        type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
        duration: z.ZodDefault<z.ZodNumber>;
        /** Fog at the start of an environment transition (OBJ-214). */
        fogFrom: z.ZodOptional<z.ZodObject<{
            color: z.ZodString;
            near: z.ZodNumber;
            far: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            color: string;
            near: number;
            far: number;
        }, {
            color: string;
            near: number;
            far: number;
        }>>;
        /** Fog at the end of an environment transition (OBJ-214). */
        fogTo: z.ZodOptional<z.ZodObject<{
            color: z.ZodString;
            near: z.ZodNumber;
            far: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            color: string;
            near: number;
            far: number;
        }, {
            color: string;
            near: number;
            far: number;
        }>>;
        /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
        shaftGeometry: z.ZodOptional<z.ZodString>;
        /** Camera path to use during the transition (OBJ-214). */
        cameraPath: z.ZodOptional<z.ZodString>;
        /** Ambient light hex color at the start of the transition (OBJ-214). */
        ambientLightFrom: z.ZodOptional<z.ZodString>;
        /** Ambient light hex color at the end of the transition (OBJ-214). */
        ambientLightTo: z.ZodOptional<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration: number;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration?: number | undefined;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }>, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration: number;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration?: number | undefined;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }>>;
    transition_out: z.ZodOptional<z.ZodEffects<z.ZodObject<{
        type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
        duration: z.ZodDefault<z.ZodNumber>;
        /** Fog at the start of an environment transition (OBJ-214). */
        fogFrom: z.ZodOptional<z.ZodObject<{
            color: z.ZodString;
            near: z.ZodNumber;
            far: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            color: string;
            near: number;
            far: number;
        }, {
            color: string;
            near: number;
            far: number;
        }>>;
        /** Fog at the end of an environment transition (OBJ-214). */
        fogTo: z.ZodOptional<z.ZodObject<{
            color: z.ZodString;
            near: z.ZodNumber;
            far: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            color: string;
            near: number;
            far: number;
        }, {
            color: string;
            near: number;
            far: number;
        }>>;
        /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
        shaftGeometry: z.ZodOptional<z.ZodString>;
        /** Camera path to use during the transition (OBJ-214). */
        cameraPath: z.ZodOptional<z.ZodString>;
        /** Ambient light hex color at the start of the transition (OBJ-214). */
        ambientLightFrom: z.ZodOptional<z.ZodString>;
        /** Ambient light hex color at the end of the transition (OBJ-214). */
        ambientLightTo: z.ZodOptional<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration: number;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration?: number | undefined;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }>, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration: number;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }, {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration?: number | undefined;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    }>>;
    planes: z.ZodRecord<z.ZodString, z.ZodObject<{
        src: z.ZodString;
        opacity: z.ZodDefault<z.ZodNumber>;
        position_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        rotation_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        scale: z.ZodDefault<z.ZodNumber>;
        /** Per-frame opacity keyframes. Must have at least 2 entries, sorted by ascending time, no duplicate times. */
        opacity_keyframes: z.ZodOptional<z.ZodEffects<z.ZodArray<z.ZodObject<{
            /** Normalized time within the scene [0, 1]. */
            time: z.ZodNumber;
            /** Opacity value [0, 1]. */
            value: z.ZodNumber;
            /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
        }, "strict", z.ZodTypeAny, {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }, {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }>, "many">, {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[], {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[]>>;
        /** OBJ-213: Per-plane animation keyframes (position, rotation, opacity, scale tracks) */
        animation: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            }, "strict", z.ZodTypeAny, {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
            }, "strict", z.ZodTypeAny, {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
            scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                time: z.ZodNumber;
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            } & {
                value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
            }, "strict", z.ZodTypeAny, {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        }, {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        }>, {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        }, {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        }>>;
    }, "strict", z.ZodTypeAny, {
        src: string;
        opacity: number;
        scale: number;
        position_override?: [number, number, number] | undefined;
        rotation_override?: [number, number, number] | undefined;
        opacity_keyframes?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        animation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        } | undefined;
    }, {
        src: string;
        opacity?: number | undefined;
        scale?: number | undefined;
        position_override?: [number, number, number] | undefined;
        rotation_override?: [number, number, number] | undefined;
        opacity_keyframes?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        animation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        } | undefined;
    }>>;
    hud: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        content: z.ZodString;
        anchor: z.ZodOptional<z.ZodEnum<["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"]>>;
        offsetX: z.ZodOptional<z.ZodNumber>;
        offsetY: z.ZodOptional<z.ZodNumber>;
        style: z.ZodOptional<z.ZodObject<{
            fontFamily: z.ZodOptional<z.ZodString>;
            fontSize: z.ZodOptional<z.ZodNumber>;
            fontWeight: z.ZodOptional<z.ZodString>;
            color: z.ZodOptional<z.ZodString>;
            backgroundColor: z.ZodOptional<z.ZodString>;
            padding: z.ZodOptional<z.ZodString>;
            borderRadius: z.ZodOptional<z.ZodNumber>;
            opacity: z.ZodOptional<z.ZodNumber>;
            textAlign: z.ZodOptional<z.ZodString>;
            maxWidth: z.ZodOptional<z.ZodNumber>;
            lineHeight: z.ZodOptional<z.ZodNumber>;
            textShadow: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            opacity?: number | undefined;
            color?: string | undefined;
            fontFamily?: string | undefined;
            fontSize?: number | undefined;
            fontWeight?: string | undefined;
            backgroundColor?: string | undefined;
            padding?: string | undefined;
            borderRadius?: number | undefined;
            textAlign?: string | undefined;
            maxWidth?: number | undefined;
            lineHeight?: number | undefined;
            textShadow?: string | undefined;
        }, {
            opacity?: number | undefined;
            color?: string | undefined;
            fontFamily?: string | undefined;
            fontSize?: number | undefined;
            fontWeight?: string | undefined;
            backgroundColor?: string | undefined;
            padding?: string | undefined;
            borderRadius?: number | undefined;
            textAlign?: string | undefined;
            maxWidth?: number | undefined;
            lineHeight?: number | undefined;
            textShadow?: string | undefined;
        }>>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        content: string;
        anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
        offsetX?: number | undefined;
        offsetY?: number | undefined;
        style?: {
            opacity?: number | undefined;
            color?: string | undefined;
            fontFamily?: string | undefined;
            fontSize?: number | undefined;
            fontWeight?: string | undefined;
            backgroundColor?: string | undefined;
            padding?: string | undefined;
            borderRadius?: number | undefined;
            textAlign?: string | undefined;
            maxWidth?: number | undefined;
            lineHeight?: number | undefined;
            textShadow?: string | undefined;
        } | undefined;
    }, {
        id: string;
        content: string;
        anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
        offsetX?: number | undefined;
        offsetY?: number | undefined;
        style?: {
            opacity?: number | undefined;
            color?: string | undefined;
            fontFamily?: string | undefined;
            fontSize?: number | undefined;
            fontWeight?: string | undefined;
            backgroundColor?: string | undefined;
            padding?: string | undefined;
            borderRadius?: number | undefined;
            textAlign?: string | undefined;
            maxWidth?: number | undefined;
            lineHeight?: number | undefined;
            textShadow?: string | undefined;
        } | undefined;
    }>, "many">>;
    object_pool: z.ZodOptional<z.ZodObject<{
        enabled: z.ZodBoolean;
        objects: z.ZodArray<z.ZodObject<{
            src: z.ZodString;
            slotType: z.ZodString;
            count: z.ZodNumber;
            id: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            slotType: string;
            count: number;
            id?: string | undefined;
        }, {
            src: string;
            slotType: string;
            count: number;
            id?: string | undefined;
        }>, "many">;
        recycleDistanceBehind: z.ZodDefault<z.ZodNumber>;
        spawnDistanceAhead: z.ZodDefault<z.ZodNumber>;
        recycleCheckInterval: z.ZodDefault<z.ZodNumber>;
        placementStrategy: z.ZodDefault<z.ZodEnum<["random_offset", "mirrored", "sequential"]>>;
        placementJitter: z.ZodDefault<z.ZodNumber>;
        spawning: z.ZodOptional<z.ZodArray<z.ZodObject<{
            poolObjectId: z.ZodString;
            spawnTrigger: z.ZodObject<{
                type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
                timeSeconds: z.ZodOptional<z.ZodNumber>;
                position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                aheadDistance: z.ZodDefault<z.ZodNumber>;
                aheadCount: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                type: "time" | "camera_position" | "frustum_ahead";
                aheadDistance: number;
                aheadCount: number;
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
            }, {
                type: "time" | "camera_position" | "frustum_ahead";
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
                aheadDistance?: number | undefined;
                aheadCount?: number | undefined;
            }>;
            despawnBehindDistance: z.ZodDefault<z.ZodNumber>;
            spawnPosition: z.ZodDefault<z.ZodUnion<[z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>, z.ZodLiteral<"auto">]>>;
            spawnAnimation: z.ZodOptional<z.ZodObject<{
                position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodNumber;
                }, "strict", z.ZodTypeAny, {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                }, "strict", z.ZodTypeAny, {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
            }, "strict", z.ZodTypeAny, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>>;
            despawnAnimation: z.ZodOptional<z.ZodObject<{
                position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodNumber;
                }, "strict", z.ZodTypeAny, {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                }, "strict", z.ZodTypeAny, {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
            }, "strict", z.ZodTypeAny, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            poolObjectId: string;
            spawnTrigger: {
                type: "time" | "camera_position" | "frustum_ahead";
                aheadDistance: number;
                aheadCount: number;
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
            };
            despawnBehindDistance: number;
            spawnPosition: [number, number, number] | "auto";
            spawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
            despawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }, {
            poolObjectId: string;
            spawnTrigger: {
                type: "time" | "camera_position" | "frustum_ahead";
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
                aheadDistance?: number | undefined;
                aheadCount?: number | undefined;
            };
            despawnBehindDistance?: number | undefined;
            spawnPosition?: [number, number, number] | "auto" | undefined;
            spawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
            despawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>, "many">>;
    }, "strict", z.ZodTypeAny, {
        enabled: boolean;
        objects: {
            src: string;
            slotType: string;
            count: number;
            id?: string | undefined;
        }[];
        recycleDistanceBehind: number;
        spawnDistanceAhead: number;
        recycleCheckInterval: number;
        placementStrategy: "random_offset" | "mirrored" | "sequential";
        placementJitter: number;
        spawning?: {
            poolObjectId: string;
            spawnTrigger: {
                type: "time" | "camera_position" | "frustum_ahead";
                aheadDistance: number;
                aheadCount: number;
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
            };
            despawnBehindDistance: number;
            spawnPosition: [number, number, number] | "auto";
            spawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
            despawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }[] | undefined;
    }, {
        enabled: boolean;
        objects: {
            src: string;
            slotType: string;
            count: number;
            id?: string | undefined;
        }[];
        recycleDistanceBehind?: number | undefined;
        spawnDistanceAhead?: number | undefined;
        recycleCheckInterval?: number | undefined;
        placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
        placementJitter?: number | undefined;
        spawning?: {
            poolObjectId: string;
            spawnTrigger: {
                type: "time" | "camera_position" | "frustum_ahead";
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
                aheadDistance?: number | undefined;
                aheadCount?: number | undefined;
            };
            despawnBehindDistance?: number | undefined;
            spawnPosition?: [number, number, number] | "auto" | undefined;
            spawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
            despawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }[] | undefined;
    }>>;
    scene_group: z.ZodOptional<z.ZodString>;
    narrative_tag: z.ZodOptional<z.ZodString>;
    continuous_with_previous: z.ZodDefault<z.ZodBoolean>;
}, "strict", z.ZodTypeAny, {
    id: string;
    duration: number;
    start_time: number;
    geometry: string;
    camera: string;
    planes: Record<string, {
        src: string;
        opacity: number;
        scale: number;
        position_override?: [number, number, number] | undefined;
        rotation_override?: [number, number, number] | undefined;
        opacity_keyframes?: {
            value: number;
            time: number;
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        }[] | undefined;
        animation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
        } | undefined;
    }>;
    continuous_with_previous: boolean;
    camera_params?: {
        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
        speed: number;
        fov_start?: number | undefined;
        fov_end?: number | undefined;
        offset?: [number, number, number] | undefined;
        visualize_camera?: string | undefined;
        physics?: {
            enabled: boolean;
            profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
            mass?: number | undefined;
            stiffness?: number | undefined;
            attractorStrength?: number | undefined;
            drag?: number | undefined;
            lookAtSmoothing?: number | undefined;
            maxSpeed?: number | undefined;
            attractorLeadTime?: number | undefined;
            springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
        } | undefined;
        composite_path?: {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }[] | undefined;
        orbitCenter?: [number, number, number] | undefined;
        lookAtTarget?: [number, number, number] | undefined;
        orbitRadius?: number | undefined;
        elevationOffset?: number | undefined;
    } | undefined;
    transition_in?: {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration: number;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    } | undefined;
    transition_out?: {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration: number;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    } | undefined;
    hud?: {
        id: string;
        content: string;
        anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
        offsetX?: number | undefined;
        offsetY?: number | undefined;
        style?: {
            opacity?: number | undefined;
            color?: string | undefined;
            fontFamily?: string | undefined;
            fontSize?: number | undefined;
            fontWeight?: string | undefined;
            backgroundColor?: string | undefined;
            padding?: string | undefined;
            borderRadius?: number | undefined;
            textAlign?: string | undefined;
            maxWidth?: number | undefined;
            lineHeight?: number | undefined;
            textShadow?: string | undefined;
        } | undefined;
    }[] | undefined;
    object_pool?: {
        enabled: boolean;
        objects: {
            src: string;
            slotType: string;
            count: number;
            id?: string | undefined;
        }[];
        recycleDistanceBehind: number;
        spawnDistanceAhead: number;
        recycleCheckInterval: number;
        placementStrategy: "random_offset" | "mirrored" | "sequential";
        placementJitter: number;
        spawning?: {
            poolObjectId: string;
            spawnTrigger: {
                type: "time" | "camera_position" | "frustum_ahead";
                aheadDistance: number;
                aheadCount: number;
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
            };
            despawnBehindDistance: number;
            spawnPosition: [number, number, number] | "auto";
            spawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
            despawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }[] | undefined;
    } | undefined;
    scene_group?: string | undefined;
    narrative_tag?: string | undefined;
}, {
    id: string;
    duration: number;
    start_time: number;
    geometry: string;
    camera: string;
    planes: Record<string, {
        src: string;
        opacity?: number | undefined;
        scale?: number | undefined;
        position_override?: [number, number, number] | undefined;
        rotation_override?: [number, number, number] | undefined;
        opacity_keyframes?: {
            value: number;
            time: number;
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        }[] | undefined;
        animation?: {
            position?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            rotation?: {
                value: [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            opacity?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            scale?: {
                value: number | [number, number, number];
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
        } | undefined;
    }>;
    camera_params?: {
        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
        speed?: number | undefined;
        fov_start?: number | undefined;
        fov_end?: number | undefined;
        offset?: [number, number, number] | undefined;
        visualize_camera?: string | undefined;
        physics?: {
            enabled?: boolean | undefined;
            profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
            mass?: number | undefined;
            stiffness?: number | undefined;
            attractorStrength?: number | undefined;
            drag?: number | undefined;
            lookAtSmoothing?: number | undefined;
            maxSpeed?: number | undefined;
            attractorLeadTime?: number | undefined;
            springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
        } | undefined;
        composite_path?: {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }[] | undefined;
        orbitCenter?: [number, number, number] | undefined;
        lookAtTarget?: [number, number, number] | undefined;
        orbitRadius?: number | undefined;
        elevationOffset?: number | undefined;
    } | undefined;
    transition_in?: {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration?: number | undefined;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    } | undefined;
    transition_out?: {
        type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
        duration?: number | undefined;
        fogFrom?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        fogTo?: {
            color: string;
            near: number;
            far: number;
        } | undefined;
        shaftGeometry?: string | undefined;
        cameraPath?: string | undefined;
        ambientLightFrom?: string | undefined;
        ambientLightTo?: string | undefined;
    } | undefined;
    hud?: {
        id: string;
        content: string;
        anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
        offsetX?: number | undefined;
        offsetY?: number | undefined;
        style?: {
            opacity?: number | undefined;
            color?: string | undefined;
            fontFamily?: string | undefined;
            fontSize?: number | undefined;
            fontWeight?: string | undefined;
            backgroundColor?: string | undefined;
            padding?: string | undefined;
            borderRadius?: number | undefined;
            textAlign?: string | undefined;
            maxWidth?: number | undefined;
            lineHeight?: number | undefined;
            textShadow?: string | undefined;
        } | undefined;
    }[] | undefined;
    object_pool?: {
        enabled: boolean;
        objects: {
            src: string;
            slotType: string;
            count: number;
            id?: string | undefined;
        }[];
        recycleDistanceBehind?: number | undefined;
        spawnDistanceAhead?: number | undefined;
        recycleCheckInterval?: number | undefined;
        placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
        placementJitter?: number | undefined;
        spawning?: {
            poolObjectId: string;
            spawnTrigger: {
                type: "time" | "camera_position" | "frustum_ahead";
                position?: [number, number, number] | undefined;
                timeSeconds?: number | undefined;
                aheadDistance?: number | undefined;
                aheadCount?: number | undefined;
            };
            despawnBehindDistance?: number | undefined;
            spawnPosition?: [number, number, number] | "auto" | undefined;
            spawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
            despawnAnimation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }[] | undefined;
    } | undefined;
    scene_group?: string | undefined;
    narrative_tag?: string | undefined;
    continuous_with_previous?: boolean | undefined;
}>;
export type Scene = z.infer<typeof SceneSchema>;
/** Fog configuration within an oner region */
export declare const OnerFogConfigSchema: z.ZodObject<{
    color: z.ZodString;
    near: z.ZodNumber;
    far: z.ZodNumber;
}, "strict", z.ZodTypeAny, {
    color: string;
    near: number;
    far: number;
}, {
    color: string;
    near: number;
    far: number;
}>;
export type OnerFogConfig = z.infer<typeof OnerFogConfigSchema>;
/** Pool object definition within an oner region (mirrors PooledObjectDef but with manifest-level field names) */
export declare const OnerPoolObjectSchema: z.ZodObject<{
    src: z.ZodString;
    slot_type: z.ZodString;
    count: z.ZodNumber;
}, "strict", z.ZodTypeAny, {
    src: string;
    count: number;
    slot_type: string;
}, {
    src: string;
    count: number;
    slot_type: string;
}>;
export type OnerPoolObject = z.infer<typeof OnerPoolObjectSchema>;
/** A sub-environment region within a oner */
export declare const OnerRegionSchema: z.ZodEffects<z.ZodObject<{
    id: z.ZodString;
    startT: z.ZodNumber;
    endT: z.ZodNumber;
    panoramaTexture: z.ZodString;
    fogConfig: z.ZodObject<{
        color: z.ZodString;
        near: z.ZodNumber;
        far: z.ZodNumber;
    }, "strict", z.ZodTypeAny, {
        color: string;
        near: number;
        far: number;
    }, {
        color: string;
        near: number;
        far: number;
    }>;
    poolObjects: z.ZodArray<z.ZodObject<{
        src: z.ZodString;
        slot_type: z.ZodString;
        count: z.ZodNumber;
    }, "strict", z.ZodTypeAny, {
        src: string;
        count: number;
        slot_type: string;
    }, {
        src: string;
        count: number;
        slot_type: string;
    }>, "many">;
    floorTexture: z.ZodOptional<z.ZodString>;
    ambientColor: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    id: string;
    startT: number;
    endT: number;
    panoramaTexture: string;
    fogConfig: {
        color: string;
        near: number;
        far: number;
    };
    poolObjects: {
        src: string;
        count: number;
        slot_type: string;
    }[];
    floorTexture?: string | undefined;
    ambientColor?: string | undefined;
}, {
    id: string;
    startT: number;
    endT: number;
    panoramaTexture: string;
    fogConfig: {
        color: string;
        near: number;
        far: number;
    };
    poolObjects: {
        src: string;
        count: number;
        slot_type: string;
    }[];
    floorTexture?: string | undefined;
    ambientColor?: string | undefined;
}>, {
    id: string;
    startT: number;
    endT: number;
    panoramaTexture: string;
    fogConfig: {
        color: string;
        near: number;
        far: number;
    };
    poolObjects: {
        src: string;
        count: number;
        slot_type: string;
    }[];
    floorTexture?: string | undefined;
    ambientColor?: string | undefined;
}, {
    id: string;
    startT: number;
    endT: number;
    panoramaTexture: string;
    fogConfig: {
        color: string;
        near: number;
        far: number;
    };
    poolObjects: {
        src: string;
        count: number;
        slot_type: string;
    }[];
    floorTexture?: string | undefined;
    ambientColor?: string | undefined;
}>;
export type OnerRegionManifest = z.infer<typeof OnerRegionSchema>;
/** Oner configuration block at the top level of the manifest */
export declare const OnerSchema: z.ZodObject<{
    backdropRadius: z.ZodDefault<z.ZodNumber>;
    transitionDuration: z.ZodDefault<z.ZodNumber>;
    physicsProfile: z.ZodOptional<z.ZodString>;
    compositeCamera: z.ZodObject<{
        segments: z.ZodArray<z.ZodEffects<z.ZodObject<{
            path: z.ZodString;
            pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
            startT: z.ZodNumber;
            endT: z.ZodNumber;
            blendIn: z.ZodDefault<z.ZodNumber>;
            blendOut: z.ZodDefault<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }, {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }>, {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }, {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }>, "many">;
        blendEasing: z.ZodDefault<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        segments: {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }[];
        blendEasing: string;
    }, {
        segments: {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }[];
        blendEasing?: string | undefined;
    }>;
    regions: z.ZodArray<z.ZodEffects<z.ZodObject<{
        id: z.ZodString;
        startT: z.ZodNumber;
        endT: z.ZodNumber;
        panoramaTexture: z.ZodString;
        fogConfig: z.ZodObject<{
            color: z.ZodString;
            near: z.ZodNumber;
            far: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            color: string;
            near: number;
            far: number;
        }, {
            color: string;
            near: number;
            far: number;
        }>;
        poolObjects: z.ZodArray<z.ZodObject<{
            src: z.ZodString;
            slot_type: z.ZodString;
            count: z.ZodNumber;
        }, "strict", z.ZodTypeAny, {
            src: string;
            count: number;
            slot_type: string;
        }, {
            src: string;
            count: number;
            slot_type: string;
        }>, "many">;
        floorTexture: z.ZodOptional<z.ZodString>;
        ambientColor: z.ZodOptional<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        startT: number;
        endT: number;
        panoramaTexture: string;
        fogConfig: {
            color: string;
            near: number;
            far: number;
        };
        poolObjects: {
            src: string;
            count: number;
            slot_type: string;
        }[];
        floorTexture?: string | undefined;
        ambientColor?: string | undefined;
    }, {
        id: string;
        startT: number;
        endT: number;
        panoramaTexture: string;
        fogConfig: {
            color: string;
            near: number;
            far: number;
        };
        poolObjects: {
            src: string;
            count: number;
            slot_type: string;
        }[];
        floorTexture?: string | undefined;
        ambientColor?: string | undefined;
    }>, {
        id: string;
        startT: number;
        endT: number;
        panoramaTexture: string;
        fogConfig: {
            color: string;
            near: number;
            far: number;
        };
        poolObjects: {
            src: string;
            count: number;
            slot_type: string;
        }[];
        floorTexture?: string | undefined;
        ambientColor?: string | undefined;
    }, {
        id: string;
        startT: number;
        endT: number;
        panoramaTexture: string;
        fogConfig: {
            color: string;
            near: number;
            far: number;
        };
        poolObjects: {
            src: string;
            count: number;
            slot_type: string;
        }[];
        floorTexture?: string | undefined;
        ambientColor?: string | undefined;
    }>, "many">;
}, "strict", z.ZodTypeAny, {
    backdropRadius: number;
    transitionDuration: number;
    compositeCamera: {
        segments: {
            path: string;
            startT: number;
            endT: number;
            blendIn: number;
            blendOut: number;
            pathConfig?: Record<string, any> | undefined;
        }[];
        blendEasing: string;
    };
    regions: {
        id: string;
        startT: number;
        endT: number;
        panoramaTexture: string;
        fogConfig: {
            color: string;
            near: number;
            far: number;
        };
        poolObjects: {
            src: string;
            count: number;
            slot_type: string;
        }[];
        floorTexture?: string | undefined;
        ambientColor?: string | undefined;
    }[];
    physicsProfile?: string | undefined;
}, {
    compositeCamera: {
        segments: {
            path: string;
            startT: number;
            endT: number;
            pathConfig?: Record<string, any> | undefined;
            blendIn?: number | undefined;
            blendOut?: number | undefined;
        }[];
        blendEasing?: string | undefined;
    };
    regions: {
        id: string;
        startT: number;
        endT: number;
        panoramaTexture: string;
        fogConfig: {
            color: string;
            near: number;
            far: number;
        };
        poolObjects: {
            src: string;
            count: number;
            slot_type: string;
        }[];
        floorTexture?: string | undefined;
        ambientColor?: string | undefined;
    }[];
    backdropRadius?: number | undefined;
    transitionDuration?: number | undefined;
    physicsProfile?: string | undefined;
}>;
export type OnerManifest = z.infer<typeof OnerSchema>;
/** Top-level manifest — OBJ-215: added optional oner block */
export declare const ManifestSchema: z.ZodObject<{
    version: z.ZodLiteral<"3.0">;
    composition: z.ZodObject<{
        width: z.ZodNumber;
        height: z.ZodNumber;
        fps: z.ZodNumber;
        audio: z.ZodOptional<z.ZodObject<{
            src: z.ZodString;
            volume: z.ZodDefault<z.ZodNumber>;
            duration: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            volume: number;
            duration?: number | undefined;
        }, {
            src: string;
            volume?: number | undefined;
            duration?: number | undefined;
        }>>;
        mode: z.ZodDefault<z.ZodEnum<["standard", "oner"]>>;
    }, "strict", z.ZodTypeAny, {
        width: number;
        height: number;
        fps: number;
        mode: "standard" | "oner";
        audio?: {
            src: string;
            volume: number;
            duration?: number | undefined;
        } | undefined;
    }, {
        width: number;
        height: number;
        fps: number;
        audio?: {
            src: string;
            volume?: number | undefined;
            duration?: number | undefined;
        } | undefined;
        mode?: "standard" | "oner" | undefined;
    }>;
    scenes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        duration: z.ZodNumber;
        start_time: z.ZodNumber;
        geometry: z.ZodString;
        camera: z.ZodString;
        camera_params: z.ZodOptional<z.ZodObject<{
            speed: z.ZodDefault<z.ZodNumber>;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            fov_start: z.ZodOptional<z.ZodNumber>;
            fov_end: z.ZodOptional<z.ZodNumber>;
            offset: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            visualize_camera: z.ZodOptional<z.ZodString>;
            physics: z.ZodOptional<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                profile: z.ZodOptional<z.ZodEnum<["fpv_aggressive", "fpv_cinematic", "fpv_gentle", "drone_whip", "crane_heavy"]>>;
                mass: z.ZodOptional<z.ZodNumber>;
                stiffness: z.ZodOptional<z.ZodNumber>;
                attractorStrength: z.ZodOptional<z.ZodNumber>;
                drag: z.ZodOptional<z.ZodNumber>;
                lookAtSmoothing: z.ZodOptional<z.ZodNumber>;
                maxSpeed: z.ZodOptional<z.ZodNumber>;
                attractorLeadTime: z.ZodOptional<z.ZodNumber>;
                springMode: z.ZodOptional<z.ZodEnum<["critical", "underdamped", "overdamped", "custom"]>>;
            }, "strict", z.ZodTypeAny, {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            }, {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            }>>;
            composite_path: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
                path: z.ZodString;
                pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
                startT: z.ZodNumber;
                endT: z.ZodNumber;
                blendIn: z.ZodDefault<z.ZodNumber>;
                blendOut: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, "many">>;
            orbitCenter: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            lookAtTarget: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            orbitRadius: z.ZodOptional<z.ZodNumber>;
            elevationOffset: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            speed: number;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        }, {
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            speed?: number | undefined;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        }>>;
        transition_in: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
            duration: z.ZodDefault<z.ZodNumber>;
            /** Fog at the start of an environment transition (OBJ-214). */
            fogFrom: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Fog at the end of an environment transition (OBJ-214). */
            fogTo: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
            shaftGeometry: z.ZodOptional<z.ZodString>;
            /** Camera path to use during the transition (OBJ-214). */
            cameraPath: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the start of the transition (OBJ-214). */
            ambientLightFrom: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the end of the transition (OBJ-214). */
            ambientLightTo: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>>;
        transition_out: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
            duration: z.ZodDefault<z.ZodNumber>;
            /** Fog at the start of an environment transition (OBJ-214). */
            fogFrom: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Fog at the end of an environment transition (OBJ-214). */
            fogTo: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
            shaftGeometry: z.ZodOptional<z.ZodString>;
            /** Camera path to use during the transition (OBJ-214). */
            cameraPath: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the start of the transition (OBJ-214). */
            ambientLightFrom: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the end of the transition (OBJ-214). */
            ambientLightTo: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>>;
        planes: z.ZodRecord<z.ZodString, z.ZodObject<{
            src: z.ZodString;
            opacity: z.ZodDefault<z.ZodNumber>;
            position_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            rotation_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            scale: z.ZodDefault<z.ZodNumber>;
            /** Per-frame opacity keyframes. Must have at least 2 entries, sorted by ascending time, no duplicate times. */
            opacity_keyframes: z.ZodOptional<z.ZodEffects<z.ZodArray<z.ZodObject<{
                /** Normalized time within the scene [0, 1]. */
                time: z.ZodNumber;
                /** Opacity value [0, 1]. */
                value: z.ZodNumber;
                /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            }, "strict", z.ZodTypeAny, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[], {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[]>>;
            /** OBJ-213: Per-plane animation keyframes (position, rotation, opacity, scale tracks) */
            animation: z.ZodOptional<z.ZodEffects<z.ZodObject<{
                position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodNumber;
                }, "strict", z.ZodTypeAny, {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                }, "strict", z.ZodTypeAny, {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
            }, "strict", z.ZodTypeAny, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            opacity: number;
            scale: number;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }, {
            src: string;
            opacity?: number | undefined;
            scale?: number | undefined;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>>;
        hud: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            content: z.ZodString;
            anchor: z.ZodOptional<z.ZodEnum<["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"]>>;
            offsetX: z.ZodOptional<z.ZodNumber>;
            offsetY: z.ZodOptional<z.ZodNumber>;
            style: z.ZodOptional<z.ZodObject<{
                fontFamily: z.ZodOptional<z.ZodString>;
                fontSize: z.ZodOptional<z.ZodNumber>;
                fontWeight: z.ZodOptional<z.ZodString>;
                color: z.ZodOptional<z.ZodString>;
                backgroundColor: z.ZodOptional<z.ZodString>;
                padding: z.ZodOptional<z.ZodString>;
                borderRadius: z.ZodOptional<z.ZodNumber>;
                opacity: z.ZodOptional<z.ZodNumber>;
                textAlign: z.ZodOptional<z.ZodString>;
                maxWidth: z.ZodOptional<z.ZodNumber>;
                lineHeight: z.ZodOptional<z.ZodNumber>;
                textShadow: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            }, {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }, {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }>, "many">>;
        object_pool: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodBoolean;
            objects: z.ZodArray<z.ZodObject<{
                src: z.ZodString;
                slotType: z.ZodString;
                count: z.ZodNumber;
                id: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }, {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }>, "many">;
            recycleDistanceBehind: z.ZodDefault<z.ZodNumber>;
            spawnDistanceAhead: z.ZodDefault<z.ZodNumber>;
            recycleCheckInterval: z.ZodDefault<z.ZodNumber>;
            placementStrategy: z.ZodDefault<z.ZodEnum<["random_offset", "mirrored", "sequential"]>>;
            placementJitter: z.ZodDefault<z.ZodNumber>;
            spawning: z.ZodOptional<z.ZodArray<z.ZodObject<{
                poolObjectId: z.ZodString;
                spawnTrigger: z.ZodObject<{
                    type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
                    timeSeconds: z.ZodOptional<z.ZodNumber>;
                    position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                    aheadDistance: z.ZodDefault<z.ZodNumber>;
                    aheadCount: z.ZodDefault<z.ZodNumber>;
                }, "strict", z.ZodTypeAny, {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                }, {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                }>;
                despawnBehindDistance: z.ZodDefault<z.ZodNumber>;
                spawnPosition: z.ZodDefault<z.ZodUnion<[z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>, z.ZodLiteral<"auto">]>>;
                spawnAnimation: z.ZodOptional<z.ZodObject<{
                    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodNumber;
                    }, "strict", z.ZodTypeAny, {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                    }, "strict", z.ZodTypeAny, {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                }, "strict", z.ZodTypeAny, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                }, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                }>>;
                despawnAnimation: z.ZodOptional<z.ZodObject<{
                    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodNumber;
                    }, "strict", z.ZodTypeAny, {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                    }, "strict", z.ZodTypeAny, {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                }, "strict", z.ZodTypeAny, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                }, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                }>>;
            }, "strict", z.ZodTypeAny, {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }, {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind: number;
            spawnDistanceAhead: number;
            recycleCheckInterval: number;
            placementStrategy: "random_offset" | "mirrored" | "sequential";
            placementJitter: number;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        }, {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind?: number | undefined;
            spawnDistanceAhead?: number | undefined;
            recycleCheckInterval?: number | undefined;
            placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
            placementJitter?: number | undefined;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        }>>;
        scene_group: z.ZodOptional<z.ZodString>;
        narrative_tag: z.ZodOptional<z.ZodString>;
        continuous_with_previous: z.ZodDefault<z.ZodBoolean>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        duration: number;
        start_time: number;
        geometry: string;
        camera: string;
        planes: Record<string, {
            src: string;
            opacity: number;
            scale: number;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }>;
        continuous_with_previous: boolean;
        camera_params?: {
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            speed: number;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        } | undefined;
        transition_in?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        transition_out?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        hud?: {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }[] | undefined;
        object_pool?: {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind: number;
            spawnDistanceAhead: number;
            recycleCheckInterval: number;
            placementStrategy: "random_offset" | "mirrored" | "sequential";
            placementJitter: number;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        } | undefined;
        scene_group?: string | undefined;
        narrative_tag?: string | undefined;
    }, {
        id: string;
        duration: number;
        start_time: number;
        geometry: string;
        camera: string;
        planes: Record<string, {
            src: string;
            opacity?: number | undefined;
            scale?: number | undefined;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>;
        camera_params?: {
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            speed?: number | undefined;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        } | undefined;
        transition_in?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        transition_out?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        hud?: {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }[] | undefined;
        object_pool?: {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind?: number | undefined;
            spawnDistanceAhead?: number | undefined;
            recycleCheckInterval?: number | undefined;
            placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
            placementJitter?: number | undefined;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        } | undefined;
        scene_group?: string | undefined;
        narrative_tag?: string | undefined;
        continuous_with_previous?: boolean | undefined;
    }>, "many">;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    oner: z.ZodOptional<z.ZodObject<{
        backdropRadius: z.ZodDefault<z.ZodNumber>;
        transitionDuration: z.ZodDefault<z.ZodNumber>;
        physicsProfile: z.ZodOptional<z.ZodString>;
        compositeCamera: z.ZodObject<{
            segments: z.ZodArray<z.ZodEffects<z.ZodObject<{
                path: z.ZodString;
                pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
                startT: z.ZodNumber;
                endT: z.ZodNumber;
                blendIn: z.ZodDefault<z.ZodNumber>;
                blendOut: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, "many">;
            blendEasing: z.ZodDefault<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            segments: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[];
            blendEasing: string;
        }, {
            segments: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[];
            blendEasing?: string | undefined;
        }>;
        regions: z.ZodArray<z.ZodEffects<z.ZodObject<{
            id: z.ZodString;
            startT: z.ZodNumber;
            endT: z.ZodNumber;
            panoramaTexture: z.ZodString;
            fogConfig: z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>;
            poolObjects: z.ZodArray<z.ZodObject<{
                src: z.ZodString;
                slot_type: z.ZodString;
                count: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                src: string;
                count: number;
                slot_type: string;
            }, {
                src: string;
                count: number;
                slot_type: string;
            }>, "many">;
            floorTexture: z.ZodOptional<z.ZodString>;
            ambientColor: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }>, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }>, "many">;
    }, "strict", z.ZodTypeAny, {
        backdropRadius: number;
        transitionDuration: number;
        compositeCamera: {
            segments: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[];
            blendEasing: string;
        };
        regions: {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }[];
        physicsProfile?: string | undefined;
    }, {
        compositeCamera: {
            segments: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[];
            blendEasing?: string | undefined;
        };
        regions: {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }[];
        backdropRadius?: number | undefined;
        transitionDuration?: number | undefined;
        physicsProfile?: string | undefined;
    }>>;
}, "passthrough", z.ZodTypeAny, z.objectOutputType<{
    version: z.ZodLiteral<"3.0">;
    composition: z.ZodObject<{
        width: z.ZodNumber;
        height: z.ZodNumber;
        fps: z.ZodNumber;
        audio: z.ZodOptional<z.ZodObject<{
            src: z.ZodString;
            volume: z.ZodDefault<z.ZodNumber>;
            duration: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            volume: number;
            duration?: number | undefined;
        }, {
            src: string;
            volume?: number | undefined;
            duration?: number | undefined;
        }>>;
        mode: z.ZodDefault<z.ZodEnum<["standard", "oner"]>>;
    }, "strict", z.ZodTypeAny, {
        width: number;
        height: number;
        fps: number;
        mode: "standard" | "oner";
        audio?: {
            src: string;
            volume: number;
            duration?: number | undefined;
        } | undefined;
    }, {
        width: number;
        height: number;
        fps: number;
        audio?: {
            src: string;
            volume?: number | undefined;
            duration?: number | undefined;
        } | undefined;
        mode?: "standard" | "oner" | undefined;
    }>;
    scenes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        duration: z.ZodNumber;
        start_time: z.ZodNumber;
        geometry: z.ZodString;
        camera: z.ZodString;
        camera_params: z.ZodOptional<z.ZodObject<{
            speed: z.ZodDefault<z.ZodNumber>;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            fov_start: z.ZodOptional<z.ZodNumber>;
            fov_end: z.ZodOptional<z.ZodNumber>;
            offset: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            visualize_camera: z.ZodOptional<z.ZodString>;
            physics: z.ZodOptional<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                profile: z.ZodOptional<z.ZodEnum<["fpv_aggressive", "fpv_cinematic", "fpv_gentle", "drone_whip", "crane_heavy"]>>;
                mass: z.ZodOptional<z.ZodNumber>;
                stiffness: z.ZodOptional<z.ZodNumber>;
                attractorStrength: z.ZodOptional<z.ZodNumber>;
                drag: z.ZodOptional<z.ZodNumber>;
                lookAtSmoothing: z.ZodOptional<z.ZodNumber>;
                maxSpeed: z.ZodOptional<z.ZodNumber>;
                attractorLeadTime: z.ZodOptional<z.ZodNumber>;
                springMode: z.ZodOptional<z.ZodEnum<["critical", "underdamped", "overdamped", "custom"]>>;
            }, "strict", z.ZodTypeAny, {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            }, {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            }>>;
            composite_path: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
                path: z.ZodString;
                pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
                startT: z.ZodNumber;
                endT: z.ZodNumber;
                blendIn: z.ZodDefault<z.ZodNumber>;
                blendOut: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, "many">>;
            orbitCenter: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            lookAtTarget: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            orbitRadius: z.ZodOptional<z.ZodNumber>;
            elevationOffset: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            speed: number;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        }, {
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            speed?: number | undefined;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        }>>;
        transition_in: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
            duration: z.ZodDefault<z.ZodNumber>;
            /** Fog at the start of an environment transition (OBJ-214). */
            fogFrom: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Fog at the end of an environment transition (OBJ-214). */
            fogTo: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
            shaftGeometry: z.ZodOptional<z.ZodString>;
            /** Camera path to use during the transition (OBJ-214). */
            cameraPath: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the start of the transition (OBJ-214). */
            ambientLightFrom: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the end of the transition (OBJ-214). */
            ambientLightTo: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>>;
        transition_out: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
            duration: z.ZodDefault<z.ZodNumber>;
            /** Fog at the start of an environment transition (OBJ-214). */
            fogFrom: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Fog at the end of an environment transition (OBJ-214). */
            fogTo: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
            shaftGeometry: z.ZodOptional<z.ZodString>;
            /** Camera path to use during the transition (OBJ-214). */
            cameraPath: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the start of the transition (OBJ-214). */
            ambientLightFrom: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the end of the transition (OBJ-214). */
            ambientLightTo: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>>;
        planes: z.ZodRecord<z.ZodString, z.ZodObject<{
            src: z.ZodString;
            opacity: z.ZodDefault<z.ZodNumber>;
            position_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            rotation_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            scale: z.ZodDefault<z.ZodNumber>;
            /** Per-frame opacity keyframes. Must have at least 2 entries, sorted by ascending time, no duplicate times. */
            opacity_keyframes: z.ZodOptional<z.ZodEffects<z.ZodArray<z.ZodObject<{
                /** Normalized time within the scene [0, 1]. */
                time: z.ZodNumber;
                /** Opacity value [0, 1]. */
                value: z.ZodNumber;
                /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            }, "strict", z.ZodTypeAny, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[], {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[]>>;
            /** OBJ-213: Per-plane animation keyframes (position, rotation, opacity, scale tracks) */
            animation: z.ZodOptional<z.ZodEffects<z.ZodObject<{
                position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodNumber;
                }, "strict", z.ZodTypeAny, {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                }, "strict", z.ZodTypeAny, {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
            }, "strict", z.ZodTypeAny, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            opacity: number;
            scale: number;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }, {
            src: string;
            opacity?: number | undefined;
            scale?: number | undefined;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>>;
        hud: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            content: z.ZodString;
            anchor: z.ZodOptional<z.ZodEnum<["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"]>>;
            offsetX: z.ZodOptional<z.ZodNumber>;
            offsetY: z.ZodOptional<z.ZodNumber>;
            style: z.ZodOptional<z.ZodObject<{
                fontFamily: z.ZodOptional<z.ZodString>;
                fontSize: z.ZodOptional<z.ZodNumber>;
                fontWeight: z.ZodOptional<z.ZodString>;
                color: z.ZodOptional<z.ZodString>;
                backgroundColor: z.ZodOptional<z.ZodString>;
                padding: z.ZodOptional<z.ZodString>;
                borderRadius: z.ZodOptional<z.ZodNumber>;
                opacity: z.ZodOptional<z.ZodNumber>;
                textAlign: z.ZodOptional<z.ZodString>;
                maxWidth: z.ZodOptional<z.ZodNumber>;
                lineHeight: z.ZodOptional<z.ZodNumber>;
                textShadow: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            }, {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }, {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }>, "many">>;
        object_pool: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodBoolean;
            objects: z.ZodArray<z.ZodObject<{
                src: z.ZodString;
                slotType: z.ZodString;
                count: z.ZodNumber;
                id: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }, {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }>, "many">;
            recycleDistanceBehind: z.ZodDefault<z.ZodNumber>;
            spawnDistanceAhead: z.ZodDefault<z.ZodNumber>;
            recycleCheckInterval: z.ZodDefault<z.ZodNumber>;
            placementStrategy: z.ZodDefault<z.ZodEnum<["random_offset", "mirrored", "sequential"]>>;
            placementJitter: z.ZodDefault<z.ZodNumber>;
            spawning: z.ZodOptional<z.ZodArray<z.ZodObject<{
                poolObjectId: z.ZodString;
                spawnTrigger: z.ZodObject<{
                    type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
                    timeSeconds: z.ZodOptional<z.ZodNumber>;
                    position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                    aheadDistance: z.ZodDefault<z.ZodNumber>;
                    aheadCount: z.ZodDefault<z.ZodNumber>;
                }, "strict", z.ZodTypeAny, {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                }, {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                }>;
                despawnBehindDistance: z.ZodDefault<z.ZodNumber>;
                spawnPosition: z.ZodDefault<z.ZodUnion<[z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>, z.ZodLiteral<"auto">]>>;
                spawnAnimation: z.ZodOptional<z.ZodObject<{
                    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodNumber;
                    }, "strict", z.ZodTypeAny, {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                    }, "strict", z.ZodTypeAny, {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                }, "strict", z.ZodTypeAny, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                }, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                }>>;
                despawnAnimation: z.ZodOptional<z.ZodObject<{
                    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodNumber;
                    }, "strict", z.ZodTypeAny, {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                    }, "strict", z.ZodTypeAny, {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                }, "strict", z.ZodTypeAny, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                }, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                }>>;
            }, "strict", z.ZodTypeAny, {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }, {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind: number;
            spawnDistanceAhead: number;
            recycleCheckInterval: number;
            placementStrategy: "random_offset" | "mirrored" | "sequential";
            placementJitter: number;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        }, {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind?: number | undefined;
            spawnDistanceAhead?: number | undefined;
            recycleCheckInterval?: number | undefined;
            placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
            placementJitter?: number | undefined;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        }>>;
        scene_group: z.ZodOptional<z.ZodString>;
        narrative_tag: z.ZodOptional<z.ZodString>;
        continuous_with_previous: z.ZodDefault<z.ZodBoolean>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        duration: number;
        start_time: number;
        geometry: string;
        camera: string;
        planes: Record<string, {
            src: string;
            opacity: number;
            scale: number;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }>;
        continuous_with_previous: boolean;
        camera_params?: {
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            speed: number;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        } | undefined;
        transition_in?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        transition_out?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        hud?: {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }[] | undefined;
        object_pool?: {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind: number;
            spawnDistanceAhead: number;
            recycleCheckInterval: number;
            placementStrategy: "random_offset" | "mirrored" | "sequential";
            placementJitter: number;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        } | undefined;
        scene_group?: string | undefined;
        narrative_tag?: string | undefined;
    }, {
        id: string;
        duration: number;
        start_time: number;
        geometry: string;
        camera: string;
        planes: Record<string, {
            src: string;
            opacity?: number | undefined;
            scale?: number | undefined;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>;
        camera_params?: {
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            speed?: number | undefined;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        } | undefined;
        transition_in?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        transition_out?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        hud?: {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }[] | undefined;
        object_pool?: {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind?: number | undefined;
            spawnDistanceAhead?: number | undefined;
            recycleCheckInterval?: number | undefined;
            placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
            placementJitter?: number | undefined;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        } | undefined;
        scene_group?: string | undefined;
        narrative_tag?: string | undefined;
        continuous_with_previous?: boolean | undefined;
    }>, "many">;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    oner: z.ZodOptional<z.ZodObject<{
        backdropRadius: z.ZodDefault<z.ZodNumber>;
        transitionDuration: z.ZodDefault<z.ZodNumber>;
        physicsProfile: z.ZodOptional<z.ZodString>;
        compositeCamera: z.ZodObject<{
            segments: z.ZodArray<z.ZodEffects<z.ZodObject<{
                path: z.ZodString;
                pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
                startT: z.ZodNumber;
                endT: z.ZodNumber;
                blendIn: z.ZodDefault<z.ZodNumber>;
                blendOut: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, "many">;
            blendEasing: z.ZodDefault<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            segments: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[];
            blendEasing: string;
        }, {
            segments: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[];
            blendEasing?: string | undefined;
        }>;
        regions: z.ZodArray<z.ZodEffects<z.ZodObject<{
            id: z.ZodString;
            startT: z.ZodNumber;
            endT: z.ZodNumber;
            panoramaTexture: z.ZodString;
            fogConfig: z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>;
            poolObjects: z.ZodArray<z.ZodObject<{
                src: z.ZodString;
                slot_type: z.ZodString;
                count: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                src: string;
                count: number;
                slot_type: string;
            }, {
                src: string;
                count: number;
                slot_type: string;
            }>, "many">;
            floorTexture: z.ZodOptional<z.ZodString>;
            ambientColor: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }>, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }>, "many">;
    }, "strict", z.ZodTypeAny, {
        backdropRadius: number;
        transitionDuration: number;
        compositeCamera: {
            segments: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[];
            blendEasing: string;
        };
        regions: {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }[];
        physicsProfile?: string | undefined;
    }, {
        compositeCamera: {
            segments: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[];
            blendEasing?: string | undefined;
        };
        regions: {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }[];
        backdropRadius?: number | undefined;
        transitionDuration?: number | undefined;
        physicsProfile?: string | undefined;
    }>>;
}, z.ZodTypeAny, "passthrough">, z.objectInputType<{
    version: z.ZodLiteral<"3.0">;
    composition: z.ZodObject<{
        width: z.ZodNumber;
        height: z.ZodNumber;
        fps: z.ZodNumber;
        audio: z.ZodOptional<z.ZodObject<{
            src: z.ZodString;
            volume: z.ZodDefault<z.ZodNumber>;
            duration: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            volume: number;
            duration?: number | undefined;
        }, {
            src: string;
            volume?: number | undefined;
            duration?: number | undefined;
        }>>;
        mode: z.ZodDefault<z.ZodEnum<["standard", "oner"]>>;
    }, "strict", z.ZodTypeAny, {
        width: number;
        height: number;
        fps: number;
        mode: "standard" | "oner";
        audio?: {
            src: string;
            volume: number;
            duration?: number | undefined;
        } | undefined;
    }, {
        width: number;
        height: number;
        fps: number;
        audio?: {
            src: string;
            volume?: number | undefined;
            duration?: number | undefined;
        } | undefined;
        mode?: "standard" | "oner" | undefined;
    }>;
    scenes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        duration: z.ZodNumber;
        start_time: z.ZodNumber;
        geometry: z.ZodString;
        camera: z.ZodString;
        camera_params: z.ZodOptional<z.ZodObject<{
            speed: z.ZodDefault<z.ZodNumber>;
            easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            fov_start: z.ZodOptional<z.ZodNumber>;
            fov_end: z.ZodOptional<z.ZodNumber>;
            offset: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            visualize_camera: z.ZodOptional<z.ZodString>;
            physics: z.ZodOptional<z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                profile: z.ZodOptional<z.ZodEnum<["fpv_aggressive", "fpv_cinematic", "fpv_gentle", "drone_whip", "crane_heavy"]>>;
                mass: z.ZodOptional<z.ZodNumber>;
                stiffness: z.ZodOptional<z.ZodNumber>;
                attractorStrength: z.ZodOptional<z.ZodNumber>;
                drag: z.ZodOptional<z.ZodNumber>;
                lookAtSmoothing: z.ZodOptional<z.ZodNumber>;
                maxSpeed: z.ZodOptional<z.ZodNumber>;
                attractorLeadTime: z.ZodOptional<z.ZodNumber>;
                springMode: z.ZodOptional<z.ZodEnum<["critical", "underdamped", "overdamped", "custom"]>>;
            }, "strict", z.ZodTypeAny, {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            }, {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            }>>;
            composite_path: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
                path: z.ZodString;
                pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
                startT: z.ZodNumber;
                endT: z.ZodNumber;
                blendIn: z.ZodDefault<z.ZodNumber>;
                blendOut: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, "many">>;
            orbitCenter: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            lookAtTarget: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            orbitRadius: z.ZodOptional<z.ZodNumber>;
            elevationOffset: z.ZodOptional<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            speed: number;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        }, {
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            speed?: number | undefined;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        }>>;
        transition_in: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
            duration: z.ZodDefault<z.ZodNumber>;
            /** Fog at the start of an environment transition (OBJ-214). */
            fogFrom: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Fog at the end of an environment transition (OBJ-214). */
            fogTo: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
            shaftGeometry: z.ZodOptional<z.ZodString>;
            /** Camera path to use during the transition (OBJ-214). */
            cameraPath: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the start of the transition (OBJ-214). */
            ambientLightFrom: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the end of the transition (OBJ-214). */
            ambientLightTo: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>>;
        transition_out: z.ZodOptional<z.ZodEffects<z.ZodObject<{
            type: z.ZodEnum<["cut", "crossfade", "dip_to_black", "descent", "ascent", "environment_morph"]>;
            duration: z.ZodDefault<z.ZodNumber>;
            /** Fog at the start of an environment transition (OBJ-214). */
            fogFrom: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Fog at the end of an environment transition (OBJ-214). */
            fogTo: z.ZodOptional<z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>>;
            /** Shaft geometry name for descent/ascent transitions (OBJ-214). */
            shaftGeometry: z.ZodOptional<z.ZodString>;
            /** Camera path to use during the transition (OBJ-214). */
            cameraPath: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the start of the transition (OBJ-214). */
            ambientLightFrom: z.ZodOptional<z.ZodString>;
            /** Ambient light hex color at the end of the transition (OBJ-214). */
            ambientLightTo: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }, {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        }>>;
        planes: z.ZodRecord<z.ZodString, z.ZodObject<{
            src: z.ZodString;
            opacity: z.ZodDefault<z.ZodNumber>;
            position_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            rotation_override: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
            scale: z.ZodDefault<z.ZodNumber>;
            /** Per-frame opacity keyframes. Must have at least 2 entries, sorted by ascending time, no duplicate times. */
            opacity_keyframes: z.ZodOptional<z.ZodEffects<z.ZodArray<z.ZodObject<{
                /** Normalized time within the scene [0, 1]. */
                time: z.ZodNumber;
                /** Opacity value [0, 1]. */
                value: z.ZodNumber;
                /** Easing function applied from this keyframe to the next. Defaults to 'linear'. */
                easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
            }, "strict", z.ZodTypeAny, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }, {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }>, "many">, {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[], {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[]>>;
            /** OBJ-213: Per-plane animation keyframes (position, rotation, opacity, scale tracks) */
            animation: z.ZodOptional<z.ZodEffects<z.ZodObject<{
                position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                }, "strict", z.ZodTypeAny, {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodNumber;
                }, "strict", z.ZodTypeAny, {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
                scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    time: z.ZodNumber;
                    easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                } & {
                    value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                }, "strict", z.ZodTypeAny, {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }, {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }>, "many">>;
            }, "strict", z.ZodTypeAny, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            }, {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            src: string;
            opacity: number;
            scale: number;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }, {
            src: string;
            opacity?: number | undefined;
            scale?: number | undefined;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>>;
        hud: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            content: z.ZodString;
            anchor: z.ZodOptional<z.ZodEnum<["top-left", "top-center", "top-right", "center-left", "center", "center-right", "bottom-left", "bottom-center", "bottom-right"]>>;
            offsetX: z.ZodOptional<z.ZodNumber>;
            offsetY: z.ZodOptional<z.ZodNumber>;
            style: z.ZodOptional<z.ZodObject<{
                fontFamily: z.ZodOptional<z.ZodString>;
                fontSize: z.ZodOptional<z.ZodNumber>;
                fontWeight: z.ZodOptional<z.ZodString>;
                color: z.ZodOptional<z.ZodString>;
                backgroundColor: z.ZodOptional<z.ZodString>;
                padding: z.ZodOptional<z.ZodString>;
                borderRadius: z.ZodOptional<z.ZodNumber>;
                opacity: z.ZodOptional<z.ZodNumber>;
                textAlign: z.ZodOptional<z.ZodString>;
                maxWidth: z.ZodOptional<z.ZodNumber>;
                lineHeight: z.ZodOptional<z.ZodNumber>;
                textShadow: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            }, {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            }>>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }, {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }>, "many">>;
        object_pool: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodBoolean;
            objects: z.ZodArray<z.ZodObject<{
                src: z.ZodString;
                slotType: z.ZodString;
                count: z.ZodNumber;
                id: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }, {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }>, "many">;
            recycleDistanceBehind: z.ZodDefault<z.ZodNumber>;
            spawnDistanceAhead: z.ZodDefault<z.ZodNumber>;
            recycleCheckInterval: z.ZodDefault<z.ZodNumber>;
            placementStrategy: z.ZodDefault<z.ZodEnum<["random_offset", "mirrored", "sequential"]>>;
            placementJitter: z.ZodDefault<z.ZodNumber>;
            spawning: z.ZodOptional<z.ZodArray<z.ZodObject<{
                poolObjectId: z.ZodString;
                spawnTrigger: z.ZodObject<{
                    type: z.ZodEnum<["time", "camera_position", "frustum_ahead"]>;
                    timeSeconds: z.ZodOptional<z.ZodNumber>;
                    position: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
                    aheadDistance: z.ZodDefault<z.ZodNumber>;
                    aheadCount: z.ZodDefault<z.ZodNumber>;
                }, "strict", z.ZodTypeAny, {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                }, {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                }>;
                despawnBehindDistance: z.ZodDefault<z.ZodNumber>;
                spawnPosition: z.ZodDefault<z.ZodUnion<[z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>, z.ZodLiteral<"auto">]>>;
                spawnAnimation: z.ZodOptional<z.ZodObject<{
                    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodNumber;
                    }, "strict", z.ZodTypeAny, {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                    }, "strict", z.ZodTypeAny, {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                }, "strict", z.ZodTypeAny, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                }, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                }>>;
                despawnAnimation: z.ZodOptional<z.ZodObject<{
                    position: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    rotation: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>;
                    }, "strict", z.ZodTypeAny, {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    opacity: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodNumber;
                    }, "strict", z.ZodTypeAny, {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                    scale: z.ZodOptional<z.ZodArray<z.ZodObject<{
                        time: z.ZodNumber;
                        easing: z.ZodDefault<z.ZodEnum<["linear", "ease_in", "ease_out", "ease_in_out", "ease_out_cubic", "ease_in_out_cubic"]>>;
                    } & {
                        value: z.ZodUnion<[z.ZodNumber, z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber], null>]>;
                    }, "strict", z.ZodTypeAny, {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }, {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }>, "many">>;
                }, "strict", z.ZodTypeAny, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                }, {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                }>>;
            }, "strict", z.ZodTypeAny, {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }, {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }>, "many">>;
        }, "strict", z.ZodTypeAny, {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind: number;
            spawnDistanceAhead: number;
            recycleCheckInterval: number;
            placementStrategy: "random_offset" | "mirrored" | "sequential";
            placementJitter: number;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        }, {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind?: number | undefined;
            spawnDistanceAhead?: number | undefined;
            recycleCheckInterval?: number | undefined;
            placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
            placementJitter?: number | undefined;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        }>>;
        scene_group: z.ZodOptional<z.ZodString>;
        narrative_tag: z.ZodOptional<z.ZodString>;
        continuous_with_previous: z.ZodDefault<z.ZodBoolean>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        duration: number;
        start_time: number;
        geometry: string;
        camera: string;
        planes: Record<string, {
            src: string;
            opacity: number;
            scale: number;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                }[] | undefined;
            } | undefined;
        }>;
        continuous_with_previous: boolean;
        camera_params?: {
            easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
            speed: number;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled: boolean;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        } | undefined;
        transition_in?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        transition_out?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration: number;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        hud?: {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }[] | undefined;
        object_pool?: {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind: number;
            spawnDistanceAhead: number;
            recycleCheckInterval: number;
            placementStrategy: "random_offset" | "mirrored" | "sequential";
            placementJitter: number;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    aheadDistance: number;
                    aheadCount: number;
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                };
                despawnBehindDistance: number;
                spawnPosition: [number, number, number] | "auto";
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic";
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        } | undefined;
        scene_group?: string | undefined;
        narrative_tag?: string | undefined;
    }, {
        id: string;
        duration: number;
        start_time: number;
        geometry: string;
        camera: string;
        planes: Record<string, {
            src: string;
            opacity?: number | undefined;
            scale?: number | undefined;
            position_override?: [number, number, number] | undefined;
            rotation_override?: [number, number, number] | undefined;
            opacity_keyframes?: {
                value: number;
                time: number;
                easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            }[] | undefined;
            animation?: {
                position?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                rotation?: {
                    value: [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                opacity?: {
                    value: number;
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
                scale?: {
                    value: number | [number, number, number];
                    time: number;
                    easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                }[] | undefined;
            } | undefined;
        }>;
        camera_params?: {
            easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
            speed?: number | undefined;
            fov_start?: number | undefined;
            fov_end?: number | undefined;
            offset?: [number, number, number] | undefined;
            visualize_camera?: string | undefined;
            physics?: {
                enabled?: boolean | undefined;
                profile?: "fpv_aggressive" | "fpv_cinematic" | "fpv_gentle" | "drone_whip" | "crane_heavy" | undefined;
                mass?: number | undefined;
                stiffness?: number | undefined;
                attractorStrength?: number | undefined;
                drag?: number | undefined;
                lookAtSmoothing?: number | undefined;
                maxSpeed?: number | undefined;
                attractorLeadTime?: number | undefined;
                springMode?: "custom" | "critical" | "underdamped" | "overdamped" | undefined;
            } | undefined;
            composite_path?: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[] | undefined;
            orbitCenter?: [number, number, number] | undefined;
            lookAtTarget?: [number, number, number] | undefined;
            orbitRadius?: number | undefined;
            elevationOffset?: number | undefined;
        } | undefined;
        transition_in?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        transition_out?: {
            type: "cut" | "crossfade" | "dip_to_black" | "descent" | "ascent" | "environment_morph";
            duration?: number | undefined;
            fogFrom?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            fogTo?: {
                color: string;
                near: number;
                far: number;
            } | undefined;
            shaftGeometry?: string | undefined;
            cameraPath?: string | undefined;
            ambientLightFrom?: string | undefined;
            ambientLightTo?: string | undefined;
        } | undefined;
        hud?: {
            id: string;
            content: string;
            anchor?: "top-left" | "top-center" | "top-right" | "center-left" | "center" | "center-right" | "bottom-left" | "bottom-center" | "bottom-right" | undefined;
            offsetX?: number | undefined;
            offsetY?: number | undefined;
            style?: {
                opacity?: number | undefined;
                color?: string | undefined;
                fontFamily?: string | undefined;
                fontSize?: number | undefined;
                fontWeight?: string | undefined;
                backgroundColor?: string | undefined;
                padding?: string | undefined;
                borderRadius?: number | undefined;
                textAlign?: string | undefined;
                maxWidth?: number | undefined;
                lineHeight?: number | undefined;
                textShadow?: string | undefined;
            } | undefined;
        }[] | undefined;
        object_pool?: {
            enabled: boolean;
            objects: {
                src: string;
                slotType: string;
                count: number;
                id?: string | undefined;
            }[];
            recycleDistanceBehind?: number | undefined;
            spawnDistanceAhead?: number | undefined;
            recycleCheckInterval?: number | undefined;
            placementStrategy?: "random_offset" | "mirrored" | "sequential" | undefined;
            placementJitter?: number | undefined;
            spawning?: {
                poolObjectId: string;
                spawnTrigger: {
                    type: "time" | "camera_position" | "frustum_ahead";
                    position?: [number, number, number] | undefined;
                    timeSeconds?: number | undefined;
                    aheadDistance?: number | undefined;
                    aheadCount?: number | undefined;
                };
                despawnBehindDistance?: number | undefined;
                spawnPosition?: [number, number, number] | "auto" | undefined;
                spawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
                despawnAnimation?: {
                    position?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    rotation?: {
                        value: [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    opacity?: {
                        value: number;
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                    scale?: {
                        value: number | [number, number, number];
                        time: number;
                        easing?: "linear" | "ease_in" | "ease_out" | "ease_in_out" | "ease_out_cubic" | "ease_in_out_cubic" | undefined;
                    }[] | undefined;
                } | undefined;
            }[] | undefined;
        } | undefined;
        scene_group?: string | undefined;
        narrative_tag?: string | undefined;
        continuous_with_previous?: boolean | undefined;
    }>, "many">;
    metadata: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    oner: z.ZodOptional<z.ZodObject<{
        backdropRadius: z.ZodDefault<z.ZodNumber>;
        transitionDuration: z.ZodDefault<z.ZodNumber>;
        physicsProfile: z.ZodOptional<z.ZodString>;
        compositeCamera: z.ZodObject<{
            segments: z.ZodArray<z.ZodEffects<z.ZodObject<{
                path: z.ZodString;
                pathConfig: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
                startT: z.ZodNumber;
                endT: z.ZodNumber;
                blendIn: z.ZodDefault<z.ZodNumber>;
                blendOut: z.ZodDefault<z.ZodNumber>;
            }, "strict", z.ZodTypeAny, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }, {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }>, "many">;
            blendEasing: z.ZodDefault<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            segments: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[];
            blendEasing: string;
        }, {
            segments: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[];
            blendEasing?: string | undefined;
        }>;
        regions: z.ZodArray<z.ZodEffects<z.ZodObject<{
            id: z.ZodString;
            startT: z.ZodNumber;
            endT: z.ZodNumber;
            panoramaTexture: z.ZodString;
            fogConfig: z.ZodObject<{
                color: z.ZodString;
                near: z.ZodNumber;
                far: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                color: string;
                near: number;
                far: number;
            }, {
                color: string;
                near: number;
                far: number;
            }>;
            poolObjects: z.ZodArray<z.ZodObject<{
                src: z.ZodString;
                slot_type: z.ZodString;
                count: z.ZodNumber;
            }, "strict", z.ZodTypeAny, {
                src: string;
                count: number;
                slot_type: string;
            }, {
                src: string;
                count: number;
                slot_type: string;
            }>, "many">;
            floorTexture: z.ZodOptional<z.ZodString>;
            ambientColor: z.ZodOptional<z.ZodString>;
        }, "strict", z.ZodTypeAny, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }>, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }, {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }>, "many">;
    }, "strict", z.ZodTypeAny, {
        backdropRadius: number;
        transitionDuration: number;
        compositeCamera: {
            segments: {
                path: string;
                startT: number;
                endT: number;
                blendIn: number;
                blendOut: number;
                pathConfig?: Record<string, any> | undefined;
            }[];
            blendEasing: string;
        };
        regions: {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }[];
        physicsProfile?: string | undefined;
    }, {
        compositeCamera: {
            segments: {
                path: string;
                startT: number;
                endT: number;
                pathConfig?: Record<string, any> | undefined;
                blendIn?: number | undefined;
                blendOut?: number | undefined;
            }[];
            blendEasing?: string | undefined;
        };
        regions: {
            id: string;
            startT: number;
            endT: number;
            panoramaTexture: string;
            fogConfig: {
                color: string;
                near: number;
                far: number;
            };
            poolObjects: {
                src: string;
                count: number;
                slot_type: string;
            }[];
            floorTexture?: string | undefined;
            ambientColor?: string | undefined;
        }[];
        backdropRadius?: number | undefined;
        transitionDuration?: number | undefined;
        physicsProfile?: string | undefined;
    }>>;
}, z.ZodTypeAny, "passthrough">>;
export type Manifest = z.infer<typeof ManifestSchema>;
//# sourceMappingURL=schema.d.ts.map