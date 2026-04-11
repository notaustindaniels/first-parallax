# OBJ-207: Underground/Cavern Scene Geometry

## Summary

A scene geometry representing an underground cavern: prominent rough ceiling, irregular angled walls, textured floor with debris/soil, no visible sky. Designed for fantasy dungeons, archaeological sites, caves, and underground exploration scenes.

## Design

Unlike the tunnel (which is uniform and rectangular), the cavern uses multiple wall segments at slightly different angles to create a non-rectangular, organic cave feeling. The ceiling is lower and more prominent than in a tunnel, creating a sense of enclosure.

### Slots

| Slot | Position | Rotation | Size | Required | Description |
|------|----------|----------|------|----------|-------------|
| `ceiling` | [0, 3, -20] | [π/2, 0, 0] | [12, 50] | yes | Rough cave ceiling with stalactites |
| `floor` | [0, -2.5, -20] | [-π/2, 0, 0] | [12, 50] | yes | Cave floor with rubble/soil |
| `left_wall` | [-5, 0, -20] | [0, π/2.3, 0] | [50, 6] | yes | Left wall, angled slightly inward |
| `right_wall` | [5, 0, -20] | [0, -π/2.3, 0] | [50, 6] | yes | Right wall, angled slightly inward |
| `left_wall_inner` | [-3.5, 0, -15] | [0, π/2.8, 0] | [30, 5] | no | Secondary left wall, different angle for irregularity |
| `right_wall_inner` | [3.5, 0, -15] | [0, -π/2.8, 0] | [30, 5] | no | Secondary right wall |
| `end_wall` | [0, 0, -45] | [0, 0, 0] | [10, 6] | yes | Far end of cavern (receding darkness) |
| `light_crack` | [0, 3.5, -8] | [π/2, 0, 0] | [2, 3] | no | Optional crack of light from above |
| `subject` | [0, -1, -8] | [0, 0, 0] | [3, 4] | no | Subject/focal object in cavern |

### Fog

Default fog: `{ color: '#0a0a0f', near: 5, far: 35 }` — deep darkness that fades to black, enhancing depth and hiding far edges.

### Compatible Cameras

`slow_push_forward`, `gentle_float`, `static`, `fpv_cinematic`, `fpv_gentle`

## Acceptance Criteria

1. Geometry registered as `"cavern"` in the geometry registry
2. All required slots render at their specified positions and rotations
3. The wall angles (π/2.3 instead of π/2) create a non-rectangular, slightly narrowing space
4. Inner wall planes overlap with outer walls, creating visible texture layering for irregularity
5. Fog fades scene to near-black at depth, hiding the end wall's edges
6. `light_crack` slot with a bright texture creates a convincing "light from above" effect at opacity < 1
7. Camera at default position sees ceiling, floor, both walls, and end wall
8. `slow_push_forward` camera through cavern produces no edge reveals over 10 seconds
9. The geometry feels distinctly different from tunnel — more enclosed, more irregular, more atmospheric
10. Subject slot places an object at a natural "discovery" position within the cavern

## Test Strategy

- Render test frame from default camera: verify all required slots visible
- Render 10-second push forward: verify no edge reveals
- Compare against tunnel geometry: verify visually distinct (different wall angles, fog, proportions)
- Test with light_crack: verify illumination effect on ceiling area
- Test with fog disabled: verify geometry still renders correctly (just less atmospheric)
