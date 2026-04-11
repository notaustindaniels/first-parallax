# OBJ-204: Spherical Sky Dome

## Summary

Implement a spherical sky dome using `THREE.SphereGeometry` with interior-facing normals. Provides overhead sky coverage for any ground-level geometry, preventing void visible during upward camera tilts. Complements the cylindrical backdrop (OBJ-203) — together they create a fully enclosed environment.

## Design

```typescript
const dome = new THREE.SphereGeometry(radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
// Only the top hemisphere — bottom half is handled by the floor/ground
const material = new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide });
```

### Slots

| Slot | Required | Description |
|------|----------|-------------|
| `sky` | yes | Hemisphere texture (sky, clouds, space, gradient) |

### Config

```typescript
export interface SkyDomeConfig {
  radius: number;     // Default: 50 (should be larger than cylindrical backdrop radius)
  yOffset: number;    // Vertical offset. Default: 0 (dome center at origin)
  opacity: number;    // Default: 1.0. Can fade for underground transitions.
}
```

## Acceptance Criteria

1. Sky dome renders as interior hemisphere visible from inside
2. Camera tilting upward at 45° shows smooth sky coverage, no void/black
3. Sky dome radius is larger than any other geometry component (no clipping)
4. Opacity can be animated to 0 for underground transitions
5. Registered as a component usable within other geometries (not standalone)
6. UV mapping produces no polar distortion (use equirectangular projection)

## Test Strategy

- Render a frame with camera looking straight up: sky dome covers the entire upper hemisphere
- Render a frame with camera at 45° tilt: sky dome blends with background
- Test opacity=0: sky dome invisible, black void behind it
- Verify sky dome doesn't clip with cylindrical backdrop when used together
