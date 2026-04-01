"""
Context Assembly
================

Builds the context window for each code agent session.

Session types:
1. TEST GENERATOR — reads a spec's output.md and produces tests.json
2. IMPLEMENTER    — reads tests.json, picks a failing test, implements it
3. VERIFIER       — not used as a separate session anymore; verification
                     is built into the implementer's workflow

The test-driven pattern:
  For each node: generate tests → loop (implement one test → verify → mark passing) → done
"""

import json
from pathlib import Path

from dag import (
    read_spec_seed,
    read_spec_node_meta,
    read_spec_node_output,
    read_spec_index,
    read_execution_state,
    read_node_tests,
    count_node_test_progress,
    EXEC_DONE,
)


PROMPTS_DIR = Path(__file__).parent / "prompts"


def load_prompt(name: str) -> str:
    """Load a prompt template."""
    prompt_path = PROMPTS_DIR / f"{name}.md"
    if prompt_path.exists():
        return prompt_path.read_text()
    raise FileNotFoundError(f"Prompt not found: {prompt_path}")


# ──────────────────────────────────────────────────────────────
# Test Generation Context
# ──────────────────────────────────────────────────────────────

def build_test_generation_context(
    spec_dag: Path,
    impl_dir: Path,
    node_id: str,
) -> str:
    """
    Build context for a test generator session.

    The test generator reads the spec's output.md and produces a tests.json
    with granular, step-by-step test cases — the per-node equivalent of
    the autonomous-coding demo's feature_list.json.
    """
    seed = read_spec_seed(spec_dag)
    meta = read_spec_node_meta(spec_dag, node_id)
    spec = read_spec_node_output(spec_dag, node_id)
    meta_str = json.dumps(meta, indent=2) if meta else "No metadata found."

    # Dependency specs (the test generator needs to know what interfaces
    # are available from upstream)
    dep_specs = []
    for dep_id in meta.get("depends_on", []):
        dep_output = read_spec_node_output(spec_dag, dep_id)
        dep_meta = read_spec_node_meta(spec_dag, dep_id)
        if dep_output:
            dep_specs.append(
                f"### {dep_id}: {dep_meta.get('description', dep_id)}\n\n{dep_output}"
            )

    deps_str = "\n\n---\n\n".join(dep_specs) if dep_specs else "No dependencies."

    test_gen_prompt = load_prompt("test_generator_prompt")

    return f"""# SEED DOCUMENT (Architectural Reference)

{seed}

---

# TARGET SPECIFICATION: {node_id}

## Metadata
```json
{meta_str}
```

## Full Specification

{spec}

---

# DEPENDENCY SPECIFICATIONS

{deps_str}

---

# YOUR INSTRUCTIONS

{test_gen_prompt}
"""


# ──────────────────────────────────────────────────────────────
# Implementation Session Context (Test-Driven)
# ──────────────────────────────────────────────────────────────

def build_implementation_context(
    spec_dag: Path,
    impl_dir: Path,
    node_id: str,
    session_number: int = 1,
    visual_feedback: str = "",
) -> str:
    """
    Build context for a coding agent session implementing a node.

    The agent receives:
    - The spec (what to build)
    - The full test list (tests.json)
    - Current progress (which tests pass, which don't)
    - Instructions to pick the next failing test and implement it

    This is the per-node equivalent of the autonomous-coding demo's
    coding_prompt.md — each session picks up where the last left off,
    works on one (or a few) failing tests, verifies, marks passing, commits.
    """
    seed = read_spec_seed(spec_dag)

    # Target node
    meta = read_spec_node_meta(spec_dag, node_id)
    spec = read_spec_node_output(spec_dag, node_id)
    meta_str = json.dumps(meta, indent=2) if meta else "No metadata found."

    # Dependency specs
    dep_specs = []
    for dep_id in meta.get("depends_on", []):
        dep_output = read_spec_node_output(spec_dag, dep_id)
        dep_meta = read_spec_node_meta(spec_dag, dep_id)
        if dep_output:
            dep_specs.append(
                f"### {dep_id}: {dep_meta.get('description', dep_id)}\n\n{dep_output}"
            )

    deps_str = "\n\n---\n\n".join(dep_specs) if dep_specs else "No dependencies — foundational node."

    # Test list and progress
    tests = read_node_tests(impl_dir, node_id)
    passing, total = count_node_test_progress(impl_dir, node_id)
    tests_json_str = json.dumps(tests, indent=2)

    # What's already implemented across other nodes
    exec_state = read_execution_state(impl_dir)
    done_nodes = []
    for nid, node in exec_state.get("nodes", {}).items():
        if node.get("exec_status") == EXEC_DONE and nid != node_id:
            done_nodes.append(f"- {nid}: {node.get('description', nid)}")

    done_str = "\n".join(done_nodes) if done_nodes else "Nothing implemented yet."

    # Visual feedback section
    visual_section = ""
    if visual_feedback:
        visual_section = f"""

---

## VISUAL FEEDBACK (Human-Approved)

A visual reviewer watched the rendered output and provided this feedback.
This has been approved by a human — treat it as authoritative.

{visual_feedback}

**Translate these directional descriptions into parameter adjustments.**
Re-render a test clip after making changes.
"""

    impl_prompt = load_prompt("implementer_prompt")

    return f"""# SEED DOCUMENT (Architectural Reference)

{seed}

---

# TARGET SPECIFICATION: {node_id}

## Metadata
```json
{meta_str}
```

## Full Specification

{spec}

---

# DEPENDENCY SPECIFICATIONS

{deps_str}

---

# TEST LIST (tests.json)

**Progress: {passing}/{total} tests passing.**

These are the tests you must make pass. You can ONLY change the `"passes"` field
from `false` to `true` — NEVER remove tests, edit descriptions, or modify steps.

```json
{tests_json_str}
```

---

# IMPLEMENTATION STATE

## Already Implemented (other nodes)
{done_str}

## Session {session_number} for {node_id}
{visual_section}

---

# YOUR INSTRUCTIONS

{impl_prompt}
"""


# ──────────────────────────────────────────────────────────────
# Gemini Review Context (unchanged)
# ──────────────────────────────────────────────────────────────

def build_gemini_review_prompt(
    spec_dag: Path,
    node_id: str,
    reference_files: list[str] = None,
    reference_dir: Path = None,
) -> str:
    """Build the initial review prompt for Gemini.

    Two modes:
    - Test mode (no references): Uses the tuning-review-template.md which
      explains placeholder colors, proper layering context, and focuses
      on spatial mechanics only.
    - Polished mode (with references): Compares against reference videos
      for cinematic quality. Only use when reviewing renders with real images.
    """
    meta = read_spec_node_meta(spec_dag, node_id)
    description = meta.get("description", node_id)

    # Test mode: use the tuning review template for placeholder renders
    if not reference_files:
        template_path = PROMPTS_DIR / "tuning-review-template.md"
        if template_path.exists():
            return template_path.read_text().format(
                geometry_name=description.split()[1] if len(description.split()) > 1 else "unknown",
                scene_description=f"**Objective:** {node_id} — {description}",
                plane_layout="(See the test video — planes are color-coded for visibility)",
            )

    # Polished mode: compare against reference videos
    ref_section = ""
    if reference_files:
        ref_section = f"""
**Reference material:** I've uploaded {len(reference_files)} reference file(s) showing what good 2.5D parallax looks like. Compare the test render against these references for:
- Depth separation between layers
- Camera motion smoothness and easing
- Edge reveal prevention (no visible plane borders)
- Perspective foreshortening quality
- Overall cinematic feel

"""
        if reference_dir:
            guide_path = Path(reference_dir) / "VISUAL_REFERENCE.md"
            if guide_path.exists():
                guide_text = guide_path.read_text()
                ref_section += f"""**Visual Reference Guide:**

{guide_text}

"""

    return f"""Watch this newly rendered test clip from the depthkit 2.5D parallax engine.
{ref_section}
**Objective being tested:** {node_id} — {description}

**What to evaluate:**

1. **Camera movement quality** — Does the camera motion feel natural and cinematic? Is there appropriate easing (not robotic linear motion)? Does it feel like a real dolly/crane/steadicam?

2. **Depth perception** — Do the planes create a convincing sense of 3D depth? Is the parallax between layers visually distinct? Does the perspective projection look correct (walls receding to vanishing points, floor skewing)?

3. **Edge reveals** — At any point during the camera motion, do you see the edges of any plane (rectangular borders of the flat images)? This is a critical failure if so.

4. **Plane placement** — Are the planes sized correctly relative to the camera's field of view? Is there appropriate oversizing to prevent edge reveals during motion?

5. **Overall cinematic quality** — Does this look like a professional 2.5D camera projection (like After Effects multiplane), or does it look flat/amateurish?

**Format your response as a Visual Critique:**
- Timestamp every observation (e.g., "At 00:04-00:08, the left wall...")
- Use directional deltas ("push the background further back", "slow the camera's initial acceleration")
- Do NOT suggest specific coordinate values — describe the visual problem and direction of fix
- Note what works well (to prevent regression)
- Rate priority: P1 (must fix), P2 (should fix), P3 (nice to have)
"""
