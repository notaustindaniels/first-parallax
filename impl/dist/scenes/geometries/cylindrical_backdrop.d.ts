/**
 * OBJ-203: Cylindrical backdrop scene geometry -- a 360-degree panoramic
 * cylinder that wraps around the scene interior, enabling seamless camera
 * orbits and long takes without edge reveals.
 *
 * Spatial arrangement: a CylinderGeometry with interior-facing texture
 * (THREE.BackSide) centered at the origin, providing a seamless 360-degree
 * panoramic backdrop. Floor and ceiling are separate flat planes. Subject
 * and object planes are positioned inside the cylinder.
 *
 * The depthkit equivalent of a game engine skybox or the LED Volume stage
 * from The Mandalorian -- the camera can rotate freely in any direction
 * without ever seeing an edge or seam (given a seamlessly tileable
 * panoramic image).
 *
 * Good for: continuous camera orbits, long takes/oners, 360-degree
 * environments, virtual stages, ambient mood pieces, and any scene
 * requiring unlimited horizontal camera rotation.
 *
 * Cylinder: radius=25, height=45, 64 radial segments (5.625 deg per
 * segment -- imperceptible faceting at 1920x1080). Height derived from
 * camera frustum math: 2 × radius × tan(maxFOV/2) × safetyFactor.
 * Floor: y=-2, flat plane covering full cylinder diameter.
 * Fog: subtle atmospheric (#111118), near=10, far=35.
 */
import type { SceneGeometry } from './types.js';
/**
 * The cylindrical backdrop scene geometry definition.
 *
 * Exported for direct reference in tests and documentation.
 * Also self-registers via registerGeometry() at module load time.
 */
export declare const cylindricalBackdropGeometry: SceneGeometry;
/**
 * Per-slot image generation guidance for the cylindrical backdrop geometry.
 * Consumed by SKILL.md and prompt template library to provide LLM authors
 * with cylindrical-backdrop-specific image prompting advice.
 *
 * Keys match cylindricalBackdropGeometry.slots keys exactly.
 */
export declare const cylindricalBackdropSlotGuidance: Record<string, {
    promptGuidance: string;
    expectsAlpha: boolean;
}>;
//# sourceMappingURL=cylindrical_backdrop.d.ts.map