# OBJ-206: Per-Plane Keyframe Animation

## Summary

Add per-plane animation support: any plane's position, rotation, opacity, and scale can be animated over time using keyframe arrays with configurable easing between keyframes. This enables moving subjects, opening doors, rolling fog, birds flying across frame, and objects entering/exiting scenes.

## Design

### Keyframe Format

```typescript
export interface PlaneKeyframe {
  time: number;    // Seconds from scene start
  easing?: string; // Easing to use FROM this keyframe TO the next. Default: 'linear'
}

export interface PositionKeyframe extends PlaneKeyframe {
  value: [number, number, number]; // [x, y, z] offset from base position
}

export interface RotationKeyframe extends PlaneKeyframe {
  value: [number, number, number]; // [rx, ry, rz] offset in radians
}

export interface OpacityKeyframe extends PlaneKeyframe {
  value: number; // 0-1
}

export interface ScaleKeyframe extends PlaneKeyframe {
  value: [number, number, number] | number; // Per-axis or uniform
}

export interface PlaneAnimation {
  position?: PositionKeyframe[];
  rotation?: RotationKeyframe[];
  opacity?: OpacityKeyframe[];
  scale?: ScaleKeyframe[];
}
```

### Evaluator

```typescript
// src/scenes/plane-animator.ts

export class PlaneAnimator {
  constructor(animation: PlaneAnimation);

  /**
   * Evaluate the animation state at a given scene-local time.
   * Returns the interpolated values for each animated property.
   */
  evaluate(sceneTime: number): {
    positionOffset: [number, number, number];
    rotationOffset: [number, number, number];
    opacity: number;
    scale: [number, number, number];
  };

  /** Does this animation have any keyframes at all? */
  hasAnimation(): boolean;

  /** Total animation duration (time of last keyframe across all tracks) */
  getDuration(): number;
}
```

### Manifest Usage

```json
{
  "planes": {
    "subject": {
      "src": "./images/bird.png",
      "animation": {
        "position": [
          { "time": 0,   "value": [-10, 2, -5] },
          { "time": 3.0, "value": [10, 3, -5], "easing": "ease_in_out" }
        ],
        "opacity": [
          { "time": 0,   "value": 0 },
          { "time": 0.5, "value": 1, "easing": "ease_in" },
          { "time": 4.5, "value": 1 },
          { "time": 5.0, "value": 0, "easing": "ease_out" }
        ]
      }
    }
  }
}
```

## Acceptance Criteria

1. `PlaneAnimator` exports from `src/scenes/plane-animator.ts`
2. `evaluate(0)` returns the first keyframe's values
3. `evaluate()` at time between two keyframes returns linearly interpolated values (when easing is 'linear')
4. `evaluate()` at time after last keyframe holds the last keyframe's value (no extrapolation)
5. `evaluate()` at time before first keyframe holds the first keyframe's value
6. Each animation track (position, rotation, opacity, scale) interpolates independently
7. Easing functions apply correctly between keyframes (test ease_in_out: value at midpoint differs from linear midpoint)
8. Position and rotation values are OFFSETS from the geometry's base values, not absolute
9. Opacity clamps to [0, 1]
10. Scale accepts both scalar (uniform) and 3-vector (per-axis)
11. `hasAnimation()` returns false when no keyframes defined
12. `getDuration()` returns the max time of the last keyframe across all tracks
13. Animation of multiple planes simultaneously doesn't interfere (each has independent state)
14. Animated opacity correctly sets `material.transparent = true` and updates `material.opacity` in Three.js

## Edge Cases

- Single keyframe: value is held constant at all times
- Keyframes not in chronological order: sort them, or reject with validation error
- Duplicate timestamps: use the last value (later overrides earlier)
- Opacity animation on a plane without alpha: should still work (transparent material)
- Very short keyframe interval (< 1 frame at target fps): interpolation still works

## Test Strategy

- Unit: linear interpolation between two position keyframes at t=0, 0.5, 1.0
- Unit: ease_in_out differs from linear at midpoint
- Unit: value holds after last keyframe
- Unit: opacity clamping at 0 and 1
- Integration: render a scene where a bird plane moves from left to right over 3 seconds, verify it's at different positions in frame 0, frame 45, and frame 90
- Integration: render a plane that fades from invisible to visible over 1 second, verify frame 0 is transparent and frame 30 is opaque
