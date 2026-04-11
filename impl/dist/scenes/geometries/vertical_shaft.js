/**
 * OBJ-208: Vertical shaft transition geometry — a vertical column
 * connecting above-ground and below-ground scenes. Features a ground
 * surface with a transparent center hole, four shaft walls showing
 * geological cross-section (soil layers, roots, rocks, bones), a floor
 * at the bottom, and optional embedded objects at various depths.
 *
 * The camera descends vertically through the shaft, transitioning
 * from above-ground (seeing sky and surface) to underground (seeing
 * shaft walls and floor). This is the "going underground" transition.
 *
 * Shaft dimensions:
 *   depth = 15 world units (Y=0 to Y=-15)
 *   width = 6 world units (half_width = 3)
 *   surfaceHoleRadius ~ 2.5 units
 *
 * Walls form a square column: north/south on Z-axis, east/west on X-axis.
 * All walls span the full shaft depth (15 units) and width (6 units).
 *
 * Designed for: underground exploration transitions, archaeological
 * descent sequences, fantasy dungeon entries, vertical reveals.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
// ─── Shaft Geometry Constants ──────────────────────────────────
/** Shaft depth in world units (from surface at Y=0 to floor at Y=-depth). */
const DEPTH = 15;
/** Shaft width in world units (east-west and north-south). */
const WIDTH = 6;
/** Half of the shaft width — distance from center to each wall. */
const HALF_WIDTH = WIDTH / 2; // 3
/** Center Y position of the shaft walls (midpoint between surface and floor). */
const WALL_CENTER_Y = -DEPTH / 2; // -7.5
/** Surface plane size — large enough to prevent edge reveals from above. */
const SURFACE_SIZE = 50;
/** Sky plane size — larger than surface to prevent edge reveals from below. */
const SKY_SIZE = 30;
/** Sky Y position — well above the surface. */
const SKY_Y = 8;
/** Radius of the hole in the ground surface (for description/guidance). */
const SURFACE_HOLE_RADIUS = 2.5;
// ─── Geometry Definition ───────────────────────────────────────
/**
 * The vertical shaft scene geometry definition.
 *
 * A vertical column with a ground-level surface (with alpha hole),
 * four walls showing geological cross-section, a floor at the bottom,
 * an optional sky plane above, and three optional embedded object slots
 * at various depths along the shaft walls.
 *
 * No displacement, no lighting — clean flat planes with fog for atmosphere.
 */
export const verticalShaftGeometry = {
    name: 'vertical_shaft',
    description: 'A vertical shaft transition geometry for descending from above-ground to underground. ' +
        'Features a ground surface with a transparent center hole, four shaft walls showing ' +
        'geological cross-section, a floor at the bottom, and optional embedded objects. ' +
        'Camera descends vertically through the shaft for the "going underground" effect.',
    default_camera: 'vertical_descent',
    compatible_cameras: [
        'vertical_descent',
        'spiral_descent',
        'vertical_ascent',
        'static',
        'debug_observer',
    ],
    fog: {
        color: '#0a0a12',
        near: 3,
        far: 25,
    },
    preferred_aspect: 'landscape',
    slots: {
        /**
         * Ground surface with a transparent center hole (alpha cutout).
         * Lies flat at Y=0, large enough to fill the frame from above.
         * The alpha channel creates the shaft opening in the center.
         */
        surface: {
            position: [0, 0, 0],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [SURFACE_SIZE, SURFACE_SIZE],
            required: true,
            description: `Ground surface with a transparent alpha hole in the center (radius ~${SURFACE_HOLE_RADIUS} units) ` +
                'through which the vertical shaft is visible below.',
            renderOrder: 2,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Sky visible from inside the shaft when looking up.
         * Positioned well above the surface. Large enough to prevent
         * edge reveals when viewed from deep in the shaft at wide angles.
         * Fog-immune so it stays bright even from deep underground.
         */
        sky_above: {
            position: [0, SKY_Y, 0],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [SKY_SIZE, SKY_SIZE],
            required: false,
            description: 'Sky visible from inside the shaft when looking up. ' +
                'Remains bright through fog (fog-immune) to create the shaft-opening light effect.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
        },
        /**
         * North wall of the shaft (at negative Z, facing camera).
         * Shows geological cross-section: topsoil at top, rock strata at bottom.
         * Uses FACING_CAMERA rotation since it faces toward positive Z.
         */
        shaft_north: {
            position: [0, WALL_CENTER_Y, -HALF_WIDTH],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [WIDTH, DEPTH],
            required: true,
            description: 'North shaft wall showing geological cross-section ' +
                '(topsoil, clay, rock strata from top to bottom).',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        /**
         * South wall of the shaft (at positive Z, facing inward).
         * Rotated PI around Y-axis to face toward the shaft center.
         */
        shaft_south: {
            position: [0, WALL_CENTER_Y, HALF_WIDTH],
            rotation: [0, Math.PI, 0],
            size: [WIDTH, DEPTH],
            required: true,
            description: 'South shaft wall showing geological cross-section, ' +
                'rotated to face inward toward the shaft center.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        /**
         * East wall of the shaft (at positive X, facing inward/left).
         * Uses RIGHT_WALL rotation [0, -PI/2, 0].
         */
        shaft_east: {
            position: [HALF_WIDTH, WALL_CENTER_Y, 0],
            rotation: PLANE_ROTATIONS.RIGHT_WALL,
            size: [WIDTH, DEPTH],
            required: true,
            description: 'East shaft wall showing geological cross-section ' +
                '(soil layers, mineral deposits, embedded roots).',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        /**
         * West wall of the shaft (at negative X, facing inward/right).
         * Uses LEFT_WALL rotation [0, PI/2, 0].
         */
        shaft_west: {
            position: [-HALF_WIDTH, WALL_CENTER_Y, 0],
            rotation: PLANE_ROTATIONS.LEFT_WALL,
            size: [WIDTH, DEPTH],
            required: true,
            description: 'West shaft wall showing geological cross-section ' +
                '(rock strata, clay layers, embedded stones).',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        /**
         * Floor at the bottom of the shaft.
         * Centered directly beneath the surface opening.
         * Uses FLOOR rotation (lies flat, faces up).
         */
        shaft_floor: {
            position: [0, -DEPTH, 0],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [WIDTH, WIDTH],
            required: true,
            description: 'Bottom of the shaft — floor surface with soil, rubble, or cave floor texture.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        /**
         * Embedded object in the upper shaft (near the surface).
         * Positioned near the west wall, in the upper third of the shaft.
         * Transparent background for natural blending against wall texture.
         */
        embedded_1: {
            position: [-2.8, -3, 0],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [2, 1.5],
            required: false,
            description: 'Embedded object in upper shaft — tree roots, bones, or artifacts ' +
                'protruding from the wall near the surface.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Embedded object in the mid shaft.
         * Positioned near the north wall, in the middle third of the shaft.
         */
        embedded_2: {
            position: [0, -7, -2.8],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [1.5, 1],
            required: false,
            description: 'Embedded object in mid shaft — fossils, mineral deposits, or artifacts ' +
                'visible in the geological cross-section.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
        /**
         * Embedded object in the lower shaft.
         * Positioned near the east wall, in the lower third of the shaft.
         */
        embedded_3: {
            position: [2.8, -11, 0],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [1, 1],
            required: false,
            description: 'Embedded object in lower shaft — deep fossils, ancient bones, or buried artifacts ' +
                'near the bottom of the geological layers.',
            renderOrder: 3,
            transparent: true,
            fogImmune: false,
        },
    },
};
// ─── Slot Guidance ─────────────────────────────────────────────
/**
 * Per-slot image generation guidance for the vertical shaft geometry.
 * Provides prompt engineering hints and alpha expectations for each slot.
 */
export const verticalShaftSlotGuidance = {
    surface: {
        promptGuidance: 'Ground surface texture with a transparent hole/opening in the center ' +
            `(approximately ${SURFACE_HOLE_RADIUS} unit radius). Grass, dirt, or stone surface ` +
            'with a circular or irregular opening revealing the shaft below. ' +
            'The center must be transparent (alpha channel) to create the shaft entrance.',
        expectsAlpha: true,
    },
    sky_above: {
        promptGuidance: 'Sky or surface light visible from underground when looking up through the shaft opening. ' +
            'Bright sky, clouds, treetops, or daylight seen from below. ' +
            'Should be bright and high-contrast to read clearly through fog.',
        expectsAlpha: false,
    },
    shaft_north: {
        promptGuidance: 'Geological cross-section wall texture: topsoil and grass roots at top, ' +
            'clay and packed earth in middle, rock strata and minerals at bottom. ' +
            'Oriented vertically with surface layers at top of image, deep rock at bottom. ' +
            'Seamless/tileable horizontally for best appearance.',
        expectsAlpha: false,
    },
    shaft_south: {
        promptGuidance: 'Geological cross-section wall texture showing soil layers, clay deposits, ' +
            'and rock strata. Can differ slightly from north wall for natural variation. ' +
            'Top of image = near surface, bottom = deep underground rock.',
        expectsAlpha: false,
    },
    shaft_east: {
        promptGuidance: 'Geological cross-section wall texture with visible soil layers, ' +
            'embedded stones, root systems, and rock formations. ' +
            'Vertical orientation: surface soils at top, deep bedrock at bottom.',
        expectsAlpha: false,
    },
    shaft_west: {
        promptGuidance: 'Geological cross-section wall texture showing underground strata, ' +
            'mineral veins, packed earth, and rock layers. ' +
            'Top of image = shallow soil, bottom of image = deep rock.',
        expectsAlpha: false,
    },
    shaft_floor: {
        promptGuidance: 'Bottom of the shaft floor — rubble, packed earth, cave floor, or stone surface. ' +
            'Viewed from above. Dark earth tones appropriate for deep underground.',
        expectsAlpha: false,
    },
    embedded_1: {
        promptGuidance: 'Embedded object protruding from shaft wall — tree roots, bones, fossils, ' +
            'or archaeological artifacts partially exposed in the soil. ' +
            'Transparent background required for natural blending against wall texture.',
        expectsAlpha: true,
    },
    embedded_2: {
        promptGuidance: 'Embedded fossil, artifact, or mineral deposit visible in the geological ' +
            'cross-section. Bones, pottery shards, crystals, or root fragments. ' +
            'Transparent background required for overlaying on shaft walls.',
        expectsAlpha: true,
    },
    embedded_3: {
        promptGuidance: 'Deep embedded object — ancient bones, fossils, buried artifacts, or mineral ' +
            'formations found near the bottom of the shaft. ' +
            'Transparent background required. Darker tones appropriate for deep underground.',
        expectsAlpha: true,
    },
};
// Self-register when the module is imported.
registerGeometry(verticalShaftGeometry);
//# sourceMappingURL=vertical_shaft.js.map