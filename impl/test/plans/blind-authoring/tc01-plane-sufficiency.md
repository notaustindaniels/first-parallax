# TC-01: 15-Scene-Type Plane Sufficiency Test

## Purpose

This procedure tests **TC-01: Five planes per scene geometry are sufficient.** The seed claims that a scene geometry with 3-5 textured planes handles at least 90% of common YouTube/social media video scene types without feeling flat or artificial. This test evaluates 15 common scene types and determines whether each can be adequately represented by a geometry with 3-5 planes.

This is an **analytical exercise** — no rendering or `depthkit render` execution is required. The evaluator examines each scene type, selects the best-fit geometry, counts the planes that geometry would use, and assesses whether 3-5 planes are sufficient for a convincing visual representation.

The unit of analysis is the **scene type**, not the geometry (per design decision D7). A scene type might map to different geometries — the question is whether any geometry can handle it with <= 5 planes.

## Prerequisites

- The list of 15 scene types from `scene-types-15.md`
- Knowledge of the 8 proposed scene geometries and their slot counts:
  - **stage** — 6 slots (3 required: backdrop, floor, subject; 3 optional: sky, midground, near_fg)
  - **tunnel** — 5 slots (4 required: floor, left_wall, right_wall, end_wall; 1 optional: ceiling)
  - **canyon** — slots for walls, floor, sky
  - **flyover** — slots for ground, sky, optional landmarks
  - **diorama** — multiple depth planes
  - **portal** — concentric frame planes
  - **panorama** — wide backdrop plane(s)
  - **close_up** — subject plane with minimal background
- No software tools required (this is an analytical exercise)

**Currently verified geometries:** stage, tunnel, canyon, flyover

**Currently verified cameras:** static, slow_push_forward, slow_pull_back, gentle_float, lateral_track_left, lateral_track_right, tunnel_push_forward, flyover_glide

**Note:** Results may change as additional geometries are verified. Record available resources at execution time.

## Step-by-Step Procedure

1. Open `scene-types-15.md` and review all 15 scene types with their descriptions.
2. For each scene type:
   a. Determine the **best-fit geometry** — which geometry's spatial structure best matches the scene type's visual composition.
   b. Count the **number of planes** that geometry would use for this scene type. Include only the planes needed for a convincing representation (required + relevant optional slots).
   c. Assess **sufficiency** — whether the plane count (which must be <= 5 for TC-01) produces a visually adequate result:
      - **Sufficient:** 3-5 planes produce a convincing representation. No critical visual elements are missing.
      - **Borderline:** 3-5 planes work but the result feels slightly flat or would noticeably benefit from 1-2 more planes.
      - **Insufficient:** 3-5 planes cannot adequately represent this scene type. Critical visual elements require > 5 planes.
   d. In the notes column, describe what additional planes would improve the scene (even if the current count is sufficient).
3. Count the number of scene types rated "Sufficient" or "Borderline."
4. Determine pass/fail based on the threshold.

## Evaluation Criteria

For each scene type, evaluate:
- Can the best-fit geometry represent this scene type with <= 5 planes?
- Are the planes sufficient to communicate the scene's spatial structure and visual content?
- Would a viewer perceive the scene as flat or artificial due to insufficient planes?

"Borderline" counts as a pass for threshold purposes — the claim is about handling 90% of scenes, and "borderline" means the scene type is handled, just not perfectly.

## Pass/Fail Threshold

**Pass:** At least **14 of 15 scene types (>= 90%)** are rated "Sufficient" or "Borderline" (i.e., can be handled with <= 5 planes).

**Fail:** Fewer than 14 scene types can be handled. Document which scene types are insufficient and what additional planes would be needed.

This threshold matches the seed's TC-01 claim: "at least 90% of common YouTube/social media video scene types."

## Results Recording Template

Results are stored as `tc01-{date}.md` in the `results/` directory. Use the following template:

### Header

```markdown
# TC-01 Results — {DATE}

**Test executor:** {name or agent ID}
**Date:** {YYYY-MM-DD}
**Geometry availability:** {list verified geometries at time of execution}
**Camera availability:** {list verified cameras at time of execution}
```

### Per-Scene-Type Results Table

| # | Scene Type | Best-Fit Geometry | Planes Used | Sufficiency Rating | Notes (what additional planes would improve) |
|---|---|---|---|---|---|
| 1 | Subject presentation | | | Sufficient / Borderline / Insufficient | |
| 2 | Landscape panorama | | | Sufficient / Borderline / Insufficient | |
| 3 | Corridor/path walkthrough | | | Sufficient / Borderline / Insufficient | |
| 4 | Aerial overview | | | Sufficient / Borderline / Insufficient | |
| 5 | Dramatic reveal | | | Sufficient / Borderline / Insufficient | |
| 6 | Side-by-side comparison | | | Sufficient / Borderline / Insufficient | |
| 7 | Layered depth showcase | | | Sufficient / Borderline / Insufficient | |
| 8 | Enclosed space | | | Sufficient / Borderline / Insufficient | |
| 9 | Vertical scale | | | Sufficient / Borderline / Insufficient | |
| 10 | Title/intro card | | | Sufficient / Borderline / Insufficient | |
| 11 | Close-up detail | | | Sufficient / Borderline / Insufficient | |
| 12 | Environmental ambiance | | | Sufficient / Borderline / Insufficient | |
| 13 | Transition/portal | | | Sufficient / Borderline / Insufficient | |
| 14 | Product showcase | | | Sufficient / Borderline / Insufficient | |
| 15 | Historical scene | | | Sufficient / Borderline / Insufficient | |

### Summary

```markdown
**Sufficient:** {count}/15
**Borderline:** {count}/15
**Insufficient:** {count}/15
**Handled (<= 5 planes):** {sufficient + borderline}/15
**Pass/Fail:** {PASS if >= 14, FAIL if < 14}

**Notes on insufficient scene types:**
- Scene type #{N}: {what spatial structure requires > 5 planes}

**Summary rationale:** {1-2 sentence overall assessment}
```
