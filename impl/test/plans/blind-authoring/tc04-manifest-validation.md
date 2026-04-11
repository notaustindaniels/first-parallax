# TC-04: LLM-Authored Manifest Validation Test

## Purpose

This procedure tests **TC-04: Geometries eliminate manual 3D positioning.** The seed claims that an LLM can produce a valid manifest using only geometry names and plane slot keys — without ever specifying XYZ coordinates, rotations, or matrix transforms — and the resulting video has correct spatial relationships. This test validates the claim by having an LLM author 10 manifests in an isolated context using only SKILL.md, then running each through `depthkit validate`.

## Prerequisites

| Requirement | Source | Notes |
|---|---|---|
| `depthkit validate` CLI command | OBJ-046 | For automated manifest validation |
| SKILL.md + sub-files | OBJ-070 | The sole reference material provided to the LLM |
| At least `stage` geometry registered | OBJ-018 (verified) | Minimum geometry for validation |
| At least `slow_push_forward` camera registered | OBJ-027 (verified) | Minimum camera for validation |
| An LLM with no prior depthkit context | Test executor provides | Claude (Sonnet-class or above) or equivalent; must not have seen engine source code. Record exact model version in results. |

**Currently verified geometries:** stage, tunnel, canyon, flyover

**Currently verified cameras:** static, slow_push_forward, slow_pull_back, gentle_float, lateral_track_left, lateral_track_right, tunnel_push_forward, flyover_glide

**Note:** Results may change as additional geometries and cameras are verified. Record available resources at execution time.

## Topics for the 10 Manifests

Select 10 topics from the 25-topic list in `topics-25.md`. The following selection provides diversity across domains and geometries:

| Manifest # | Topic | Orientation |
|---|---|---|
| 1 | Deep sea creatures | Landscape (1920x1080) |
| 2 | Space exploration | Landscape (1920x1080) |
| 3 | Ancient Rome | Landscape (1920x1080) |
| 4 | Cooking basics | Landscape (1920x1080) |
| 5 | Volcanic eruptions | Landscape (1920x1080) |
| 6 | Renaissance art | Landscape (1920x1080) |
| 7 | Electric vehicles | Landscape (1920x1080) |
| 8 | African savanna wildlife | Landscape (1920x1080) |
| 9 | Greek mythology | Portrait (1080x1920) |
| 10 | Coral reef ecosystems | Portrait (1080x1920) |

**8 of 10 manifests are landscape (1920x1080), 2 of 10 are portrait (1080x1920).**

## LLM Isolation Protocol

For each of the 10 manifests, the LLM must operate in a fresh, isolated context:

1. **Start a new LLM conversation** — no prior messages, no prior depthkit context.
2. **Provide SKILL.md** as system context or as the first message in the conversation.
3. **Optionally provide sub-files** if the LLM requests them or if the procedure specifies. Sub-file loading is part of the SKILL.md system being tested.
4. **Issue the authoring prompt** using the prompt template below, substituting the topic and orientation.
5. **Collect the manifest output.** If the LLM wraps JSON in markdown code blocks (` ```json ... ``` `), extract the JSON block from the response.
6. **Do not provide corrections or guidance** — the manifest must be accepted as-is. Do not tell the LLM to fix errors, change geometries, or adjust parameters.

## LLM Prompt Template

```
You are a video producer using depthkit to create 2.5D parallax videos.

Using only the SKILL.md reference provided, create a complete depthkit manifest JSON for:

Topic: {TOPIC}
Duration: 45 seconds
Orientation: {ORIENTATION — "landscape (1920x1080)" or "portrait (1080x1920)"}

Requirements:
- At least 3 scenes
- Use only geometry names and slot keys from the SKILL.md reference
- Do NOT use position_override or rotation_override
- Use appropriate transitions between scenes
- Include audio configuration (use "./audio/narration.mp3" as the audio path)
- Use image paths in the format ./images/{scene_id}_{slot_name}.png

Available geometries: {UPDATE THIS LIST to match currently registered geometries at execution time. Baseline: stage, tunnel, canyon, flyover}
Available cameras: {UPDATE THIS LIST to match currently registered cameras at execution time. Baseline: static, slow_push_forward, slow_pull_back, gentle_float, lateral_track_left, lateral_track_right, tunnel_push_forward, flyover_glide}

Output only the JSON manifest, no explanation.
```

**Important:** The executor must update the "Available geometries" and "Available cameras" lines to match currently registered resources at execution time. The baseline lists reflect currently verified objectives.

## Step-by-Step Procedure

1. For each of the 10 topics (in order):
   a. Open a new LLM conversation following the isolation protocol.
   b. Provide SKILL.md as context.
   c. Issue the prompt template with the topic and orientation substituted.
   d. Collect the LLM's JSON output. If wrapped in markdown code blocks, extract the JSON.
   e. Save the manifest as `tc04-manifest-{N}.json` (e.g., `tc04-manifest-01.json`).

2. For each saved manifest:
   a. **Check for override fields:** Search the JSON text for `position_override` and `rotation_override`. Any occurrence counts as a TC-04 failure for that manifest, regardless of whether `depthkit validate` accepts it (overrides are valid schema fields but violate TC-04's claim).
   b. **Run validation:** Execute `depthkit validate tc04-manifest-{N}.json`
   c. Record the validation result (pass/fail), any error codes, and any warnings.

3. Compile all results into the results template.

4. Determine overall pass/fail.

## Evaluation Criteria

Each manifest is evaluated on two criteria:

1. **No manual coordinates:** The manifest contains zero instances of `position_override` or `rotation_override`. This is checked by text search on the JSON output, regardless of whether `depthkit validate` accepts the fields.

2. **Passes validation:** `depthkit validate` reports zero errors. Warnings are acceptable and should be recorded but do not count as failures.

## Pass/Fail Threshold

**Pass:** All 10 manifests pass **both** criteria:
- All 10 pass `depthkit validate` with zero errors, AND
- All 10 contain no `position_override` or `rotation_override` fields

Warnings are acceptable (not counted as failures).

**Fail:** Any manifest fails either criterion. Document which manifests failed and why.

## Edge Case Handling

| Scenario | Handling |
|---|---|
| LLM produces invalid JSON (not parseable) | Counts as a validation failure. Record "INVALID_JSON" as the error. |
| LLM wraps JSON in markdown code blocks | Extract the JSON block from between the ` ```json ` and ` ``` ` markers. If still unparseable after extraction, counts as a failure. |
| LLM uses a geometry not registered (e.g., `portal`) | `depthkit validate` reports `UNKNOWN_GEOMETRY`. Counts as a failure. Document which geometry the LLM attempted. |
| LLM uses `position_override` or `rotation_override` | Counts as a TC-04 failure for that manifest, regardless of validation result. Document the finding as evidence that SKILL.md or the geometry vocabulary may need improvement. |
| LLM produces a manifest with 0 scenes or negative durations | `depthkit validate` catches this. Counts as a validation failure. |
| Portrait manifest specifies 1080x1920 correctly | `depthkit validate` accepts this resolution. No special handling needed — resolution is in the manifest JSON, not CLI flags. |
| Topic requires features not in V1 (e.g., video clips) | The LLM should still produce a valid manifest using static images. If it fails to do so, this is a SKILL.md documentation issue worth noting. |

## Results Recording Template

Results are stored as `tc04-{date}.md` in the `results/` directory. Use the following template:

### Header

```markdown
# TC-04 Results — {DATE}

**Test executor:** {name or agent ID}
**Date:** {YYYY-MM-DD}
**LLM model used:** {exact model version, e.g., "Claude 3.5 Sonnet 2025-01-01"}
**Geometry availability:** {list verified geometries at time of execution}
**Camera availability:** {list verified cameras at time of execution}
```

### Per-Manifest Results Table

| # | Topic | Orientation | Geometry Used | Camera Used | Validation Result | Error Codes | Override Fields Present | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Deep sea creatures | Landscape | | | Pass / Fail | | Yes / No | |
| 2 | Space exploration | Landscape | | | Pass / Fail | | Yes / No | |
| 3 | Ancient Rome | Landscape | | | Pass / Fail | | Yes / No | |
| 4 | Cooking basics | Landscape | | | Pass / Fail | | Yes / No | |
| 5 | Volcanic eruptions | Landscape | | | Pass / Fail | | Yes / No | |
| 6 | Renaissance art | Landscape | | | Pass / Fail | | Yes / No | |
| 7 | Electric vehicles | Landscape | | | Pass / Fail | | Yes / No | |
| 8 | African savanna wildlife | Landscape | | | Pass / Fail | | Yes / No | |
| 9 | Greek mythology | Portrait | | | Pass / Fail | | Yes / No | |
| 10 | Coral reef ecosystems | Portrait | | | Pass / Fail | | Yes / No | |

### Summary

```markdown
**Validation pass:** {count}/10
**No overrides:** {count}/10
**Overall TC-04:** {PASS if all 10 pass both criteria, FAIL otherwise}

**Summary rationale:** {1-2 sentence overall assessment}
```
