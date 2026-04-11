/**
 * OBJ-204: Spherical sky dome scene geometry -- a hemisphere of
 * THREE.SphereGeometry with interior-facing texture (THREE.BackSide)
 * providing overhead sky coverage for any ground-level geometry.
 *
 * Spatial arrangement: an upper hemisphere (thetaStart=0, thetaLength=PI/2)
 * centered at the origin, with the camera inside. The dome covers the
 * full upper hemisphere from zenith (north pole) to horizon (equator),
 * preventing void/black when the camera tilts upward.
 *
 * Complements the cylindrical backdrop (OBJ-203) -- together they create
 * a fully enclosed environment for continuous camera movement. The sky
 * dome radius (50) is larger than the cylindrical backdrop radius (25),
 * so the dome encloses the cylinder without clipping.
 *
 * Three.js SphereGeometry uses equirectangular UV mapping natively,
 * satisfying acceptance criterion 6 (no polar distortion).
 *
 * Good for: sky coverage, space/nebula backgrounds, cloud domes,
 * atmospheric gradients, and preventing void on upward camera tilts.
 */
import { registerGeometry } from './registry.js';
/**
 * The spherical sky dome scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export const skyDomeGeometry = {
    name: 'sky_dome',
    description: 'A spherical sky dome (upper hemisphere) with interior-facing texture providing ' +
        'overhead sky coverage. Camera tilting upward shows smooth sky coverage with no ' +
        'void or black. Radius 50 encloses the cylindrical backdrop (radius 25). Uses ' +
        'equirectangular UV mapping for minimal polar distortion. Ideal as a component ' +
        'within other geometries for sky/space/cloud coverage.',
    default_camera: 'gentle_float',
    compatible_cameras: [
        'gentle_float',
        'static',
        'slow_push_forward',
        'slow_pull_back',
        'debug_observer',
    ],
    preferred_aspect: 'both',
    slots: {
        /**
         * The sky hemisphere -- a SphereGeometry with interior-facing texture
         * (BackSide rendering). Covers the full upper hemisphere from zenith
         * to horizon (thetaStart=0, thetaLength=PI/2). Full 360-degree
         * horizontal coverage (phiStart=0, phiLength=2*PI).
         *
         * Image requirement: equirectangular sky/space/cloud image.
         * Three.js SphereGeometry uses equirectangular UV mapping natively.
         */
        sky: {
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            size: [50, 50], // [radius, radius] -- sphere sizing convention
            required: true,
            description: 'Upper hemisphere sky dome with interior-facing texture. Provides overhead ' +
                'sky coverage preventing void/black on upward camera tilts. Uses equirectangular ' +
                'UV mapping. Image should be a sky, space, cloud, or atmospheric gradient.',
            renderOrder: 0,
            transparent: false,
            fogImmune: true,
            meshType: 'sphere',
            sphereConfig: {
                radius: 50,
                widthSegments: 32,
                heightSegments: 16,
                phiStart: 0,
                phiLength: Math.PI * 2,
                thetaStart: 0,
                thetaLength: Math.PI / 2,
            },
        },
    },
};
/**
 * Per-slot image generation guidance for the sky dome geometry.
 * Consumed by SKILL.md and prompt template library to provide LLM authors
 * with sky-dome-specific image prompting advice.
 *
 * Keys match skyDomeGeometry.slots keys exactly.
 */
export const skyDomeSlotGuidance = {
    sky: {
        promptGuidance: 'Equirectangular sky or hemisphere image for a dome projection. ' +
            'Should depict sky, clouds, space, nebula, sunset gradient, or atmospheric effect. ' +
            'The image will be mapped onto the interior of an upper hemisphere using equirectangular ' +
            'UV mapping. No transparency needed. Wide panoramic aspect ratios work well (2:1 or similar).',
        expectsAlpha: false,
    },
};
// Self-register when the module is imported.
registerGeometry(skyDomeGeometry);
//# sourceMappingURL=sky_dome.js.map