# OBJ-213: Extended Manifest Schema for Advanced Features

## Summary

Extend the manifest Zod schema to support all new features: physics camera configuration, per-plane animation keyframes, object pool definitions, composite camera paths, scene groups, narrative arcs, and long-take/oner mode. All additions are optional to maintain backward compatibility — existing manifests must continue to validate.

## Schema Additions

### Physics Camera Block (within camera_params)

```typescript
const PhysicsCameraSchema = z.object({
  enabled: z.boolean().default(false),
  profile: z.enum(['fpv_aggressive', 'fpv_cinematic', 'fpv_gentle', 'drone_whip', 'crane_heavy']).optional(),
  mass: z.number().positive().optional(),
  stiffness: z.number().positive().optional(),
  drag: z.number().min(0).optional(),
  lookAtSmoothing: z.number().min(0).max(1).optional(),
  maxSpeed: z.number().positive().optional(),
  attractorLeadTime: z.number().min(0).max(0.5).optional(),
  springMode: z.enum(['critical', 'underdamped', 'overdamped', 'custom']).optional(),
}).optional();
```

### Per-Plane Animation Block

```typescript
const KeyframeSchema = z.object({
  time: z.number().min(0),
  easing: z.enum(['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic']).default('linear'),
});

const PositionKeyframeSchema = KeyframeSchema.extend({
  value: z.tuple([z.number(), z.number(), z.number()]),
});

const OpacityKeyframeSchema = KeyframeSchema.extend({
  value: z.number().min(0).max(1),
});

const PlaneAnimationSchema = z.object({
  position: z.array(PositionKeyframeSchema).min(1).optional(),
  rotation: z.array(PositionKeyframeSchema).min(1).optional(), // Same shape as position
  opacity: z.array(OpacityKeyframeSchema).min(1).optional(),
  scale: z.array(KeyframeSchema.extend({ value: z.union([z.number(), z.tuple([z.number(), z.number(), z.number()])]) })).min(1).optional(),
}).optional();
```

### Object Pool Block (per-scene or global)

```typescript
const ObjectPoolSchema = z.object({
  enabled: z.boolean().default(false),
  objects: z.array(z.object({
    src: z.string(),
    slot_type: z.string(),
    count: z.number().int().min(1).max(50),
  })),
  recycleDistanceBehind: z.number().positive().default(10),
  spawnDistanceAhead: z.number().positive().default(30),
  placementStrategy: z.enum(['random_offset', 'mirrored', 'sequential']).default('random_offset'),
  placementJitter: z.number().min(0).default(2.0),
}).optional();
```

### Composite Camera Path Block

```typescript
const PathSegmentSchema = z.object({
  path: z.string(),
  pathConfig: z.record(z.any()).optional(),
  startT: z.number().min(0).max(1),
  endT: z.number().min(0).max(1),
  blendIn: z.number().min(0).default(0.5),
  blendOut: z.number().min(0).default(0.5),
}).refine(d => d.endT > d.startT, 'endT must be greater than startT');
```

### Scene Group / Narrative Arc

```typescript
const SceneSchema = ExistingSceneSchema.extend({
  scene_group: z.string().optional(),       // Logical grouping (e.g., "underground_arc")
  narrative_tag: z.string().optional(),      // Narrative metadata (e.g., "descent", "discovery", "escape")
  continuous_with_previous: z.boolean().default(false), // True = no cut between this and previous scene (oner mode)
});
```

### Oner / Long Take Mode

```typescript
const CompositionSchema = ExistingCompositionSchema.extend({
  mode: z.enum(['standard', 'oner']).default('standard'),
  // When mode is 'oner', the scene sequencer treats all scenes as one continuous shot
  // Transitions become camera path segment boundaries rather than visual cuts
});
```

## Acceptance Criteria

1. All schema additions are optional — existing manifests pass validation unchanged
2. Physics camera block validates profile names against the enum
3. Physics camera allows profile + individual overrides (profile provides base, overrides modify)
4. Plane animation keyframes require at least 1 keyframe per track
5. Keyframe times must be non-negative (validated)
6. Object pool count is capped at 50 per object type (validated)
7. Composite path segments must have endT > startT (refined validation)
8. `continuous_with_previous: true` validates only when the scene has a non-zero index (not the first scene)
9. `mode: 'oner'` validates at composition level
10. All validation errors produce actionable messages naming the specific field and constraint violated
11. New geometry names (`cavern`, `vertical_shaft`, `cylindrical_backdrop`) validate in geometry enum
12. New camera path names (`orbit`, `vertical_descent`, `spiral_descent`, `vertical_ascent`, `whip_pan_right`, `whip_pan_left`, `whip_pan_reveal`, `composite`) validate in camera path enum

## Test Strategy

- Backward compat: 10 existing valid manifests still validate unchanged
- Physics block: valid manifest with physics → passes; invalid profile name → clear error
- Animation keyframes: valid keyframe arrays → passes; negative time → error; empty array → error
- Object pool: valid pool config → passes; count=100 → error (exceeds 50)
- Composite segments: valid ordered segments → passes; endT < startT → error
- Oner mode: composition with mode='oner' → passes
- Combined: manifest using ALL new features simultaneously → passes validation
