/**
 * OBJ-021: Flyover scene geometry -- aerial/bird's-eye perspective.
 *
 * Spatial arrangement: a large ground plane below the camera
 * (FLOOR rotation), a distant sky backdrop above, and optional
 * landmark planes rising from the ground at varying depths.
 * Camera moves forward for a "flying over terrain" effect where
 * the ground undergoes strong perspective foreshortening and
 * landmarks pass by laterally.
 *
 * The ground plane is the defining spatial element — it provides
 * the primary depth cue through perspective convergence as the
 * camera moves forward. Landmarks add lateral interest and
 * depth layering.
 *
 * Best suited for landscape, environment, and travel themes.
 * Designed primarily for 16:9 landscape orientation where
 * the wide frame emphasizes the panoramic ground coverage.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The flyover scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const flyoverGeometry = {
    name: 'flyover',
    description: 'Aerial bird\'s-eye view. Large ground plane below with perspective ' +
        'foreshortening, sky backdrop above, and optional landmark elements ' +
        'rising from the terrain. Camera glides forward for a flyover effect. ' +
        'Best for landscapes, travel, and environment themes.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'static',
        'flyover_glide',
        'slow_push_forward',
        'slow_pull_back',
        'gentle_float',
        'dramatic_push',
        'crane_up',
        'dolly_zoom',
        'debug_observer',
    ],
    fog: {
        color: '#b8c6d4',
        near: 20,
        far: 55,
    },
    preferred_aspect: 'landscape',
    slots: {
        sky: {
            position: [0, 20, -50],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [130, 60],
            required: true,
            description: 'Sky, atmosphere, or distant horizon. Fills the upper portion of the frame above the ground plane.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        ground: {
            position: [0, -4, -20],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [60, 80],
            required: true,
            description: 'Terrain, landscape, or ground surface seen from above. The defining visual element of the flyover — undergoes strong perspective foreshortening as the camera moves forward.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        landmark_far: {
            position: [0, 1, -35],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [12, 10],
            required: false,
            description: 'Distant landmark rising from the terrain — mountain, tower, or far-off structure. Provides depth reference at the horizon.',
            renderOrder: 2,
            transparent: true,
            fogImmune: false,
        },
        landmark_left: {
            position: [-10, 0, -20],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [10, 12],
            required: false,
            description: 'Left-side landmark rising from the terrain — building, tree cluster, or terrain feature. Passes by on the left as the camera moves forward.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        landmark_right: {
            position: [10, 0, -20],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [10, 12],
            required: false,
            description: 'Right-side landmark rising from the terrain — building, tree cluster, or terrain feature. Passes by on the right as the camera moves forward.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        near_fg: {
            position: [0, 2, -2],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [20, 14],
            required: false,
            description: 'Close foreground element — clouds, birds, particles, or atmospheric effects passing near the camera. Creates a sense of speed and altitude.',
            renderOrder: 4,
            transparent: true,
            fogImmune: true,
        },
    },
};
/**
 * Per-slot image generation guidance for the flyover geometry.
 * Consumed by OBJ-071 (SKILL.md) and OBJ-053 (prompt template library)
 * to provide LLM authors with flyover-specific image prompting advice.
 *
 * Keys match flyoverGeometry.slots keys exactly.
 */
export const flyoverSlotGuidance = {
    sky: {
        name: 'sky',
        promptGuidance: 'Wide sky or atmosphere, expansive horizon. Clear blue sky, dramatic clouds, ' +
            'sunset gradient, or starfield. No ground elements.',
        expectsAlpha: false,
    },
    ground: {
        name: 'ground',
        promptGuidance: 'Terrain or landscape viewed from above — fields, ocean, desert, forest canopy, ' +
            'cityscape from altitude. Top-down or strongly receding perspective preferred. ' +
            'Should tile or extend naturally.',
        expectsAlpha: false,
    },
    landmark_far: {
        name: 'landmark_far',
        promptGuidance: 'Distant landmark or terrain feature — mountain peak, tower, distant city skyline, ' +
            'lighthouse. Isolated on transparent background. Should read as far-off and atmospheric.',
        expectsAlpha: true,
    },
    landmark_left: {
        name: 'landmark_left',
        promptGuidance: 'Vertical terrain feature or structure — building, tree cluster, rock formation, ' +
            'monument. Isolated on transparent background. Should feel rooted to the ground.',
        expectsAlpha: true,
    },
    landmark_right: {
        name: 'landmark_right',
        promptGuidance: 'Vertical terrain feature or structure — matching or complementing landmark_left. ' +
            'Isolated on transparent background. Can be identical or different for asymmetric landscapes.',
        expectsAlpha: true,
    },
    near_fg: {
        name: 'near_fg',
        promptGuidance: 'Atmospheric overhead element — clouds, birds in flight, particles, light flares. ' +
            'Isolated on transparent background. Should feel close and passing quickly.',
        expectsAlpha: true,
    },
};
// Self-register when the module is imported.
// TODO: Update default_camera to 'flyover_glide' when that preset is defined and verified (OQ-D).
registerGeometry(flyoverGeometry);
//# sourceMappingURL=flyover.js.map