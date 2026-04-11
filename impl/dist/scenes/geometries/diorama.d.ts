/**
 * OBJ-022: Diorama scene geometry — a semicircle of planes arranged
 * at varying Z-depths, like layers of a Victorian paper theater.
 *
 * Spatial arrangement: a large backdrop at deep Z, wing planes on
 * left and right at mid-depth rotated slightly inward (~18 degrees,
 * PI/10 radians), a subject plane at shallow Z, and optional
 * midground and foreground planes. The wing rotation produces real
 * perspective foreshortening as the camera pushes in — the defining
 * visual distinction from flat layered parallax.
 *
 * This is the most traditional parallax-like geometry but with
 * genuine perspective distortion on the outer planes. Best for
 * layered storytelling, illustrated scenes, and theatrical
 * compositions.
 */
import type { SceneGeometry } from './types.js';
export declare const dioramaGeometry: SceneGeometry;
//# sourceMappingURL=diorama.d.ts.map