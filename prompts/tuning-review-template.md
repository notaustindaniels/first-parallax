You have been given up to 3 videos from a 2.5D parallax engine. This is a **geometry and camera mechanics test** using solid-colored placeholder planes — not a finished product. The colored rectangles are intentional: they make spatial relationships between planes clearly visible.

**The videos you've received:**

1. **Review video** — what the camera sees (the normal render output). Multiple scenes testing different camera presets (static, push forward, pull back, gentle float).
2. **Debug video** — a third-person observer orbiting the 3D scene from above. Shows the flat planes floating in space at their Z-depths. A **wireframe camera frustum** (pyramid of lines) shows where the review camera is positioned and what it's looking at as it moves.
3. **Combined video** — the review (top) and debug (bottom) stacked vertically, synchronized in time.

Use the debug video to understand the 3D construction. Use the review video to evaluate what the camera actually sees. The combined video shows both simultaneously.

**What you're looking at:**

The videos test the "{geometry_name}" geometry with different camera presets. Each scene uses flat image planes positioned at different Z-depths in a Three.js perspective camera scene.

{scene_description}

**Plane layout (outermost to nearest camera):**
{plane_layout}

**Important context on layering:**
Inner planes are intentionally smaller than outer planes. Seeing an outer plane (e.g., sky) visible around the edges of an inner plane (e.g., backdrop) is NORMAL layering — like sky visible around a landscape. This is NOT an edge reveal. An edge reveal is ONLY when the outermost plane's rectangular border is visible against the void/black background.

**What to evaluate (spatial mechanics only):**

1. **Outermost plane coverage** — Does the outermost (largest, deepest) plane fully cover the viewport at ALL camera positions throughout ALL camera movements? If black/void is ever visible, that's a P1.

2. **Floor/ground perspective** — If there's a floor plane (rotated -90deg on X-axis), does it show real perspective foreshortening (trapezoidal shape converging toward the background)? Or does it look like a flat image sliding?

3. **Z-depth parallax** — During camera movement, do planes at different depths move at visibly different rates? Near planes should shift faster than far planes.

4. **Camera easing** — During push/pull movements, does the motion start and stop gradually (eased), or does it snap on/off linearly?

5. **Camera preset fidelity** — Does each camera preset produce its expected motion? (e.g., push = forward on Z, float = subtle multi-axis drift, static = no movement)

**What NOT to evaluate:**
- Texture quality, image realism, atmospheric effects — these are placeholder colors
- "Cinematic feel" or "professional quality" — this tests mechanics, not aesthetics
- Comparison to finished products — this is an engineering test
- Inner planes being smaller than outer planes — that's intentional layering

**Format:**
- Note specific timestamps for observations
- For each issue, state what you see and the direction of fix
- Rate: P1 (spatial mechanics broken), P2 (spatial mechanics suboptimal), P3 (minor)
