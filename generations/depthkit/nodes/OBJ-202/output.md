# OBJ-202: Physics Camera Profiles (Named Presets)

## Summary

Define named physics camera profiles that make the physics system blind-authorable. An LLM selects a profile name (e.g., `fpv_aggressive`) instead of tuning mass, stiffness, damping, and drag manually. Each profile is a validated `PhysicsCameraConfig` preset.

## Profiles

### `fpv_aggressive`
Fast, reactive FPV drone. Low mass, high stiffness, under-damped spring. Whips around corners hard, settles quickly. For action/chase sequences.
```json
{ "mass": 0.5, "stiffness": 250, "mode": "underdamped", "drag": 0.08, "lookAtSmoothing": 0.04, "maxSpeed": 80, "attractorLeadTime": 0.08 }
```

### `fpv_cinematic`
Smooth cinematic FPV. Medium mass, critically-damped. Follows path faithfully with organic momentum but no oscillation. The default for most scenes.
```json
{ "mass": 1.0, "stiffness": 180, "mode": "critical", "drag": 0.15, "lookAtSmoothing": 0.07, "maxSpeed": 50, "attractorLeadTime": 0.05 }
```

### `fpv_gentle`
Slow, heavy, dreamlike. High mass, over-damped. Drifts through scenes like a heavy aerial platform. For atmospheric/ambient sequences.
```json
{ "mass": 3.0, "stiffness": 100, "mode": "overdamped", "drag": 0.25, "lookAtSmoothing": 0.12, "maxSpeed": 20, "attractorLeadTime": 0.03 }
```

### `drone_whip`
Extremely low damping ratio for dramatic whip-around-corners effect. Camera swings wide, overshoots dramatically, then corrects. Use sparingly for punctuation moments.
```json
{ "mass": 0.8, "stiffness": 300, "mode": "underdamped", "drag": 0.03, "lookAtSmoothing": 0.03, "maxSpeed": 100, "attractorLeadTime": 0.10 }
```

### `crane_heavy`
Like a heavy studio crane. Very smooth, very slow to change direction. No oscillation. For majestic establishing shots.
```json
{ "mass": 5.0, "stiffness": 60, "mode": "overdamped", "drag": 0.30, "lookAtSmoothing": 0.15, "maxSpeed": 15, "attractorLeadTime": 0.02 }
```

## Interface

```typescript
// src/scenes/cameras/physics-profiles.ts

export type PhysicsProfileName = 'fpv_aggressive' | 'fpv_cinematic' | 'fpv_gentle' | 'drone_whip' | 'crane_heavy';

export const PHYSICS_PROFILES: Record<PhysicsProfileName, PhysicsCameraConfig>;

export function getPhysicsProfile(name: PhysicsProfileName): PhysicsCameraConfig;
export function isPhysicsProfileName(name: string): name is PhysicsProfileName;
export function listPhysicsProfiles(): PhysicsProfileName[];
```

## Manifest Usage

```json
{
  "camera": "tunnel_push_forward",
  "camera_params": {
    "physics": {
      "profile": "fpv_aggressive"
    }
  }
}
```

When `profile` is set, its values are used as the base config. Individual fields can still be overridden:

```json
{
  "camera_params": {
    "physics": {
      "profile": "fpv_cinematic",
      "mass": 2.0
    }
  }
}
```

## Acceptance Criteria

1. All 5 profiles are exported from `src/scenes/cameras/physics-profiles.ts`
2. `getPhysicsProfile()` returns the full config for a valid profile name
3. `getPhysicsProfile()` throws for invalid profile names with a message listing valid options
4. `isPhysicsProfileName()` returns true for valid names, false otherwise
5. Each profile produces visually distinct camera behavior when applied to the same path (test: render 3 seconds of a tunnel push with each profile, verify different final camera positions)
6. `fpv_aggressive` with a 90° path corner produces at least 15% overshoot past the corner apex
7. `fpv_cinematic` with the same corner produces no overshoot (critical damping)
8. `drone_whip` with the same corner produces at least 30% overshoot and visible oscillation
9. `crane_heavy` takes at least 2× as many frames to reach constant-speed tracking as `fpv_cinematic`
10. Profile names validate in the manifest Zod schema
11. Profile values can be partially overridden in the manifest

## Test Strategy

- Unit: getPhysicsProfile() returns expected config for each name
- Unit: isPhysicsProfileName() validates correctly
- Simulation: apply each profile to a fixed L-shaped path, measure overshoot angles and settling times, verify they match the profile's character
- Integration: render test clips with each profile, verify no crashes and visually distinct behavior
- Schema: manifest with `"profile": "fpv_aggressive"` passes validation; `"profile": "nonexistent"` fails
