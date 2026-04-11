# OBJ-203: Cylindrical Backdrop Geometry

## Summary

Implement a cylindrical panoramic backdrop that wraps 360° around the scene interior. The camera can orbit freely without ever seeing an edge. This is the depthkit equivalent of a game engine skybox or the LED Volume stage from The Mandalorian — a seamless, infinitely wrapping environment that enables continuous camera rotation and long takes.

## Design

### Geometry Construction

Use `THREE.CylinderGeometry` with the normals flipped inward (or use `THREE.Side = BackSide` on the material) so the texture is visible from inside the cylinder.

```typescript
const cylinder = new THREE.CylinderGeometry(
  radius,        // top radius
  radius,        // bottom radius (same = true cylinder)
  height,        // cylinder height
  64,            // radial segments (smooth curve)
  1,             // height segments
  true,          // open-ended (floor and ceiling are separate planes)
);
const material = new THREE.MeshBasicMaterial({
  map: panoramicTexture,
  side: THREE.BackSide, // render interior face
});
```

### Slots

The cylindrical backdrop geometry defines these slots:

| Slot | Type | Description |
|------|------|-------------|
| `panorama` | cylinder | The 360° panoramic backdrop image. Equirectangular or cylindrical projection. |
| `floor` | plane | Flat floor, rotated [-π/2, 0, 0], positioned at y = -height/2. |
| `ceiling` | plane or dome | Optional ceiling. Can be a flat plane or reference the sky dome (OBJ-204). |
| `subject` | plane | Primary subject, positioned inside the cylinder. |
| `near_fg_1` through `near_fg_4` | plane | Up to 4 foreground object planes at various positions. |
| `midground_1` through `midground_3` | plane | Up to 3 midground object planes. |

### Parameters

```typescript
export interface CylindricalBackdropConfig {
  radius: number;          // Cylinder radius in world units. Default: 25
  height: number;          // Cylinder height. Default: 15
  segments: number;        // Radial segments for smoothness. Default: 64
  floorY: number;          // Floor plane Y position. Default: -2
  subjectDistance: number;  // Subject's distance from center. Default: 5
  subjectAngle: number;    // Subject's angular position (radians). Default: 0
}
```

### Panoramic Image Requirements

The `panorama` slot expects an equirectangular or cylindrical panoramic image. The image wraps seamlessly around the cylinder. For best results:
- Aspect ratio should be roughly 4:1 to 6:1 (wide panorama)
- The left and right edges should be seamlessly tileable
- The SKILL.md should include prompt templates for generating panoramic images

### File Placement

- `src/scenes/geometries/cylindrical-backdrop.ts` — Geometry definition
- Update geometry registry to include `cylindrical_backdrop`

## Acceptance Criteria

1. `CylindricalBackdrop` geometry exports from `src/scenes/geometries/cylindrical-backdrop.ts`
2. The cylinder renders with the texture visible from inside (BackSide rendering)
3. A 360° camera orbit at the cylinder's center shows a seamless panoramic image with no visible seam
4. The `panorama` slot accepts an image and maps it cylindrically without distortion
5. `floor` slot creates a flat plane at the bottom of the cylinder
6. `subject` slot positions a plane inside the cylinder at the configured distance and angle
7. Foreground slots (`near_fg_1` through `near_fg_4`) position planes between camera and cylinder wall
8. The geometry is registered and selectable by name `"cylindrical_backdrop"` in the manifest
9. Compatible camera paths include: `orbit`, `static`, `gentle_float`, and all FPV physics profiles
10. No edge reveals during a full 360° orbit at any supported camera path speed
11. The cylinder's radius is large enough that the perspective distortion on the panorama texture is not noticeably curved (minimum radius: 20 world units with FOV=50°)
12. Midground slots position objects at intermediate distances between subject and cylinder wall

## Edge Cases

- Panoramic image is not seamlessly tileable: visible seam at the wrap point. The geometry should document this requirement, not try to fix it.
- Camera positioned outside the cylinder: geometry degrades (normals face wrong way). Document as invalid configuration.
- Very small radius (< 5): severe curvature distortion. Validate minimum radius.
- Camera at exact center vs offset: both should work. Offset creates more parallax between panorama and internal objects.

## Test Strategy

- Render a test frame from inside the cylinder, verify the panoramic image wraps correctly
- Render a 360° orbit, verify no seam/edge visible at any angle
- Verify floor plane is visible below camera
- Verify subject plane is visible and correctly positioned
- Test with a simple checker-pattern panorama to verify no UV distortion
- Integration: render 5 seconds of orbit camera inside cylindrical backdrop
