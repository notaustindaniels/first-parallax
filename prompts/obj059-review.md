Watch this test render from a 2.5D parallax engine. This is a **geometry and camera mechanics test** using solid-colored placeholder planes — not a finished product. The colored rectangles are intentional: they make spatial relationships between planes clearly visible.

**What you're looking at:**

The video contains 4 scenes, each using the same "stage" geometry (flat image planes at different Z-depths in a Three.js perspective camera) with different camera presets:

1. **0:00-0:05** — Static camera (no movement, baseline composition)
2. **0:05-0:13** — Slow push forward (camera advances on Z-axis toward the planes)
3. **0:13-0:21** — Slow pull back (camera retreats on Z-axis)
4. **0:21-0:29** — Gentle float (subtle multi-axis drift)

**The planes and their colors:**
- **Green** = backdrop (far background, z=-30)
- **Gray** = floor (rotated -90deg on X-axis for perspective foreshortening, z=-10)
- **Rust/dark red** = midground (z=-15) — may overlap with backdrop
- **Pink/coral** = subject (z=-5, with transparency)
- Sky and near_fg planes may also be present but hard to distinguish

**What to evaluate (spatial mechanics only):**

1. **Plane sizing** — Are any plane edges (rectangular borders) visible at any camera position? Every plane should extend beyond the viewport at all points in the camera path.

2. **Floor perspective** — Does the gray floor plane show real perspective foreshortening (trapezoidal, wider at bottom, converging toward the backdrop)? Or does it look like a flat image sliding?

3. **Z-depth separation** — During the push forward, do the planes move at visibly different rates? (Near planes should move faster than far planes — this is the parallax effect.)

4. **Camera easing** — During the push/pull, does the motion start and stop gradually (eased), or does it snap on/off linearly?

5. **Gentle float** — Does the last scene show subtle multi-axis drift, or is it static?

**What NOT to evaluate:**
- Texture quality, image realism, atmospheric effects — these are placeholder colors
- "Cinematic feel" or "professional quality" — this tests spatial mechanics, not aesthetics
- Comparison to any finished product — this is an early engineering test

**Format:**
- Note specific timestamps for observations
- For each issue, state what you see and the direction of fix
- Rate: P1 (spatial mechanics broken), P2 (spatial mechanics suboptimal), P3 (minor)
