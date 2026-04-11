/**
 * OBJ-203: Cylindrical backdrop scene geometry -- a 360-degree panoramic
 * cylinder that wraps around the scene interior, enabling seamless camera
 * orbits and long takes without edge reveals.
 *
 * Spatial arrangement: a CylinderGeometry with interior-facing texture
 * (THREE.BackSide) centered at the origin, providing a seamless 360-degree
 * panoramic backdrop. Floor and ceiling are separate flat planes. Subject
 * and object planes are positioned inside the cylinder.
 *
 * The depthkit equivalent of a game engine skybox or the LED Volume stage
 * from The Mandalorian -- the camera can rotate freely in any direction
 * without ever seeing an edge or seam (given a seamlessly tileable
 * panoramic image).
 *
 * Good for: continuous camera orbits, long takes/oners, 360-degree
 * environments, virtual stages, ambient mood pieces, and any scene
 * requiring unlimited horizontal camera rotation.
 *
 * Cylinder: radius=25, height=45, 64 radial segments (5.625 deg per
 * segment -- imperceptible faceting at 1920x1080). Height derived from
 * camera frustum math: 2 × radius × tan(maxFOV/2) × safetyFactor.
 * Floor: y=-2, flat plane covering full cylinder diameter.
 * Fog: subtle atmospheric (#111118), near=10, far=35.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The cylindrical backdrop scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const cylindricalBackdropGeometry = {
    name: 'cylindrical_backdrop',
    description: 'A 360-degree cylindrical panoramic backdrop that wraps seamlessly around the scene interior. ' +
        'The camera can orbit freely without ever seeing an edge. Equivalent to a game engine skybox ' +
        'or LED Volume stage. Ideal for continuous camera orbits, long takes, and unlimited horizontal ' +
        'rotation. Floor and ceiling are separate flat planes; subject and object planes are positioned ' +
        'inside the cylinder.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'slow_push_forward',
        'slow_pull_back',
        'orbit',
        'static',
        'gentle_float',
        'dramatic_push',
        'whip_pan_right',
        'whip_pan_left',
        'whip_pan_reveal',
        'debug_observer',
    ],
    fog: {
        color: '#111118',
        near: 10,
        far: 35,
    },
    preferred_aspect: 'both',
    slots: {
        /**
         * The 360-degree panoramic backdrop -- a CylinderGeometry with
         * interior-facing texture (BackSide rendering). The image wraps
         * seamlessly around the full circumference. Centered at the origin
         * so the camera can orbit from the center.
         *
         * Image requirement: the panoramic image should be seamlessly
         * tileable at the left and right edges for invisible wrap-point.
         * Recommended aspect ratio: 4:1 to 6:1 (wide panorama).
         */
        panorama: {
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            size: [25, 45], // [radius, height] -- derived from camera frustum coverage
            required: true,
            description: '360-degree panoramic backdrop image rendered on the interior of a cylinder. ' +
                'The image should be seamlessly tileable at its left and right edges to avoid a ' +
                'visible seam at the wrap point. Recommended aspect ratio: 4:1 to 6:1 (wide panorama).',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
            meshType: 'cylinder',
            cylinderConfig: {
                radius: 25,
                height: 45,
                segments: 64,
            },
        },
        /**
         * Flat floor plane at the bottom of the cylinder.
         * Sized to cover the full cylinder diameter (50x50 for radius 25).
         */
        floor: {
            position: [0, -2, 0],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [55, 55], // > 2 * radius (50) for full coverage
            required: true,
            description: 'Flat ground plane at the bottom of the cylindrical space, covering the full diameter.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        /**
         * Primary subject plane positioned inside the cylinder.
         * Default distance of 5 units from center along negative Z.
         */
        subject: {
            position: [0, 0, -5],
            rotation: [0, 0, 0],
            size: [6, 8],
            required: false,
            description: 'Primary subject plane positioned inside the cylinder at the configured distance from center.',
            renderOrder: 5,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Foreground plane 1 -- closest to camera/center.
         */
        near_fg_1: {
            position: [2, -0.5, 1.5],
            rotation: [0, -0.2, 0],
            size: [4, 3],
            required: false,
            description: 'Foreground object plane 1, positioned close to the camera center for depth layering.',
            renderOrder: 8,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Foreground plane 2.
         */
        near_fg_2: {
            position: [-2.5, -0.3, 2],
            rotation: [0, 0.25, 0],
            size: [3.5, 3],
            required: false,
            description: 'Foreground object plane 2, positioned close to the camera center for depth layering.',
            renderOrder: 8,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Foreground plane 3.
         */
        near_fg_3: {
            position: [1, 1, 2.5],
            rotation: [0, -0.15, 0],
            size: [3, 2.5],
            required: false,
            description: 'Foreground object plane 3, positioned close to the camera center for depth layering.',
            renderOrder: 8,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Foreground plane 4.
         */
        near_fg_4: {
            position: [-1.5, 0.5, 3],
            rotation: [0, 0.1, 0],
            size: [3, 2],
            required: false,
            description: 'Foreground object plane 4, positioned close to the camera center for depth layering.',
            renderOrder: 8,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Midground plane 1 -- between subject and cylinder wall.
         */
        midground_1: {
            position: [6, 0, -10],
            rotation: [0, -0.3, 0],
            size: [5, 6],
            required: false,
            description: 'Midground object plane 1, positioned between the subject and the cylindrical backdrop wall.',
            renderOrder: 3,
            transparent: false,
            fogImmune: false,
        },
        /**
         * Midground plane 2.
         */
        midground_2: {
            position: [-7, 0.5, -8],
            rotation: [0, 0.25, 0],
            size: [5, 5],
            required: false,
            description: 'Midground object plane 2, positioned between the subject and the cylindrical backdrop wall.',
            renderOrder: 3,
            transparent: false,
            fogImmune: false,
        },
        /**
         * Midground plane 3.
         */
        midground_3: {
            position: [0, 0, -12],
            rotation: [0, 0, 0],
            size: [6, 7],
            required: false,
            description: 'Midground object plane 3, positioned between the subject and the cylindrical backdrop wall.',
            renderOrder: 3,
            transparent: false,
            fogImmune: false,
        },
        /**
         * Midground plane 4 -- additional depth element.
         */
        midground_4: {
            position: [8, -0.5, -6],
            rotation: [0, -0.2, 0],
            size: [4, 5],
            required: false,
            description: 'Midground object plane 4, additional depth element between the subject and the cylindrical backdrop wall.',
            renderOrder: 3,
            transparent: false,
            fogImmune: false,
        },
    },
};
/**
 * Per-slot image generation guidance for the cylindrical backdrop geometry.
 * Consumed by SKILL.md and prompt template library to provide LLM authors
 * with cylindrical-backdrop-specific image prompting advice.
 *
 * Keys match cylindricalBackdropGeometry.slots keys exactly.
 */
export const cylindricalBackdropSlotGuidance = {
    panorama: {
        promptGuidance: 'Wide panoramic environment image for a 360-degree cylindrical backdrop. Should be seamlessly ' +
            'tileable at the left and right edges (the image wraps around a cylinder). Recommended aspect ' +
            'ratio: approximately 4:1 to 6:1 (very wide panorama). Think sweeping landscapes, alien worlds, ' +
            'underwater vistas, or atmospheric environments that look natural when wrapped into a cylinder. ' +
            'No isolated subjects. No transparency needed.',
        expectsAlpha: false,
    },
    floor: {
        promptGuidance: 'Ground surface texture viewed from above. Will cover the entire floor of the cylindrical space. ' +
            'Top-down perspective works best (grass, water, sand, stone tiles, metal grating). ' +
            'Seamless/tileable textures are ideal. No transparency needed.',
        expectsAlpha: false,
    },
    subject: {
        promptGuidance: 'Primary subject on transparent background, positioned inside the cylindrical environment. ' +
            'Person, creature, object, or focal element isolated on transparent background, PNG format.',
        expectsAlpha: true,
    },
    near_fg_1: {
        promptGuidance: 'Foreground element on transparent background. Close to the camera for depth layering. ' +
            'Foliage, particles, debris, or decorative elements. Transparent background required.',
        expectsAlpha: true,
    },
    near_fg_2: {
        promptGuidance: 'Foreground element on transparent background. Close to the camera for depth layering. ' +
            'Foliage, particles, debris, or decorative elements. Transparent background required.',
        expectsAlpha: true,
    },
    near_fg_3: {
        promptGuidance: 'Foreground element on transparent background. Close to the camera for depth layering. ' +
            'Foliage, particles, debris, or decorative elements. Transparent background required.',
        expectsAlpha: true,
    },
    near_fg_4: {
        promptGuidance: 'Foreground element on transparent background. Close to the camera for depth layering. ' +
            'Foliage, particles, debris, or decorative elements. Transparent background required.',
        expectsAlpha: true,
    },
    midground_1: {
        promptGuidance: 'Midground environmental element between the subject and the panoramic wall. ' +
            'Trees, rocks, structures, or terrain features. Can be opaque or transparent depending on scene.',
        expectsAlpha: false,
    },
    midground_2: {
        promptGuidance: 'Midground environmental element between the subject and the panoramic wall. ' +
            'Trees, rocks, structures, or terrain features. Can be opaque or transparent depending on scene.',
        expectsAlpha: false,
    },
    midground_3: {
        promptGuidance: 'Midground environmental element between the subject and the panoramic wall. ' +
            'Trees, rocks, structures, or terrain features. Can be opaque or transparent depending on scene.',
        expectsAlpha: false,
    },
    midground_4: {
        promptGuidance: 'Midground environmental element between the subject and the panoramic wall. ' +
            'Additional depth element -- trees, rocks, structures, or terrain features.',
        expectsAlpha: false,
    },
};
// Self-register when the module is imported.
registerGeometry(cylindricalBackdropGeometry);
//# sourceMappingURL=cylindrical_backdrop.js.map