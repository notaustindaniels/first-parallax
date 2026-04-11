/**
 * OBJ-022: Diorama scene geometry — a semicircle of planes arranged
 * at varying Z-depths, like layers of a Victorian paper theater.
 *
 * Spatial arrangement: a large backdrop at deep Z, wing planes on
 * left and right at mid-depth rotated slightly inward (~18 degrees,
 * PI/10 radians), a subject plane at shallow Z, and optional
 * midground and foreground planes. The wing rotation produces real
 * perspective foreshortening as the camera pushes in — the defining
 * visual distinction from flat layered parallax.
 *
 * This is the most traditional parallax-like geometry but with
 * genuine perspective distortion on the outer planes. Best for
 * layered storytelling, illustrated scenes, and theatrical
 * compositions.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
export const dioramaGeometry = {
    name: 'diorama',
    description: 'A semicircle of planes at varying Z-depths, like a paper theater. Wing planes on left and right are rotated inward, producing real perspective foreshortening as the camera pushes in. The closest to traditional parallax but with genuine 3D depth distortion on the outer planes. Best for layered storytelling, illustrated scenes, and theatrical compositions.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'static',
        'slow_push_forward',
        'slow_pull_back',
        'gentle_float',
        'dramatic_push',
        'lateral_track_left',
        'lateral_track_right',
        'crane_up',
        'dolly_zoom',
        'orbit',
        'debug_observer',
    ],
    fog: {
        color: '#0d0d1a',
        near: 15,
        far: 45,
    },
    preferred_aspect: 'landscape',
    slots: {
        backdrop: {
            position: [0, 0, -30],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [75, 45],
            required: true,
            description: 'Painted backdrop — the background scene visible through and behind all other layers.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        wing_left: {
            position: [-8, 0, -18],
            rotation: [0, Math.PI / 10, 0],
            size: [18, 28],
            required: false,
            description: 'Left scenic wing panel — angled inward like a theater wing flat. Undergoes perspective foreshortening as the camera pushes in.',
            renderOrder: 1,
            transparent: true,
            fogImmune: false,
        },
        wing_right: {
            position: [8, 0, -18],
            rotation: [0, -Math.PI / 10, 0],
            size: [18, 28],
            required: false,
            description: 'Right scenic wing panel — angled inward like a theater wing flat. Mirrors the left wing.',
            renderOrder: 1,
            transparent: true,
            fogImmune: false,
        },
        midground: {
            position: [0, 0, -12],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [35, 22],
            required: false,
            description: 'Middle-distance scenic element — an intermediate layer between the wings and subject. Environmental details, secondary scenery. Typically a scenic cutout with transparent background.',
            renderOrder: 2,
            transparent: true,
            fogImmune: false,
        },
        subject: {
            position: [0, -0.5, -5],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [12, 12],
            required: true,
            description: 'Primary subject — person, character, object, or focal element. Should have a transparent background.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        near_fg: {
            position: [0, 0, -1],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [25, 16],
            required: false,
            description: 'Foreground framing element — decorative edges, foliage, particles, or a theatrical proscenium arch. Should have a transparent background.',
            renderOrder: 4,
            transparent: true,
            fogImmune: true,
        },
    },
};
// Self-register when the module is imported.
registerGeometry(dioramaGeometry);
//# sourceMappingURL=diorama.js.map