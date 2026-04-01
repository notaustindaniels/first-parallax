"""
Gemini Visual Reviewer
=======================

Uses the Google GenAI SDK to have Gemini watch rendered .mp4 clips
and provide visual feedback for the Director Agent tuning workflow.

Flow:
1. Upload video to Gemini
2. Gemini provides initial visual critique
3. Human + Gemini chat about the render
4. Human types FINISH when satisfied
5. Gemini synthesizes discussion into Claude-readable feedback
6. Human approves/modifies/rejects the feedback (HITL gate)
7. Approved feedback returns to the orchestrator

This module implements the HITL Circuit Breaker from seed Section 10.3.
The code agent NEVER receives unfiltered Gemini output.
"""

import time
from pathlib import Path
from typing import Optional


def _discover_reference_files(reference_dir: str, max_files: int = 10) -> list[str]:
    """Scan reference directory for images and videos to give Gemini context."""
    ref_path = Path(reference_dir)
    if not ref_path.exists():
        return []

    video_exts = {".mp4", ".mov", ".webm"}
    image_exts = {".png", ".jpg", ".jpeg"}

    videos = sorted(p for p in ref_path.iterdir() if p.suffix.lower() in video_exts)
    images = sorted(p for p in ref_path.iterdir() if p.suffix.lower() in image_exts)

    # Prioritize videos (more info per file), then images
    all_refs = [str(p) for p in videos] + [str(p) for p in images]
    return all_refs[:max_files]


def _check_gemini_available(api_key: str) -> bool:
    """Check if Gemini SDK is available and configured."""
    if not api_key:
        return False
    try:
        import google.generativeai
        return True
    except ImportError:
        print("  WARNING: google-generativeai not installed.")
        print("  Install with: pip install google-generativeai")
        return False


def review_video(
    video_path: str,
    initial_prompt: str,
    api_key: str,
    model_name: str = "gemini-2.5-pro",
    reference_files: list[str] = None,
) -> Optional[object]:
    """
    Upload a video to Gemini and get an initial visual critique.

    If reference_files are provided, they're uploaded first to give
    Gemini visual context for what "good" 2.5D parallax looks like.

    Returns the Gemini chat session for follow-up discussion,
    or None if Gemini is unavailable.
    """
    if not _check_gemini_available(api_key):
        return None

    import google.generativeai as genai
    genai.configure(api_key=api_key)

    # Upload reference files first (context for Gemini)
    uploaded_refs = []
    if reference_files:
        print(f"\n  Uploading {len(reference_files)} reference file(s) for comparison...")
        for ref_path in reference_files:
            try:
                ref_file = genai.upload_file(path=ref_path)
                # Wait for video references to process
                if Path(ref_path).suffix.lower() in (".mp4", ".mov", ".webm"):
                    attempts = 0
                    while ref_file.state.name == "PROCESSING":
                        time.sleep(3)
                        ref_file = genai.get_file(ref_file.name)
                        attempts += 1
                        if attempts > 40:
                            print(f"    Skipping {Path(ref_path).name} — processing timed out")
                            ref_file = None
                            break
                if ref_file:
                    uploaded_refs.append(ref_file)
                    print(f"    Uploaded: {Path(ref_path).name}")
            except Exception as e:
                print(f"    Skipping {Path(ref_path).name}: {e}")

    # Upload the test render
    print(f"\n  Uploading {video_path} to Gemini for review...")
    video_file = genai.upload_file(path=video_path)

    # Wait for processing
    attempts = 0
    while video_file.state.name == "PROCESSING":
        time.sleep(3)
        video_file = genai.get_file(video_file.name)
        attempts += 1
        if attempts > 60:  # 3 minute timeout
            print("  ERROR: Video processing timed out.")
            return None
        if attempts % 10 == 0:
            print(f"    Still processing... ({attempts * 3}s)")

    if video_file.state.name == "FAILED":
        print(f"  ERROR: Video processing failed: {video_file.state}")
        return None

    print("  Video processed. Getting Gemini's critique...")

    model = genai.GenerativeModel(model_name=model_name)
    chat = model.start_chat()

    # References first (context), test render second (subject), prompt last
    message_parts = uploaded_refs + [video_file, initial_prompt]
    response = chat.send_message(message_parts)
    print("\n" + "=" * 60)
    print("  GEMINI'S VISUAL CRITIQUE")
    print("=" * 60)
    print(response.text)
    print("=" * 60 + "\n")

    return chat


def discuss_with_gemini(chat) -> str:
    """
    Interactive discussion between the human and Gemini about the video.

    The human can ask Gemini follow-up questions, point out specific
    issues, or request clarification. Type FINISH to end the discussion
    and have Gemini synthesize feedback for Claude.

    Returns the synthesized feedback string.
    """
    print("\n" + "-" * 60)
    print("  DISCUSSION MODE")
    print("  Chat with Gemini about the render.")
    print("  Type FINISH to generate Claude feedback.")
    print("  Type SKIP to skip visual review for this node.")
    print("-" * 60)

    while True:
        try:
            user_input = input("\n  You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n  Discussion interrupted.")
            return ""

        if user_input.upper() == "FINISH":
            break
        if user_input.upper() == "SKIP":
            return "__SKIP__"
        if not user_input:
            continue

        try:
            response = chat.send_message(user_input)
            print(f"\n  Gemini: {response.text}")
        except Exception as e:
            print(f"\n  ERROR communicating with Gemini: {e}")
            continue

    # Synthesize feedback for Claude
    print("\n  Generating Claude-targeted feedback...")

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
        return response.text
    except Exception as e:
        print(f"  ERROR generating synthesis: {e}")
        return ""


def hitl_gate(synthesized_feedback: str) -> tuple[bool, str]:
    """
    Human-in-the-Loop Circuit Breaker.

    The human reviews Gemini's synthesized feedback before it reaches
    the code agent. Options:
    a) APPROVE as-is
    b) MODIFY and approve (human edits the feedback)
    c) REJECT (discard, try another review round)

    Returns (approved: bool, final_feedback: str)
    """
    print("\n" + "=" * 60)
    print("  HITL CIRCUIT BREAKER")
    print("  Review the synthesized feedback before it reaches Claude.")
    print("=" * 60)
    print()
    print(synthesized_feedback)
    print()
    print("-" * 60)
    print("  Options:")
    print("    a) APPROVE — send this feedback to Claude as-is")
    print("    b) MODIFY  — edit the feedback, then approve")
    print("    c) REJECT  — discard and re-review the video")
    print("-" * 60)

    while True:
        try:
            choice = input("\n  Choice [a/b/c]: ").strip().lower()
        except (EOFError, KeyboardInterrupt):
            print("\n  Defaulting to reject.")
            return False, ""

        if choice == "a":
            print("  APPROVED — feedback will be sent to Claude.")
            return True, synthesized_feedback

        elif choice == "b":
            print("  Enter your modified feedback (end with a line containing only 'END'):")
            lines = []
            while True:
                try:
                    line = input()
                    if line.strip() == "END":
                        break
                    lines.append(line)
                except (EOFError, KeyboardInterrupt):
                    break

            modified = "\n".join(lines)
            if modified.strip():
                print("  APPROVED (modified) — feedback will be sent to Claude.")
                return True, modified
            else:
                print("  Empty modification. Please try again.")

        elif choice == "c":
            print("  REJECTED — feedback discarded.")
            return False, ""

        else:
            print("  Invalid choice. Enter a, b, or c.")


def run_visual_review(
    video_path: str,
    initial_prompt: str,
    api_key: str,
    gemini_model: str = "gemini-2.5-pro",
    max_rounds: int = 5,
    reference_files: list[str] = None,
) -> tuple[bool, str]:
    """
    Run the complete visual review flow for one render.

    Returns (success: bool, approved_feedback: str)

    The flow loops until:
    - Human approves feedback (success)
    - Human skips the review (__SKIP__)
    - Max review rounds exhausted
    """
    for round_num in range(1, max_rounds + 1):
        print(f"\n  Visual Review Round {round_num}/{max_rounds}")

        # Step 1: Gemini watches the video (with reference context)
        chat = review_video(
            video_path, initial_prompt, api_key, gemini_model,
            reference_files=reference_files,
        )
        if chat is None:
            print("  Gemini unavailable. Skipping visual review.")
            return False, ""

        # Step 2: Human + Gemini discuss
        synthesized = discuss_with_gemini(chat)
        if synthesized == "__SKIP__":
            print("  Visual review skipped by human.")
            return False, "__SKIP__"
        if not synthesized:
            print("  No feedback generated. Retrying...")
            continue

        # Step 3: HITL gate
        approved, final_feedback = hitl_gate(synthesized)
        if approved:
            return True, final_feedback

        print("  Feedback rejected. Starting new review round...")

    print(f"  Max visual review rounds ({max_rounds}) reached.")
    return False, ""
