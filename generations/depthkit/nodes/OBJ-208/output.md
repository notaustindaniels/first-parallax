# OBJ-208: Vertical Shaft Transition Geometry

## Summary

A scene geometry for vertical transitions between above-ground and below-ground environments. Features a ground plane with a hole/opening, vertical walls showing geological cross-section (soil layers, roots, rocks, bones), and a floor at the bottom that opens into the cavern. The camera descends through the shaft vertically.

## Design

### Construction

The shaft is a vertical column:
- **Surface plane** with a transparent center (alpha channel cutout) at Y=0
- **Shaft walls** — 4 vertical planes forming a square column, textured with geological cross-section (topsoil → clay → rock)
- **Shaft floor** at the bottom (Y = -depth)
- **Sky/surface plane** above the opening, visible while descending
- Optional: **embedded objects** at various depths (bones, artifacts, tree roots)

### Slots

| Slot | Position | Rotation | Size | Required | Description |
|------|----------|----------|------|----------|-------------|
| `surface` | [0, 0, 0] | [-π/2, 0, 0] | [20, 20] | yes | Ground surface with alpha hole in center |
| `sky_above` | [0, 8, 0] | [-π/2, 0, 0] | [30, 30] | no | Sky visible while looking up from inside shaft |
| `shaft_north` | [0, -depth/2, -3] | [0, 0, 0] | [6, depth] | yes | North wall cross-section |
| `shaft_south` | [0, -depth/2, 3] | [0, π, 0] | [6, depth] | yes | South wall cross-section |
| `shaft_east` | [3, -depth/2, 0] | [0, -π/2, 0] | [6, depth] | yes | East wall cross-section |
| `shaft_west` | [-3, -depth/2, 0] | [0, π/2, 0] | [6, depth] | yes | West wall cross-section |
| `shaft_floor` | [0, -depth, 0] | [-π/2, 0, 0] | [6, 6] | yes | Bottom of shaft |
| `embedded_1` | configurable | [0, 0, 0] | [2, 1.5] | no | Embedded object (bones, roots, artifacts) |
| `embedded_2` | configurable | [0, 0, 0] | [1.5, 1] | no | Second embedded object |
| `embedded_3` | configurable | [0, 0, 0] | [1, 1] | no | Third embedded object |

### Parameters

```typescript
export interface VerticalShaftConfig {
  depth: number;            // Shaft depth in world units. Default: 15
  width: number;            // Shaft width. Default: 6
  surfaceHoleRadius: number; // Radius of the hole in the ground. Default: 2.5
}
```

### Compatible Cameras

`vertical_descent`, `spiral_descent`, `static`

## Acceptance Criteria

1. Geometry registered as `"vertical_shaft"`
2. Surface plane has a visible hole in the center (alpha channel)
3. Camera descending from Y=5 to Y=-depth sees shaft walls on all four sides
4. Wall textures are oriented correctly (top of image = near surface, bottom = deep)
5. Shaft floor is visible when camera reaches the bottom
6. Sky/surface is visible when camera looks up from inside the shaft
7. Embedded object slots can be placed at arbitrary depths along the shaft walls
8. No edge reveals during a vertical descent at any supported speed
9. The geometry transitions visually from "above ground looking down" to "underground looking ahead"
10. Fog can be configured to get darker as camera descends (depth-based atmospheric change)

## Test Strategy

- Render frame at Y=5 (above ground): see surface with hole, sky above
- Render frame at Y=0 (surface level): see shaft walls beginning
- Render frame at Y=-depth/2: see walls on all sides, surface overhead
- Render frame at Y=-depth: see shaft floor
- Render full descent sequence (5 seconds), verify smooth transition and no edge reveals
- Verify embedded objects are visible at their configured depths
