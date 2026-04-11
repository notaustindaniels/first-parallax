# OBJ-217: FPV Drone Camera Path Presets Per Geometry

## Summary

Define geometry-specific FPV drone camera path presets that combine existing camera paths with physics profiles tuned for each geometry's spatial characteristics. Each preset is a named combination of path + physics profile + geometry-specific parameter overrides.

## Presets

### `fpv_tunnel_chase`
- **Base path:** `tunnel_push_forward`
- **Physics profile:** `fpv_aggressive`
- **Overrides:** `{ attractorLeadTime: 0.10 }` — lead time increased because the tunnel is long and straight, so the camera should build up speed before corners
- **Compatible geometries:** `tunnel`
- **Character:** Fast, aggressive push through the tunnel with dramatic whipping at any curves. The camera accelerates hard on the straight sections and overshoots at the end wall.

### `fpv_stage_orbit`
- **Base path:** `orbit` (half orbit, 180°)
- **Physics profile:** `fpv_cinematic`
- **Overrides:** `{ lookAtSmoothing: 0.05 }` — tighter lookAt tracking to keep subject centered during orbit
- **Compatible geometries:** `stage`, `cylindrical_backdrop`
- **Character:** Sweeping cinematic orbit around the subject. Camera swings with momentum, settling into a smooth arc.

### `fpv_canyon_threading`
- **Base path:** `slow_push_forward` with lateral sine wave overlay
- **Physics profile:** `drone_whip`
- **Overrides:** `{ mass: 0.6, maxSpeed: 60 }` — lighter and faster for aggressive weaving
- **Compatible geometries:** `canyon`
- **Character:** Camera weaves between canyon walls like a drone threading through a gap. The sine wave on X combined with drone_whip physics creates natural S-curves.
- **Lateral sine:** `x(t) = amplitude × sin(frequency × t × 2π)` where amplitude=2.0, frequency=2.0

### `fpv_cavern_explore`
- **Base path:** `slow_push_forward`
- **Physics profile:** `fpv_gentle`
- **Overrides:** `{ mass: 2.0, lookAtSmoothing: 0.10 }` — heavy and slow for atmospheric exploration
- **Compatible geometries:** `cavern`
- **Character:** Slow, heavy drift through the cavern. Camera bobs slightly, as if the drone is struggling in confined space. Momentum carries it gently.

### `fpv_shaft_spiral`
- **Base path:** `spiral_descent`
- **Physics profile:** `fpv_cinematic`
- **Overrides:** `{ drag: 0.20 }` — more drag for controlled descent speed
- **Compatible geometries:** `vertical_shaft`
- **Character:** Controlled spiral descent with cinematic smoothness. Camera settles into the spiral rhythm.

## Interface

```typescript
// src/scenes/cameras/fpv-presets.ts

export interface FPVPreset {
  name: string;
  basePath: string;
  physicsProfile: string;
  overrides: Partial<PhysicsCameraConfig>;
  compatibleGeometries: string[];
  lateralOverlay?: { amplitude: number; frequency: number; axis: 'x' | 'y' };
  description: string;
}

export const FPV_PRESETS: Record<string, FPVPreset>;
export function getFPVPreset(name: string): FPVPreset;
export function listFPVPresets(): string[];
export function getPresetsForGeometry(geometry: string): FPVPreset[];
```

## Acceptance Criteria

1. All 5 presets registered and exported
2. `getFPVPreset()` returns correct preset for each name
3. `getPresetsForGeometry('tunnel')` returns `['fpv_tunnel_chase']`
4. Each preset produces visually distinct camera behavior when rendered (different speeds, different motion character)
5. `fpv_tunnel_chase` through a tunnel shows fast forward motion with overshoot at the end
6. `fpv_stage_orbit` around a subject shows sweeping circular motion with momentum settling
7. `fpv_canyon_threading` shows lateral weaving (S-curve pattern visible in camera position log)
8. `fpv_cavern_explore` shows slow, heavy drifting motion
9. `fpv_shaft_spiral` shows controlled helical descent
10. Preset names validate in the manifest schema
11. Each preset's physics overrides merge correctly with the base profile

## Test Strategy

- Unit: getFPVPreset() returns expected config for each name
- Unit: getPresetsForGeometry() returns correct presets
- Simulation: apply each preset to its compatible geometry, log camera positions, verify motion character (lateral sine for canyon, spiral for shaft, etc.)
- Integration: render 5-second clips with each preset, verify no crashes and visually distinct output
- Merge test: preset overrides correctly override base profile values without losing non-overridden values
