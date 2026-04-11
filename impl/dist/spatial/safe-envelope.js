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
import { computeFrustumRect } from './math.js';
/**
 * Returns true if a plane is approximately facing the camera
 * (rotation is near [0, 0, 0]). Rotated planes (floor, ceiling, walls)
 * don't have simple rectangular coverage from the camera's perspective
 * and are excluded from envelope computation.
 */
function isFacingCamera(rotation) {
    const threshold = 0.1; // ~6 degrees tolerance
    return (Math.abs(rotation[0]) < threshold &&
        Math.abs(rotation[1]) < threshold &&
        Math.abs(rotation[2]) < threshold);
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
export function computeSafeEnvelope(cameraZ, fov, aspectRatio, planes, lookAtDrift) {
    let minDriftX = Infinity;
    let minDriftY = Infinity;
    // lookAt drift causes additional frustum center shift at each plane's depth.
    // The shift at a plane scales with distance: shift ≈ lookAtDrift * (planeDistance / lookAtDistance).
    // We use a conservative estimate with lookAtDistance = 5 (typical camera-to-lookAt baseline).
    const lookAtBaseDistance = 5;
    const maxLookAtDriftX = lookAtDrift ? Math.abs(lookAtDrift[0]) : 0;
    const maxLookAtDriftY = lookAtDrift ? Math.abs(lookAtDrift[1]) : 0;
    for (const plane of planes) {
        // Skip rotated planes (floor, ceiling, walls)
        if (!isFacingCamera(plane.rotation))
            continue;
        // Skip planes behind the camera
        const distance = cameraZ - plane.position[2];
        if (distance <= 0.1)
            continue; // plane is at or behind camera
        // Compute visible area at this plane's depth
        const frustum = computeFrustumRect(distance, fov, aspectRatio);
        const planeHalfW = plane.size[0] / 2;
        const planeHalfH = plane.size[1] / 2;
        const frustumHalfW = frustum.visibleWidth / 2;
        const frustumHalfH = frustum.visibleHeight / 2;
        // Account for the plane's own offset from center
        const offsetX = Math.abs(plane.position[0]);
        const offsetY = Math.abs(plane.position[1]);
        // Subtract the frustum center shift caused by lookAt drift at this depth
        const lookAtShiftX = maxLookAtDriftX * (distance / lookAtBaseDistance);
        const lookAtShiftY = maxLookAtDriftY * (distance / lookAtBaseDistance);
        const driftX = planeHalfW - frustumHalfW - offsetX - lookAtShiftX;
        const driftY = planeHalfH - frustumHalfH - offsetY - lookAtShiftY;
        if (driftX > 0)
            minDriftX = Math.min(minDriftX, driftX);
        if (driftY > 0)
            minDriftY = Math.min(minDriftY, driftY);
    }
    return {
        maxDriftX: minDriftX === Infinity ? 10 : minDriftX,
        maxDriftY: minDriftY === Infinity ? 10 : minDriftY,
    };
}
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
export function softClamp(value, limit, softZone = 0.15) {
    if (limit <= 0)
        return 0;
    const absVal = Math.abs(value);
    const threshold = limit * (1 - softZone);
    if (absVal <= threshold)
        return value;
    const excess = absVal - threshold;
    const maxExcess = limit - threshold;
    // Exponential compression: approaches maxExcess asymptotically
    const compressed = maxExcess * (1 - Math.exp(-excess / maxExcess));
    return Math.sign(value) * (threshold + compressed);
}
/**
 * Compute the frustum center at a given plane depth based on camera
 * position and lookAt direction.
 *
 * The frustum center shifts laterally when the camera looks off-axis.
 * At a plane at distance `d` from the camera along Z, the frustum
 * center in world space is approximately:
 *   frustumCenter = cameraPos + (lookAt - cameraPos) * (d / lookAtDistance)
 */
function frustumCenterAtDepth(cameraPos, lookAt, planeZ) {
    const dz = lookAt[2] - cameraPos[2];
    if (Math.abs(dz) < 0.001) {
        return { x: cameraPos[0], y: cameraPos[1] };
    }
    const t = (planeZ - cameraPos[2]) / dz;
    return {
        x: cameraPos[0] + (lookAt[0] - cameraPos[0]) * t,
        y: cameraPos[1] + (lookAt[1] - cameraPos[1]) * t,
    };
}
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
export function applySafeEnvelope(position, lookAt, basePosition, baseLookAt, envelope, softZone = 0.15) {
    // How much is the camera drifting from rest state?
    const posDriftX = position[0] - basePosition[0];
    const posDriftY = position[1] - basePosition[1];
    const lookAtDriftX = lookAt[0] - baseLookAt[0];
    const lookAtDriftY = lookAt[1] - baseLookAt[1];
    // If there's no drift at all, return as-is
    const totalDrift = Math.abs(posDriftX) + Math.abs(posDriftY) +
        Math.abs(lookAtDriftX) + Math.abs(lookAtDriftY);
    if (totalDrift < 0.0001) {
        return { position: [...position], lookAt: [...lookAt] };
    }
    // Find the worst-case scale factor needed across X and Y
    let worstScale = 1.0;
    // Check X: the frustum center drift on X must stay within maxDriftX
    // The frustum center drift is a combination of position and lookAt drift
    // We approximate by using the max ratio needed
    if (envelope.maxDriftX > 0) {
        const effectiveDriftX = Math.abs(posDriftX) + Math.abs(lookAtDriftX) * 3.0;
        if (effectiveDriftX > envelope.maxDriftX) {
            const needed = softClamp(effectiveDriftX, envelope.maxDriftX, softZone) / effectiveDriftX;
            worstScale = Math.min(worstScale, needed);
        }
    }
    // Check Y
    if (envelope.maxDriftY > 0) {
        const effectiveDriftY = Math.abs(posDriftY) + Math.abs(lookAtDriftY) * 3.0;
        if (effectiveDriftY > envelope.maxDriftY) {
            const needed = softClamp(effectiveDriftY, envelope.maxDriftY, softZone) / effectiveDriftY;
            worstScale = Math.min(worstScale, needed);
        }
    }
    return {
        position: [
            basePosition[0] + posDriftX * worstScale,
            basePosition[1] + posDriftY * worstScale,
            position[2],
        ],
        lookAt: [
            baseLookAt[0] + lookAtDriftX * worstScale,
            baseLookAt[1] + lookAtDriftY * worstScale,
            lookAt[2],
        ],
    };
}
//# sourceMappingURL=safe-envelope.js.map