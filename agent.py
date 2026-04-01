"""
Agent Session Logic
===================

Core functions for running code agent sessions.
Adapted from the spec harness's agent.py but focused on code implementation
rather than specification authoring.
"""

import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from claude_code_sdk import ClaudeSDKClient
from claude_code_sdk._errors import MessageParseError
from claude_code_sdk.types import ResultMessage, SystemMessage

from client import create_client


# ──────────────────────────────────────────────────────────────
# Safe SDK Message Receiver
# ──────────────────────────────────────────────────────────────

async def _safe_receive(client: ClaudeSDKClient):
    """Wrap client.receive_response() to handle SDK parse errors gracefully."""
    from claude_code_sdk._internal.message_parser import parse_message

    if not client._query:
        return

    async for data in client._query.receive_messages():
        try:
            msg = parse_message(data)
        except MessageParseError:
            msg_type = data.get("type", "unknown") if isinstance(data, dict) else "unknown"
            print(f"  [SDK warning: unhandled message type '{msg_type}', skipping]", flush=True)
            msg = SystemMessage(
                subtype=f"sdk_unknown_{msg_type}",
                data=data if isinstance(data, dict) else {},
            )

        yield msg
        if isinstance(msg, ResultMessage):
            return


# ──────────────────────────────────────────────────────────────
# Single Agent Session
# ──────────────────────────────────────────────────────────────

async def run_session(
    client: ClaudeSDKClient,
    message: str,
    session_label: str = "session",
) -> tuple[str, str]:
    """
    Run a single agent session. Returns (status, response_text).

    Status is one of:
    - "continue" — session completed normally
    - "error" — an error occurred
    """
    print(f"  [{session_label}] Sending prompt...\n")

    try:
        await client.query(message)

        response_text = ""
        last_activity = asyncio.get_event_loop().time()
        SESSION_TIMEOUT = 1800  # 30 minutes with no messages = stuck

        async for msg in _safe_receive(client):
            last_activity = asyncio.get_event_loop().time()
            msg_type = type(msg).__name__

            if msg_type == "AssistantMessage" and hasattr(msg, "content"):
                for block in msg.content:
                    block_type = type(block).__name__
                    if block_type == "TextBlock" and hasattr(block, "text"):
                        response_text += block.text
                        print(block.text, end="", flush=True)
                    elif block_type == "ToolUseBlock" and hasattr(block, "name"):
                        tool_line = f"\n[Tool: {block.name}]"
                        response_text += tool_line
                        print(f"\n  [Tool: {block.name}]", flush=True)
                        if hasattr(block, "input"):
                            input_str = str(block.input)
                            print(
                                f"    Input: {input_str[:200]}"
                                f"{'...' if len(input_str) > 200 else ''}",
                                flush=True,
                            )

            elif msg_type == "UserMessage" and hasattr(msg, "content"):
                for block in msg.content:
                    if type(block).__name__ == "ToolResultBlock":
                        result_content = getattr(block, "content", "")
                        is_error = getattr(block, "is_error", False)
                        result_str = str(result_content)
                        if "blocked" in result_str.lower():
                            print(f"    [BLOCKED] {result_content}", flush=True)
                        elif is_error:
                            print(f"    [Error] {result_str[:500]}", flush=True)
                        else:
                            print("    [Done]", flush=True)

            elif msg_type == "ResultMessage":
                is_error = getattr(msg, "is_error", False)
                num_turns = getattr(msg, "num_turns", 0)
                duration = getattr(msg, "duration_ms", 0)
                cost = getattr(msg, "total_cost_usd", None)
                cost_str = f" | Cost: ${cost:.4f}" if cost else ""
                print(
                    f"\n  [Result] turns={num_turns} duration={duration}ms "
                    f"error={is_error}{cost_str}",
                    flush=True,
                )

            elif msg_type == "SystemMessage":
                subtype = getattr(msg, "subtype", "unknown")
                print(f"  [System: {subtype}]", flush=True)

        print("\n" + "-" * 70 + "\n")
        return "continue", response_text

    except Exception as e:
        print(f"\n  [{session_label}] Error: {e}")
        return "error", str(e)


# ──────────────────────────────────────────────────────────────
# Implementation Session
# ──────────────────────────────────────────────────────────────

async def run_implementation_session(
    impl_dir: Path,
    model: str,
    context: str,
    node_id: str,
    max_turns: int = 1000,
) -> tuple[str, str]:
    """Run a code implementation session for one node."""
    print_session_header(f"IMPLEMENT: {node_id}")

    client = create_client(impl_dir, model, role="implementer", max_turns=max_turns)
    async with client:
        status, response = await run_session(client, context, f"impl-{node_id}")

    return status, response


async def run_verification_session(
    impl_dir: Path,
    model: str,
    context: str,
    node_id: str,
    max_turns: int = 300,
) -> tuple[str, str]:
    """Run a verification session for one node."""
    print_session_header(f"VERIFY: {node_id}")

    client = create_client(impl_dir, model, role="verifier", max_turns=max_turns)
    async with client:
        status, response = await run_session(client, context, f"verify-{node_id}")

    return status, response


# ──────────────────────────────────────────────────────────────
# Execution Feed (real-time visibility)
# ──────────────────────────────────────────────────────────────

def append_to_execution_feed(
    impl_dir: Path,
    node_id: str,
    description: str,
    action: str,
    status: str,
    notes: str = "",
) -> None:
    """Append an entry to execution-feed.md for real-time visibility."""
    feed_path = impl_dir / "execution-feed.md"
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    notes_preview = notes[:1000]
    if len(notes) > 1000:
        notes_preview += "\n\n_[Truncated]_"

    entry = f"""
---

## [{timestamp}] {node_id}: {action}

**Description:** {description}
**Status:** {status}

{notes_preview}

"""

    if not feed_path.exists():
        header = """# Depthkit Execution Harness — Feed

_Live feed of implementation progress._
```
tail -f execution-feed.md
```

"""
        feed_path.write_text(header)

    with open(feed_path, "a") as f:
        f.write(entry)


def save_session_log(
    impl_dir: Path,
    node_id: str,
    session_type: str,
    response: str,
) -> Path:
    """Save a session's full output for debugging."""
    logs_dir = impl_dir / "session-logs" / node_id
    logs_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    log_path = logs_dir / f"{timestamp}_{session_type}.md"
    log_path.write_text(f"# Session Log: {node_id} ({session_type})\n\n{response}")

    return log_path


# ──────────────────────────────────────────────────────────────
# Display
# ──────────────────────────────────────────────────────────────

def print_session_header(label: str) -> None:
    print("\n" + "=" * 70)
    print(f"  {label}")
    print("=" * 70 + "\n")
