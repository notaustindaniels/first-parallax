# OBJ-211: Whip Pan Camera Path

## Summary

Fast lateral rotation of the camera's look-at target within a scene, creating dramatic swinging/whipping motion. Uses the physics camera (OBJ-200) for natural momentum and overshoot. A whip pan in film is when the camera rotates so fast the frame blurs — in 2.5D, this creates dramatic transition moments that can mask scene composition changes.

## Design

```typescript
export interface WhipPanConfig {
  whipAngle: number;        // Total rotation in radians. Default: π/2 (90°)
  whipDirection: 'left' | 'right' | 'up' | 'down';
  whipStartT: number;       // When in the path timeline the whip begins (0-1). Default: 0.4
  whipDuration: number;     // Duration of the whip as fraction of total. Default: 0.15
  settleTime: number;       // How long to settle after whip. Default: 0.2
  baseMovement: 'push_forward' | 'static' | 'lateral_track';  // What the camera does outside the whip
}
```

The whip pan is an overlay on a base movement. The camera performs its base movement (e.g., push forward), and at `whipStartT` the lookAt target rapidly rotates by `whipAngle`, then the physics camera's spring dynamics handle the overshoot and settling.

### Registered Names

- `whip_pan_right` — 90° whip right at t=0.4, on a slow push forward base
- `whip_pan_left` — Mirror of above
- `whip_pan_reveal` — 180° whip (half turn) revealing what's behind, on a static base

## Acceptance Criteria

1. Three presets registered: `whip_pan_right`, `whip_pan_left`, `whip_pan_reveal`
2. Before whipStartT, camera lookAt follows the base movement normally
3. During whip window, lookAt target rotates by whipAngle in the specified direction
4. With physics camera, the camera body overshoots and settles (doesn't snap to target)
5. After settle, camera resumes base movement at the new orientation
6. Motion blur (if enabled in render settings) creates convincing blur during the whip
7. `whipDuration: 0.15` at 30fps means the whip completes in roughly 4-5 frames (very fast)
8. Compatible with tunnel, stage, and cylindrical_backdrop geometries
9. The whip is fast enough to mask background changes if scene composition is swapped during the blur
10. Without physics camera, the whip is instantaneous (snap rotation) — still valid but less cinematic

## Test Strategy

- LookAt angle test: verify rotation matches whipAngle at end of whip window
- Timing test: verify whip starts at correct frame (whipStartT × totalFrames)
- Physics test: with drone_whip profile, verify overshoot past whipAngle then settling
- Integration: render 5s whip pan right in a stage geometry, verify dramatic rotation visible in output
