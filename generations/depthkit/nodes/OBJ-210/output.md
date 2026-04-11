# OBJ-210: Vertical Descent/Ascent Camera Path

## Summary

Camera moves primarily on the Y-axis for going underground or surfacing. Supports straight vertical drop, spiral descent (Y-motion combined with slow orbit), and angled descent. Paired with the vertical shaft geometry (OBJ-208).

## Design

```typescript
export interface VerticalDescentConfig {
  startY: number;        // Default: 5 (above ground)
  endY: number;          // Default: -12 (underground)
  spiralRadius: number;  // If > 0, camera spirals. Default: 0 (straight drop)
  spiralTurns: number;   // Number of spiral revolutions. Default: 1
  lookMode: 'down' | 'forward' | 'tracking';
  // 'down': always look straight down
  // 'forward': look horizontally (useful at bottom of descent)
  // 'tracking': smoothly transition from 'down' to 'forward' during descent
  transitionPoint: number; // Normalized t where lookMode transitions (for 'tracking'). Default: 0.7
}
```

### Registered Names

- `vertical_descent` — Straight drop, looking down
- `spiral_descent` — Spiral with 1 turn, tracking look mode
- `vertical_ascent` — Reverse of descent (endY > startY), looking up then forward

## Acceptance Criteria

1. Three camera path presets registered: `vertical_descent`, `spiral_descent`, `vertical_ascent`
2. Vertical descent: camera Y goes from startY to endY linearly (before easing)
3. Spiral descent: camera follows a helical path (circle on XZ + descent on Y)
4. `lookMode: 'tracking'` smoothly transitions lookAt from [0,-1,0] (down) to [0,0,-1] (forward) around transitionPoint
5. Ascent is the reverse of descent (Y increases, look transitions from forward to up)
6. Works with easing functions — ease_in makes the camera accelerate into the drop
7. Compatible with vertical_shaft geometry — no edge reveals during descent
8. Spiral radius doesn't exceed shaft width / 2
9. Camera position at t=0 matches startY, at t=1 matches endY exactly
10. Works with physics camera — attractor descends, camera follows with weight

## Test Strategy

- Position test: verify Y values at t=0, 0.5, 1.0 for straight descent
- Spiral test: verify X,Z coordinates trace a circle while Y decreases
- LookAt tracking test: verify lookAt direction changes from down to forward at transitionPoint
- Integration: render 5s vertical descent through shaft geometry, verify smooth transition
