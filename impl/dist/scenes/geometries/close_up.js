/**
 * OBJ-025: Close-up scene geometry — subject fills most of the view
 * at shallow Z depth. Minimal background visible. Very subtle
 * camera motion (slight drift or breathing zoom via FOV animation).
 *
 * Spatial arrangement: a backdrop plane at moderate depth (closer
 * than other geometries' backdrops to keep it visible behind the
 * tightly-framed subject), a large subject plane at very shallow Z
 * that dominates the view, and an optional accent plane for subtle
 * foreground atmosphere.
 *
 * This is the simplest geometry by slot count (3 slots, 2 required)
 * and is designed for emphasis moments, character portraits, detail
 * shots, and emotional beats. Camera motion should be felt, not
 * noticed — gentle_float is the default camera.
 */
import { registerGeometry } from './registry.js';
export const closeUpGeometry = {
    name: 'close_up',
    description: 'Subject fills most of the view at shallow Z depth. Minimal background visible. The most intimate geometry — designed for emphasis moments, character portraits, detail shots, and emotional beats. Camera motion should be felt, not noticed.',
    default_camera: 'gentle_float',
    compatible_cameras: [
        'static',
        'slow_push_forward',
        'slow_pull_back',
        'gentle_float',
        'dramatic_push',
        'crane_up',
        'dolly_zoom',
        'orbit',
        'debug_observer',
    ],
    fog: {
        color: '#000000',
        near: 10,
        far: 25,
    },
    preferred_aspect: 'both',
    slots: {
        backdrop: {
            position: [0, 0, -15],
            rotation: [0, 0, 0],
            size: [45, 28],
            required: true,
            description: 'Background — typically a blurred, atmospheric, or gradient backdrop. Kept intentionally minimal to maintain focus on the subject.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        subject: {
            position: [0, 0, -2],
            rotation: [0, 0, 0],
            size: [10, 10],
            required: true,
            description: 'Primary subject — the focal element that dominates the frame. Person, character face, object detail, or key visual. Should have a transparent background.',
            renderOrder: 1,
            transparent: true,
            fogImmune: true,
        },
        accent: {
            position: [0, 0, -0.5],
            rotation: [0, 0, 0],
            size: [18, 12],
            required: false,
            description: 'Foreground accent — subtle particles, light bokeh, or atmospheric haze layered over the subject. Should have a transparent background with mostly empty space and sparse visual elements.',
            renderOrder: 2,
            transparent: true,
            fogImmune: true,
        },
    },
};
// Self-register when the module is imported.
registerGeometry(closeUpGeometry);
//# sourceMappingURL=close_up.js.map