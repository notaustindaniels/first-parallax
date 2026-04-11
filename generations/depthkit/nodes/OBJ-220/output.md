# OBJ-220: Per-Plane Keyframe Animation Schema Extension

## Summary

Define the Zod schema for per-plane keyframe animation blocks in the manifest. Each plane can have an optional `animation` object containing keyframe arrays for `position`, `rotation`, `opacity`, and `scale`. Keyframes use timestamps in seconds relative to scene start, with easing functions between keyframes.

## Schema Definition

```typescript
const EasingNameSchema = z.enum([
  'linear', 'ease_in', 'ease_out', 'ease_in_out',
  'ease_out_cubic', 'ease_in_out_cubic'
]).default('linear');

const BaseKeyframeSchema = z.object({
  time: z.number().min(0).describe('Seconds from scene start'),
  easing: EasingNameSchema.describe('Easing function to NEXT keyframe'),
});

const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);

const PositionKeyframeSchema = BaseKeyframeSchema.extend({
  value: Vec3Schema.describe('[x, y, z] offset from base position in world units'),
});

const RotationKeyframeSchema = BaseKeyframeSchema.extend({
  value: Vec3Schema.describe('[rx, ry, rz] offset in radians'),
});

const OpacityKeyframeSchema = BaseKeyframeSchema.extend({
  value: z.number().min(0).max(1).describe('0 = fully transparent, 1 = fully opaque'),
});

const ScaleKeyframeSchema = BaseKeyframeSchema.extend({
  value: z.union([
    z.number().positive().describe('Uniform scale factor'),
    Vec3Schema.describe('[sx, sy, sz] per-axis scale'),
  ]),
});

const PlaneAnimationSchema = z.object({
  position: z.array(PositionKeyframeSchema).min(1).optional()
    .describe('Animate position offset over time'),
  rotation: z.array(RotationKeyframeSchema).min(1).optional()
    .describe('Animate rotation offset over time'),
  opacity: z.array(OpacityKeyframeSchema).min(1).optional()
    .describe('Animate opacity over time'),
  scale: z.array(ScaleKeyframeSchema).min(1).optional()
    .describe('Animate scale over time'),
}).refine(
  data => data.position || data.rotation || data.opacity || data.scale,
  'Animation must have at least one keyframe track'
).optional();
```

### Integration with Plane Schema

The existing plane schema gains an optional `animation` field:

```typescript
const PlaneSchema = ExistingPlaneSchema.extend({
  animation: PlaneAnimationSchema,
});
```

## Acceptance Criteria

1. PlaneAnimationSchema is optional — planes without `animation` validate fine
2. Empty `animation: {}` is rejected (must have at least one track)
3. `animation: { opacity: [] }` is rejected (min 1 keyframe per track)
4. Valid animation with 1 keyframe per track passes
5. Keyframe `time` must be >= 0 (negative values rejected)
6. Opacity values outside [0, 1] are rejected
7. Scale values of 0 or negative are rejected (for numeric scale)
8. Easing defaults to 'linear' when omitted
9. Invalid easing names are rejected with clear error
10. Position and rotation values accept any finite numbers (no clamping)
11. Mixed tracks (position + opacity but not rotation) validate fine
12. Keyframes don't need to be in chronological order in the JSON (the animator sorts them)
13. Error messages name the specific field and constraint violated
14. The schema works correctly nested inside the plane schema within a scene

## Test Strategy

- Valid: plane with position animation (2 keyframes) → passes
- Valid: plane with opacity animation (3 keyframes, easing specified) → passes  
- Valid: plane with all 4 tracks → passes
- Valid: plane with no animation field → passes
- Invalid: empty animation object → error naming required tracks
- Invalid: negative time → error naming the field
- Invalid: opacity=1.5 → error
- Invalid: scale=0 → error
- Invalid: unknown easing → error listing valid options
- Integration: full manifest with animated planes validates end-to-end
