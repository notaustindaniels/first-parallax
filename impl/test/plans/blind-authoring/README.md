# Blind Authoring Test Plan

## Purpose

This test plan validates depthkit's blind-authoring capability — the claim that an LLM with no visual perception can author manifests that produce correct, professional-quality 2.5D parallax videos by selecting from a finite vocabulary of scene geometries, camera presets, and plane slots.

The plan covers four testable claims and one success criterion from the seed document:

| Testable Claim | Test Procedure | How Verified |
|---|---|---|
| **TC-01:** 3-5 planes per geometry handle >= 90% of common scenes | `tc01-plane-sufficiency.md` | 15 scene types evaluated; >= 14 handled with <= 5 planes |
| **TC-04:** Geometries eliminate manual 3D positioning | `tc04-manifest-validation.md` | 10 LLM-authored manifests validated; all 10 pass without `position_override`/`rotation_override` |
| **TC-08:** 8 geometries cover the design space | `tc08-geometry-mapping.md` | 25 topics mapped; >= 20 accommodated |
| **SC-02:** Blind authoring produces correct video | `sc02-blind-authoring.md` | 5 topics: all 5 render successfully; >= 4 score "correct and professional" |
| **SC-04:** SKILL.md is self-sufficient | Implicitly tested by TC-04 and SC-02 | LLM uses only SKILL.md; manifests pass validation |

## Prerequisites

The following must be available before executing any test procedure:

| Requirement | Source | Notes |
|---|---|---|
| `depthkit validate` CLI command | OBJ-046 | For automated manifest validation (TC-04, SC-02) |
| `depthkit render` CLI command | OBJ-046 | For rendering test videos (SC-02 only) |
| SKILL.md + sub-files | OBJ-070 | The sole reference material provided to the LLM during blind authoring tests |
| At least `stage` geometry registered | OBJ-018 (verified) | Minimum geometry for tests |
| At least `slow_push_forward` camera registered | OBJ-027 (verified) | Minimum camera for tests |
| Placeholder test images (TC-04) | Test executor provides | Solid-color PNGs suffice for validation-only tests |
| Thematically appropriate images (SC-02) | Test executor provides | Real images needed for visual review |
| An LLM with no prior depthkit context | Test executor provides | Claude (Sonnet-class or above); must not have seen engine source code. Record exact model version in results. |

**Currently verified geometries:** stage (OBJ-018), tunnel (OBJ-019), canyon (OBJ-020), flyover (OBJ-021)

**Currently verified cameras:** static (OBJ-026), slow_push_forward (OBJ-027), slow_pull_back (OBJ-027), gentle_float (OBJ-031), lateral_track_left (OBJ-028), lateral_track_right (OBJ-028), tunnel_push_forward (OBJ-029), flyover_glide (OBJ-030)

## Execution Order

The four test procedures should be executed in this order:

1. **`tc08-geometry-mapping.md`** — Paper exercise. No tools needed. Validates that the geometry library covers diverse topics. Execute first to identify any fundamental coverage gaps before investing in LLM authoring tests.

2. **`tc01-plane-sufficiency.md`** — Paper exercise. No tools needed. Validates that 3-5 planes per geometry are sufficient for common scene types. Execute second to confirm the spatial vocabulary is adequate.

3. **`tc04-manifest-validation.md`** — Requires `depthkit validate` and an LLM. Validates that an LLM can produce valid manifests without manual coordinates. Execute third because it tests the authoring workflow without requiring rendering.

4. **`sc02-blind-authoring.md`** — Requires `depthkit validate`, `depthkit render`, an LLM, thematically appropriate images, and a human reviewer. Full end-to-end test. Execute last because it depends on all other components working correctly.

## Shared Artifacts

The following files are shared across procedures:

- **`topics-25.md`** — The 25 topics used by TC-08 (all 25) and SC-02 (topics 1-5). Referenced by `tc08-geometry-mapping.md` and `sc02-blind-authoring.md`.
- **`scene-types-15.md`** — The 15 scene types used by TC-01. Referenced by `tc01-plane-sufficiency.md`.
- **`scoring-rubric.md`** — The 5-point visual quality scoring rubric used by SC-02. Referenced by `sc02-blind-authoring.md`.

## Results File Format

Each test run produces a results file named `{procedure}-{date}.md` (e.g., `tc08-2026-03-25.md`) in the `results/` directory.

Every results file must record:

- **Test executor identity** — human name or agent ID
- **Date** of execution
- **LLM model used** — for TC-04 and SC-02; exact model version (e.g., "Claude 3.5 Sonnet 2025-01-01")
- **Geometry availability** at time of execution — which geometries were registered
- **Camera availability** at time of execution — which cameras were registered
- **Per-item results** using the procedure's results template
- **Overall pass/fail determination** with summary rationale

## Plan Validation Checks (Before First Execution)

Before executing the test plan for the first time, run these meta-validation checks to ensure the plan itself is correct:

1. **Topic diversity check:** Verify the 25 topics in `topics-25.md` span at least 8 subject domains by categorizing each topic.
2. **Scene type coverage check:** Verify the 15 scene types in `scene-types-15.md` represent distinct visual compositions, not synonyms (e.g., "person talking to camera" and "interview" should not both appear).
3. **Rubric calibration:** Before SC-02 execution, the human reviewer should score 2 sample videos (one known-good, one known-bad) using the rubric in `scoring-rubric.md` to verify the scale produces expected results.
4. **LLM prompt template validation:** Run each LLM prompt template (from `tc04-manifest-validation.md` and `sc02-blind-authoring.md`) through `depthkit validate` with a manually-constructed expected manifest to verify the prompt produces the right structure.
5. **Cross-reference with seed:** Verify TC-08 pass criterion (20/25 >= 80%) matches the seed's TC-08 claim. Verify SC-02 threshold (4/5) matches the seed. Verify TC-01 pass criterion (14/15 >= 90%) matches the seed's TC-01 claim.

## Directory Structure

```
test/plans/blind-authoring/
  README.md                    # This file — test plan overview
  topics-25.md                 # 25 topics for TC-08 and SC-02
  scene-types-15.md            # 15 scene types for TC-01
  scoring-rubric.md            # Visual quality scoring rubric for SC-02
  tc08-geometry-mapping.md     # Procedure for TC-08 (25-topic geometry mapping)
  tc04-manifest-validation.md  # Procedure for TC-04 (10 LLM-authored manifests)
  tc01-plane-sufficiency.md    # Procedure for TC-01 (15 scene types, 3-5 planes)
  sc02-blind-authoring.md      # Procedure for SC-02 (5 topics, 5 manifests, human review)
  results/                     # Test run results (gitignored)
    .gitkeep
```
