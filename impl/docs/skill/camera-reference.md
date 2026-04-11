# Camera Reference

Motion descriptions, parameters, and usage notes for each camera path preset.

---

## `slow_push_forward`

**Motion:** Camera moves forward along the Z axis into the scene. Starts at z=5, pushes toward z=-3 (8 world units at default speed).

**Feel:** Cinematic dolly push. Gentle acceleration, sustained motion, gentle deceleration. The defining 2.5D motion — planes at different depths shift at different rates, creating natural parallax.

**When to use:** Default for most scenes. Creates depth and immersion. Near planes grow quickly while distant planes barely move.

**Compatible geometries:** `stage`, `tunnel`, `canyon`, `flyover`, `diorama`, `portal`, `close_up`

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | Scales total Z displacement. `0.5` = 4 units, `1.0` = 8 units, `1.5` = 12 units. Must be > 0. |
| `easing` | `ease_in_out` | `linear`, `ease_in`, `ease_out`, `ease_in_out`. |

**Notes:**
- At speed > 1.5, camera may pass through foreground elements.
- The lookAt target is fixed deep in the scene; viewing direction stays stable.
- Mathematical complement of `slow_pull_back`.

---

## `slow_pull_back`

**Motion:** Camera moves backward along Z away from the scene. Starts at z=-3, retreats to z=5 (8 world units at default speed).

**Feel:** Scene reveal. Begin close, gradually pull back to reveal spatial arrangement.

**When to use:** Opening shots that reveal context. Closing shots that pull away for departure.

**Compatible geometries:** `stage`, `tunnel`, `canyon`, `flyover`, `diorama`, `portal`, `close_up`

> **Note:** `tunnel` and `canyon` are listed per OBJ-027 spec, but neither geometry lists `slow_pull_back` in its compatible cameras. This pairing may fail validation. Trust the geometry's compatible cameras list.

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | Scales total Z displacement. Same as `slow_push_forward`. Must be > 0. |
| `easing` | `ease_in_out` | Same options as `slow_push_forward`. |

**Notes:**
- Mathematical mirror of `slow_push_forward`.
- Background planes must be large enough to fill the frame at the final distant position.

---

## `static`

**Motion:** Camera at fixed position and orientation. No movement.

**Feel:** Still frame. Calm, contemplative, or utilitarian.

**When to use:** Title cards, pauses, moments of reflection, or testing geometry arrangements.

**Compatible geometries:** `stage`, `tunnel`, `canyon`, `flyover`, `diorama`, `portal`, `panorama`, `close_up`

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | No effect — accepted but ignored. |
| `easing` | `linear` | No effect — accepted but ignored. |

**Notes:**
- Compatible with all 8 geometries — a static camera never reveals edges.
- For *almost* no motion, use `gentle_float` instead.

---

## `gentle_float`

**Motion:** Very slow, subtle drift in all three axes (X, Y, Z). Almost subliminal — the camera oscillates gently rather than traveling in one direction.

**Feel:** Ambient, breathing, alive. Like a camera on a slightly swaying platform.

**When to use:** Ambient scenes, mood pieces, close-ups, or any geometry where stillness would feel lifeless.

**Compatible geometries:** `stage`, `tunnel`, `canyon`, `flyover`, `diorama`, `portal`, `panorama`, `close_up`

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | Scales amplitude. `0.5` = barely perceptible, `1.0` = subtle, `2.0` = noticeable drift. Must be > 0. |
| `easing` | `linear` | `linear` for uniform oscillation, `ease_in_out` for motion that builds and settles. |

**Notes:**
- Compatible with all 8 geometries — drift is small enough that edge reveals are unlikely.
- The motion is oscillatory (sinusoidal), not directional.
- Speed above 2.0 may produce noticeable swaying.

---

## `lateral_track_left`

**Motion:** Camera translates left along the X axis. Background planes move right while foreground planes shift faster, producing natural parallax depth separation.

**Feel:** Cinematic tracking shot. Smooth horizontal glide revealing lateral depth. Planes at different Z-depths move at different apparent speeds.

**When to use:** Tracking shots revealing depth through horizontal motion. Pairs well with `stage` where subject, midground, and backdrop shift at different rates. Good for lateral variety after forward-push scenes.

**Compatible geometries:** `stage`, `canyon`, `diorama`, `portal`, `panorama`

> **Warning:** `canyon` is listed as compatible per the camera preset specification, but the canyon geometry does NOT list `lateral_track_left` in its `compatible_cameras`. This pairing will fail manifest validation. When selecting cameras for a scene, always trust the geometry's compatible cameras list in the geometry reference above.

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | Scales X-axis displacement. Default 1.0 = 6 units of horizontal travel. `0.5` = 3 units, `2.0` = 12 units. Must be > 0. |
| `easing` | `ease_in_out` | Timing curve. `ease_in_out` for natural dolly feel. |

**Notes:**
- Mirror of `lateral_track_right`.
- Best with geometries that have multiple depth planes.
- Camera looks slightly ahead of travel direction for cinematic parallax shift.
- Avoid pairing with `tunnel` — lateral motion reveals side edges.

---

## `lateral_track_right`

**Motion:** Camera translates right along X axis. Mirror of `lateral_track_left`.

**When to use:** Same as `lateral_track_left` but moving right.

**Compatible geometries:** `stage`, `canyon`, `diorama`, `portal`, `panorama`

> **Warning:** Canyon geometry does NOT list lateral tracks as compatible — this pairing will fail validation.

**Parameters:** Same as `lateral_track_left` (speed default 1.0, easing default ease_in_out).

---

## `tunnel_push_forward`

**Motion:** Deep Z-axis push through a tunnel corridor (25 units at default speed) with subtle Y-axis rise. Walls converge to vanishing point.

**Feel:** Dramatic corridor flythrough with smooth `ease_in_out_cubic` start-to-stop.

**When to use:** Traveling through enclosed spaces. Dedicated camera for `tunnel` geometry.

**Compatible geometries:** `tunnel`

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | Scales Z and Y displacement. `1.0` = 25 units Z, 0.3 units Y rise. Must be > 0. |
| `easing` | `ease_in_out_cubic` | Sharper acceleration/deceleration than standard `ease_in_out`. |

**Notes:** Tunnel-only. LookAt fixed at end wall. For gentler tunnel motion, use `slow_push_forward`.

---

## `flyover_glide`

**Motion:** Forward Z travel at elevated Y (8 units above ground), looking ~34 degrees downward. 30 units forward at default speed.

**Feel:** Aerial establishing shot — smooth sweeping drone/helicopter feel.

**When to use:** Aerial sequences with `flyover` geometry — landscapes, travel montages, establishing shots.

**Compatible geometries:** `flyover`

**Parameters:**

| Param | Default | Effect |
|-------|---------|--------|
| `speed` | `1.0` | Scales Z displacement. `1.0` = 30 units. Elevation constant. Must be > 0. |
| `easing` | `ease_in_out` | Smooth natural glide. |

**Notes:** Flyover-only. Elevation (Y=8) constant regardless of speed. For ground-level, use `slow_push_forward`.

---

## `dramatic_push`

> **Status:** Details pending.

**Motion:** Faster forward push with ease-out for emphasis moments. **Compatible geometries:** *(TBD)*

---

## `crane_up`

> **Status:** Details pending.

**Motion:** Camera rises on Y-axis, lookAt steady. Reveals vertical space. **Compatible geometries:** *(TBD)*

---

## `dolly_zoom`

> **Status:** Details pending.

**Motion:** Z push + FOV change. Hitchcock "vertigo" effect. Use sparingly. **Compatible geometries:** *(TBD)*
