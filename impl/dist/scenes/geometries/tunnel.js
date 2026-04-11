/**
 * OBJ-019: Tunnel scene geometry -- a corridor with floor, ceiling,
 * and walls receding to a vanishing point.
 *
 * Spatial arrangement: floor (rotation [-PI/2,0,0]), ceiling
 * (rotation [PI/2,0,0]), left wall (rotation [0,PI/2,0]), right wall
 * (rotation [0,-PI/2,0]), and end wall at deep Z. Camera pushes
 * forward on Z-axis; walls undergo real perspective distortion
 * converging toward the vanishing point.
 *
 * The signature 2.5D effect -- walls receding to a vanishing point.
 * Best for: corridors, hallways, underwater passages, cave systems,
 * sci-fi tunnels, forest paths, and any scene where the viewer
 * moves through an enclosed space.
 *
 * Cross-section: 8 units wide x 6 units tall.
 * Corridor depth: 50 units (Z=+5 to Z=-45).
 * Fog: black, near=15, far=50.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The tunnel scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const tunnelGeometry = {
    name: 'tunnel',
    description: 'A corridor with floor, ceiling, and walls receding to a vanishing point. ' +
        'Camera pushes forward on the Z-axis for a "traveling through a space" effect. ' +
        'Walls undergo real perspective distortion -- converging toward the end wall. ' +
        'Best for: corridors, hallways, underwater passages, cave systems, sci-fi tunnels, ' +
        'forest paths, and any scene where the viewer moves through an enclosed space.',
    default_camera: 'tunnel_push_forward',
    compatible_cameras: [
        'tunnel_push_forward',
        'slow_push_forward',
        'slow_pull_back',
        'static',
        'gentle_float',
        'dramatic_push',
        'dolly_zoom',
        'whip_pan_right',
        'whip_pan_left',
        'whip_pan_reveal',
        'debug_observer',
    ],
    fog: {
        color: '#000000',
        near: 15,
        far: 50,
    },
    preferred_aspect: 'landscape',
    slots: {
        floor: {
            position: [0, -3, -20],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [8, 50],
            required: true,
            description: 'Ground surface extending forward into the tunnel.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
        },
        ceiling: {
            position: [0, 3, -20],
            rotation: PLANE_ROTATIONS.CEILING,
            size: [8, 50],
            required: false,
            description: 'Overhead surface extending forward into the tunnel. Omit for open-air passages.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
        },
        left_wall: {
            position: [-4, 0, -20],
            rotation: PLANE_ROTATIONS.LEFT_WALL,
            size: [50, 6],
            required: true,
            description: 'Left boundary wall receding to the vanishing point.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        right_wall: {
            position: [4, 0, -20],
            rotation: PLANE_ROTATIONS.RIGHT_WALL,
            size: [50, 6],
            required: true,
            description: 'Right boundary wall receding to the vanishing point.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
        },
        end_wall: {
            position: [0, 0, -45],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [8, 6],
            required: true,
            description: 'Distant terminus of the tunnel, visible as the vanishing point target.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
        },
    },
};
/**
 * Per-slot image generation guidance for the tunnel geometry.
 * Consumed by OBJ-051 (SKILL.md) and OBJ-053 (prompt template library)
 * to provide LLM authors with tunnel-specific image prompting advice.
 *
 * Keys match tunnelGeometry.slots keys exactly.
 */
export const tunnelSlotGuidance = {
    floor: {
        promptGuidance: 'Ground/floor surface texture viewed in perspective. Elongated or repeating patterns work well ' +
            '(stone tiles, dirt path, water surface, metal grating, wooden planks). Avoid centered compositions -- ' +
            'the texture will be stretched along the depth axis. Wide, seamless textures are ideal.',
        expectsAlpha: false,
    },
    ceiling: {
        promptGuidance: 'Overhead surface texture viewed in perspective. Similar to floor -- repeating patterns, ' +
            'architectural details (rock ceiling, pipes, vines, stalactites, industrial beams). ' +
            'Can be omitted for open-air passages.',
        expectsAlpha: false,
    },
    left_wall: {
        promptGuidance: 'Wall surface texture viewed in side perspective, receding to a vanishing point. ' +
            'Elongated textures with horizontal detail work well (brick, stone, coral, tree trunks, panels). ' +
            'Avoid text or asymmetric details that look wrong when mirrored on the opposite wall.',
        expectsAlpha: false,
    },
    right_wall: {
        promptGuidance: 'Wall surface texture viewed in side perspective, receding to a vanishing point. ' +
            'Same guidance as left_wall. Often the same image is used for both walls to create a symmetrical corridor. ' +
            'If using different images, ensure similar style/palette for visual coherence.',
        expectsAlpha: false,
    },
    end_wall: {
        promptGuidance: 'Distant scene visible at the far end of the corridor -- the vanishing point target. ' +
            'A light source, exit doorway, distant landscape, portal, or glowing terminus. ' +
            'Will be heavily fog-faded by default, so high-contrast or bright images read best at distance.',
        expectsAlpha: false,
    },
};
// Self-register when the module is imported.
registerGeometry(tunnelGeometry);
//# sourceMappingURL=tunnel.js.map