# OBJ-200: Physics-Based Camera Attractor System

## Summary

Implement a force-driven camera physics simulation that replaces simple interpolation for camera motion. Instead of smoothly interpolating camera position from A to B, the camera becomes a rigid body with mass that is **pulled toward a moving attractor point** by a configurable force. The attractor point moves along the predefined camera path at a constant (or eased) rate, and the camera body chases it — overshooting on corners, accelerating on straights, and naturally decelerating as it catches up.

This produces the "heavy drone following a path" effect: fast on long straight segments, slow and whipping around tight turns, with organic momentum that no easing function can replicate.

## Design

### Physics Model

The simulation runs per-frame using Verlet integration (or semi-implicit Euler). Each frame:

1. **Attractor position** `A(t)` moves along the base camera path at the configured rate.
2. **Force vector** `F = direction(camera → attractor) × strength / distance²` pulls the camera toward the attractor. The inverse-square falloff means: far from attractor = strong pull (catching up fast), close to attractor = gentle pull (coasting).
3. **Drag force** `F_drag = -velocity × drag_coefficient` resists motion, preventing infinite acceleration.
4. **Integration**: `acceleration = F_net / mass`, `velocity += acceleration × dt`, `position += velocity × dt`.
5. **LookAt target** uses a separate, softer attractor (or the attractor point itself with smoothing) so the camera's orientation also has momentum — it doesn't snap to look at the target, it swings toward it.

### Interface

```typescript
// src/scenes/cameras/physics-camera.ts

export interface PhysicsCameraConfig {
  mass: number;            // Camera body mass. Higher = more sluggish. Default: 1.0
  attractorStrength: number; // Force magnitude. Default: 300
  drag: number;            // Velocity damping. 0 = no drag (frictionless), 1 = heavy. Default: 0.15
  lookAtSmoothing: number; // How quickly camera orientation follows. 0-1, lower = laggier. Default: 0.08
  maxSpeed: number;        // Speed cap to prevent blowup. Default: 50 (world units/sec)
  attractorLeadTime: number; // How far ahead on the path the attractor sits (0-1 normalized). Default: 0.05
}

export interface PhysicsCameraState {
  position: [number, number, number];
  velocity: [number, number, number];
  lookAt: [number, number, number];
  attractorPosition: [number, number, number];
  frame: number;
}

export class PhysicsCamera {
  constructor(config: Partial<PhysicsCameraConfig>);

  /** Reset to initial state (call before rendering begins) */
  reset(startPosition: [number, number, number], startLookAt: [number, number, number]): void;

  /**
   * Advance the simulation by one frame.
   * @param attractorTarget - Where the attractor is right now on the path
   * @param lookAtTarget - Where the camera should eventually look
   * @param dt - Time step in seconds (1/fps)
   * @returns Updated camera state
   */
  step(
    attractorTarget: [number, number, number],
    lookAtTarget: [number, number, number],
    dt: number,
  ): PhysicsCameraState;

  /** Get current state without advancing */
  getState(): PhysicsCameraState;
}
```

### Integration with Existing Camera Path System

The `PhysicsCamera` does NOT replace the camera path presets. It **wraps** them. The existing path presets define the attractor's trajectory — where the attractor point moves. The physics simulation determines where the actual camera ends up relative to that trajectory.

In the scene renderer (inside headless Chromium), the per-frame flow becomes:

```javascript
// Existing: camera.position = pathPreset.getPosition(t)
// New: attractor moves to pathPreset.getPosition(t), camera chases it

const attractorPos = pathPreset.getPosition(t);
const attractorLookAt = pathPreset.getLookAt(t);
const state = physicsCamera.step(attractorPos, attractorLookAt, 1/fps);
camera.position.set(...state.position);
camera.lookAt(...state.lookAt);
```

### Manifest Schema Extension

Add an optional `physics` block to camera configuration in the manifest:

```json
{
  "camera": "tunnel_push_forward",
  "camera_params": {
    "speed": 1.0,
    "easing": "ease_in_out",
    "physics": {
      "enabled": true,
      "mass": 1.2,
      "attractorStrength": 350,
      "drag": 0.12,
      "lookAtSmoothing": 0.06,
      "maxSpeed": 40
    }
  }
}
```

When `physics.enabled` is `false` or absent, the camera uses the existing direct interpolation. When `true`, the physics simulation wraps the path.

### File Placement

- `src/scenes/cameras/physics-camera.ts` — The `PhysicsCamera` class
- `src/scenes/cameras/physics-camera.test.ts` — Unit tests for the physics simulation
- Update `src/page/scene-renderer.js` — Integration point in the Three.js page

## Acceptance Criteria

1. `PhysicsCamera` class exports from `src/scenes/cameras/physics-camera.ts`
2. Constructor accepts partial config, fills defaults for missing fields
3. `reset()` sets position and velocity to initial values
4. `step()` advances the simulation by one frame and returns the new state
5. With zero drag and high strength, the camera converges toward the attractor within 60 frames (2 seconds at 30fps)
6. With high mass and low drag, the camera overshoots when the attractor changes direction suddenly (test with a 90° path corner)
7. With moderate settings (mass=1, strength=300, drag=0.15), the camera follows a straight-line attractor at roughly constant speed after initial acceleration
8. `lookAtSmoothing` causes the camera orientation to lag behind the attractor target — at smoothing=0.05, a 90° target change takes ~30 frames to complete
9. `maxSpeed` caps velocity magnitude — the camera never exceeds this regardless of force
10. The simulation is deterministic: identical inputs produce identical outputs across runs
11. The physics block in the manifest schema validates with Zod and falls back to defaults when omitted
12. When `physics.enabled` is false, existing interpolation-based camera motion is completely unchanged (backward compatible)

## Edge Cases

- Attractor and camera at same position: force should be zero (no division by zero)
- Very high mass (100+): camera barely moves, doesn't blow up
- Very low mass (0.01): camera is jittery but doesn't NaN
- Zero drag: camera oscillates indefinitely around attractor (pendulum behavior) — this is expected, not a bug
- Negative strength: camera is repelled (this could be useful, should not crash)

## Test Strategy

- Unit tests: step() with known inputs, verify position/velocity after N frames
- Corner test: attractor follows an L-shaped path (straight then 90° turn), verify overshoot
- Straight-line test: attractor moves in a line, verify camera converges to constant-speed tracking
- Determinism test: run the same simulation twice, verify identical final state
- Integration test: render 5 seconds of a tunnel_push_forward with physics enabled vs disabled, verify both produce valid frames (no NaN positions, no crashes)
