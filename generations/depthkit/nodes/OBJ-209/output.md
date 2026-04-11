# OBJ-209: Orbit Camera Path Preset

## Summary

Camera circles around a focal point at configurable radius, elevation, speed, and arc angle. Supports partial orbits (quarter, half, three-quarter) and full 360°. Essential for dramatic reveal shots and for long takes inside the cylindrical backdrop.

## Design

```typescript
export interface OrbitPathConfig {
  centerPoint: [number, number, number];  // Orbit center. Default: [0, 0, -10]
  radius: number;           // Orbit radius. Default: 8
  elevation: number;        // Camera Y position. Default: 0
  startAngle: number;       // Start angle in radians. Default: 0
  endAngle: number;         // End angle in radians. Default: 2π (full orbit)
  direction: 'cw' | 'ccw';  // Clockwise or counter-clockwise. Default: 'ccw'
  lookAtCenter: boolean;    // Always look at center. Default: true
  lookAtOffset: [number, number, number]; // Offset from center for lookAt. Default: [0,0,0]
}
```

Position at normalized time `t`:
```
angle = startAngle + (endAngle - startAngle) × t × (direction === 'cw' ? -1 : 1)
x = centerPoint.x + radius × cos(angle)
z = centerPoint.z + radius × sin(angle)
y = elevation
```

### Compatible Geometries

`cylindrical_backdrop`, `stage`, `diorama`, `close_up`

## Acceptance Criteria

1. Camera path registered as `"orbit"` in the camera path registry
2. Full 360° orbit: camera returns to start position at t=1.0
3. Half orbit (endAngle = π): camera covers 180° and stops
4. LookAt always points at centerPoint (+ offset) when lookAtCenter is true
5. `direction: 'cw'` orbits clockwise when viewed from above
6. Camera stays at constant radius throughout the orbit
7. Works with easing functions (ease_in_out applied to the angle progression)
8. Works with physics camera profiles (attractor follows orbit path, camera chases with momentum)
9. No edge reveals when used inside cylindrical_backdrop at radius < backdrop radius × 0.7
10. Produces distinctly circular parallax on scene objects (objects at different distances move at different rates around the orbit)

## Test Strategy

- Position test: at t=0, 0.25, 0.5, 0.75, 1.0, verify camera positions are on the circle
- LookAt test: at all positions, verify lookAt points at center
- Direction test: cw vs ccw produce mirror-image paths
- Integration: render 5 seconds of orbit inside cylindrical backdrop, verify smooth circular motion
