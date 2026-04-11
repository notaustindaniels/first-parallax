# TC-08: 25-Topic Geometry Mapping Test

## Purpose

This procedure tests **TC-08: Eight scene geometries cover the design space.** The seed claims that the 8 proposed scene geometries (stage, tunnel, canyon, flyover, diorama, portal, panorama, close_up) can accommodate at least 20 out of 25 diverse video topics without the LLM needing to specify raw 3D coordinates or requiring a geometry type not in the library.

This is a **paper exercise** — a table-completion and analysis task. No rendering or `depthkit render` execution is required. The exercise can be performed by an LLM or a human evaluator.

## Prerequisites

- The list of 25 topics from `topics-25.md`
- Knowledge of all 8 proposed scene geometries and their spatial structures:
  - **stage** — Backdrop, floor, subject. Classic subject-in-front-of-background.
  - **tunnel** — Floor, ceiling, walls, end wall. Enclosed corridor with vanishing point.
  - **canyon** — Tall walls, floor, open sky. Narrow dramatic vertical space.
  - **flyover** — Ground plane below, sky above. Aerial bird's-eye perspective.
  - **diorama** — Semicircle of planes at varying depths. Paper-theater layered effect.
  - **portal** — Concentric frames at increasing depth. Looking-through-layers effect.
  - **panorama** — Very wide backdrop, camera pans/rotates. Pure environment.
  - **close_up** — Subject fills most of view. Minimal background, subtle motion.
- No software tools required (this is an analytical exercise)

**Currently verified geometries:** stage, tunnel, canyon, flyover. The remaining geometries (diorama, portal, panorama, close_up) are proposed but may not yet be implemented. TC-08 evaluates all 8 conceptually — whether their defined spatial structure can accommodate the topic — regardless of implementation status.

**Currently verified cameras:** static, slow_push_forward, slow_pull_back, gentle_float, lateral_track_left, lateral_track_right, tunnel_push_forward, flyover_glide.

## Step-by-Step Procedure

1. Open `topics-25.md` and review all 25 topics with their context descriptions.
2. For each topic, read the context description to understand the intended video style.
3. Consider which of the 8 scene geometries best fits the topic's visual needs. A typical video would have 3-5 scenes — focus on whether the **primary scene** (the most representative or longest scene) can be accommodated.
4. Record the best-fit geometry in the results template.
5. If an alternative geometry could also work, record it in the "Alternative" column.
6. Determine whether the topic can be accommodated by one of the 8 geometries:
   - **Yes:** The topic's primary visual content maps naturally to a geometry's spatial structure. No raw 3D coordinates needed.
   - **Yes (with caveats):** The topic can be accommodated, but would benefit from features not yet available (e.g., video clips instead of static images, animation). Record the caveat in notes.
   - **No:** The topic fundamentally requires a spatial structure not provided by any of the 8 geometries. Record what spatial structure is missing.
7. After completing all 25 topics, count the number of "Yes" and "Yes (with caveats)" entries.
8. Determine pass/fail based on the threshold.

## Evaluation Criteria

For each topic, evaluate:
- Does the topic's visual content map to a geometry's slot structure?
- Can the geometry produce a visually reasonable representation of the topic using 2D images on planes?
- Would the geometry's default camera path produce appropriate motion for the topic?

Topics that fundamentally require video clips, skeletal animation, or 3D model rendering (not static 2D images on planes) should be scored as "accommodated with caveats" if a reasonable static-image-based video is possible, or "not accommodated" if the topic fundamentally cannot be represented with static images.

## Pass/Fail Threshold

**Pass:** At least **20 of 25 topics (80%)** can be mapped to a geometry (scored as "Yes" or "Yes with caveats").

**Fail:** Fewer than 20 topics can be accommodated. Document which topics failed and what spatial structures are missing — this informs whether new geometries are needed.

This threshold matches the seed's TC-08 claim: "at least 20 out of 25 randomly selected video topics."

## Re-Execution Note

This procedure should be **re-executed when the geometry set changes** — for example, when OBJ-022 (diorama), OBJ-023 (portal), OBJ-024 (panorama), or OBJ-025 (close_up) are verified and registered. Each run's results should be stored with a timestamp and a note of which geometries were available (verified) at execution time. Results may improve as more geometries become available.

## Results Recording Template

Results are stored as `tc08-{date}.md` in the `results/` directory. Use the following template:

### Header

```markdown
# TC-08 Results — {DATE}

**Test executor:** {name or agent ID}
**Date:** {YYYY-MM-DD}
**Geometry availability:** {list verified geometries at time of execution}
**Camera availability:** {list verified cameras at time of execution}
```

### Per-Topic Results Table

| # | Topic | Best-Fit Geometry | Alternative Geometry | Accommodated | Notes |
|---|---|---|---|---|---|
| 1 | Deep sea creatures | | | Yes / No | |
| 2 | Space exploration | | | Yes / No | |
| 3 | Ancient Rome | | | Yes / No | |
| 4 | Cooking basics | | | Yes / No | |
| 5 | Jazz history | | | Yes / No | |
| 6 | Volcanic eruptions | | | Yes / No | |
| 7 | Renaissance art | | | Yes / No | |
| 8 | Artificial intelligence | | | Yes / No | |
| 9 | Coral reef ecosystems | | | Yes / No | |
| 10 | Medieval castles | | | Yes / No | |
| 11 | Electric vehicles | | | Yes / No | |
| 12 | African savanna wildlife | | | Yes / No | |
| 13 | Greek mythology | | | Yes / No | |
| 14 | Cryptocurrency explained | | | Yes / No | |
| 15 | Rainforest canopy layers | | | Yes / No | |
| 16 | Human heart anatomy | | | Yes / No | |
| 17 | Samurai warriors | | | Yes / No | |
| 18 | Northern lights | | | Yes / No | |
| 19 | Coffee bean journey | | | Yes / No | |
| 20 | Quantum computing | | | Yes / No | |
| 21 | Ancient Egyptian pyramids | | | Yes / No | |
| 22 | Ballet fundamentals | | | Yes / No | |
| 23 | Mars colonization | | | Yes / No | |
| 24 | Street photography | | | Yes / No | |
| 25 | Pandemic preparedness | | | Yes / No | |

### Summary

```markdown
**Accommodated:** {count}/25
**Not accommodated:** {count}/25
**Pass/Fail:** {PASS if >= 20, FAIL if < 20}

**Rationale for unaccommodated topics:**
- Topic #{N}: {rationale explaining what spatial structure is missing}

**Summary rationale:** {1-2 sentence overall assessment}
```
