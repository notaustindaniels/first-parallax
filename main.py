#!/usr/bin/env python3
"""
Depthkit Execution Harness
==========================

Reads the specification DAG produced by the spec harness and implements
each objective as working code using Claude Code SDK.

The spec harness produces *what* to build (design documents).
This harness produces *the code* (working implementation).

Usage:
    python main.py                                      # Run with defaults
    python main.py --spec-dag ../generations/depthkit    # Point to spec DAG
    python main.py --impl-dir ./depthkit                 # Where code goes
    python main.py --max-iterations 5                    # Limit iterations

Environment Variables:
    CLAUDE_CODE_OAUTH_TOKEN   Required. Your Claude Code OAuth token.
    GEMINI_API_KEY            Optional. For visual tuning review loop.
"""

import argparse
import asyncio
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

from orchestrator import run_execution_harness


DEFAULT_MODEL = "claude-sonnet-4-5-20250929"
DEFAULT_SPEC_DAG = "./spec-dag"
DEFAULT_IMPL_DIR = "./impl"
DEFAULT_AUTO_CONTINUE_DELAY = 3
DEFAULT_CONCURRENCY = 3


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Depthkit Execution Harness — DAG-driven code implementation",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python main.py --spec-dag ../generations/depthkit --impl-dir ./depthkit
  python main.py --max-iterations 5
  python main.py --resume-node OBJ-060

Watch progress:
  tail -f impl/execution-feed.md
        """,
    )

    parser.add_argument("--spec-dag", type=Path, default=None,
        help=f"Path to spec DAG directory (default: {DEFAULT_SPEC_DAG})")
    parser.add_argument("--impl-dir", type=Path, default=None,
        help=f"Path to implementation output directory (default: {DEFAULT_IMPL_DIR})")
    parser.add_argument("--max-iterations", type=int, default=None,
        help="Max implementation iterations (default: unlimited)")
    parser.add_argument("--model", type=str, default=None,
        help=f"Claude model (default: {DEFAULT_MODEL})")
    parser.add_argument("--auto-continue-delay", type=int, default=None,
        help=f"Seconds between sessions (default: {DEFAULT_AUTO_CONTINUE_DELAY})")
    parser.add_argument("--concurrency", type=int, default=None,
        help=f"Max concurrent implementations (default: {DEFAULT_CONCURRENCY})")
    parser.add_argument("--resume-node", type=str, default=None,
        help="Resume from a specific node ID")
    parser.add_argument("--reference-dir", type=Path, default=None,
        help="Directory with reference images/videos for Gemini (default: ./reference-frames)")

    return parser.parse_args()


def resolve_config(args: argparse.Namespace) -> dict:
    config = {}

    config["model"] = args.model or os.environ.get("CLAUDE_MODEL") or DEFAULT_MODEL

    spec_dag_str = (
        str(args.spec_dag) if args.spec_dag
        else os.environ.get("SPEC_DAG_PATH") or DEFAULT_SPEC_DAG
    )
    config["spec_dag"] = Path(spec_dag_str)

    impl_dir_str = (
        str(args.impl_dir) if args.impl_dir
        else os.environ.get("IMPL_DIR") or DEFAULT_IMPL_DIR
    )
    config["impl_dir"] = Path(impl_dir_str)

    max_iter_env = os.environ.get("MAX_ITERATIONS")
    config["max_iterations"] = args.max_iterations or (int(max_iter_env) if max_iter_env else None)

    delay_env = os.environ.get("AUTO_CONTINUE_DELAY")
    config["auto_continue_delay"] = (
        args.auto_continue_delay
        or (int(delay_env) if delay_env else DEFAULT_AUTO_CONTINUE_DELAY)
    )

    concurrency_env = os.environ.get("CONCURRENCY")
    config["concurrency"] = (
        args.concurrency
        or (int(concurrency_env) if concurrency_env else DEFAULT_CONCURRENCY)
    )

    config["resume_node"] = args.resume_node
    config["gemini_api_key"] = os.environ.get("GEMINI_API_KEY", "")
    config["gemini_model"] = os.environ.get("GEMINI_MODEL", "gemini-2.5-pro")

    ref_dir_str = (
        str(args.reference_dir) if args.reference_dir
        else os.environ.get("VISUAL_REFERENCE_DIR", "./reference-frames")
    )
    config["reference_dir"] = ref_dir_str

    return config


def main() -> None:
    load_dotenv()
    args = parse_args()
    config = resolve_config(args)

    if not os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"):
        print("Error: CLAUDE_CODE_OAUTH_TOKEN not set.")
        print("  export CLAUDE_CODE_OAUTH_TOKEN='your-token'")
        print("  or set it in .env")
        sys.exit(1)

    # Validate spec DAG exists
    if not config["spec_dag"].exists():
        print(f"Error: Spec DAG not found at {config['spec_dag']}")
        print(f"  Point to the spec harness output with --spec-dag")
        print(f"  Example: --spec-dag ../generations/depthkit")
        sys.exit(1)

    index_path = config["spec_dag"] / "index.json"
    if not index_path.exists():
        print(f"Error: No index.json found in {config['spec_dag']}")
        print(f"  The spec harness must complete initialization before execution can begin.")
        sys.exit(1)

    print()
    print("=" * 70)
    print("  DEPTHKIT EXECUTION HARNESS")
    print("=" * 70)
    print(f"\n  Configuration:")
    print(f"    Model:              {config['model']}")
    print(f"    Spec DAG:           {config['spec_dag']}")
    print(f"    Implementation dir: {config['impl_dir']}")
    print(f"    Max iterations:     {config['max_iterations'] or 'unlimited'}")
    print(f"    Concurrency:        {config['concurrency']} parallel implementations")
    print(f"    Visual tuning:      enabled (halts for human review)")
    print(f"    Gemini API:         {'configured' if config['gemini_api_key'] else 'not configured'}")
    print()
    print(f"  Watch progress:")
    print(f"    tail -f {config['impl_dir']}/execution-feed.md")
    print()

    try:
        asyncio.run(run_execution_harness(**config))
    except KeyboardInterrupt:
        print("\n\n  Interrupted. Resume with the same command.")
    except Exception as e:
        print(f"\n  Fatal error: {e}")
        raise


if __name__ == "__main__":
    main()
