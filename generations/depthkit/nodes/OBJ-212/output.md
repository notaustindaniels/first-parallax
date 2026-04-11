# OBJ-212: Composite/Chained Camera Paths

## Summary

Chain multiple camera path segments into a single continuous path with configurable blend transitions between segments. Enables complex camera choreography like "push forward → orbit right → crane up → whip pan → push into cavern" as one seamless path. This is the backbone of long takes — without composite paths, camera work is limited to single movements per scene.

## Design

### Interface

```typescript
// src/scenes/cameras/composite-path.ts

export interface PathSegment {
  path: string;                    // Camera path preset name (e.g., 'slow_push_forward', 'orbit', 'vertical_descent')
  pathConfig?: Record<string, any>; // Override config for this segment's path
  startT: number;                   // Start time in normalized [0,1] of the composite
  endT: number;                     // End time in normalized [0,1]
  blendIn: number;                  // Blend duration at segment start (seconds). Default: 0.5
  blendOut: number;                 // Blend duration at segment end (seconds). Default: 0.5
  weight: number;                   // Weight for blending. Default: 1.0
}

export interface CompositePathConfig {
  segments: PathSegment[];
  blendEasing: string;             // Easing for segment transitions. Default: 'ease_in_out'
}

export class CompositePath {
  constructor(config: CompositePathConfig, pathRegistry: Map<string, CameraPath>);

  /**
   * Get camera position and lookAt at normalized time t.
   * Handles segment selection, per-segment time remapping,
   * and blending at segment boundaries.
   */
  getPosition(t: number): [number, number, number];
  getLookAt(t: number): [number, number, number];
  getFov(t: number): number;

  /** Get which segment is active at time t */
  getActiveSegment(t: number): PathSegment;

  /** Total number of segments */
  getSegmentCount(): number;
}
```

### Blending Logic

At segment boundaries (where one segment ends and another begins), positions and lookAt targets are interpolated:

```
blendFactor = ease(overlap_progress) // 0 at blend start, 1 at blend end
position = lerp(outgoing.position, incoming.position, blendFactor)
lookAt = slerp(outgoing.lookAt, incoming.lookAt, blendFactor) // spherical for smooth rotation
```

### Manifest Usage

```json
{
  "camera": "composite",
  "camera_params": {
    "segments": [
      { "path": "slow_push_forward", "startT": 0, "endT": 0.3, "blendOut": 0.5 },
      { "path": "orbit", "pathConfig": { "endAngle": 1.57 }, "startT": 0.25, "endT": 0.6, "blendIn": 0.5, "blendOut": 0.5 },
      { "path": "vertical_descent", "startT": 0.55, "endT": 1.0, "blendIn": 0.5 }
    ]
  }
}
```

Note that segments can overlap in time — the overlap region is where blending occurs.

## Acceptance Criteria

1. `CompositePath` class exports from `src/scenes/cameras/composite-path.ts`
2. Registered as `"composite"` in the camera path registry
3. Single-segment composite behaves identically to that segment's path alone
4. At segment boundaries, position transitions smoothly (no teleporting)
5. At segment boundaries, lookAt transitions smoothly (no snapping)
6. Each segment remaps the composite's time range to its own [0,1] internal time
7. Segments with overlapping time ranges produce valid blends
8. Non-overlapping segments with gaps produce held positions during the gap
9. Works with physics camera — each segment's path becomes the attractor's trajectory during that time range
10. Segment-specific pathConfig overrides apply only to that segment
11. getActiveSegment() returns the correct segment for any t
12. Manifest Zod schema validates the segments array structure
13. Error if segments don't cover the full [0,1] range (gaps are OK, but startT of first must be 0 and endT of last must be 1)

## Test Strategy

- Two-segment test: push_forward [0,0.5] → orbit [0.5,1.0], verify position continuity at t=0.5
- Blend test: two overlapping segments, verify interpolated position at blend midpoint
- Three-segment test: push → orbit → descent, verify all transitions smooth
- Physics test: composite path with physics camera, verify attractor follows composite correctly
- Time remapping: segment at [0.3, 0.7] with internal time 0-1 correctly maps t=0.5 to internal t=0.5
