/**
 * Safe Camera Envelope
 * ====================
 *
 * Dynamically computes the maximum lateral (X/Y) camera drift that keeps
 * all populated planes fully within the viewport. Applies soft clamping
 * so the camera moves freely within most of the envelope but smoothly
 * decelerates near the boundary — never hard-stopping, never exceeding.
 *
 * This eliminates edge reveals by construction rather than manual tuning.
 *
 * @module
 */
import type { Vec3, Size2D } from './types.js';
/**
 * The computed safe drift limits for a camera position.
 */
export interface SafeEnvelope {
    /** Maximum camera displacement from center on X axis (world units). */
    maxDriftX: number;
    /** Maximum camera displacement from center on Y axis (world units). */
    maxDriftY: number;
}
/**
 * A plane's spatial data needed for envelope computation.
 * Only facing-camera planes participate (floor/ceiling/walls are skipped).
 */
export interface EnvelopePlane {
    position: Vec3;
    size: Size2D;
    rotation: Vec3;
}
/**
 * Compute the safe camera envelope for a set of populated planes.
 *
 * For each facing-camera plane in front of the camera, calculates how far
 * the camera can drift on X and Y before that plane's edge enters the
 * viewport. Returns the tightest constraint across all planes.
 *
 * @param cameraZ - Camera's current Z position.
 * @param fov - Camera vertical FOV in degrees.
 * @param aspectRatio - Composition width / height.
 * @param planes - Populated planes with their spatial data.
 * @returns Safe drift limits. If no planes constrain, returns large defaults.
 */
export declare function computeSafeEnvelope(cameraZ: number, fov: number, aspectRatio: number, planes: EnvelopePlane[], lookAtDrift?: Vec3): SafeEnvelope;
/**
 * Soft-clamp a value to a limit using exponential compression.
 *
 * Within the free zone (0 to limit * (1 - softZone)), the value passes
 * through unchanged. Beyond that, it smoothly compresses toward the limit
 * using an exponential curve. The result never exceeds the limit.
 *
 * @param value - The value to clamp.
 * @param limit - The maximum allowed absolute value (must be > 0).
 * @param softZone - Fraction of the limit used for the compression zone (0-1). Default 0.15.
 * @returns The clamped value, always in [-limit, limit].
 */
export declare function softClamp(value: number, limit: number, softZone?: number): number;
/**
 * Apply the safe envelope by scaling camera drift to keep the frustum
 * center within bounds at every plane's depth.
 *
 * Instead of clamping position or lookAt independently, this computes
 * where the frustum center would land at each constraining plane's depth,
 * then uniformly scales the total camera drift (position + lookAt) down
 * until all planes are safely covered.
 *
 * @returns Clamped position and lookAt.
 */
export declare function applySafeEnvelope(position: [number, number, number], lookAt: [number, number, number], basePosition: Vec3, baseLookAt: Vec3, envelope: SafeEnvelope, softZone?: number): {
    position: [number, number, number];
    lookAt: [number, number, number];
};
//# sourceMappingURL=safe-envelope.d.ts.map