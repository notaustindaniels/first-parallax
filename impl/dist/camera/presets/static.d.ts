/**
 * Static camera path preset for depthkit.
 *
 * The simplest camera path: fixed position and orientation, no movement.
 * Returns identical CameraFrameState for all values of t in [0, 1].
 * Compatible with all eight scene geometries. Requires zero plane oversizing.
 *
 * This is the canonical reference implementation of CameraPathPreset.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset } from '../types.js';
/**
 * The static camera path preset.
 * Camera remains at a fixed position looking at a fixed target.
 * FOV does not animate. All oversizing requirements are zero.
 *
 * This is the canonical reference implementation of CameraPathPreset.
 * Every geometry is compatible because a static camera cannot
 * cause edge reveals, depth mismatches, or spatial conflicts.
 */
export declare const staticPreset: CameraPathPreset;
//# sourceMappingURL=static.d.ts.map