/**
 * OBJ-024: Panorama scene geometry — a very wide backdrop plane
 * for panoramic environments. Camera rotates (pans) rather than
 * translates, sweeping across a vast, immersive landscape.
 *
 * Spatial arrangement: a single ultra-wide backdrop plane positioned
 * at moderate depth, extending far beyond the viewport horizontally
 * to allow the camera to pan across it. The panorama is "pure
 * environment" — no foreground subject or near_fg elements. Optional
 * sky and ground slots provide vertical spatial context.
 *
 * The defining characteristic of the panorama geometry is that the
 * camera rotates in place (or nearly so) rather than translating
 * through the scene. This creates the classic panoramic sweep effect
 * seen in nature documentaries and establishing shots, where the
 * viewer's gaze sweeps across a wide landscape, cityscape, or
 * atmospheric vista.
 *
 * Good for: establishing shots, scenic vistas, ambient mood pieces,
 * nature documentaries, landscape reveals, skyline pans, and any
 * scene showcasing a wide environment without a specific subject.
 *
 * Slot count: 1 required (backdrop) + 2 optional (sky, ground) = 3 total.
 *
 * Camera default position: [0, 0, 5] (DEFAULT_CAMERA).
 * Backdrop Z: -25 (distance 30 from camera).
 * Fog: subtle atmospheric (#1a1a2e), near=15, far=50.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The panorama scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const panoramaGeometry = {
    name: 'panorama',
    description: 'A very wide panoramic backdrop plane for pure environment scenes. Camera rotates (pans) ' +
        'rather than translates, sweeping across an ultra-wide landscape, cityscape, or atmospheric ' +
        'vista. No foreground elements — pure environment. Ideal for establishing shots, scenic ' +
        'vistas, ambient mood pieces, and wide-angle nature panoramas.',
    default_camera: 'panorama_pan_left',
    compatible_cameras: [
        'static',
        'panorama_pan_left',
        'panorama_pan_right',
        'gentle_float',
        'lateral_track_left',
        'lateral_track_right',
        'debug_observer',
    ],
    fog: {
        color: '#1a1a2e',
        near: 15,
        far: 50,
    },
    preferred_aspect: 'landscape',
    slots: {
        /**
         * Very wide panoramic backdrop — the primary environment image.
         * Extends well beyond the viewport horizontally to allow camera
         * panning. This is the defining plane of the panorama geometry.
         * At z=-25 (distance 30 from camera at z=5):
         * - visible_width ~= 49.74 (FOV=50, aspect=16:9)
         * - size[0]=120 gives ~2.41x oversize for generous pan range
         * - visible_height ~= 27.98
         * - size[1]=35 gives ~1.25x vertical oversize for slight float
         */
        backdrop: {
            position: [0, 0, -25],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [120, 35],
            required: true,
            description: 'Very wide panoramic backdrop — the primary environment image. Should be an ultra-wide ' +
                'landscape, cityscape, or atmospheric scene that extends well beyond the viewport to ' +
                'allow meaningful camera panning across the vista.',
            renderOrder: 1,
            transparent: false,
            fogImmune: true,
        },
        /**
         * Distant sky or atmospheric gradient above the main backdrop.
         * Provides vertical spatial context and depth layering.
         * Positioned higher and deeper than the backdrop.
         */
        sky: {
            position: [0, 10, -35],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [140, 30],
            required: false,
            description: 'Wide sky or atmospheric gradient above the main panoramic backdrop. Provides vertical ' +
                'spatial context and depth. Should be a seamless sky, cloud formation, or gradient.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        /**
         * Ground plane below the camera for spatial grounding.
         * Uses FLOOR rotation to lie flat, creating a sense of
         * surface beneath the panoramic vista.
         */
        ground: {
            position: [0, -3, -15],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [120, 40],
            required: false,
            description: 'Ground plane below the camera for spatial grounding. Adds a sense of surface beneath ' +
                'the panoramic vista — grass, water, sand, or terrain stretching toward the horizon.',
            renderOrder: 2,
            transparent: false,
            fogImmune: false,
        },
    },
};
/**
 * Per-slot image generation guidance for the panorama geometry.
 * Keys match panoramaGeometry.slots keys exactly.
 */
export const panoramaSlotGuidance = {
    backdrop: {
        promptGuidance: 'Ultra-wide panoramic environment image — a vast landscape, cityscape, or atmospheric scene. ' +
            'Should be extremely wide (panoramic aspect ratio) with no isolated subject. Think sweeping ' +
            'mountain ranges, ocean horizons, sprawling cityscapes, or endless desert dunes. No foreground ' +
            'objects. No transparency needed.',
        expectsAlpha: false,
    },
    sky: {
        promptGuidance: 'Wide sky or atmospheric gradient. Seamless cloud formations, sunset/sunrise gradients, ' +
            'starfields, or dramatic weather patterns. Should tile or blend naturally with the backdrop ' +
            'below. No foreground elements. No transparency needed.',
        expectsAlpha: false,
    },
    ground: {
        promptGuidance: 'Ground surface texture seen from slightly above — grass, water, sand, cobblestone, or ' +
            'terrain. Should have natural perspective (closer detail fading to distance). Wide format. ' +
            'No transparency needed.',
        expectsAlpha: false,
    },
};
// Self-register when the module is imported.
registerGeometry(panoramaGeometry);
//# sourceMappingURL=panorama.js.map