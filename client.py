"""
Claude SDK Client Configuration
================================

Creates Claude Agent SDK clients for the execution harness.
The code agent has a broader tool and command allowlist than the spec harness
because it needs to install packages, run builds, launch Puppeteer, etc.
"""

import json
from pathlib import Path

from claude_code_sdk import ClaudeCodeOptions, ClaudeSDKClient
from claude_code_sdk.types import HookMatcher

from security import bash_security_hook


BUILTIN_TOOLS = [
    "Read",
    "Write",
    "Edit",
    "Glob",
    "Grep",
    "Bash",
]


def create_client(
    impl_dir: Path,
    model: str,
    role: str = "implementer",
    max_turns: int = 500,
) -> ClaudeSDKClient:
    """Create a Claude Agent SDK client for code implementation."""

    system_prompts = {
        "implementer": (
            "You are an expert full-stack developer implementing the depthkit "
            "2.5D parallax video engine. You specialize in Node.js, TypeScript, "
            "Three.js, Puppeteer, and FFmpeg pipelines. You write production-quality "
            "code that matches specifications exactly. You test your work thoroughly "
            "before declaring it complete. You follow the project's conventions and "
            "vocabulary precisely.\n\n"
            "WORKING DIRECTORY: Your cwd is the project root. Put all source code "
            "in src/ (relative to cwd), all config files (package.json, tsconfig.json) "
            "in the cwd root. Do NOT create a nested project subdirectory — you are "
            "already inside the project.\n\n"
            "Key paths:\n"
            "  Source code: src/\n"
            "  Test lists: node-tests/{NODE_ID}/tests.json\n"
            "  Progress notes: node-progress.txt\n"
            "  Session logs: session-logs/"
        ),
        "verifier": (
            "You are a QA engineer verifying that an implementation matches its "
            "specification. You run the acceptance criteria tests defined in the spec, "
            "checking both correctness and edge cases. You report results precisely: "
            "which criteria pass, which fail, and why. You do not fix code — you "
            "only verify and report."
        ),
    }

    system_prompt = system_prompts.get(role, system_prompts["implementer"])

    security_settings = {
        "sandbox": {"enabled": True, "autoAllowBashIfSandboxed": True},
        "permissions": {
            "defaultMode": "acceptEdits",
            "allow": [
                "Read(./**)",
                "Write(./**)",
                "Edit(./**)",
                "Glob(./**)",
                "Grep(./**)",
                "Bash(*)",
            ],
        },
    }

    impl_dir.mkdir(parents=True, exist_ok=True)
    settings_file = impl_dir / ".claude_settings.json"
    with open(settings_file, "w") as f:
        json.dump(security_settings, f, indent=2)

    return ClaudeSDKClient(
        options=ClaudeCodeOptions(
            model=model,
            system_prompt=system_prompt,
            allowed_tools=BUILTIN_TOOLS,
            hooks={
                "PreToolUse": [
                    HookMatcher(matcher="Bash", hooks=[bash_security_hook]),
                ],
            },
            max_turns=max_turns,
            cwd=str(impl_dir.resolve()),
            settings=str(settings_file.resolve()),
        )
    )
