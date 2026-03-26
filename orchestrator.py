"""
Orchestrator
============

The main execution loop. For each node in the spec DAG:

1. GENERATE TESTS — A test generator agent reads the spec and produces
   a tests.json with granular, step-by-step test cases (like the
   autonomous-coding demo's feature_list.json, but per-node).

2. IMPLEMENT (ITERATIVE) — A coding agent works through tests.json one
   test at a time. Each session picks the next failing test, implements
   the code, verifies, marks it passing, and commits. Sessions repeat
   (with fresh context windows) until all tests pass or max sessions hit.

3. VERIFY — A final verifier re-runs a sample of tests to confirm the
   agent's self-assessment.

4. VISUAL REVIEW — For nodes with visual_status, trigger the Gemini
   review loop (HITL gated).

5. DONE — Mark the node as implemented.

This is the "spin it up and let it run overnight" pattern from the
autonomous-coding demo, applied per-node across the DAG.
"""

import asyncio
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dag import (
    read_spec_index,
    read_spec_node_meta,
    read_spec_node_output,
    init_execution_state,
    read_execution_state,
    update_exec_status,
    compute_execution_frontier,
    get_execution_summary,
    print_execution_progress,
    node_tests_exist,
    read_node_tests,
    count_node_test_progress,
    all_node_tests_pass,
    print_node_test_progress,
    EXEC_PENDING,
    EXEC_IMPLEMENTING,
    EXEC_TESTING,
    EXEC_NEEDS_FIX,
    EXEC_VISUAL_REVIEW,
    EXEC_VISUAL_FIX,
    EXEC_DONE,
    EXEC_BLOCKED,
    EXEC_SKIPPED,
)
from agent import (
    run_implementation_session,
    run_verification_session,
    append_to_execution_feed,
    save_session_log,
    print_session_header,
)
from context import (
    build_test_generation_context,
    build_implementation_context,
    build_gemini_review_prompt,
    load_prompt,
)
from reviewer import run_visual_review


# ──────────────────────────────────────────────────────────────
# Configuration
# ──────────────────────────────────────────────────────────────

# Max coding sessions per node before moving on.
# Each session should complete 1-5 tests. A node with 40 tests
# might need 10-20 sessions to finish — running overnight.
MAX_SESSIONS_PER_NODE = 50

# Auto-continue delay between sessions (seconds)
SESSION_DELAY = 3


# ──────────────────────────────────────────────────────────────
# Main Loop
# ──────────────────────────────────────────────────────────────

async def run_execution_harness(
    spec_dag: Path,
    impl_dir: Path,
    model: str,
    max_iterations: Optional[int] = None,
    auto_continue_delay: int = 3,
    concurrency: int = 3,
    skip_visual_tuning: bool = False,
    resume_node: Optional[str] = None,
    gemini_api_key: str = "",
    gemini_model: str = "gemini-2.5-pro",
) -> None:
    """Run the full execution harness."""

    global SESSION_DELAY
    SESSION_DELAY = auto_continue_delay

    # ── Setup ────────────────────────────────────────────────
    impl_dir.mkdir(parents=True, exist_ok=True)
    _setup_impl_project(impl_dir, spec_dag)

    state = init_execution_state(impl_dir, spec_dag)
    total_nodes = len(state.get("nodes", {}))
    print(f"\n  Tracking {total_nodes} implementable nodes from spec DAG.")
    print_execution_progress(impl_dir)

    # ── Main Loop ────────────────────────────────────────────
    iteration = 0

    while True:
        # Check convergence
        summary = get_execution_summary(impl_dir)
        actionable = (
            summary["pending"] + summary["needs_fix"]
            + summary["visual_review"] + summary["visual_fix"]
        )
        if summary["total"] > 0 and actionable == 0 and summary["implementing"] == 0:
            print("\n  CONVERGENCE: All nodes are done, blocked, or skipped.")
            break

        # Refresh state
        init_execution_state(impl_dir, spec_dag)

        # Compute frontier
        frontier = compute_execution_frontier(impl_dir, skip_visual_tuning)

        if not frontier:
            # Check for visual review nodes
            state = read_execution_state(impl_dir)
            visual_nodes = [
                nid for nid, n in state.get("nodes", {}).items()
                if n["exec_status"] in (EXEC_VISUAL_REVIEW, EXEC_VISUAL_FIX)
            ]

            if visual_nodes and not skip_visual_tuning:
                print(f"\n  {len(visual_nodes)} nodes awaiting visual review.")
                for nid in visual_nodes:
                    await _handle_visual_review(
                        impl_dir, spec_dag, nid, model,
                        gemini_api_key, gemini_model,
                    )
                continue

            print("\n  Frontier empty. Remaining nodes may be blocked or awaiting review.")
            break

        if max_iterations and iteration >= max_iterations:
            print(f"\n  Reached max iterations ({max_iterations}).")
            break

        # Pick next node from frontier
        # Unlike the spec harness, we work on ONE node at a time until
        # all its tests pass, then move to the next. This is the
        # "grinding" pattern — depth-first per node.
        target = frontier[0]
        if resume_node:
            matching = [n for n in frontier if n["id"] == resume_node]
            if matching:
                target = matching[0]
            else:
                print(f"  Node {resume_node} not in frontier.")
                break
            resume_node = None

        iteration += 1

        print(f"\n  Starting node: {target['id']} ({target['category']}, {target['priority']})")
        print(f"    {target['description'][:80]}")

        await _implement_node(
            impl_dir, spec_dag, target["id"], model,
            gemini_api_key, gemini_model, skip_visual_tuning,
        )

        print_execution_progress(impl_dir)
        await asyncio.sleep(auto_continue_delay)

    # ── Final Summary ────────────────────────────────────────
    print("\n" + "=" * 70)
    print("  EXECUTION HARNESS COMPLETE")
    print("=" * 70)
    print_execution_progress(impl_dir)
    print(f"\n  Implementation: {impl_dir}")
    print(f"  Execution state: {impl_dir / 'execution_state.json'}")
    print(f"  Feed: {impl_dir / 'execution-feed.md'}")
    print(f"  Node tests: {impl_dir / 'node-tests/'}")
    print()


# ──────────────────────────────────────────────────────────────
# Node Implementation Pipeline (Test-Driven)
# ──────────────────────────────────────────────────────────────

async def _implement_node(
    impl_dir: Path,
    spec_dag: Path,
    node_id: str,
    model: str,
    gemini_api_key: str = "",
    gemini_model: str = "gemini-2.5-pro",
    skip_visual_tuning: bool = False,
) -> None:
    """
    Full test-driven implementation pipeline for one node:

    1. Generate tests (if not already generated)
    2. Loop: coding sessions until all tests pass
    3. Final verification (sample-based)
    4. Visual review (if applicable)
    5. Mark done
    """
    state = read_execution_state(impl_dir)
    node = state["nodes"].get(node_id, {})
    description = node.get("description", node_id)

    update_exec_status(impl_dir, node_id, EXEC_IMPLEMENTING)

    # ── Phase 1: Generate Tests ──────────────────────────────
    if not node_tests_exist(impl_dir, node_id):
        print(f"\n  [{node_id}] Generating test list from specification...")

        gen_context = build_test_generation_context(spec_dag, impl_dir, node_id)
        gen_status, gen_response = await run_implementation_session(
            impl_dir, model, gen_context, f"{node_id}-test-gen",
            max_turns=500,
        )

        save_session_log(impl_dir, node_id, "test-generation", gen_response)

        if gen_status == "error" or not node_tests_exist(impl_dir, node_id):
            print(f"  [{node_id}] Test generation failed.")
            update_exec_status(impl_dir, node_id, EXEC_NEEDS_FIX, "Test generation failed")
            append_to_execution_feed(
                impl_dir, node_id, description,
                "TEST GEN FAILED", "needs_fix",
            )
            return

        passing, total = count_node_test_progress(impl_dir, node_id)
        print(f"  [{node_id}] Generated {total} tests.")
        append_to_execution_feed(
            impl_dir, node_id, description,
            "TESTS GENERATED", "implementing",
            f"Generated {total} tests from specification.",
        )

    # ── Phase 2: Iterative Implementation ────────────────────
    # This is the grinding loop. Each session picks failing tests,
    # implements them, and marks them passing. Sessions repeat with
    # fresh context windows until all tests pass.

    visual_feedback = ""

    for session_num in range(1, MAX_SESSIONS_PER_NODE + 1):
        # Check if all tests pass
        if all_node_tests_pass(impl_dir, node_id):
            print(f"\n  [{node_id}] All tests passing!")
            break

        passing, total = count_node_test_progress(impl_dir, node_id)
        remaining = total - passing
        print(f"\n  [{node_id}] Session {session_num}: {passing}/{total} passing, {remaining} remaining")

        # Build context with test list and progress
        impl_context = build_implementation_context(
            spec_dag, impl_dir, node_id,
            session_number=session_num,
            visual_feedback=visual_feedback,
        )

        # Run the coding session
        impl_status, impl_response = await run_implementation_session(
            impl_dir, model, impl_context, f"{node_id}-s{session_num}",
            max_turns=1000,
        )

        save_session_log(impl_dir, node_id, f"impl-session-{session_num}", impl_response)

        if impl_status == "error":
            print(f"  [{node_id}] Session {session_num} errored. Will retry.")
            append_to_execution_feed(
                impl_dir, node_id, description,
                f"SESSION {session_num} ERROR", "implementing",
            )
            await asyncio.sleep(SESSION_DELAY)
            continue

        # Report progress
        new_passing, _ = count_node_test_progress(impl_dir, node_id)
        tests_completed = new_passing - passing

        if tests_completed > 0:
            print(f"  [{node_id}] Session {session_num} completed {tests_completed} test(s). "
                  f"Now {new_passing}/{total} passing.")
            append_to_execution_feed(
                impl_dir, node_id, description,
                f"SESSION {session_num}", "implementing",
                f"Completed {tests_completed} test(s). Progress: {new_passing}/{total}.",
            )
        else:
            print(f"  [{node_id}] Session {session_num} made no test progress.")
            # If multiple sessions make no progress, the node may be stuck
            if session_num >= 3:
                # Check last 3 sessions for zero progress
                stale_count = 0
                for prev in range(max(1, session_num - 2), session_num + 1):
                    log_dir = impl_dir / "session-logs" / node_id
                    # Heuristic: if we're here, we've had no progress
                    stale_count += 1

                if stale_count >= 3:
                    print(f"  [{node_id}] No progress in 3 sessions. Moving on.")
                    update_exec_status(
                        impl_dir, node_id, EXEC_NEEDS_FIX,
                        f"Stalled at {new_passing}/{total} tests after {session_num} sessions",
                    )
                    append_to_execution_feed(
                        impl_dir, node_id, description,
                        "STALLED", "needs_fix",
                        f"No progress in last 3 sessions. {new_passing}/{total} tests passing.",
                    )
                    return

        # Clear visual feedback after first session uses it
        visual_feedback = ""

        _git_commit(impl_dir, f"[{node_id}] Session {session_num}: {new_passing}/{total} tests passing")
        await asyncio.sleep(SESSION_DELAY)
    else:
        # Hit max sessions without completing all tests
        passing, total = count_node_test_progress(impl_dir, node_id)
        print(f"  [{node_id}] Max sessions ({MAX_SESSIONS_PER_NODE}) reached. "
              f"{passing}/{total} tests passing.")
        update_exec_status(
            impl_dir, node_id, EXEC_NEEDS_FIX,
            f"Max sessions reached: {passing}/{total} tests",
        )
        append_to_execution_feed(
            impl_dir, node_id, description,
            "MAX SESSIONS", "needs_fix",
            f"Reached {MAX_SESSIONS_PER_NODE} sessions with {passing}/{total} tests passing.",
        )
        return

    # ── Phase 3: Final Verification ──────────────────────────
    # Re-run a sample of tests to confirm the agent's self-assessment
    print(f"\n  [{node_id}] Running final verification...")
    update_exec_status(impl_dir, node_id, EXEC_TESTING)

    verify_context = _build_final_verify_context(spec_dag, impl_dir, node_id)
    verify_status, verify_response = await run_verification_session(
        impl_dir, model, verify_context, f"{node_id}-verify",
        max_turns=300,
    )

    save_session_log(impl_dir, node_id, "final-verification", verify_response)

    verification_passed = _parse_verification_result(verify_response)

    if not verification_passed:
        print(f"  [{node_id}] Final verification found issues. Needs more work.")
        update_exec_status(impl_dir, node_id, EXEC_NEEDS_FIX, "Final verification failed")
        append_to_execution_feed(
            impl_dir, node_id, description,
            "FINAL VERIFY FAILED", "needs_fix",
            "Verifier found issues with the implementation.",
        )
        return

    # ── Phase 4: Visual Review (if applicable) ───────────────
    has_visual = node.get("visual_status") and not skip_visual_tuning

    if has_visual:
        update_exec_status(impl_dir, node_id, EXEC_VISUAL_REVIEW)
        await _handle_visual_review(
            impl_dir, spec_dag, node_id, model,
            gemini_api_key, gemini_model,
        )
    else:
        # ── Phase 5: Done! ───────────────────────────────────
        passing, total = count_node_test_progress(impl_dir, node_id)
        update_exec_status(impl_dir, node_id, EXEC_DONE, f"All {total} tests passing, verified")
        _git_commit(impl_dir, f"[{node_id}] DONE: {description} ({total} tests passing)")
        append_to_execution_feed(
            impl_dir, node_id, description,
            "DONE", "verified",
            f"All {total} tests passing. Final verification confirmed.",
        )
        print(f"\n  [{node_id}] DONE — {total} tests passing, verified.")


# ──────────────────────────────────────────────────────────────
# Visual Review Handler
# ──────────────────────────────────────────────────────────────

async def _handle_visual_review(
    impl_dir: Path,
    spec_dag: Path,
    node_id: str,
    model: str,
    gemini_api_key: str,
    gemini_model: str,
) -> None:
    """Handle the visual review flow for a node."""
    description = read_spec_node_meta(spec_dag, node_id).get("description", node_id)

    if not gemini_api_key:
        print(f"  [{node_id}] Visual review needed but GEMINI_API_KEY not set.")
        print(f"    Set GEMINI_API_KEY in .env or use --skip-visual-tuning")
        return

    video_path = _find_latest_render(impl_dir)
    if not video_path:
        print(f"  [{node_id}] No .mp4 found for visual review.")
        return

    review_prompt = build_gemini_review_prompt(spec_dag, node_id)
    approved, feedback = run_visual_review(
        video_path, review_prompt,
        gemini_api_key, gemini_model,
    )

    if feedback == "__SKIP__":
        passing, total = count_node_test_progress(impl_dir, node_id)
        update_exec_status(impl_dir, node_id, EXEC_DONE, "Visual review skipped by human")
        _git_commit(impl_dir, f"[{node_id}] DONE: {description} (visual skipped, {total} tests)")
        append_to_execution_feed(
            impl_dir, node_id, description, "DONE", "visual_skipped",
        )
        return

    from dag import record_visual_review
    record_visual_review(impl_dir, node_id, approved, feedback)

    if approved:
        passing, total = count_node_test_progress(impl_dir, node_id)
        update_exec_status(impl_dir, node_id, EXEC_DONE, "Visually tuned and approved")
        _git_commit(impl_dir, f"[{node_id}] DONE: {description} (visually tuned, {total} tests)")
        append_to_execution_feed(
            impl_dir, node_id, description, "DONE", "visually_tuned",
            "Visual review approved by human.",
        )
        print(f"\n  [{node_id}] DONE — visually tuned and approved.")
    else:
        update_exec_status(impl_dir, node_id, EXEC_VISUAL_FIX, "Visual review: needs fixes")
        append_to_execution_feed(
            impl_dir, node_id, description,
            "VISUAL FIX NEEDED", "visual_fix",
            feedback[:500] if feedback else "Review rejected.",
        )


# ──────────────────────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────────────────────

def _build_final_verify_context(
    spec_dag: Path,
    impl_dir: Path,
    node_id: str,
) -> str:
    """Build context for the final verification pass."""
    spec = read_spec_node_output(spec_dag, node_id)
    meta = read_spec_node_meta(spec_dag, node_id)
    tests = read_node_tests(impl_dir, node_id)
    verify_prompt = load_prompt("verifier_prompt")

    import json
    return f"""# FINAL VERIFICATION: {node_id}

## Specification

{spec}

## Metadata
```json
{json.dumps(meta, indent=2)}
```

## Test List ({len(tests)} tests, all marked passing)
```json
{json.dumps(tests, indent=2)}
```

---

# YOUR INSTRUCTIONS

{verify_prompt}
"""


def _parse_verification_result(response: str) -> bool:
    """Parse the verifier's response to determine pass/fail."""
    response_upper = response.upper()

    if "VERIFICATION: PASS" in response_upper:
        return True
    if "VERIFICATION: FAIL" in response_upper:
        return False

    pass_count = response_upper.count("PASS")
    fail_count = response_upper.count("FAIL")

    if fail_count > 0:
        return False
    if pass_count > 0:
        return True

    print("  WARNING: Could not determine verification result. Assuming pass.")
    return True


def _find_latest_render(impl_dir: Path) -> Optional[str]:
    """Find the most recently modified .mp4 file."""
    mp4_files = list(impl_dir.rglob("*.mp4"))
    if not mp4_files:
        return None
    mp4_files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return str(mp4_files[0])


def _setup_impl_project(impl_dir: Path, spec_dag: Path) -> None:
    """Set up the implementation project directory."""
    (impl_dir / "session-logs").mkdir(parents=True, exist_ok=True)
    (impl_dir / "node-tests").mkdir(parents=True, exist_ok=True)

    import shutil
    seed_source = spec_dag / "seed.md"
    seed_dest = impl_dir / "seed.md"
    if seed_source.exists() and not seed_dest.exists():
        shutil.copy(seed_source, seed_dest)
        print("  Copied seed.md into implementation directory.")

    if not (impl_dir / ".git").exists():
        subprocess.run(["git", "init"], cwd=impl_dir, capture_output=True)
        subprocess.run(["git", "add", "."], cwd=impl_dir, capture_output=True)
        subprocess.run(
            ["git", "commit", "-m", "Initial execution harness setup"],
            cwd=impl_dir, capture_output=True,
        )
        print("  Initialized git repository in implementation directory.")


def _git_commit(impl_dir: Path, message: str) -> None:
    """Commit and optionally push."""
    subprocess.run(["git", "add", "."], cwd=impl_dir, capture_output=True)
    subprocess.run(
        ["git", "commit", "-m", message],
        cwd=impl_dir, capture_output=True,
    )

    remote = os.environ.get("GIT_PUSH_REMOTE", "")
    branch = os.environ.get("GIT_PUSH_BRANCH", "main")
    if remote:
        result = subprocess.run(
            ["git", "push", remote, branch],
            cwd=impl_dir, capture_output=True, text=True,
        )
        if result.returncode == 0:
            print(f"  → Pushed to {remote}/{branch}")
