/**
 * OBJ-020: Canyon scene geometry -- tall wall planes on left and right,
 * floor plane, open sky above.
 *
 * Spatial arrangement: two tall, deep wall planes forming a narrow
 * corridor, a floor extending into depth, an open sky visible above,
 * and an optional end wall providing a visual terminus. An optional
 * subject slot places a focal element within the canyon.
 *
 * The canyon's defining spatial distinction from a tunnel is the open
 * sky above (no ceiling). Walls are tall (18 units) relative to the
 * narrow gap (8 units), creating dramatic vertical emphasis.
 *
 * Cross-section: 8 units wide x 18 units tall walls.
 * Canyon depth: 56 units (Z=+8 to Z=-48).
 * Fog: dark blue-gray #1a1a2e, near=15, far=48.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The canyon scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const canyonGeometry = {
    name: 'canyon',
    description: 'Tall walls on left and right with a floor and open sky above. ' +
        'Camera pushes forward through a narrow dramatic space — a gorge, alley, ' +
        'or corridor between towering structures. Walls recede to a vanishing point ' +
        'with real perspective distortion. Good for dramatic, oppressive, or ' +
        'awe-inspiring environments.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'slow_push_forward',
        'slow_pull_back',
        'crane_up',
        'dramatic_push',
        'gentle_float',
        'static',
        'lateral_track_left',
        'lateral_track_right',
        'dolly_zoom',
        'debug_observer',
    ],
    fog: {
        color: '#1a1a2e',
        near: 15,
        far: 48,
    },
    preferred_aspect: 'landscape',
    slots: {
        sky: {
            position: [0, 12, -20],
            rotation: PLANE_ROTATIONS.CEILING,
            size: [12, 56],
            required: true,
            description: 'Open sky visible above the canyon walls. Horizontal plane facing downward, positioned high above the canyon floor.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        left_wall: {
            position: [-4, 3, -20],
            rotation: PLANE_ROTATIONS.LEFT_WALL,
            size: [56, 18],
            required: true,
            description: 'Left canyon wall. Tall vertical plane facing right.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        right_wall: {
            position: [4, 3, -20],
            rotation: PLANE_ROTATIONS.RIGHT_WALL,
            size: [56, 18],
            required: true,
            description: 'Right canyon wall. Tall vertical plane facing left.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        floor: {
            position: [0, -3, -20],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [8, 56],
            required: true,
            description: 'Canyon floor extending into depth. Horizontal plane facing upward.',
            renderOrder: 2,
            transparent: false,
            fogImmune: false,
        },
        end_wall: {
            position: [0, 3, -48],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [8, 18],
            required: false,
            description: 'Distant terminus of the canyon. Optional — without it, the canyon appears to continue infinitely via fog.',
            renderOrder: 3,
            transparent: false,
            fogImmune: false,
        },
        subject: {
            position: [0, -1, -10],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [6, 6],
            required: false,
            description: 'Optional focal element within the canyon (person, creature, landmark). Positioned slightly below center near the canyon floor.',
            renderOrder: 4,
            transparent: true,
            fogImmune: false,
        },
    },
};
/**
 * Per-slot image generation guidance for the canyon geometry.
 * Consumed by OBJ-051 (SKILL.md) and OBJ-053 (prompt template library)
 * to provide LLM authors with canyon-specific image prompting advice.
 *
 * Keys match canyonGeometry.slots keys exactly.
 */
export const canyonSlotGuidance = {
    sky: {
        name: 'sky',
        promptGuidance: 'Wide sky or atmosphere, looking upward. Narrow strip of sky visible between canyon walls. ' +
            'Dramatic clouds, stars, or atmospheric gradient.',
        expectsAlpha: false,
    },
    left_wall: {
        name: 'left_wall',
        promptGuidance: 'Tall vertical surface texture — rock face, building facade, cliff wall, ice wall. ' +
            'Seamless/tileable preferred. Dramatic lighting from above.',
        expectsAlpha: false,
    },
    right_wall: {
        name: 'right_wall',
        promptGuidance: 'Tall vertical surface texture — matching or complementing left_wall. ' +
            'Can be identical or different for asymmetric canyons.',
        expectsAlpha: false,
    },
    floor: {
        name: 'floor',
        promptGuidance: 'Ground surface extending into distance — rocky path, sand, cobblestones, water, lava. ' +
            'Top-down or strongly receding perspective.',
        expectsAlpha: false,
    },
    end_wall: {
        name: 'end_wall',
        promptGuidance: 'Distant vista or terminus — light at end of canyon, distant landscape, doorway, or solid wall. ' +
            'Atmospheric, slightly hazy.',
        expectsAlpha: false,
    },
    subject: {
        name: 'subject',
        promptGuidance: 'Focal element within the canyon — person, creature, vehicle, landmark. ' +
            'Isolated on transparent background. Scale should feel small relative to canyon walls.',
        expectsAlpha: true,
    },
};
// Self-register when the module is imported.
registerGeometry(canyonGeometry);
//# sourceMappingURL=canyon.js.map