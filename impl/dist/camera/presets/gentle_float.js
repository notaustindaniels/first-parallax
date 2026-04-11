/**
 * Gentle float camera path preset for depthkit.
 *
 * Produces very slow, subtle movement across all three axes using
 * incommensurate sinusoidal oscillations. The motion is designed to
 * feel organic and non-repeating within typical scene durations (5–30s).
 *
 * At speed=1.0, the camera drifts within a small spatial envelope:
 *   X: ±0.3 world units
 *   Y: ±0.2 world units
 *   Z: ±0.4 world units (centered on start position)
 *
 * lookAt target drifts with dampened, phase-offset oscillations to
 * create subtle gaze wander rather than a fixed stare point.
 * lookAt drift is independent of both speed and easing parameters.
 *
 * FOV is static at 50°.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import { resolveCameraParams } from '../types.js';
// ─── Position Oscillation Parameters ───────────────────────────────────────
/** Position X-axis amplitude in world units */
const POS_AMPLITUDE_X = 0.3;
/** Position Y-axis amplitude in world units */
const POS_AMPLITUDE_Y = 0.2;
/** Position Z-axis amplitude in world units */
const POS_AMPLITUDE_Z = 0.4;
/** Position X-axis frequency in cycles per normalized t */
const POS_FREQ_X = 0.7;
/** Position Y-axis frequency in cycles per normalized t */
const POS_FREQ_Y = 1.1;
/** Position Z-axis frequency in cycles per normalized t */
const POS_FREQ_Z = 0.5;
/** Position X-axis phase offset in radians */
const POS_PHASE_X = 0;
/** Position Y-axis phase offset in radians */
const POS_PHASE_Y = Math.PI / 3;
/** Position Z-axis phase offset in radians */
const POS_PHASE_Z = 2 * Math.PI / 5;
// ─── LookAt Oscillation Parameters ─────────────────────────────────────────
/** LookAt X-axis amplitude in world units */
const LOOKAT_AMPLITUDE_X = 0.15;
/** LookAt Y-axis amplitude in world units */
const LOOKAT_AMPLITUDE_Y = 0.1;
/** LookAt Z-axis amplitude in world units */
const LOOKAT_AMPLITUDE_Z = 0.2;
/** LookAt X-axis frequency in cycles per normalized t */
const LOOKAT_FREQ_X = 0.9;
/** LookAt Y-axis frequency in cycles per normalized t */
const LOOKAT_FREQ_Y = 0.6;
/** LookAt Z-axis frequency in cycles per normalized t */
const LOOKAT_FREQ_Z = 0.4;
/** LookAt X-axis phase offset in radians */
const LOOKAT_PHASE_X = Math.PI / 4;
/** LookAt Y-axis phase offset in radians */
const LOOKAT_PHASE_Y = Math.PI / 6;
/** LookAt Z-axis phase offset in radians */
const LOOKAT_PHASE_Z = Math.PI / 2;
// ─── Default Camera State ──────────────────────────────────────────────────
/** Default start/end position per Three.js conventions (Seed Section 8.1-8.2) */
const START_POSITION = [0, 0, 5];
/** Default start/end lookAt target */
const START_LOOKAT = [0, 0, 0];
/** Static FOV — no animation */
const FOV = 50;
// ─── Two-pi constant ───────────────────────────────────────────────────────
const TWO_PI = 2 * Math.PI;
/**
 * The gentle_float camera path preset.
 *
 * Produces very slow, subtle drift in all three axes. Almost subliminal.
 * Creates a sense of life without drawing attention to camera movement.
 * Good for ambient scenes, close-ups, and any geometry where stillness
 * would feel lifeless.
 */
export const gentleFloat = {
    name: 'gentle_float',
    description: 'Very slow, subtle drift in all three axes. Almost subliminal. ' +
        'Creates a sense of life without drawing attention to camera movement. ' +
        'Good for ambient scenes, close-ups, and any geometry where stillness ' +
        'would feel lifeless.',
    evaluate(t, params) {
        // Resolve and validate params (throws on invalid speed/easing)
        const resolved = resolveCameraParams(params, 'linear');
        const { speed, easing } = resolved;
        // Position envelope: sin(π * easing(t)) — easing-responsive
        const easedT = easing(t);
        const posEnvelope = Math.sin(Math.PI * easedT);
        // LookAt envelope: sin(π * t) — always raw t, easing-independent
        const lookAtEnvelope = Math.sin(Math.PI * t);
        // Position oscillation with envelope and speed scaling
        // Uses cosine (a sinusoidal function phase-shifted by π/2 from sine) to avoid
        // destructive interference between oscillation zero-crossings and the envelope
        // at these specific frequency/phase combinations.
        const px = START_POSITION[0] +
            POS_AMPLITUDE_X * speed * Math.cos(TWO_PI * POS_FREQ_X * t + POS_PHASE_X) * posEnvelope;
        const py = START_POSITION[1] +
            POS_AMPLITUDE_Y * speed * Math.cos(TWO_PI * POS_FREQ_Y * t + POS_PHASE_Y) * posEnvelope;
        const pz = START_POSITION[2] +
            POS_AMPLITUDE_Z * speed * Math.cos(TWO_PI * POS_FREQ_Z * t + POS_PHASE_Z) * posEnvelope;
        // LookAt oscillation — independent of speed and easing
        // Also uses cosine for consistent oscillation character with position.
        const lx = START_LOOKAT[0] +
            LOOKAT_AMPLITUDE_X * Math.cos(TWO_PI * LOOKAT_FREQ_X * t + LOOKAT_PHASE_X) * lookAtEnvelope;
        const ly = START_LOOKAT[1] +
            LOOKAT_AMPLITUDE_Y * Math.cos(TWO_PI * LOOKAT_FREQ_Y * t + LOOKAT_PHASE_Y) * lookAtEnvelope;
        const lz = START_LOOKAT[2] +
            LOOKAT_AMPLITUDE_Z * Math.cos(TWO_PI * LOOKAT_FREQ_Z * t + LOOKAT_PHASE_Z) * lookAtEnvelope;
        // Return fresh objects every call to prevent mutation corruption
        return {
            position: [px, py, pz],
            lookAt: [lx, ly, lz],
            fov: FOV,
        };
    },
    defaultStartState: {
        position: [0, 0, 5],
        lookAt: [0, 0, 0],
        fov: 50,
    },
    defaultEndState: {
        position: [0, 0, 5],
        lookAt: [0, 0, 0],
        fov: 50,
    },
    defaultEasing: 'linear',
    compatibleGeometries: [
        'stage',
        'tunnel',
        'canyon',
        'flyover',
        'diorama',
        'portal',
        'panorama',
        'close_up',
    ],
    oversizeRequirements: {
        maxDisplacementX: 0.3,
        maxDisplacementY: 0.2,
        maxDisplacementZ: 0.4,
        fovRange: [50, 50],
        recommendedOversizeFactor: 1.05,
    },
    tags: ['ambient', 'subtle', 'float', 'drift', 'gentle', 'universal'],
};
//# sourceMappingURL=gentle_float.js.map