# SC-02 Visual Quality Scoring Rubric

This rubric is used for human visual review of rendered videos during SC-02 (Blind Authoring Visual Validation). It defines a 5-point scale across 4 dimensions, plus pass/fail thresholds.

## Dimensions

### 1. Spatial Correctness (1-5)

Evaluates whether planes are positioned correctly in 3D space — no z-fighting, clipping, or incorrect depth ordering.

| Score | Level | Description |
|---|---|---|
| 1 | **Broken** | Planes visibly overlap incorrectly, z-fighting, planes facing wrong direction, or scene is unintelligible. |
| 2 | **Major issues** | One or more planes are clearly in the wrong position (e.g., floor floating above subject, background in front of foreground). |
| 3 | **Acceptable** | Planes are in reasonable positions. Minor spatial issues (e.g., slight depth mismatch) but the scene reads correctly. |
| 4 | **Good** | All planes are correctly positioned. Depth ordering is natural. No spatial artifacts. |
| 5 | **Excellent** | Depth relationships feel natural and immersive. Perspective foreshortening enhances the 3D illusion. |

### 2. Camera Motion Quality (1-5)

Evaluates whether camera movement is smooth, appropriately paced, and does not reveal plane edges.

| Score | Level | Description |
|---|---|---|
| 1 | **Broken** | Camera doesn't move when it should, moves erratically, or reveals plane edges. |
| 2 | **Poor** | Motion is technically functional but feels robotic, too fast, or too slow for the content. |
| 3 | **Acceptable** | Motion is smooth and doesn't reveal edges. Speed is reasonable for the content. |
| 4 | **Good** | Motion feels intentional and cinematic. Easing is appropriate. Enhances the scene. |
| 5 | **Excellent** | Camera motion feels professional — smooth, well-paced, emotionally appropriate for the content. |

### 3. Scene Composition (1-5)

Evaluates whether the scene geometry choice is appropriate for the topic and whether slots are used effectively.

| Score | Level | Description |
|---|---|---|
| 1 | **Wrong geometry** | The chosen geometry makes no sense for the topic (e.g., tunnel for a landscape panorama). |
| 2 | **Poor fit** | Geometry choice is defensible but clearly suboptimal. Key visual elements are missing or poorly placed. |
| 3 | **Acceptable** | Geometry fits the topic. Slot assignments are reasonable. The scene communicates its subject. |
| 4 | **Good** | Geometry is well-chosen. Slots are used effectively. The composition tells a clear visual story. |
| 5 | **Excellent** | Geometry perfectly suits the content. Every slot contributes meaningfully. The composition is visually compelling. |

### 4. Overall Impression (1-5)

Holistic evaluation of the rendered video's quality as a finished product.

| Score | Level | Description |
|---|---|---|
| 1 | **Unwatchable** | Would not be usable in any context. |
| 2 | **Amateur** | Recognizable as a video but clearly broken or unprofessional. |
| 3 | **Passable** | Could be used in a low-stakes context. Noticeable issues but functional. |
| 4 | **Professional** | Looks like a competent video production. Minor imperfections at most. Meets the "correct and professional" bar. |
| 5 | **Impressive** | Would compete with manually-produced parallax videos. Demonstrates clear 2.5D depth quality. |

## Pass/Fail Thresholds

### Per-Manifest Pass Threshold

A single manifest **passes** SC-02 visual review if:

- Every dimension scores **>= 3** (no broken dimensions), AND
- Overall Impression scores **>= 4** ("correct and professional")

This combination means the video "looks correct and professional" as defined by the seed's SC-02 criterion.

### SC-02 Overall Pass Threshold

SC-02 overall **passes** if:

- All 5 manifests validate and render successfully (per AC-23), AND
- **>= 4 of 5** rendered videos pass the per-manifest scoring threshold above

## Reviewer Guidelines

- **Single reviewer recommended** for scoring consistency. If multiple reviewers are used, scores should be averaged per dimension per manifest.
- **Rubric calibration:** Before the first SC-02 execution, the reviewer should score 2 sample videos (one known-good, one known-bad) using this rubric to verify the scale produces expected results.
- **Watch each video fully** before scoring. Do not score based on a single frame.
- **Score each dimension independently.** A video can have excellent camera motion (5) but poor scene composition (2).
- **When in doubt between two scores**, choose the lower score. The rubric is meant to identify quality issues, not to be generous.
