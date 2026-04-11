/**
 * OBJ-023: Portal scene geometry — concentric frames/planes at
 * increasing Z-depth, creating a 'looking through layers' effect.
 *
 * Spatial arrangement: a series of concentric frame planes arranged
 * at increasing Z-depth, each one smaller than the last, creating
 * the visual illusion of looking through nested doorways, arches,
 * or windows into a distant scene. The camera pushes forward through
 * the frames, producing dramatic parallax as each layer moves at
 * a different apparent speed due to perspective projection.
 *
 * Frame planes require alpha transparency so the layers behind them
 * are visible. The deepest slot is a backdrop/vista — the focal
 * point visible through all the concentric frames.
 *
 * Good for: transitions, dreamlike sequences, fantasy portals,
 * nested doorways, tunnel entrances, picture-frame compositions,
 * and any scene where the viewer looks through layered openings
 * into a distant vista.
 *
 * Frame count: 3 required frames + 1 optional frame = 4 frame layers.
 * Backdrop: 1 required vista slot at deepest Z.
 * Optional: near_fg foreground element.
 * Total slots: 6 (4 required, 2 optional).
 *
 * Camera default position: [0, 0, 5] (DEFAULT_CAMERA).
 * Frame Z range: -3 (nearest) to -25 (farthest frame).
 * Backdrop Z: -35.
 * Fog: dark atmospheric (#0a0a1e), near=10, far=45.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The portal scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const portalGeometry = {
    name: 'portal',
    description: 'Concentric frames/planes at increasing Z-depth, creating a "looking through layers" effect. ' +
        'Each successive frame is smaller and deeper, producing dramatic parallax as the camera pushes ' +
        'through them. A distant backdrop is visible through all frames. Good for transitions, dreamlike ' +
        'sequences, fantasy portals, and nested doorway compositions.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'static',
        'slow_push_forward',
        'slow_pull_back',
        'gentle_float',
        'dramatic_push',
        'lateral_track_left',
        'lateral_track_right',
        'dolly_zoom',
        'debug_observer',
    ],
    fog: {
        color: '#0a0a1e',
        near: 10,
        far: 45,
    },
    preferred_aspect: 'both',
    slots: {
        /**
         * Outermost frame — the nearest concentric layer to the camera.
         * Largest frame, fills most of the viewport. Needs alpha for
         * the inner opening to show layers behind.
         */
        frame_outer: {
            position: [0, 0, -3],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [22, 14],
            required: true,
            description: 'Outermost concentric frame — the nearest portal layer to the camera. ' +
                'Should be a decorative border, archway, or window frame with a transparent center.',
            renderOrder: 4,
            transparent: true,
            fogImmune: true,
        },
        /**
         * Middle frame — the second concentric layer.
         * Smaller than outer, larger than inner.
         */
        frame_mid: {
            position: [0, 0, -10],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [18, 11],
            required: true,
            description: 'Middle concentric frame — the second portal layer. Smaller than the outer frame, ' +
                'with a transparent center showing deeper layers behind it.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Inner frame — the third concentric layer.
         * Smaller than mid, larger than the deepest frame.
         */
        frame_inner: {
            position: [0, 0, -18],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [14, 9],
            required: true,
            description: 'Inner concentric frame — the third portal layer. Smaller and deeper than the mid frame, ' +
                'framing the distant backdrop visible through its transparent center.',
            renderOrder: 2,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Deepest frame — optional fourth concentric layer for extra depth.
         */
        frame_deep: {
            position: [0, 0, -25],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [10, 7],
            required: false,
            description: 'Deepest concentric frame — an optional fourth portal layer for extra depth layering. ' +
                'Closest to the backdrop, creating one more parallax layer.',
            renderOrder: 1,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Backdrop/vista — the distant scene visible through all frames.
         * The focal point of the portal composition. Required.
         */
        backdrop: {
            position: [0, 0, -35],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [70, 40],
            required: true,
            description: 'Distant backdrop visible through all concentric frames — the vista at the end of the portal. ' +
                'Should be a vivid, atmospheric scene (landscape, sky, abstract glow) that draws the eye inward.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        /**
         * Near foreground — optional decorative element in front of everything.
         */
        near_fg: {
            position: [0, 0, -1],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [25, 16],
            required: false,
            description: 'Foreground framing element — particles, foliage, or decorative edges in front of all portal frames. ' +
                'Should have a transparent background.',
            renderOrder: 5,
            transparent: true,
            fogImmune: true,
        },
    },
};
/**
 * Per-slot image generation guidance for the portal geometry.
 * Keys match portalGeometry.slots keys exactly.
 */
export const portalSlotGuidance = {
    frame_outer: {
        promptGuidance: 'Decorative border, archway, or ornamental frame with a large transparent center opening. ' +
            'Think gothic arch, stone doorway, ornate picture frame, or mystical portal rim. ' +
            'The center must be fully transparent to reveal layers behind. High detail on the border edges.',
        expectsAlpha: true,
    },
    frame_mid: {
        promptGuidance: 'A second decorative frame or archway, slightly smaller and different in style or weathering. ' +
            'Transparent center. Can echo the outer frame or introduce variation (e.g., outer is stone, mid is wood). ' +
            'Subtle atmospheric detail enhances the depth illusion.',
        expectsAlpha: true,
    },
    frame_inner: {
        promptGuidance: 'A third decorative frame, smaller still. Transparent center. May be simpler than outer frames ' +
            'as fog will soften it at distance. Organic or geometric shapes both work — vines, crystal edges, ' +
            'carved stone, light trails.',
        expectsAlpha: true,
    },
    frame_deep: {
        promptGuidance: 'Optional fourth frame at the deepest layer before the backdrop. Very small visible area. ' +
            'Simple design works best as fog will heavily soften detail. A glowing edge or silhouette reads well.',
        expectsAlpha: true,
    },
    backdrop: {
        promptGuidance: 'The distant scene visible through all portal frames — the destination or vista. ' +
            'Vivid, high-contrast imagery works best (glowing landscape, starfield, sunset, fantasy realm). ' +
            'Should be bright enough to draw the eye inward through the frames. No transparency needed.',
        expectsAlpha: false,
    },
    near_fg: {
        promptGuidance: 'Foreground particles, bokeh, or decorative edges closest to the camera. ' +
            'Transparent background. Subtle elements that frame the outermost portal layer. ' +
            'Dust motes, floating embers, lens flare, or wispy fog tendrils.',
        expectsAlpha: true,
    },
};
// Self-register when the module is imported.
registerGeometry(portalGeometry);
//# sourceMappingURL=portal.js.map