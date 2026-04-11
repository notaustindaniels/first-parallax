/**
 * Camera path clearance validation — line-segment-vs-rectangular-plane
 * sweep test that detects when a camera path crosses through a scene plane.
 *
 * The previous point-in-AABB approach missed collisions because thin planes
 * could be crossed BETWEEN sample points without any sample being inside the
 * bounds. This sweep test correctly detects "the camera punched through this
 * plane between samples."
 *
 * @module
 */

import type { CameraPathPreset } from '../camera/types.js';
import type { SceneGeometry, PlaneSlot } from '../scenes/geometries/types.js';

export interface ClearanceError {
  /** Slot name the camera path collides with. */
  slot: string;
  /** Time t in [0,1] where the collision occurs (interpolated within segment). */
  t: number;
  /** Camera position at the moment of intersection. */
  intersectionPoint: [number, number, number];
  /** Plane center position. */
  planePosition: [number, number, number];
  /** Distance from intersection point to nearest plane edge (negative = inside). */
  distanceToEdge: number;
  /** Human-readable error message. */
  message: string;
}

type Vec3 = [number, number, number];

/** Apply Three.js XYZ Euler rotation to a point. */
function rotateXYZ(p: Vec3, rotation: Vec3): Vec3 {
  const [rx, ry, rz] = rotation;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  let [x, y, z] = p;
  // X rotation
  let yt = y * cx - z * sx;
  let zt = y * sx + z * cx;
  y = yt; z = zt;
  // Y rotation
  let xt = x * cy + z * sy;
  zt = -x * sy + z * cy;
  x = xt; z = zt;
  // Z rotation
  xt = x * cz - y * sz;
  yt = x * sz + y * cz;
  return [xt, yt, z];
}

/** Apply inverse Three.js XYZ Euler rotation (Z⁻¹ → Y⁻¹ → X⁻¹). */
function rotateXYZInverse(p: Vec3, rotation: Vec3): Vec3 {
  const [rx, ry, rz] = rotation;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  let [x, y, z] = p;
  // Inverse Z rotation
  let xt = x * cz + y * sz;
  let yt = -x * sz + y * cz;
  x = xt; y = yt;
  // Inverse Y rotation
  xt = x * cy - z * sy;
  let zt = x * sy + z * cy;
  x = xt; z = zt;
  // Inverse X rotation
  yt = y * cx + z * sx;
  zt = -y * sx + z * cx;
  return [x, yt, zt];
}

/** Dot product. */
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Subtract two vectors. */
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/**
 * Validates that a camera path doesn't cross through any opaque scene plane.
 * Uses line-segment-vs-rectangular-plane sweep test with clearance margin.
 *
 * @param preset - Camera preset to evaluate
 * @param geometry - Scene geometry to check against
 * @param samples - Number of evenly-spaced t samples (default 200, more = more precise)
 * @param clearanceMargin - Required clearance from plane edges in world units (default 0.5)
 */
export function validateCameraPathClearance(
  preset: CameraPathPreset,
  geometry: SceneGeometry,
  samples: number = 200,
  clearanceMargin: number = 0.5,
): ClearanceError[] {
  const errors: ClearanceError[] = [];

  // Pre-evaluate all camera positions
  const positions: Vec3[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const state = preset.evaluate(t);
    positions.push([state.position[0], state.position[1], state.position[2]]);
  }

  // Pre-compute plane data (position, rotation, normal, half-extents)
  type PlaneInfo = {
    name: string;
    pos: Vec3;
    rot: Vec3;
    normal: Vec3;
    halfWidth: number;
    halfHeight: number;
  };

  const planes: PlaneInfo[] = [];
  for (const [slotName, slot] of Object.entries(geometry.slots)) {
    // Skip cylinder/sphere backdrops — camera is meant to be inside them.
    // Do NOT skip transparent planes — even alpha-blended planes have visible
    // textures that look like clipping when the camera passes through.
    if (slot.meshType === 'cylinder' || slot.meshType === 'sphere') continue;

    const pos: Vec3 = [slot.position[0], slot.position[1], slot.position[2]];
    const rot: Vec3 = [slot.rotation[0], slot.rotation[1], slot.rotation[2]];
    // Plane's local Z axis [0, 0, 1] rotated into world space
    const normal = rotateXYZ([0, 0, 1], rot);
    planes.push({
      name: slotName,
      pos,
      rot,
      normal,
      halfWidth: slot.size[0] / 2,
      halfHeight: slot.size[1] / 2,
    });
  }

  // Sweep test: check each camera segment against each plane
  for (let i = 0; i < positions.length - 1; i++) {
    const P0 = positions[i];
    const P1 = positions[i + 1];
    const segDir = sub(P1, P0);
    const t_seg_start = i / samples;
    const t_seg_end = (i + 1) / samples;

    for (const plane of planes) {
      // Signed distances from P0 and P1 to the plane
      const d0 = dot(sub(P0, plane.pos), plane.normal);
      const d1 = dot(sub(P1, plane.pos), plane.normal);

      // Same sign → segment doesn't cross the plane
      if (d0 * d1 > 0) continue;
      // Both zero → segment lies in the plane (degenerate, skip)
      if (d0 === 0 && d1 === 0) continue;

      // Compute intersection parameter t along the segment
      const denom = d0 - d1;
      if (Math.abs(denom) < 1e-10) continue;
      const tSeg = d0 / denom;
      if (tSeg < 0 || tSeg > 1) continue;

      // World-space intersection point
      const intersection: Vec3 = [
        P0[0] + tSeg * segDir[0],
        P0[1] + tSeg * segDir[1],
        P0[2] + tSeg * segDir[2],
      ];

      // Transform to plane-local space
      const local = rotateXYZInverse(sub(intersection, plane.pos), plane.rot);

      // Check if intersection is within the rectangular bounds (with margin)
      const localX = local[0];
      const localY = local[1];
      const margin = clearanceMargin;

      if (
        localX >= -plane.halfWidth - margin &&
        localX <= plane.halfWidth + margin &&
        localY >= -plane.halfHeight - margin &&
        localY <= plane.halfHeight + margin
      ) {
        // Distance to nearest edge (negative = inside)
        const dx = Math.min(plane.halfWidth - localX, plane.halfWidth + localX);
        const dy = Math.min(plane.halfHeight - localY, plane.halfHeight + localY);
        const distanceToEdge = Math.min(dx, dy);

        const tGlobal = t_seg_start + tSeg * (t_seg_end - t_seg_start);
        errors.push({
          slot: plane.name,
          t: tGlobal,
          intersectionPoint: intersection,
          planePosition: plane.pos,
          distanceToEdge,
          message:
            `Camera '${preset.name}' at t=${tGlobal.toFixed(3)} ` +
            `crosses through plane '${plane.name}' at world ` +
            `(${intersection[0].toFixed(2)}, ${intersection[1].toFixed(2)}, ${intersection[2].toFixed(2)}). ` +
            `Local plane coords: (${localX.toFixed(2)}, ${localY.toFixed(2)}). ` +
            `Distance to edge: ${distanceToEdge.toFixed(2)} (negative = inside).`,
        });
      }
    }
  }

  return errors;
}
