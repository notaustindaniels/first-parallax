# OBJ-214: Cross-Environment Scene Transitions

## Summary

Implement transitions between fundamentally different environments — above-ground to underground, outdoor to indoor, surface to underwater. Goes beyond simple crossfade: the camera physically moves between environments using transition geometries (vertical shaft, OBJ-208) and vertical camera paths (OBJ-210), while ambient lighting, fog color, and atmosphere transition gradually.

## Design

### Transition Types

**`descent_transition`** — Above-ground scene transitions to underground via the vertical shaft geometry. The scene sequencer:
1. Renders the above-ground scene until the transition start time
2. Fades in the shaft geometry around the camera
3. Switches to vertical_descent camera path
4. During descent, fog color transitions from sky-blue to cave-dark
5. At the bottom, blends into the underground scene geometry

**`ascent_transition`** — Reverse of descent. Camera rises through shaft from underground to surface.

**`environment_morph`** — Gradual atmospheric shift without a physical shaft. Fog, lighting color, and background opacity animate over a configurable duration. Used for dream-like transitions where the environment dissolves from one setting to another.

### Interface

```typescript
// src/scenes/transitions/environment-transition.ts

export interface EnvironmentTransitionConfig {
  type: 'descent' | 'ascent' | 'environment_morph';
  duration: number;                              // Transition duration in seconds
  fogFrom: { color: string; near: number; far: number };
  fogTo: { color: string; near: number; far: number };
  shaftGeometry?: string;                        // For descent/ascent — geometry ID
  cameraPath?: string;                           // Camera path during transition
  ambientLightFrom?: string;                     // Hex color
  ambientLightTo?: string;
}

export class EnvironmentTransition {
  constructor(config: EnvironmentTransitionConfig);

  /**
   * Get transition state at normalized time t (0 = start of transition, 1 = end).
   * Returns interpolated fog, lighting, and opacity values.
   */
  evaluate(t: number): {
    fogColor: string;
    fogNear: number;
    fogFar: number;
    ambientLight: string;
    outgoingSceneOpacity: number;
    incomingSceneOpacity: number;
  };
}
```

### Manifest Usage

```json
{
  "scenes": [
    {
      "id": "forest_above",
      "geometry": "stage",
      "duration": 12,
      "transition_out": {
        "type": "descent",
        "duration": 4,
        "fogFrom": { "color": "#87CEEB", "near": 20, "far": 60 },
        "fogTo": { "color": "#0a0a0f", "near": 3, "far": 20 },
        "shaftGeometry": "vertical_shaft",
        "cameraPath": "spiral_descent"
      }
    },
    {
      "id": "cavern_below",
      "geometry": "cavern",
      "duration": 15,
      "transition_in": {
        "type": "descent",
        "duration": 4
      }
    }
  ]
}
```

## Acceptance Criteria

1. `EnvironmentTransition` exports from `src/scenes/transitions/environment-transition.ts`
2. `descent` type: fog color interpolates from sky-blue to cave-dark over transition duration
3. `ascent` type: fog color interpolates in reverse (dark to light)
4. `environment_morph`: scenes cross-fade while atmospheric properties transition
5. During a descent transition, the scene sequencer renders the shaft geometry between the outgoing and incoming scenes
6. Camera path switches to vertical_descent during a descent transition
7. Ambient light color transitions smoothly (no color popping)
8. Outgoing scene opacity fades from 1→0 while incoming fades from 0→1 during morphs
9. Transition integrates with the scene sequencer's existing transition framework (uses the same frame overlap window)
10. Manifest schema validates transition_in/transition_out with the new types
11. The rendered output of a descent transition shows: surface → shaft walls → cavern, with smooth atmospheric change throughout
12. Works correctly with the virtualized clock — deterministic across runs

## Test Strategy

- Unit: evaluate() at t=0 returns fogFrom, at t=1 returns fogTo
- Unit: evaluate() at t=0.5 returns midpoint interpolation for all properties
- Integration: render a 4-second descent transition, verify fog color in frame 0 (bright) vs last frame (dark)
- Integration: render a full above→shaft→below sequence (3 scenes), verify continuous visual flow
- Schema: manifest with descent transition validates; manifest with unknown type rejects
- Determinism: render transition twice, compare frame checksums
