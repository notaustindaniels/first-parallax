/**
 * OBJ-207: Underground/cavern scene geometry — an irregular
 * underground space with displaced surfaces creating organic,
 * rough cave walls, stalactite-studded ceiling, and rubble floor.
 *
 * Uses simplex noise FBM vertex displacement on high-poly PlaneGeometry
 * to create natural, non-flat surfaces. Inspired by the terrain.html
 * displacement model. Each surface gets a unique noise seed so no two
 * surfaces share the same displacement pattern.
 *
 * Different from tunnel: the cavern is wider, taller, more irregular.
 * Walls are angled slightly inward and displaced for organic rock feel.
 * Inner wall layers at different depths provide parallax layering.
 *
 * Designed for: fantasy dungeons, archaeological sites, caves,
 * underground exploration, and subterranean environments.
 *
 * Cross-section: ~12 units wide x 6.5 units tall.
 * Cavern depth: ~50 units (Z=+5 to Z=-45).
 * Fog: deep near-black (#0a0a0f), near=5, far=35.
 */
import { PLANE_ROTATIONS } from '../../spatial/constants.js';
import { registerGeometry } from './registry.js';
/**
 * The cavern scene geometry definition.
 *
 * All structural surfaces (ceiling, floor, walls) use vertex displacement
 * via displacementConfig. The light_crack and subject slots remain flat
 * (they are small overlay planes, not structural surfaces).
 */
export const cavernGeometry = {
    name: 'cavern',
    description: 'An underground cavern with displaced organic surfaces: rough stalactite-studded ceiling, ' +
        'irregular angled walls with parallax layering, rubble floor, and deep atmospheric fog. ' +
        'Vertex displacement creates natural, non-flat surfaces using simplex noise FBM. ' +
        'Best for: fantasy dungeons, archaeological exploration, caves, underground passages.',
    default_camera: 'slow_push_forward',
    compatible_cameras: [
        'slow_push_forward',
        'gentle_float',
        'static',
        'debug_observer',
    ],
    fog: {
        color: '#1a1828',
        density: 0.015,
    }, // FogExp2 — density-based exponential fog, no hard cutoff
    preferred_aspect: 'landscape',
    slots: {
        /**
         * Rough cave ceiling with stalactite-like displacement.
         * High rockiness creates prominent bumps hanging down.
         * Oversized (16 wide) to prevent edge gaps.
         */
        ceiling: {
            position: [0, 3.5, -20],
            rotation: PLANE_ROTATIONS.CEILING,
            size: [16, 55],
            required: true,
            description: 'Rough cave ceiling with stalactites and irregular rock formations, displaced for organic shape.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 1.8,
                roughness: 0.6,
                rockiness: 2.0,
                noiseScale: 0.15,
                segments: 96,
                seed: 0,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Cave floor with rubble and uneven terrain.
         * Moderate displacement for debris/rubble feel.
         */
        floor: {
            position: [0, -3.0, -20],
            rotation: PLANE_ROTATIONS.FLOOR,
            size: [16, 55],
            required: true,
            description: 'Cave floor with rubble, soil, and debris, displaced for uneven terrain.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 1.2,
                roughness: 0.5,
                rockiness: 1.0,
                noiseScale: 0.12,
                segments: 96,
                seed: 100,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Left cave wall, angled slightly inward.
         * Displaced for irregular rock surface.
         */
        left_wall: {
            position: [-6, 0, -20],
            rotation: [0, Math.PI / 2.2, 0],
            size: [55, 8],
            required: true,
            description: 'Left cave wall angled inward, displaced for irregular rock surface.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 1.5,
                roughness: 0.55,
                rockiness: 1.5,
                noiseScale: 0.13,
                segments: 80,
                seed: 200,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Right cave wall, angled slightly inward.
         * Mirrored displacement from left wall (different seed).
         */
        right_wall: {
            position: [6, 0, -20],
            rotation: [0, -Math.PI / 2.2, 0],
            size: [55, 8],
            required: true,
            description: 'Right cave wall angled inward, displaced for irregular rock surface.',
            renderOrder: 1,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 1.5,
                roughness: 0.55,
                rockiness: 1.5,
                noiseScale: 0.13,
                segments: 80,
                seed: 300,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Secondary left wall at a different angle.
         * Creates visible texture layering for irregularity and parallax.
         */
        left_wall_inner: {
            position: [-4, 0.3, -15],
            rotation: [0, Math.PI / 2.6, 0],
            size: [35, 6.5],
            required: false,
            description: 'Secondary left wall with different displacement, creating parallax rock layering.',
            renderOrder: 2,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 1.0,
                roughness: 0.65,
                rockiness: 1.8,
                noiseScale: 0.18,
                segments: 64,
                seed: 400,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Secondary right wall for parallax layering.
         */
        right_wall_inner: {
            position: [4, 0.3, -15],
            rotation: [0, -Math.PI / 2.6, 0],
            size: [35, 6.5],
            required: false,
            description: 'Secondary right wall with different displacement, creating parallax rock layering.',
            renderOrder: 2,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 1.0,
                roughness: 0.65,
                rockiness: 1.8,
                noiseScale: 0.18,
                segments: 64,
                seed: 500,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Far end of cavern, receding into darkness.
         * Lower displacement — mostly obscured by fog.
         */
        end_wall: {
            position: [0, 0, -45],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [14, 8],
            required: true,
            description: 'Far end of cavern receding into darkness, displaced for depth.',
            renderOrder: 0,
            transparent: false,
            fogImmune: false,
            litMaterial: false,
            displacementConfig: {
                heightScale: 0.8,
                roughness: 0.4,
                rockiness: 1.0,
                noiseScale: 0.1,
                segments: 48,
                seed: 600,
                rimFogColor: '#1a1828',
                rimPower: 5.0,
                rimIntensity: 0.3,
            },
        },
        /**
         * Optional crack of light from the surface above.
         * Flat transparent plane — no displacement needed.
         */
        light_crack: {
            position: [0, 3.8, -8],
            rotation: PLANE_ROTATIONS.CEILING,
            size: [2, 3],
            required: false,
            description: 'Optional crack of light from the surface above.',
            renderOrder: 3,
            transparent: true,
            fogImmune: true,
        },
        /**
         * Subject or focal object in the cavern.
         * Flat transparent plane — no displacement needed.
         */
        subject: {
            position: [0, -1.2, -8],
            rotation: PLANE_ROTATIONS.FACING_CAMERA,
            size: [3, 4],
            required: false,
            description: 'Subject or focal object discovered within the cavern.',
            renderOrder: 4,
            transparent: true,
            fogImmune: false,
        },
    },
};
/**
 * Per-slot image generation guidance for the cavern geometry.
 */
export const cavernSlotGuidance = {
    ceiling: {
        promptGuidance: 'Rough cave ceiling with stalactites, dripping formations, and irregular rock texture. ' +
            'Viewed from below. Dark atmospheric tones. Texture maps onto displaced geometry ' +
            'so seamless/tileable textures work best.',
        expectsAlpha: false,
    },
    floor: {
        promptGuidance: 'Cave floor with rubble, debris, soil, scattered rocks. Viewed from above. ' +
            'Dark earth tones. Seamless/tileable textures work best on displaced geometry.',
        expectsAlpha: false,
    },
    left_wall: {
        promptGuidance: 'Rough, irregular rock wall with natural cave formations, cracks, mineral deposits. ' +
            'Elongated textures work well as the wall recedes into depth.',
        expectsAlpha: false,
    },
    right_wall: {
        promptGuidance: 'Rough rock wall surface, can differ from left_wall for organic variation.',
        expectsAlpha: false,
    },
    left_wall_inner: {
        promptGuidance: 'Secondary rock surface for parallax layering. Slightly different color/texture from outer wall.',
        expectsAlpha: false,
    },
    right_wall_inner: {
        promptGuidance: 'Secondary rock surface mirroring left_wall_inner for parallax layering.',
        expectsAlpha: false,
    },
    end_wall: {
        promptGuidance: 'Deep cavern darkness or distant cave formations. Heavily fogged, so high-contrast elements read best.',
        expectsAlpha: false,
    },
    light_crack: {
        promptGuidance: 'Bright crack of light from above. Transparent background required. Soft glowing edges.',
        expectsAlpha: true,
    },
    subject: {
        promptGuidance: 'Focal object or figure in the cavern. Transparent background. Artifact, creature, or explorer.',
        expectsAlpha: true,
    },
};
// Self-register when the module is imported.
registerGeometry(cavernGeometry);
//# sourceMappingURL=cavern.js.map