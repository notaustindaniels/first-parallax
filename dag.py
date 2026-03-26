"""
DAG Operations for Execution
=============================

Reads the specification DAG (produced by the spec harness) and maintains
a separate execution state that tracks which specs have been implemented.

The spec DAG lives in a separate directory (read-only from our perspective).
The execution state lives alongside the implementation code.

Key difference from the spec harness's dag.py:
- Spec harness: manages spec authoring status (open → in_progress → verified)
- Execution harness: manages implementation status (pending → implementing → tested → done)
"""

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional


# ──────────────────────────────────────────────────────────────
# Execution Status Constants
# ──────────────────────────────────────────────────────────────

EXEC_PENDING = "pending"             # Spec exists, not yet implemented
EXEC_IMPLEMENTING = "implementing"   # Code agent is working on it
EXEC_TESTING = "testing"             # Implementation exists, running acceptance tests
EXEC_NEEDS_FIX = "needs_fix"         # Tests failed, needs code changes
EXEC_VISUAL_REVIEW = "visual_review" # Code works, awaiting Gemini visual review
EXEC_VISUAL_FIX = "visual_fix"       # Visual review found issues, fixing
EXEC_DONE = "done"                   # Fully implemented and verified
EXEC_BLOCKED = "blocked"             # Dependencies not yet implemented
EXEC_SKIPPED = "skipped"             # Deliberately skipped (dead end, or visual tuning skipped)


# ──────────────────────────────────────────────────────────────
# Spec DAG Reading (read-only)
# ──────────────────────────────────────────────────────────────

def read_spec_index(spec_dag: Path) -> dict:
    """Read the spec harness's index.json (read-only)."""
    index_path = spec_dag / "index.json"
    if not index_path.exists():
        return {}
    with open(index_path, "r") as f:
        return json.load(f)


def read_spec_node_meta(spec_dag: Path, node_id: str) -> dict:
    """Read a spec node's meta.json."""
    meta_path = spec_dag / "nodes" / node_id / "meta.json"
    if not meta_path.exists():
        return {}
    with open(meta_path, "r") as f:
        return json.load(f)


def read_spec_node_output(spec_dag: Path, node_id: str) -> str:
    """Read a spec node's output.md (the specification itself)."""
    output_path = spec_dag / "nodes" / node_id / "output.md"
    if not output_path.exists():
        return ""
    return output_path.read_text()


def read_spec_seed(spec_dag: Path) -> str:
    """Read the seed document from the spec DAG."""
    seed_path = spec_dag / "seed.md"
    if not seed_path.exists():
        return ""
    return seed_path.read_text()


def get_implementable_nodes(spec_dag: Path) -> dict[str, dict]:
    """
    Get all nodes from the spec DAG that are ready to implement.
    Only nodes with status 'verified' or 'approved' in the spec DAG qualify.
    Dead-ended nodes are excluded.
    """
    index = read_spec_index(spec_dag)
    nodes = index.get("nodes", {})
    dead_ends = set(index.get("dead_ends", []))

    implementable = {}
    for nid, node in nodes.items():
        if nid in dead_ends:
            continue
        spec_status = node.get("status", "open")
        if spec_status in ("verified", "approved"):
            implementable[nid] = node

    return implementable


# ──────────────────────────────────────────────────────────────
# Execution State Management
# ──────────────────────────────────────────────────────────────

def read_execution_state(impl_dir: Path) -> dict:
    """Read execution_state.json — our own tracking of implementation progress."""
    state_path = impl_dir / "execution_state.json"
    if not state_path.exists():
        return {"nodes": {}, "created_at": datetime.now(timezone.utc).isoformat()}
    with open(state_path, "r") as f:
        return json.load(f)


def write_execution_state(impl_dir: Path, state: dict) -> None:
    """Write execution_state.json atomically."""
    state["updated_at"] = datetime.now(timezone.utc).isoformat()
    state_path = impl_dir / "execution_state.json"
    tmp_path = state_path.with_suffix(".tmp")
    with open(tmp_path, "w") as f:
        json.dump(state, f, indent=2)
    tmp_path.rename(state_path)


def init_execution_state(impl_dir: Path, spec_dag: Path) -> dict:
    """
    Initialize or refresh execution state from the spec DAG.
    Adds any new implementable nodes that aren't already tracked.
    Does not overwrite existing execution statuses.
    """
    state = read_execution_state(impl_dir)
    implementable = get_implementable_nodes(spec_dag)
    spec_index = read_spec_index(spec_dag)
    dead_ends = set(spec_index.get("dead_ends", []))

    for nid, spec_node in implementable.items():
        if nid not in state["nodes"]:
            meta = read_spec_node_meta(spec_dag, nid)
            state["nodes"][nid] = {
                "exec_status": EXEC_PENDING,
                "spec_status": spec_node.get("status", "unknown"),
                "depends_on": spec_node.get("depends_on", []),
                "priority": spec_node.get("priority", "medium"),
                "category": spec_node.get("category", meta.get("category", "unknown")),
                "visual_status": spec_node.get("visual_status"),
                "description": meta.get("description", nid),
                "attempts": 0,
                "last_attempt": None,
                "test_results": [],
                "visual_reviews": [],
            }

    # Mark dead ends
    for nid in dead_ends:
        if nid in state["nodes"]:
            state["nodes"][nid]["exec_status"] = EXEC_SKIPPED

    write_execution_state(impl_dir, state)
    return state


def update_exec_status(
    impl_dir: Path,
    node_id: str,
    status: str,
    notes: str = "",
) -> None:
    """Update a node's execution status."""
    state = read_execution_state(impl_dir)
    if node_id not in state.get("nodes", {}):
        raise KeyError(f"Node {node_id} not in execution state")

    node = state["nodes"][node_id]
    node["exec_status"] = status
    if notes:
        node.setdefault("notes", []).append({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "status": status,
            "notes": notes,
        })

    write_execution_state(impl_dir, state)


def record_attempt(impl_dir: Path, node_id: str, success: bool, notes: str = "") -> None:
    """Record an implementation attempt."""
    state = read_execution_state(impl_dir)
    node = state["nodes"].get(node_id)
    if not node:
        return

    node["attempts"] = node.get("attempts", 0) + 1
    node["last_attempt"] = datetime.now(timezone.utc).isoformat()
    node.setdefault("test_results", []).append({
        "attempt": node["attempts"],
        "success": success,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "notes": notes,
    })

    write_execution_state(impl_dir, state)


def record_visual_review(impl_dir: Path, node_id: str, approved: bool, feedback: str) -> None:
    """Record a visual review result."""
    state = read_execution_state(impl_dir)
    node = state["nodes"].get(node_id)
    if not node:
        return

    node.setdefault("visual_reviews", []).append({
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "approved": approved,
        "feedback": feedback[:2000],
    })

    write_execution_state(impl_dir, state)


# ──────────────────────────────────────────────────────────────
# Execution Frontier
# ──────────────────────────────────────────────────────────────

PRIORITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3}


def compute_execution_frontier(
    impl_dir: Path,
    skip_visual_tuning: bool = False,
) -> list[dict]:
    """
    Compute which nodes are ready to implement.
    A node is ready when:
    - It has exec_status 'pending' or 'needs_fix'
    - All its depends_on nodes have exec_status 'done'
    - (If skip_visual_tuning) nodes with visual_status are skipped

    Returns sorted by priority then blocking impact.
    """
    state = read_execution_state(impl_dir)
    nodes = state.get("nodes", {})

    done_nodes = {nid for nid, n in nodes.items() if n["exec_status"] == EXEC_DONE}

    frontier = []
    for nid, node in nodes.items():
        if node["exec_status"] not in (EXEC_PENDING, EXEC_NEEDS_FIX):
            continue

        if skip_visual_tuning and node.get("visual_status"):
            continue

        deps = node.get("depends_on", [])
        if all(d in done_nodes for d in deps):
            # Count how many other nodes this one blocks
            blocking_count = sum(
                1 for other in nodes.values()
                if nid in other.get("depends_on", [])
            )

            frontier.append({
                "id": nid,
                "priority": node.get("priority", "medium"),
                "depends_on": deps,
                "blocking_count": blocking_count,
                "category": node.get("category", "unknown"),
                "description": node.get("description", nid),
                "visual_status": node.get("visual_status"),
                "attempts": node.get("attempts", 0),
            })

    frontier.sort(key=lambda x: (
        PRIORITY_ORDER.get(x["priority"], 99),
        -x["blocking_count"],
        x["attempts"],  # Prefer nodes that haven't been attempted
    ))

    return frontier


# ──────────────────────────────────────────────────────────────
# Progress Summary
# ──────────────────────────────────────────────────────────────

def get_execution_summary(impl_dir: Path) -> dict:
    """Get a summary of execution progress."""
    state = read_execution_state(impl_dir)
    nodes = state.get("nodes", {})

    summary = {
        "total": len(nodes),
        "pending": 0,
        "implementing": 0,
        "testing": 0,
        "needs_fix": 0,
        "visual_review": 0,
        "visual_fix": 0,
        "done": 0,
        "blocked": 0,
        "skipped": 0,
    }

    for node in nodes.values():
        status = node.get("exec_status", EXEC_PENDING)
        if status in summary:
            summary[status] += 1

    return summary


def print_execution_progress(impl_dir: Path) -> None:
    """Print a formatted progress summary."""
    s = get_execution_summary(impl_dir)
    total = s["total"]
    if total == 0:
        print("\n  Progress: No nodes tracked yet.")
        return

    done = s["done"]
    pct = (done / total) * 100 if total > 0 else 0

    print(f"\n  Execution Progress: {done}/{total} nodes implemented ({pct:.1f}%)")
    print(f"    Pending: {s['pending']} | Implementing: {s['implementing']} | "
          f"Testing: {s['testing']} | Needs Fix: {s['needs_fix']}")
    print(f"    Visual Review: {s['visual_review']} | Done: {s['done']} | "
          f"Blocked: {s['blocked']} | Skipped: {s['skipped']}")


# ──────────────────────────────────────────────────────────────
# Per-Node Test Lists
# ──────────────────────────────────────────────────────────────
#
# Each node gets its own tests.json — a list of granular, verifiable
# test cases generated from its specification. This is the depthkit
# equivalent of the autonomous-coding demo's feature_list.json, but
# scoped per-node rather than per-project.
#
# Format:
# [
#   {
#     "id": 1,
#     "category": "functional",
#     "description": "The Zod schema rejects a manifest missing required plane slots",
#     "steps": [
#       "Step 1: Create a tunnel manifest with floor slot omitted",
#       "Step 2: Run validation against the schema",
#       "Step 3: Verify error message names the missing 'floor' slot"
#     ],
#     "passes": false
#   },
#   ...
# ]

def get_node_tests_dir(impl_dir: Path, node_id: str) -> Path:
    """Get the test directory for a node."""
    return impl_dir / "node-tests" / node_id


def read_node_tests(impl_dir: Path, node_id: str) -> list[dict]:
    """Read a node's tests.json. Returns empty list if not yet generated."""
    tests_path = get_node_tests_dir(impl_dir, node_id) / "tests.json"
    if not tests_path.exists():
        return []
    with open(tests_path, "r") as f:
        return json.load(f)


def write_node_tests(impl_dir: Path, node_id: str, tests: list[dict]) -> None:
    """Write a node's tests.json."""
    tests_dir = get_node_tests_dir(impl_dir, node_id)
    tests_dir.mkdir(parents=True, exist_ok=True)
    tests_path = tests_dir / "tests.json"
    with open(tests_path, "w") as f:
        json.dump(tests, f, indent=2)


def node_tests_exist(impl_dir: Path, node_id: str) -> bool:
    """Check if tests have been generated for a node."""
    tests_path = get_node_tests_dir(impl_dir, node_id) / "tests.json"
    return tests_path.exists()


def count_node_test_progress(impl_dir: Path, node_id: str) -> tuple[int, int]:
    """Count passing and total tests for a node. Returns (passing, total)."""
    tests = read_node_tests(impl_dir, node_id)
    if not tests:
        return 0, 0
    total = len(tests)
    passing = sum(1 for t in tests if t.get("passes", False))
    return passing, total


def get_next_failing_test(impl_dir: Path, node_id: str) -> Optional[dict]:
    """Get the highest-priority failing test for a node. Returns None if all pass."""
    tests = read_node_tests(impl_dir, node_id)
    for test in tests:
        if not test.get("passes", False):
            return test
    return None


def mark_test_passing(impl_dir: Path, node_id: str, test_id: int) -> None:
    """Mark a specific test as passing. ONLY changes the 'passes' field."""
    tests = read_node_tests(impl_dir, node_id)
    for test in tests:
        if test.get("id") == test_id:
            test["passes"] = True
            break
    write_node_tests(impl_dir, node_id, tests)


def mark_test_failing(impl_dir: Path, node_id: str, test_id: int) -> None:
    """Mark a test as failing (for regression). ONLY changes 'passes' field."""
    tests = read_node_tests(impl_dir, node_id)
    for test in tests:
        if test.get("id") == test_id:
            test["passes"] = False
            break
    write_node_tests(impl_dir, node_id, tests)


def all_node_tests_pass(impl_dir: Path, node_id: str) -> bool:
    """Check if all tests for a node are passing."""
    passing, total = count_node_test_progress(impl_dir, node_id)
    return total > 0 and passing == total


def print_node_test_progress(impl_dir: Path, node_id: str) -> None:
    """Print test progress for a single node."""
    passing, total = count_node_test_progress(impl_dir, node_id)
    if total == 0:
        print(f"    [{node_id}] No tests generated yet.")
    else:
        pct = (passing / total) * 100
        remaining = total - passing
        print(f"    [{node_id}] Tests: {passing}/{total} passing ({pct:.0f}%) — {remaining} remaining")
