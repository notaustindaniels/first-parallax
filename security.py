"""
Security Hooks for Execution Harness
=====================================

Broader command allowlist than the spec harness because the code agent
needs to install packages, compile TypeScript, run Puppeteer, invoke
FFmpeg, and execute test suites.

Still blocks destructive system-level commands.
"""

import os
import re
import shlex


ALLOWED_COMMANDS = {
    # File inspection
    "ls", "cat", "head", "tail", "wc", "grep", "find", "stat", "file",
    # File operations
    "cp", "mkdir", "chmod", "mv", "rm", "touch", "ln",
    # Directory
    "pwd", "cd",
    # Node.js / TypeScript / rendering pipeline
    "npm", "npx", "node", "tsc", "tsx",
    # Package managers
    "pnpm", "yarn",
    # Python (for rembg, embedding scripts, test utilities)
    "python", "python3", "pip", "pip3",
    # Version control
    "git",
    # Process management
    "ps", "lsof", "sleep", "pkill", "kill",
    # Media tools (core to depthkit)
    "ffmpeg", "ffprobe",
    # Puppeteer / Chromium
    "chromium", "chromium-browser", "google-chrome",
    # Script execution
    "bash", "sh",
    # Network (fetching assets, test images)
    "curl", "wget",
    # Utilities
    "echo", "tee", "sort", "uniq", "jq", "xargs", "which", "env",
    "sed", "awk", "diff", "tar", "unzip", "gzip", "gunzip",
    "md5sum", "sha256sum", "base64", "xxd",
    # Docker (if rendering in container)
    "docker",
    # Debug
    "strace", "time",
}

COMMANDS_NEEDING_EXTRA_VALIDATION = {"pkill", "kill", "rm", "docker"}


def extract_commands(command_string: str) -> list[str]:
    """Extract command names from a shell command string."""
    commands = []
    segments = re.split(r'(?<!["\'])\s*;\s*(?!["\'])', command_string)

    for segment in segments:
        segment = segment.strip()
        if not segment:
            continue
        try:
            tokens = shlex.split(segment)
        except ValueError:
            return []

        if not tokens:
            continue

        expect_command = True
        for token in tokens:
            if token in ("|", "||", "&&", "&"):
                expect_command = True
                continue
            if token in ("if", "then", "else", "elif", "fi", "for", "while",
                         "until", "do", "done", "case", "esac", "in", "!", "{", "}"):
                continue
            if token.startswith("-"):
                continue
            if "=" in token and not token.startswith("="):
                continue
            if expect_command:
                cmd = os.path.basename(token)
                commands.append(cmd)
                expect_command = False

    return commands


def validate_rm_command(command_string: str) -> tuple[bool, str]:
    """Block rm -rf on root-like paths."""
    try:
        tokens = shlex.split(command_string)
    except ValueError:
        return False, "Could not parse rm command"

    has_recursive = any(t in ("-r", "-rf", "-fr", "--recursive") for t in tokens)
    args = [t for t in tokens[1:] if not t.startswith("-")]

    for arg in args:
        if has_recursive and arg in ("/", "/*", "~", "~/*", "..", "../", "/home", "/usr", "/etc"):
            return False, f"rm -rf on '{arg}' is not allowed"

    return True, ""


def validate_pkill_command(command_string: str) -> tuple[bool, str]:
    """Only allow killing dev-related processes."""
    allowed_targets = {
        "node", "npm", "npx", "pnpm", "vite", "next", "tsx",
        "python", "python3", "ffmpeg", "chromium", "chrome",
        "puppeteer",
    }
    try:
        tokens = shlex.split(command_string)
    except ValueError:
        return False, "Could not parse pkill command"

    args = [t for t in tokens[1:] if not t.startswith("-")]
    if not args:
        return False, "pkill requires a process name"

    target = args[-1].split()[0] if " " in args[-1] else args[-1]
    if target in allowed_targets:
        return True, ""
    return False, f"pkill only allowed for dev processes: {allowed_targets}"


def validate_docker_command(command_string: str) -> tuple[bool, str]:
    """Allow docker build/run/exec but block destructive system commands."""
    try:
        tokens = shlex.split(command_string)
    except ValueError:
        return False, "Could not parse docker command"

    if len(tokens) < 2:
        return False, "docker requires a subcommand"

    subcommand = tokens[1]
    blocked_subcommands = {"system", "swarm", "node", "service", "secret", "config"}
    if subcommand in blocked_subcommands:
        return False, f"docker {subcommand} is not allowed"

    return True, ""


async def bash_security_hook(input_data, tool_use_id=None, context=None):
    """Pre-tool-use hook that validates bash commands."""
    if input_data.get("tool_name") != "Bash":
        return {}

    command = input_data.get("tool_input", {}).get("command", "")
    if not command:
        return {}

    commands = extract_commands(command)
    if not commands:
        return {
            "decision": "block",
            "reason": f"Could not parse command: {command}",
        }

    for cmd in commands:
        if cmd not in ALLOWED_COMMANDS:
            return {
                "decision": "block",
                "reason": f"Command '{cmd}' is not in the allowed commands list",
            }

        if cmd in COMMANDS_NEEDING_EXTRA_VALIDATION:
            if cmd == "pkill" or cmd == "kill":
                allowed, reason = validate_pkill_command(command)
                if not allowed:
                    return {"decision": "block", "reason": reason}
            elif cmd == "rm":
                allowed, reason = validate_rm_command(command)
                if not allowed:
                    return {"decision": "block", "reason": reason}
            elif cmd == "docker":
                allowed, reason = validate_docker_command(command)
                if not allowed:
                    return {"decision": "block", "reason": reason}

    return {}
