# Depthkit Execution Harness

Reads the specification DAG produced by the [spec harness](../README.md) and implements each objective as working code using Claude Code SDK. Integrates a Gemini-powered visual review loop for scene geometry and camera path tuning.

## How It Fits Together

```
┌─────────────────────────────────┐
│  SPEC HARNESS (separate repo)  │
│  Architect A + B → DAG of      │
│  specs (index.json + output.md)│
└──────────────┬──────────────────┘
               │ reads
               ▼
┌─────────────────────────────────┐
│  EXECUTION HARNESS (this repo) │
│  Code agent implements each    │
│  spec as working code          │
│  Gemini reviews visual output  │
└──────────────┬──────────────────┘
               │ produces
               ▼
┌─────────────────────────────────┐
│  IMPLEMENTATION (impl/ dir)    │
│  Working depthkit engine code  │
│  (TypeScript, Three.js, etc.)  │
└─────────────────────────────────┘
```

## Quick Start

```bash
# Install dependencies
pip install -r requirements.txt

# Configure
cp .env.example .env
# Edit .env — set CLAUDE_CODE_OAUTH_TOKEN and SPEC_DAG_PATH

# Point to your spec DAG
python main.py --spec-dag ../generations/depthkit --impl-dir ./depthkit

# Watch progress
tail -f depthkit/execution-feed.md
```

## How It Works

### 1. DAG-Aware Scheduling

The harness reads `index.json` from the spec DAG and builds an execution frontier — the set of nodes whose dependencies have already been implemented. It works depth-first: one node at a time, grinding through all its tests before moving to the next.

### 2. Test Generation (Per-Node)

Before implementing a node, a **test generator agent** reads the spec's `output.md` and produces a `tests.json` — a list of granular, step-by-step test cases. This is the per-node equivalent of the autonomous-coding demo's `feature_list.json`:

```json
[
  {
    "id": 1,
    "category": "functional",
    "description": "FrameClock.advance() returns correct frame metadata",
    "steps": [
      "Step 1: Create a FrameClock with fps=30, totalFrames=900",
      "Step 2: Call advance() once",
      "Step 3: Verify it returns { frame: 1, timestamp: 0.0333, normalized: 0.00111 }"
    ],
    "passes": false
  }
]
```

Each node gets 15–80 tests depending on complexity (simple config nodes get fewer, the orchestrator or scene sequencer gets many more).

### 3. Iterative Implementation (The Overnight Pattern)

For each node, the harness runs coding sessions in a loop — each with a fresh context window. Every session:

1. Reads `tests.json` and the current progress
2. Picks the next failing test
3. Implements the code to make it pass
4. Verifies against the test steps
5. Marks `"passes": true` and commits
6. Picks the next failing test, repeats

Sessions continue (with auto-restart between them) until all tests pass or the max session limit is hit. **This is the "spin it up, go to sleep, wake up to a working implementation" pattern.**

### 4. Final Verification

Once all tests are self-reported as passing, a separate **verifier agent** re-runs a sample of tests to confirm the coding agent's self-assessment. This catches cases where the agent marked a test passing without actually verifying it.

### 5. Visual Review Loop (Gemini + HITL)

For nodes with `visual_status: "needs_tuning"` (scene geometries, camera presets):

1. The code agent renders a test clip (.mp4) during implementation
2. The harness uploads the clip to Gemini for visual analysis
3. You chat with Gemini about the render quality
4. You type `FINISH` — Gemini synthesizes feedback for Claude
5. **HITL Circuit Breaker**: You review and approve/modify/reject the feedback
6. Approved feedback goes back to the code agent for parameter adjustments
7. Loop until you sign off

This implements the Director Agent workflow from seed Section 10.

## Architecture

```
depthkit-execution/
├── main.py              # CLI entry point
├── orchestrator.py      # Main loop: test gen → iterative impl → verify → visual review
├── agent.py             # Claude SDK session runner
├── client.py            # SDK client configuration
├── context.py           # Context assembly (test gen, implementation, verification)
├── dag.py               # DAG reading + execution state + per-node test tracking
├── reviewer.py          # Gemini visual review + HITL gate
├── security.py          # Bash command allowlist
├── requirements.txt
├── .env.example
├── prompts/
│   ├── test_generator_prompt.md   # Generates tests.json from a spec
│   ├── implementer_prompt.md      # Test-driven coding agent (grinding loop)
│   └── verifier_prompt.md         # Final sample-based verification
├── reference-frames/              # Visual reference from example videos
│   ├── VISUAL_REFERENCE.md
│   ├── iceland_*.png
│   └── ae_breakdown_*.png
└── README.md
```

## Per-Node Test Structure

Each node gets its own test directory:

```
impl/
├── node-tests/
│   ├── OBJ-001/
│   │   └── tests.json        # 25 tests, generated from OBJ-001's spec
│   ├── OBJ-003/
│   │   └── tests.json        # 40 tests, generated from OBJ-003's spec
│   └── ...
├── session-logs/
│   ├── OBJ-001/
│   │   ├── test-generation.md
│   │   ├── impl-session-1.md
│   │   ├── impl-session-2.md
│   │   └── final-verification.md
│   └── ...
├── execution_state.json       # Overall progress across all nodes
├── execution-feed.md           # Real-time progress feed
├── node-progress.txt           # Per-node session notes
└── src/                        # The actual depthkit implementation
    ├── engine/
    ├── scenes/
    ├── manifest/
    └── page/
```

## Execution State

The harness maintains `execution_state.json` in the impl directory, tracking each node through its lifecycle:

| Status | Meaning |
|--------|---------|
| `pending` | Spec exists, not yet implemented |
| `implementing` | Code agent is working on it |
| `testing` | Running acceptance criteria |
| `needs_fix` | Tests failed, queued for retry |
| `visual_review` | Code works, awaiting Gemini review |
| `visual_fix` | Visual review found issues |
| `done` | Fully implemented and verified |
| `blocked` | Dependencies not yet implemented |
| `skipped` | Dead end or visual tuning skipped |

## Command Line Options

| Option | Description | Default |
|--------|-------------|---------|
| `--spec-dag` | Path to spec DAG directory | `./spec-dag` |
| `--impl-dir` | Implementation output directory | `./impl` |
| `--max-iterations` | Max implementation iterations | Unlimited |
| `--model` | Claude model | `claude-sonnet-4-5-20250929` |
| `--concurrency` | Parallel implementations | 3 |
| `--skip-visual-tuning` | Skip all visual review nodes | false |
| `--resume-node` | Resume from a specific node | — |

## Resuming

```bash
# Ctrl+C to pause at any time
# Same command to resume — picks up where it left off
python main.py --spec-dag ../generations/depthkit
```

Progress persists in `execution_state.json` and git commits.

## Requirements

- Python 3.10+
- Claude Code CLI (`npm install -g @anthropic-ai/claude-code`)
- `claude-code-sdk` Python package
- `google-generativeai` (for visual tuning — optional)
- A completed spec DAG from the spec harness
