# SC-02: Blind Authoring Visual Validation

## Purpose

This procedure tests **SC-02: Blind Authoring Validation** from the seed's success criteria. The seed states: "An LLM (Claude) authors 5 different manifests for 5 different topics using only the SKILL.md as reference. All 5 render successfully. A human reviewer confirms that the spatial relationships in at least 4 out of 5 look correct and professional."

This test requires actual rendering and human visual review — it is not a paper exercise.

## Prerequisites

| Requirement | Source | Notes |
|---|---|---|
| `depthkit validate` CLI command | OBJ-046 | For automated manifest validation |
| `depthkit render` CLI command | OBJ-046 | For rendering test videos for visual review |
| SKILL.md + sub-files | OBJ-070 | The sole reference material provided to the LLM |
| At least `stage` geometry registered | OBJ-018 (verified) | Minimum geometry for rendering |
| At least `slow_push_forward` camera registered | OBJ-027 (verified) | Minimum camera for rendering |
| Thematically appropriate images | See Image Preparation below | Solid-color placeholders are NOT acceptable for visual review |
| An LLM with no prior depthkit context | Test executor provides | Claude (Sonnet-class or above) or equivalent; must not have seen engine source code. Record exact model version in results. |

**Currently verified geometries:** stage, tunnel, canyon, flyover

**Currently verified cameras:** static, slow_push_forward, slow_pull_back, gentle_float, lateral_track_left, lateral_track_right, tunnel_push_forward, flyover_glide

**Note:** Results may change as additional geometries and cameras are verified. Record available resources at execution time.

## The 5 Topics

These are the exact 5 topics specified in the seed's SC-02 definition (drawn from the 25-topic list in `topics-25.md`):

| # | Topic | Context |
|---|---|---|
| 1 | Deep sea creatures | Educational video about bioluminescent creatures of the deep ocean. |
| 2 | Space exploration | Overview of humanity's journey from first satellites to Mars missions. |
| 3 | Ancient Rome | Tour of daily life in the Roman Empire at its height. |
| 4 | Cooking basics | Beginner's guide to essential kitchen techniques. |
| 5 | Jazz history | Evolution of jazz from New Orleans to modern fusion. |

No additional topics are used. No topics are substituted.

## Image Preparation

SC-02 requires thematically appropriate images for visual review. Solid-color placeholders are **not acceptable** — human reviewers cannot evaluate visual quality without real imagery.

Two options for obtaining images:

1. **Option 1: AI-generated images** — Generate images via Flux.1 Schnell (or equivalent) using prompts from `docs/skill/prompt-templates.md`. Each plane slot requires an image matching the slot's purpose (e.g., wide landscape for `backdrop`, isolated subject on transparent background for `subject`).

2. **Option 2: Stock photos** — Use stock photos or Creative Commons images cropped to appropriate dimensions. Subject and foreground plane images should have transparent backgrounds (PNG with alpha).

**Without appropriate images, SC-02 cannot be executed.** Prepare images before beginning the authoring step.

## LLM Isolation Protocol

For each of the 5 topics, the LLM must operate in a fresh, isolated context:

1. **Start a new LLM conversation** — no prior messages, no prior depthkit context.
2. **Provide SKILL.md** as system context or as the first message in the conversation.
3. **Optionally provide sub-files** if the LLM requests them. This is part of the SKILL.md system being tested — if the LLM's sub-file loading guide works correctly, the LLM will know when to request additional reference files.
4. **Issue the authoring prompt** using the prompt template below, substituting the topic.
5. **Collect the manifest output.** If the LLM wraps JSON in markdown code blocks (` ```json ... ``` `), extract the JSON block from the response.
6. **Do not provide corrections or guidance** — the manifest must be accepted as-is.

## LLM Prompt Template

```
You are a video producer using depthkit to create 2.5D parallax videos.

Using only the SKILL.md reference provided, create a complete depthkit manifest JSON for:

Topic: {TOPIC}
Duration: 60 seconds
Style: cinematic documentary
Orientation: landscape (1920x1080)

Requirements:
- At least 3 scenes with appropriate durations
- Choose geometries that best fit each scene's visual content
- Use only geometries with full documentation in the SKILL.md geometry reference (not those marked "Details pending")
- Use transitions between scenes
- Include audio configuration (use "./audio/narration.mp3" as the audio path)
- Use image paths in the format ./images/{scene_id}_{slot_name}.png

Create the most visually compelling video you can for this topic using the available geometries and camera presets.

Output only the JSON manifest, no explanation.
```

## Step-by-Step Procedure

### Phase 1: Manifest Authoring

1. For each of the 5 topics:
   a. Open a new LLM conversation following the isolation protocol.
   b. Provide SKILL.md as context.
   c. Issue the prompt template with the topic substituted.
   d. Collect the LLM's JSON output. If wrapped in markdown code blocks, extract the JSON.
   e. Save the manifest as `sc02-manifest-{N}.json` (e.g., `sc02-manifest-01.json`).

### Phase 2: Validation

2. For each saved manifest:
   a. Run `depthkit validate sc02-manifest-{N}.json`
   b. Record the validation result (pass/fail), any error codes, and any warnings.
   c. **All 5 manifests must pass validation with zero errors.** If any manifest fails validation, it still counts as an SC-02 failure.

### Phase 3: Image Assignment

3. For each validated manifest:
   a. Review the manifest's plane slot assignments to determine which images are needed.
   b. Generate or source thematically appropriate images for each slot (see Image Preparation above).
   c. Place images at the paths specified in the manifest (typically `./images/{scene_id}_{slot_name}.png`).

### Phase 4: Rendering

4. For each manifest with images:
   a. Run `depthkit render sc02-manifest-{N}.json -o sc02-output-{N}.mp4`
   b. Verify the render completes without an `OrchestratorError`.
   c. Verify the output MP4 is playable.
   d. **All 5 manifests must render successfully.** Render failures are documented as depthkit engine bugs (per SC-06) but still count as SC-02 failures.

### Phase 5: Human Visual Review

5. For each rendered video:
   a. Watch the full video.
   b. Score each dimension using the rubric in `scoring-rubric.md`:
      - Spatial Correctness (1-5)
      - Camera Motion Quality (1-5)
      - Scene Composition (1-5)
      - Overall Impression (1-5)
   c. Determine per-manifest pass/fail: every dimension >= 3 AND overall impression >= 4.

6. Compile results and determine overall SC-02 pass/fail.

## Handling Unregistered Geometry Selection (D12)

If the LLM selects a geometry that is stubbed as "Details pending" in SKILL.md and is not registered in the engine:

1. **Document this as a SKILL.md clarity finding** — the LLM was not adequately guided away from unimplemented geometries. This is not an LLM authoring failure.
2. **Re-run that single topic** with a clarifying note added to the prompt: "Note: The following geometries are currently available with full documentation: stage, tunnel, canyon, flyover. Do not use other geometries."
3. **Record both results** — the original attempt and the re-run.
4. **Use the re-run result for pass/fail determination**, but preserve the original result as a SKILL.md improvement finding for OBJ-070/OBJ-071.

## Evaluation Criteria

### Validation and Rendering (AC-23)

- All 5 manifests must pass `depthkit validate` with zero errors.
- All 5 must render to a playable MP4 via `depthkit render` without producing an `OrchestratorError`.
- Render failures are documented as depthkit engine bugs (per SC-06) but still count as SC-02 failures.

### Visual Quality (AC-25)

Per-manifest pass threshold (from `scoring-rubric.md`):
- Every dimension scores **>= 3** (no broken dimensions), AND
- Overall Impression scores **>= 4** ("correct and professional")

## Pass/Fail Threshold

SC-02 **passes** if:
- All 5 manifests validate and render successfully, AND
- **>= 4 of 5** rendered videos pass the per-manifest scoring threshold (every dimension >= 3, overall impression >= 4)

This matches the seed's SC-02: "at least 4 out of 5 look correct and professional."

## Edge Case Handling

| Scenario | Handling |
|---|---|
| LLM produces invalid JSON | Extract JSON from markdown code blocks if present. If still unparseable, the manifest fails validation. |
| LLM selects an unregistered geometry | Follow the D12 protocol above (document as SKILL.md finding, re-run with clarification). |
| Manifest passes validation but render crashes | Document as a depthkit engine bug for SC-06 investigation. Still counts as an SC-02 failure (the manifest didn't produce a watchable video). |
| LLM requests sub-files during authoring | Allow it — providing sub-files is part of the SKILL.md system being tested. The sub-file loading guide in SKILL.md tells the LLM when to request additional files. |
| Images aren't available | SC-02 cannot be executed without thematically appropriate images. Prepare images before beginning. |
| Human reviewer disagrees on scoring | A single reviewer is recommended for consistency. If multiple reviewers are used, scores are averaged per dimension per manifest. |
| LLM wraps JSON in markdown code blocks | Extract the JSON block from between the ` ```json ` and ` ``` ` markers before validation. |

## Results Recording Template

Results are stored as `sc02-{date}.md` in the `results/` directory. Use the following template:

### Header

```markdown
# SC-02 Results — {DATE}

**Test executor:** {name or agent ID}
**Date:** {YYYY-MM-DD}
**LLM model used:** {exact model version, e.g., "Claude 3.5 Sonnet 2025-01-01"}
**Geometry availability:** {list verified geometries at time of execution}
**Camera availability:** {list verified cameras at time of execution}
**Image source:** {AI-generated / stock photos / mixed}
**Reviewer:** {name of human reviewer}
```

### Per-Manifest Results

#### Manifest 1: Deep sea creatures

| Dimension | Score (1-5) |
|---|---|
| Spatial Correctness | |
| Camera Motion Quality | |
| Scene Composition | |
| Overall Impression | |

**Geometries used:** {list}
**Cameras used:** {list}
**Validation:** Pass / Fail
**Render:** Pass / Fail
**Per-manifest pass:** Yes / No (all dimensions >= 3 AND overall >= 4)
**Notes:** {any observations}

#### Manifest 2: Space exploration

_(same table format)_

#### Manifest 3: Ancient Rome

_(same table format)_

#### Manifest 4: Cooking basics

_(same table format)_

#### Manifest 5: Jazz history

_(same table format)_

### Summary

```markdown
**Validation pass:** {count}/5
**Render pass:** {count}/5
**Visual review pass:** {count}/5

**SC-02 overall:** {PASS if all 5 validate, all 5 render, and >= 4 pass visual review; FAIL otherwise}

**SKILL.md clarity findings:** {any unregistered geometry selections or sub-file loading issues}

**Summary rationale:** {1-2 sentence overall assessment}
```
