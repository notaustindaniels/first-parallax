#!/usr/bin/env python3
"""
Visual Review CLI
=================

Non-interactive CLI for running the Gemini visual review flow step by step.
Designed to be driven by Claude Code so both human and AI can collaborate
on what to tell Gemini.

Commands:
    start       Upload video + references to Gemini, get initial critique
    chat        Send a follow-up message to Gemini
    synthesize  Ask Gemini to produce Claude-targeted feedback
    approve     Mark node as visually approved (DONE)
    iterate     Record feedback and send to Claude for fixes (VISUAL_FIX)
    reject      Discard feedback, start fresh
    skip        Skip visual review entirely
    status      Show current session state
    critique    Re-read the initial critique

Usage:
    python review_cli.py start --node OBJ-059
    python review_cli.py chat "What about the depth between foreground and background?"
    python review_cli.py synthesize
    python review_cli.py approve
    python review_cli.py iterate
    python review_cli.py iterate --feedback "custom feedback text"
"""

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv


SESSION_FILE = Path("impl/.visual-review-session.json")


# ──────────────────────────────────────────────────────────────
# Session persistence
# ──────────────────────────────────────────────────────────────

def _load_session() -> dict:
    if not SESSION_FILE.exists():
        print("ERROR: No active review session. Run 'start' first.")
        sys.exit(1)
    return json.loads(SESSION_FILE.read_text())


def _save_session(session: dict) -> None:
    SESSION_FILE.parent.mkdir(parents=True, exist_ok=True)
    SESSION_FILE.write_text(json.dumps(session, indent=2))


def _serialize_history(chat) -> list:
    """Extract text-only history from a Gemini chat session."""
    result = []
    for content in chat.history:
        text_parts = []
        for part in content.parts:
            if hasattr(part, "text") and part.text:
                text_parts.append(part.text)
        if text_parts:
            result.append({"role": content.role, "parts": text_parts})
    return result


def _rebuild_chat(session: dict):
    """Reconstruct a Gemini chat from saved history."""
    import google.generativeai as genai

    genai.configure(api_key=os.environ["GEMINI_API_KEY"])
    model = genai.GenerativeModel(model_name=session["gemini_model"])

    history = []
    for item in session.get("chat_history", []):
        history.append({"role": item["role"], "parts": item["parts"]})

    return model.start_chat(history=history)


# ──────────────────────────────────────────────────────────────
# Validation
# ──────────────────────────────────────────────────────────────

# Map tuning node IDs to their geometry names for video path validation.
_NODE_GEOMETRY_MAP = {
    # Original geometry tuning nodes
    "OBJ-059": "stage",
    "OBJ-060": "tunnel",
    "OBJ-061": "canyon",
    "OBJ-062": "flyover",
    "OBJ-063": "diorama",
    "OBJ-064": "portal",
    "OBJ-065": "panorama",
    "OBJ-066": "close_up",
    # New OBJ-200+ tuning nodes
    "OBJ-202": "physics_camera",
    "OBJ-203": "cylindrical",
    "OBJ-204": "spherical",
    "OBJ-207": "cavern",
    "OBJ-208": "vertical_shaft",
    "OBJ-209": "orbit",
    "OBJ-210": "vertical",
    "OBJ-211": "whip_pan",
    "OBJ-214": "cross_environment",
    "OBJ-215": "long_take",
    "OBJ-217": "fpv",
}


def _validate_video_matches_node(node_id: str, video_path: str) -> None:
    """Validate that the video file corresponds to the node being reviewed.

    Prevents sending e.g. a canyon render for a diorama review.
    """
    geometry = _NODE_GEOMETRY_MAP.get(node_id)
    if not geometry:
        return  # Non-geometry nodes (OBJ-067/068/069) skip validation

    video_name = Path(video_path).stem.lower()
    video_dir = Path(video_path).parent.name.lower()

    if geometry not in video_name and geometry not in video_dir:
        print(f"ERROR: Video mismatch!")
        print(f"  Node {node_id} is for '{geometry}' geometry")
        print(f"  but video path is: {video_path}")
        print()
        print(f"  The video file or its directory should contain '{geometry}'.")
        print(f"  Render the correct test clip first:")
        print(f"    cd impl && node dist/cli.js render \\")
        print(f"      test/fixtures/tuning/{geometry}/{geometry}-review-manifest.json \\")
        print(f"      -o test/fixtures/tuning/{geometry}/{geometry}-review.mp4 \\")
        print(f"      --gpu hardware")
        sys.exit(1)


# ──────────────────────────────────────────────────────────────
# Commands
# ──────────────────────────────────────────────────────────────

def cmd_start(args):
    """Upload video to Gemini and get initial critique.

    By default, references are NOT sent (test mode for placeholder renders).
    Use --with-references only when reviewing polished renders with real images.
    Video must be specified with --video to prevent uploading the wrong file.
    """
    import google.generativeai as genai
    from context import build_gemini_review_prompt
    from reviewer import _discover_reference_files

    api_key = os.environ.get("GEMINI_API_KEY", "")
    if not api_key:
        print("ERROR: GEMINI_API_KEY not set.")
        sys.exit(1)

    gemini_model = os.environ.get("GEMINI_MODEL", "gemini-2.5-pro")
    genai.configure(api_key=api_key)

    # Require explicit video path(s) — never auto-detect
    if not args.video:
        print("ERROR: --video is required. Specify the exact .mp4(s) to review.")
        print("  This prevents accidentally reviewing the wrong render.")
        print()
        print("  Example: python review_cli.py start --node OBJ-065 \\")
        print("    --video impl/test/fixtures/tuning/panorama/panorama-review.mp4 \\")
        print("    --video impl/test/fixtures/tuning/panorama/panorama-debug.mp4 \\")
        print("    --video impl/test/fixtures/tuning/panorama/panorama-combined.mp4")
        sys.exit(1)

    video_paths = args.video
    for vp in video_paths:
        if not Path(vp).exists():
            print(f"ERROR: Video not found: {vp}")
            sys.exit(1)
        _validate_video_matches_node(args.node, vp)

    for vp in video_paths:
        print(f"  Video: {vp}")

    # References are OFF by default (test mode for placeholder renders)
    # Only sent when --with-references is explicitly passed (polished renders)
    ref_files = []
    uploaded_refs = []
    if args.with_references:
        ref_dir = args.reference_dir
        ref_files = _discover_reference_files(ref_dir) if ref_dir else []
        if ref_files:
            print(f"Reference files ({len(ref_files)}):")
            for f in ref_files:
                print(f"  {Path(f).name}")
            print(f"\nUploading {len(ref_files)} reference file(s)...")
            for ref_path in ref_files:
                try:
                    ref_file = genai.upload_file(path=ref_path)
                    if Path(ref_path).suffix.lower() in (".mp4", ".mov", ".webm"):
                        attempts = 0
                        while ref_file.state.name == "PROCESSING":
                            time.sleep(3)
                            ref_file = genai.get_file(ref_file.name)
                            attempts += 1
                            if attempts > 40:
                                print(f"  SKIP {Path(ref_path).name} (processing timeout)")
                                ref_file = None
                                break
                            if attempts % 10 == 0:
                                print(f"  Processing {Path(ref_path).name}... ({attempts * 3}s)")
                    if ref_file:
                        uploaded_refs.append(ref_file)
                        print(f"  OK {Path(ref_path).name}")
                except Exception as e:
                    print(f"  SKIP {Path(ref_path).name}: {e}")

    # Upload all video files
    uploaded_videos = []
    for vp in video_paths:
        print(f"\nUploading {Path(vp).name}...")
        vf = genai.upload_file(path=vp)
        attempts = 0
        while vf.state.name == "PROCESSING":
            time.sleep(3)
            vf = genai.get_file(vf.name)
            attempts += 1
            if attempts > 60:
                print(f"ERROR: {Path(vp).name} processing timed out.")
                sys.exit(1)
            if attempts % 10 == 0:
                print(f"  Processing... ({attempts * 3}s)")
        if vf.state.name == "FAILED":
            print(f"ERROR: {Path(vp).name} processing failed.")
            sys.exit(1)
        uploaded_videos.append(vf)
        print(f"  OK {Path(vp).name}")

    print("Sending to Gemini...")

    # Build prompt
    # Custom file overrides default; default uses tuning template (no references)
    # or polished comparison template (with references)
    if args.prompt_file:
        review_prompt = Path(args.prompt_file).read_text()
    else:
        spec_dag = Path(os.environ.get("SPEC_DAG_PATH", "./generations/depthkit"))
        review_prompt = build_gemini_review_prompt(
            spec_dag, args.node,
            reference_files=ref_files if ref_files else None,
            reference_dir=Path(args.reference_dir) if args.with_references else None,
        )

    # Send to Gemini (references first, videos second, prompt last)
    model = genai.GenerativeModel(model_name=gemini_model)
    chat = model.start_chat()
    message_parts = uploaded_refs + uploaded_videos + [review_prompt]
    response = chat.send_message(message_parts)

    # Save session
    session = {
        "node_id": args.node,
        "video_paths": video_paths,
        "gemini_model": gemini_model,
        "round": 1,
        "phase": "discussion",
        "chat_history": _serialize_history(chat),
        "initial_critique": response.text,
        "synthesized_feedback": None,
        "reference_files": ref_files,
        "started_at": datetime.now(timezone.utc).isoformat(),
    }
    _save_session(session)

    print("\n" + "=" * 70)
    print("GEMINI'S VISUAL CRITIQUE")
    print("=" * 70)
    print(response.text)
    print("=" * 70)
    print("\nSession saved. Use 'chat', 'synthesize', or 'status'.")


def cmd_chat(args):
    """Send a follow-up message to Gemini."""
    session = _load_session()
    chat = _rebuild_chat(session)

    try:
        response = chat.send_message(args.message)
    except Exception as e:
        print(f"ERROR: {e}")
        sys.exit(1)

    session["chat_history"] = _serialize_history(chat)
    _save_session(session)

    print(response.text)


def cmd_synthesize(args):
    """Ask Gemini to synthesize discussion into Claude-targeted feedback."""
    session = _load_session()
    chat = _rebuild_chat(session)

    synthesis_prompt = """Based on our discussion above, write a technically precise prompt directed
at Claude (the code agent implementing this in Three.js/Puppeteer/FFmpeg).

Rules for the feedback:
1. Use directional language: "increase Z-spacing between planes", "add more ease-out to the camera's deceleration", "scale the floor plane wider by ~20%"
2. Reference Three.js concepts the code agent understands: camera.position.z, camera.fov, mesh.scale, PlaneGeometry args, interpolation easing functions
3. Be specific about timing: "in the first 30% of the camera path" not "at the beginning"
4. Explicitly state what should NOT change (things that looked good)
5. Prioritize: list P1 fixes first, then P2, then P3

The code agent is blind — it cannot see the video. Your job is to translate
our visual observations into the spatial/mathematical language it can act on."""

    try:
        response = chat.send_message(synthesis_prompt)
    except Exception as e:
        print(f"ERROR: {e}")
        sys.exit(1)

    session["chat_history"] = _serialize_history(chat)
    session["synthesized_feedback"] = response.text
    session["phase"] = "gate"
    _save_session(session)

    print("\n" + "=" * 70)
    print("SYNTHESIZED FEEDBACK FOR CLAUDE")
    print("=" * 70)
    print(response.text)
    print("=" * 70)
    print("\nNext: 'approve' (done), 'iterate' (send to Claude), or 'reject'")


def cmd_approve(args):
    """Visual looks good — mark node as DONE."""
    session = _load_session()
    node_id = session["node_id"]
    impl_dir = Path(args.impl_dir)

    from dag import (
        record_visual_review, update_exec_status,
        count_node_test_progress, read_execution_state, EXEC_DONE,
    )
    from agent import append_to_execution_feed
    import subprocess

    feedback = session.get("synthesized_feedback") or "Visual approved — spatial mechanics verified, no P1 issues."
    record_visual_review(impl_dir, node_id, True, feedback)

    state = read_execution_state(impl_dir)
    description = state["nodes"].get(node_id, {}).get("description", node_id)
    passing, total = count_node_test_progress(impl_dir, node_id)

    update_exec_status(impl_dir, node_id, EXEC_DONE, "Visually tuned and approved")

    subprocess.run(["git", "add", "."], cwd=impl_dir, capture_output=True, timeout=30)
    subprocess.run(
        ["git", "commit", "-m", f"[{node_id}] DONE: {description[:60]} (visually tuned, {total} tests)"],
        cwd=impl_dir, capture_output=True, timeout=30,
    )

    append_to_execution_feed(
        impl_dir, node_id, description, "DONE", "visually_tuned",
        "Visual review approved.",
    )

    SESSION_FILE.unlink(missing_ok=True)
    print(f"DONE: {node_id} marked as visually tuned and approved.")


def cmd_iterate(args):
    """Record feedback and send to Claude for fixes (VISUAL_FIX)."""
    session = _load_session()
    node_id = session["node_id"]
    impl_dir = Path(args.impl_dir)

    feedback = args.feedback if args.feedback else session.get("synthesized_feedback", "")
    if not feedback:
        print("ERROR: No feedback to send. Run 'synthesize' first or pass --feedback.")
        sys.exit(1)

    from dag import (
        record_visual_review, update_exec_status,
        read_execution_state, EXEC_VISUAL_FIX,
    )
    from agent import append_to_execution_feed

    record_visual_review(impl_dir, node_id, False, feedback)

    state = read_execution_state(impl_dir)
    description = state["nodes"].get(node_id, {}).get("description", node_id)

    update_exec_status(impl_dir, node_id, EXEC_VISUAL_FIX, "Visual review: feedback sent to Claude")

    append_to_execution_feed(
        impl_dir, node_id, description,
        "VISUAL FIX", "visual_fix",
        feedback[:500],
    )

    SESSION_FILE.unlink(missing_ok=True)
    print(f"ITERATE: {node_id} set to VISUAL_FIX. Feedback recorded.")
    print(f"Resume harness to have Claude implement the fixes.")


def cmd_reject(args):
    """Discard feedback, prepare for a fresh round."""
    session = _load_session()
    node_id = session["node_id"]
    round_num = session.get("round", 1)

    SESSION_FILE.unlink(missing_ok=True)
    print(f"REJECTED: Feedback discarded for {node_id} (was round {round_num}).")
    print(f"Run 'start --node {node_id}' for a fresh review.")


def cmd_skip(args):
    """Skip visual review — mark node as DONE without tuning."""
    node_id = args.node
    if not node_id and SESSION_FILE.exists():
        node_id = _load_session().get("node_id")
    if not node_id:
        print("ERROR: Specify --node or have an active session.")
        sys.exit(1)

    impl_dir = Path(args.impl_dir)

    from dag import update_exec_status, count_node_test_progress, read_execution_state, EXEC_DONE
    from agent import append_to_execution_feed
    import subprocess

    state = read_execution_state(impl_dir)
    description = state["nodes"].get(node_id, {}).get("description", node_id)
    passing, total = count_node_test_progress(impl_dir, node_id)

    update_exec_status(impl_dir, node_id, EXEC_DONE, "Visual review skipped")

    subprocess.run(["git", "add", "."], cwd=impl_dir, capture_output=True, timeout=30)
    subprocess.run(
        ["git", "commit", "-m", f"[{node_id}] DONE: visual skipped ({total} tests)"],
        cwd=impl_dir, capture_output=True, timeout=30,
    )

    append_to_execution_feed(impl_dir, node_id, description, "DONE", "visual_skipped")

    SESSION_FILE.unlink(missing_ok=True)
    print(f"SKIPPED: {node_id} marked as DONE (visual review skipped).")


def cmd_status(args):
    """Show current review session state."""
    if not SESSION_FILE.exists():
        print("No active review session.")
        return

    session = _load_session()
    msg_count = len(session.get("chat_history", []))
    ref_count = len(session.get("reference_files", []))
    has_synthesis = bool(session.get("synthesized_feedback"))

    print(f"Node:        {session['node_id']}")
    print(f"Phase:       {session['phase']}")
    print(f"Round:       {session['round']}")
    print(f"Video:       {session['video_path']}")
    print(f"Model:       {session['gemini_model']}")
    print(f"Messages:    {msg_count}")
    print(f"References:  {ref_count}")
    print(f"Synthesis:   {'ready' if has_synthesis else 'not yet'}")
    print(f"Started:     {session.get('started_at', 'unknown')}")


def cmd_critique(args):
    """Re-print the initial critique from the current session."""
    session = _load_session()
    critique = session.get("initial_critique", "")
    if not critique:
        print("No critique available.")
        return
    print(critique)


# ──────────────────────────────────────────────────────────────
# CLI entry point
# ──────────────────────────────────────────────────────────────

def main():
    load_dotenv()

    parser = argparse.ArgumentParser(
        description="Visual Review CLI — non-interactive Gemini review for Claude Code",
    )
    parser.add_argument("--impl-dir", default="./impl", help="Implementation directory")

    sub = parser.add_subparsers(dest="command")

    p = sub.add_parser("start", help="Upload video, get critique")
    p.add_argument("--node", required=True, help="Node ID (e.g., OBJ-061)")
    p.add_argument("--video", required=True, action="append", help="Path to .mp4 file(s) to send to Gemini (can specify multiple)")
    p.add_argument("--with-references", action="store_true",
        help="Upload reference videos for comparison (only for polished renders, NOT placeholder tests)")
    p.add_argument("--reference-dir", default="./reference-frames")
    p.add_argument("--prompt-file", default=None, help="Custom prompt file (overrides default)")

    p = sub.add_parser("chat", help="Send a message to Gemini")
    p.add_argument("message", help="Your message")

    sub.add_parser("synthesize", help="Generate Claude-targeted feedback")
    sub.add_parser("critique", help="Re-read initial critique")

    p = sub.add_parser("approve", help="Mark as DONE (visual accepted)")

    p = sub.add_parser("iterate", help="Send feedback to Claude for fixes")
    p.add_argument("--feedback", default=None, help="Override feedback text")

    sub.add_parser("reject", help="Discard feedback, start fresh")

    p = sub.add_parser("skip", help="Skip visual review")
    p.add_argument("--node", default=None)

    sub.add_parser("status", help="Show session state")

    args = parser.parse_args()
    if not args.command:
        parser.print_help()
        sys.exit(1)

    cmds = {
        "start": cmd_start,
        "chat": cmd_chat,
        "synthesize": cmd_synthesize,
        "critique": cmd_critique,
        "approve": cmd_approve,
        "iterate": cmd_iterate,
        "reject": cmd_reject,
        "skip": cmd_skip,
        "status": cmd_status,
    }
    cmds[args.command](args)


if __name__ == "__main__":
    main()
