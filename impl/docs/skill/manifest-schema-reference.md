# Manifest Schema Reference

Complete field-by-field reference for the depthkit manifest JSON format (version 3.0). Each field lists its type, default value, constraints, and the error code produced when invalid.

---

## Top-Level Fields

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `version` | string (literal) | yes | — | Must be exactly `"3.0"`. | Zod parse error |
| `composition` | object | yes | — | Must contain `width`, `height`, `fps`. See Composition fields. | Zod parse error |
| `scenes` | array | yes | — | Must contain at least 1 scene. | Zod parse error |
| `metadata` | object | no | — | Arbitrary key-value pairs. Ignored by the engine, passed through for pipeline use (e.g., job ID, topic, style). | — |

The top-level schema uses `.passthrough()`, allowing additional fields beyond the defined ones for forward compatibility.

---

## Composition Fields

All sub-schemas use `.strict()` — unknown keys produce a Zod error.

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `width` | integer | yes | — | Must be a positive integer. | Zod parse error |
| `height` | integer | yes | — | Must be a positive integer. | Zod parse error |
| `fps` | integer | yes | — | Must be an integer in range [1, 120]. Non-integers (e.g., 23.976) are rejected. | Zod parse error |
| `audio` | object | no | — | See Audio fields below. | — |

Common configurations: `1920x1080` (16:9 landscape), `1080x1920` (9:16 portrait), at 24 or 30 fps.

---

## Audio Fields

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `src` | string | yes | — | Non-empty string. Path to WAV or MP3 file. | Zod parse error |
| `volume` | number | no | `1.0` | Range [0, 2]. 0 = mute, 1 = normal, 2 = maximum boost. | Zod parse error |
| `duration` | number | no | — | Must be positive (> 0) if provided. When present, enables `AUDIO_DURATION_MISMATCH` check against total scene duration. | `AUDIO_DURATION_MISMATCH` (warning) |

---

## Scene Fields

Each scene in the `scenes` array has the following fields. Scene schema uses `.strict()`.

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `id` | string | yes | — | Non-empty, must match `/^[a-zA-Z0-9_]+$/` (alphanumeric + underscore only, no spaces). Must be unique across all scenes. | Zod parse error / `DUPLICATE_SCENE_ID` |
| `duration` | number | yes | — | Must be positive (> 0). | Zod parse error |
| `start_time` | number | yes | — | Must be nonnegative (>= 0). | Zod parse error |
| `geometry` | string | yes | — | Non-empty. Must match a registered geometry name. | `UNKNOWN_GEOMETRY` |
| `camera` | string | yes | — | Non-empty. Must match a registered camera preset name. Must be compatible with the chosen geometry. | `UNKNOWN_CAMERA` / `INCOMPATIBLE_CAMERA` |
| `camera_params` | object | no | `{}` | See Camera Params fields. | — |
| `transition_in` | object | no | — | See Transition fields. `crossfade` not allowed on the first scene. | `CROSSFADE_NO_ADJACENT` |
| `transition_out` | object | no | — | See Transition fields. `crossfade` not allowed on the last scene. | `CROSSFADE_NO_ADJACENT` |
| `planes` | object | yes | — | Keys must match the geometry's defined slot names. All required slots must be present. | `MISSING_REQUIRED_SLOT` / `UNKNOWN_SLOT` |

**Timing notes:**
- Scenes should be ordered by `start_time` in the array. Out-of-order scenes produce a `SCENE_ORDER_MISMATCH` warning but are still valid — the engine sorts by `start_time` internally.
- Two scenes with overlapping time ranges must have valid transitions (not `cut`) with durations >= the overlap. Otherwise: `SCENE_OVERLAP` error.
- A gap between consecutive scenes produces a `SCENE_GAP` warning. The engine renders black frames during gaps.

---

## Camera Params Fields

Camera params schema uses `.strict()`.

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `speed` | number | no | `1.0` | Must be positive (> 0). Scales camera displacement. | Zod parse error |
| `easing` | string (enum) | no | `"ease_in_out"` | One of: `linear`, `ease_in`, `ease_out`, `ease_in_out`, `ease_out_cubic`, `ease_in_out_cubic`. | Zod parse error |
| `fov_start` | number | no | — | Range [10, 120] degrees. Starting field of view. If the camera does not support FOV animation, a `FOV_WITHOUT_SUPPORT` warning is emitted. | `FOV_WITHOUT_SUPPORT` (warning) |
| `fov_end` | number | no | — | Range [10, 120] degrees. Ending field of view. Same support check. | `FOV_WITHOUT_SUPPORT` (warning) |

---

## Transition Fields

Transition schema uses `.strict()`.

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `type` | string (enum) | yes | — | One of: `cut`, `crossfade`, `dip_to_black`. | Zod parse error |
| `duration` | number | no | `0` | Must be nonnegative. For `crossfade` and `dip_to_black`, must be > 0. For `cut`, any value is accepted but ignored. | Zod parse error (superRefine) |

---

## Plane Reference (PlaneRef) Fields

Each value in the `planes` object is a PlaneRef. Schema uses `.strict()`.

| Field | Type | Required | Default | Constraints | Error |
|-------|------|----------|---------|-------------|-------|
| `src` | string | yes | — | Non-empty string. Path or URL to image file. | Zod parse error |
| `opacity` | number | no | `1.0` | Range [0, 1]. Static initial opacity. | Zod parse error |
| `scale` | number | no | `1.0` | Must be positive (> 0). Uniform scale multiplier. | Zod parse error |
| `position_override` | `[number, number, number]` | no | — | **Escape hatch.** Overrides the geometry's default [x, y, z] position for this plane. **Warning: If you need this for most planes, you have chosen the wrong geometry.** Use geometry presets as the primary authoring method. | — |
| `rotation_override` | `[number, number, number]` | no | — | **Escape hatch.** Overrides the geometry's default [rx, ry, rz] rotation (radians) for this plane. **Warning: Same as position_override — this is for rare edge cases, not standard usage.** | — |

---

## Semantic Validation Error Codes

These errors are produced during registry-backed semantic validation (Phase 2), after structural parsing succeeds.

| Code | Severity | Condition |
|------|----------|-----------|
| `UNKNOWN_GEOMETRY` | error | `scene.geometry` is not registered. Check spelling — geometry names are lowercase (e.g., `stage` not `Stage`). |
| `UNKNOWN_CAMERA` | error | `scene.camera` is not registered. Check spelling — camera names use snake_case (e.g., `slow_push_forward`). |
| `INCOMPATIBLE_CAMERA` | error | The camera is not in the geometry's compatible cameras list. Choose a camera from the geometry's compatible list. |
| `MISSING_REQUIRED_SLOT` | error | A required plane slot for the geometry is missing from `scene.planes`. Add the missing slot. |
| `UNKNOWN_SLOT` | error | A key in `scene.planes` is not a defined slot for the geometry. Check the geometry's slot names. |
| `DUPLICATE_SCENE_ID` | error | Two or more scenes share the same `id`. Each scene must have a unique id. |
| `SCENE_OVERLAP` | error | Two scenes overlap in time without valid transitions covering the overlap. |
| `CROSSFADE_NO_ADJACENT` | error | `crossfade` used as `transition_in` on the first scene or `transition_out` on the last scene. Use `dip_to_black` or `cut` instead. |
| `SCENE_GAP` | warning | Gap between consecutive scenes. The engine renders black frames during gaps. |
| `SCENE_ORDER_MISMATCH` | warning | Scenes in the array are not ordered by ascending `start_time`. |
| `AUDIO_DURATION_MISMATCH` | warning | `audio.duration` differs from total video duration (max of all `start_time + duration`). |
| `FOV_WITHOUT_SUPPORT` | warning | `fov_start` or `fov_end` set but the camera does not support FOV animation. |
