/**
 * OBJ-018: Stage scene geometry — the default geometry for depthkit.
 *
 * Spatial arrangement: a large backdrop plane at deep Z, a floor
 * plane angled down from the camera (FLOOR rotation), and a
 * subject plane at shallow Z. Optional sky, midground, and
 * near_fg planes provide additional depth layering.
 *
 * Classic "subject in front of a background" setup with real
 * perspective on the floor. The floor's perspective foreshortening
 * as the camera pushes forward is the primary 2.5D effect.
 *
 * This is the most commonly used geometry and the basis for
 * SKILL.md examples.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
export const stageGeometry = {
    name: 'stage',
    description: 'A classic subject-in-front-of-background setup. Large backdrop at depth, angled floor plane with real perspective foreshortening, and a subject plane at shallow Z. The most versatile geometry for general-purpose scenes.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'static',
        'slow_push_forward',
        'slow_pull_back',
        'lateral_track_left',
        'lateral_track_right',
        'gentle_float',
        'dramatic_push',
        'crane_up',
        'dolly_zoom',
        'orbit',
        'whip_pan_right',
        'whip_pan_left',
        'whip_pan_reveal',
        'debug_observer',
    ],
    fog: {
        color: '#000000',
        near: 20,
        far: 60,
    },
    preferred_aspect: 'both',
    slots: {
        sky: {
            position: [0, 5, -50],
            rotation: [0, 0, 0],
            size: [120, 70],
            required: false,
            description: 'Distant sky or gradient visible behind the backdrop. Use when the backdrop does not fill the entire frame.',
            renderOrder: -1,
            transparent: false,
            fogImmune: true,
        },
        backdrop: {
            position: [0, 0, -30],
            rotation: [0, 0, 0],
            size: [75, 45],
            required: true,
            description: 'Primary background — landscape, environment, or atmospheric backdrop.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
        },
        floor: {
            position: [0, -3, -10],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [20, 40],
            required: true,
            description: 'Ground surface — the floor plane that provides perspective foreshortening. The defining spatial element of the stage geometry.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        midground: {
            position: [0, -1, -15],
            rotation: [0, 0, 0],
            size: [40, 25],
            required: false,
            description: 'Middle-distance element — buildings, terrain, or environmental props between backdrop and subject.',
            renderOrder: 2,
            transparent: false,
            fogImmune: false,
        },
        subject: {
            position: [0, -0.5, -5],
            rotation: [0, 0, 0],
            size: [12, 12],
            required: true,
            description: 'Primary subject — person, animal, object, or focal element. Should be generated with a transparent background.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        near_fg: {
            position: [0, 0, -1],
            rotation: [0, 0, 0],
            size: [25, 16],
            required: false,
            description: 'Foreground framing element — foliage, particles, bokeh, or decorative edges. Should have a transparent background.',
            renderOrder: 4,
            transparent: true,
            fogImmune: true,
        },
    },
};
// Self-register when the module is imported.
registerGeometry(stageGeometry);
//# sourceMappingURL=stage.js.map