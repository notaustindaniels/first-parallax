# Geometry Reference

Slot definitions, image guidance, and tips per scene geometry.

---

## `stage`

**Description:** Subject-in-front-of-background. Backdrop at depth, angled floor with perspective foreshortening, subject at shallow Z. Most versatile geometry.

**When to use:** Any scene with a primary subject against a background — people, animals, objects, products.

**Required slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `backdrop` | Primary background — landscape, environment, or atmospheric backdrop. | Full-scene wide image. No foreground elements. No transparency needed. |
| `floor` | Ground surface — the floor plane that provides perspective foreshortening. The defining spatial element of the stage geometry. | Top-down or tileable ground texture (grass, wood, stone, sand). No transparency needed. |
| `subject` | Primary subject — person, animal, object, or focal element. Should be generated with a transparent background. | Isolated subject on transparent background. PNG with alpha channel. |

**Optional slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `sky` | Distant sky or gradient visible behind the backdrop. Use when the backdrop does not fill the entire frame. | Wide atmospheric image — sky gradient, stars, clouds. No transparency needed. |
| `midground` | Middle-distance element — buildings, terrain, or environmental props between backdrop and subject. | Environmental element or terrain feature. No transparency needed. |
| `near_fg` | Foreground framing element — foliage, particles, bokeh, or decorative edges. Should have a transparent background. | Particles, leaves, bokeh dots, or frame edges on transparent background. PNG with alpha channel. |

**Default camera:** `slow_push_forward`

**Compatible cameras:** `static`, `slow_push_forward`, `slow_pull_back`, `lateral_track_left`, `lateral_track_right`, `gentle_float`, `dramatic_push`, `crane_up`

**Fog:** Black fog (`#000000`, near: 20, far: 60). `sky` and `near_fg` are fog-immune.

**Transparency:** `subject` and `near_fg` require transparent backgrounds (PNG with alpha). All others opaque.

**Tips:**
- Floor is what makes this 3D — always provide a floor image.
- Subject MUST have transparent background. A scene with just `backdrop`, `floor`, `subject` is valid.
- `near_fg` adds foreground depth (particles, foliage). Use sparingly.

---

## `tunnel`

**Description:** Corridor with floor, ceiling, walls receding to vanishing point. Walls converge toward the end wall.

**When to use:** Enclosed travel scenes — passages, hallways, caves, corridors. For open-air narrow spaces, use `canyon`.

**Required slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `floor` | Ground surface extending forward into the tunnel. | Elongated/repeating ground texture (stone tiles, dirt path, water, metal grating). Avoid centered compositions — stretched along depth axis. |
| `left_wall` | Left boundary wall receding to the vanishing point. | Side-perspective wall texture (brick, stone, coral, tree trunks). Avoid text or asymmetric details that look wrong mirrored. |
| `right_wall` | Right boundary wall receding to the vanishing point. | Same as left_wall. Often the same image for symmetry. If different, ensure similar style/palette. |
| `end_wall` | Distant terminus visible as the vanishing point target. | Distant scene at corridor end — light source, exit, portal, distant landscape. High-contrast/bright reads best through fog. |

**Optional slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `ceiling` | Overhead surface. Omit for open-air passages. | Overhead texture (rock ceiling, pipes, vines, stalactites, beams). |

**Default camera:** `tunnel_push_forward`

**Compatible cameras:** `tunnel_push_forward`, `slow_push_forward`, `static`, `gentle_float`

**Fog:** Black fog (`#000000`, near: 15, far: 50). End wall heavily fog-faded — use bright images.

**Transparency:** All slots opaque. No transparency needed.

**Tips:** Same image for both walls creates symmetry. `ceiling` optional — omit for open-air passages. Use bright/high-contrast end wall images. For open-air narrow spaces, use `canyon`.

---

## `canyon`

**Description:** Tall walls, floor, open sky above. Forward push through a narrow dramatic space.

**When to use:** Canyons, gorges, alleys, narrow dramatic spaces with open sky. For enclosed corridors, use `tunnel`.

**Required slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `sky` | Open sky above the canyon walls. | Wide sky/atmosphere looking upward — dramatic clouds, stars, atmospheric gradient. |
| `left_wall` | Left canyon wall. Tall vertical plane. | Tall vertical surface — rock face, building facade, cliff, ice wall. Tileable preferred. |
| `right_wall` | Right canyon wall. Tall vertical plane. | Matching or complementing left_wall. Can be identical or different. |
| `floor` | Canyon floor extending into depth. | Ground surface — rocky path, sand, cobblestones, water, lava. Receding perspective. |

**Optional slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `end_wall` | Distant terminus. Without it, canyon appears infinite via fog. | Distant vista — light at end, landscape, doorway. Atmospheric, hazy. |
| `subject` | Focal element within the canyon. Requires transparent background. | Person, creature, vehicle on transparent background. Small scale relative to walls. |

**Default camera:** `slow_push_forward`

**Compatible cameras:** `slow_push_forward`, `crane_up`, `dramatic_push`, `gentle_float`, `static`


**Fog:** Dark blue-gray (`#1a1a2e`, near: 15, far: 48). Sky fog-immune.

**Transparency:** `subject` requires transparent background. All others opaque.

**Tips:** Open sky distinguishes canyon from tunnel. `subject` optional, requires transparency. Omitting `end_wall` = infinite canyon via fog.

---

## `flyover`

**Description:** Aerial view. Ground plane below, sky above, optional landmarks rising from terrain.

**When to use:** Landscapes, cityscapes, aerial views, travel montages, establishing shots.

**Required slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `sky` | Sky, atmosphere, or distant horizon above the ground plane. | Wide sky — blue sky, clouds, sunset, starfield. No ground elements. |
| `ground` | Terrain seen from above. The defining flyover element. | Terrain from above — fields, ocean, desert, forest canopy, cityscape. Top-down perspective. |

**Optional slots:**

| Slot | Description | Image Guidance |
|------|-------------|----------------|
| `landmark_far` | Distant landmark — mountain, tower, far-off structure. | Distant feature on transparent background. Atmospheric, far-off. |
| `landmark_left` | Left-side landmark passing by as camera moves. | Vertical feature on transparent background. Rooted to ground. |
| `landmark_right` | Right-side landmark passing by as camera moves. | Vertical feature on transparent background. Complements landmark_left. |
| `near_fg` | Close atmospheric element — clouds, birds, particles. | Overhead atmospheric element on transparent background. Close, passing quickly. |

**Default camera:** `slow_push_forward`

**Compatible cameras:** `static`, `flyover_glide`, `slow_push_forward`, `slow_pull_back`, `gentle_float`

**Fog:** Light haze (`#b8c6d4`, near: 20, far: 55). Sky and `near_fg` fog-immune.

**Transparency:** Landmarks and `near_fg` require transparent backgrounds. `sky` and `ground` opaque.

**Tips:** Only `sky` + `ground` needed for a valid flyover. Ground slot is `ground` not `floor`. Even one landmark improves depth perception.

---

## `diorama`

> **Status:** Details pending — full documentation will be added when visual tuning is complete.

**Description:** Semicircle of planes at varying Z-depths like a paper theater. Perspective foreshortening on outer planes.

**Required slots:** *(TBD — not verified)*

**Optional slots:** *(TBD — not verified)*

**Default camera:** *(TBD)*

**Known compatible cameras:** `slow_push_forward`, `slow_pull_back`, `lateral_track_left`, `lateral_track_right`, `gentle_float`, `static`.

---

## `portal`

> **Status:** Details pending.

**Description:** Concentric frames at increasing Z-depth creating a "looking through layers" effect. Camera pushes through them. Good for transitions, dreamlike sequences.

**Required/Optional slots:** *(TBD)* | **Default camera:** *(TBD)*

**Known compatible cameras:** `slow_push_forward`, `slow_pull_back`, `lateral_track_left`, `lateral_track_right`, `gentle_float`, `static`.

---

## `panorama`

> **Status:** Details pending.

**Description:** Wide backdrop. Camera pans rather than translates. Pure environment.

**Required/Optional slots:** *(TBD)* | **Default camera:** *(TBD)*

**Known compatible cameras:** `lateral_track_left`, `lateral_track_right`, `gentle_float`, `static`.

---

## `close_up`

> **Status:** Details pending.

**Description:** Subject fills most of the view at shallow Z. Minimal background. Very subtle camera motion.

**Required/Optional slots:** *(TBD)* | **Default camera:** *(TBD)*

**Known compatible cameras:** `slow_push_forward`, `slow_pull_back`, `gentle_float`, `static`.
