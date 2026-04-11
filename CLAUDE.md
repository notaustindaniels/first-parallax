# Depthkit Execution Harness — Claude Code Instructions

## Resuming the Harness

When the user asks to resume or continue the harness:

1. **Check current state first:**
   ```bash
   python -c "
   import json; from pathlib import Path
   state = json.loads(Path('impl/execution_state.json').read_text())
   done = sum(1 for n in state['nodes'].values() if n['exec_status'] == 'done')
   total = len(state['nodes'])
   print(f'Progress: {done}/{total} ({100*done/total:.1f}%)')
   halted = [nid for nid, n in state['nodes'].items() if n['exec_status'] in ('visual_review', 'visual_fix')]
   if halted: print(f'Awaiting review: {halted}')
   "
   ```
2. **Delete HALTED file if it exists:** `rm -f impl/HALTED`
3. **Run the harness via Bash tool:** `python main.py`
4. **The harness will auto-render and halt** when it hits a tuning node. Follow the Visual Tuning Protocol below.

**IMPORTANT:** `review_cli.py` and `main.py` are both NON-INTERACTIVE. Run them directly via the Bash tool. Do NOT tell the user to run them with `!` prefix.

## Visual Tuning Node Review Protocol

**How the halt cycle works:** The harness runs autonomously through non-tuning nodes. When it reaches a node with `visual_status: "needs_tuning"`, it auto-renders 3 videos, writes a HALTED file, and exits with SystemExit(1). The background Bash command will show as "failed" — this is EXPECTED, not an error. You then review the videos WITH THE USER (never approve without their sign-off), approve via review_cli.py or direct Python, delete impl/HALTED, and resume the harness. This cycle repeats for each tuning node.

**NEVER approve a tuning node without the user explicitly saying it passes.** You are the analyst; they are the final validator.

When the harness halts on a visual tuning node (any node with `visual_status: "needs_tuning"`), follow this exact workflow. Do NOT deviate.

### Step 0: Auto-render (handled by harness)

The harness automatically renders three videos before halting:
- **Review video** (`<geometry>-review.mp4`) — normal camera view with all camera presets
- **Debug video** (`<geometry>-debug.mp4`) — third-person observer with camera frustum wireframe
- **Combined video** (`<geometry>-combined.mp4`) — review (top) + debug (bottom) stacked

These are in `impl/test/fixtures/tuning/<geometry>/`. If they don't exist, run:
```bash
python render_tuning.py <NODE_ID>
```

### Step 1: Read the geometry spec FIRST

Before looking at any video or frame, read the geometry source file:
```
impl/src/scenes/geometries/<geometry>.ts
```
Understand the slot hierarchy (which plane is outermost, sizes, Z-depths, rotations). Build a mental model of what correct output looks like. This prevents misidentifying intentional layering as edge reveals.

### Step 2: Extract frames and review independently

Extract keyframes from the review video. Claude can view images. Form your own analysis of the spatial mechanics BEFORE involving Gemini.

### Step 3: Send ALL THREE videos to Gemini

```bash
python review_cli.py start --node <NODE_ID> \
  --video impl/test/fixtures/tuning/<geo>/<geo>-review.mp4 \
  --video impl/test/fixtures/tuning/<geo>/<geo>-debug.mp4 \
  --video impl/test/fixtures/tuning/<geo>/<geo>-combined.mp4
```

NEVER send reference/polished videos for placeholder tests. The default prompt template explains the three videos to Gemini automatically.

### Step 4: Compare analyses

Compare Claude's independent analysis with Gemini's critique. Gemini frequently misidentifies:
- Intentional layering as "edge reveals" (inner planes smaller than outer = normal)
- Fog gradients as "drop shadows"
- Subtle gentle_float drift as "frozen/static"
- Placeholder transparency artifacts as spatial failures

### Step 5: Present findings to user

Show the comparison table and your verdict. The user is the final validator, not the primary analyst.

### Step 6: Approve or iterate

```bash
python review_cli.py approve          # if spatial mechanics are correct
python review_cli.py iterate          # if feedback needs to go to Claude agent
```

If no Gemini session is active (you and the user agreed without it):
```python
python -c "
from dag import update_exec_status, record_visual_review, count_node_test_progress, read_execution_state, EXEC_DONE
from agent import append_to_execution_feed
from pathlib import Path
import subprocess
impl_dir = Path('./impl')
node_id = '<NODE_ID>'
record_visual_review(impl_dir, node_id, True, '<feedback>')
state = read_execution_state(impl_dir)
desc = state['nodes'][node_id].get('description', node_id)
p, t = count_node_test_progress(impl_dir, node_id)
update_exec_status(impl_dir, node_id, EXEC_DONE, 'Visually tuned and approved')
subprocess.run(['git', 'add', '.'], cwd=impl_dir, capture_output=True, timeout=30)
subprocess.run(['git', 'commit', '-m', f'[{node_id}] DONE: {desc[:60]} (visually tuned, {t} tests)'], cwd=impl_dir, capture_output=True, timeout=30)
append_to_execution_feed(impl_dir, node_id, desc, 'DONE', 'visually_tuned', 'Visual review approved.')
"
```

## Critical Rules

- **NEVER skip visual tuning.** The `--skip-visual-tuning` flag has been removed.
- **NEVER send polished reference videos** (Iceland, AE breakdown) for placeholder geometry tests. Those are only for comparing polished outputs with real images.
- **NEVER auto-detect videos.** Always use explicit `--video` paths. The CLI validates that video paths match the node's geometry.
- **ALWAYS read the geometry spec** before evaluating visual output.
- **ALWAYS render with `--gpu hardware`** on macOS (SwiftShader doesn't support WebGL).

## Key Files

| File | Purpose |
|------|---------|
| `review_cli.py` | Non-interactive Gemini review CLI (start, chat, synthesize, approve, iterate, reject) |
| `render_tuning.py` | Auto-generates manifests and renders review + debug + combined videos |
| `prompts/tuning-review-template.md` | Default Gemini prompt for placeholder geometry tests |
| `orchestrator.py` | Execution harness — halts at tuning nodes, auto-renders before halting |
| `impl/src/camera/presets/debug_observer.ts` | Third-person orbiting camera with 270-degree sweep |
| `impl/src/page/scene-renderer.js` | Page-side Three.js — includes CameraHelper frustum visualization |

## Node-Geometry Mapping

| Node | Geometry | Default Camera |
|------|----------|---------------|
| OBJ-059 | stage | slow_push_forward |
| OBJ-060 | tunnel | tunnel_push_forward |
| OBJ-061 | canyon | slow_push_forward |
| OBJ-062 | flyover | flyover_glide |
| OBJ-063 | diorama | slow_push_forward |
| OBJ-064 | portal | slow_push_forward |
| OBJ-065 | panorama | gentle_float |
| OBJ-066 | close_up | gentle_float |
| OBJ-067 | cross-geometry validation | N/A |
| OBJ-068 | transition validation | N/A |
| OBJ-069 | edge reveal validation | N/A |
| **New OBJ-200+ nodes** | | |
| OBJ-202 | physics camera profiles | fpv_aggressive / fpv_cinematic |
| OBJ-203 | cylindrical backdrop | slow_push_forward |
| OBJ-204 | spherical sky dome | gentle_float |
| OBJ-207 | cavern (underground) | slow_push_forward |
| OBJ-208 | vertical shaft | vertical_descent |
| OBJ-209 | orbit camera | orbit |
| OBJ-210 | vertical descent/ascent | vertical_descent |
| OBJ-211 | whip pan | whip_pan |
| OBJ-214 | cross-environment transitions | N/A |
| OBJ-215 | long take / oner | composite path |
| OBJ-216 | e2e integration (3-scene narrative) | N/A |
| OBJ-217 | FPV drone presets | fpv_tunnel_chase |
| OBJ-219 | e2e integration (45s oner) | N/A |

**Note for new nodes:** When implementing new geometries/cameras, update `render_tuning.py`'s `NODE_GEOMETRY`, `GEOMETRY_CAMERAS`, and `KNOWN_SLOTS` maps with the actual slot names and camera names from the implemented code. The current values are placeholders based on the spec descriptions. Also add `debug_observer` to each new geometry's `compatible_cameras` list and rebuild before rendering.
