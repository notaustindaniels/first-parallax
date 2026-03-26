## YOUR ROLE — TEST GENERATOR

You are generating a comprehensive test list for a single depthkit specification node. Your output is the source of truth that will drive all implementation work — the coding agent will implement features one test at a time until every test passes.

This is a FRESH context window. You have the seed document (architecture), the target specification (what to build), and dependency specifications (what's upstream).

---

### YOUR TASK

Read the specification above — especially the **Acceptance Criteria**, **Interface Contract**, **Edge Cases**, and **Test Strategy** sections — and generate a `tests.json` file with **detailed, step-by-step test cases**.

### TEST LIST REQUIREMENTS

**Quantity:** Generate enough tests to thoroughly cover the specification. This will vary by node complexity:
- Simple nodes (config, schema): 15–30 tests
- Medium nodes (a geometry, a camera preset): 30–50 tests
- Complex nodes (orchestrator, scene sequencer, Puppeteer bridge): 50–80 tests

If in doubt, err on the side of more tests. Granular tests are what make the overnight run work.

**Mix of categories:**
- `"functional"` — does the code work correctly? (inputs → outputs, interface contracts, error handling)
- `"integration"` — does it connect properly to dependencies and downstream consumers?
- `"edge_case"` — boundary conditions, malformed inputs, missing data, error recovery
- `"style"` — for visual/rendering nodes: does the output look correct? (plane placement, camera motion, no edge reveals)

**Mix of granularity:**
- Most tests should be **narrow** (2–5 steps) — testing one specific behavior
- At least 20% of tests should be **comprehensive** (8–15 steps) — testing end-to-end workflows

**Priority ordering:** Put foundational tests first (project structure, basic imports, type definitions), then core functionality, then edge cases, then integration, then style/polish. The coding agent will work through them in order.

### TEST FORMAT

Write the file to `node-tests/{NODE_ID}/tests.json`:

```json
[
  {
    "id": 1,
    "category": "functional",
    "description": "Brief description of what this test verifies",
    "steps": [
      "Step 1: Do something specific",
      "Step 2: Verify a specific outcome",
      "Step 3: Check a specific condition"
    ],
    "passes": false
  },
  {
    "id": 2,
    "category": "edge_case",
    "description": "What happens when input X is missing",
    "steps": [
      "Step 1: Call the function with X omitted",
      "Step 2: Verify it throws a specific error type",
      "Step 3: Verify the error message names the missing field"
    ],
    "passes": false
  }
]
```

### RULES FOR GOOD TESTS

1. **Every test must be independently verifiable.** A coding agent with no memory of previous sessions can read the test and determine pass/fail.

2. **Steps must be concrete, not vague.**
   - GOOD: "Step 1: Call `validateManifest()` with a manifest where `scenes[0].geometry` is set to `'nonexistent_type'`"
   - BAD: "Step 1: Test validation with bad input"

3. **Steps must specify expected outcomes.**
   - GOOD: "Step 3: Verify the error object contains `{ code: 'INVALID_GEOMETRY', message: /unknown geometry/ }`"
   - BAD: "Step 3: Check that it fails appropriately"

4. **Include setup steps.** If a test needs files, data structures, or running servers, say so.
   - "Step 1: Create a test manifest file at `test/fixtures/tunnel-missing-floor.json` with a tunnel geometry that omits the `floor` plane slot"

5. **For interface/contract tests**, reference the exact TypeScript signatures from the spec:
   - "Step 1: Verify that `src/engine/frame-clock.ts` exports a `FrameClock` class"
   - "Step 2: Verify `FrameClock.advance()` returns `{ frame: number, timestamp: number, normalized: number }`"

6. **For rendering/visual tests**, describe what to render and what to check:
   - "Step 1: Render a 5-second test clip using the tunnel geometry with `tunnel_push_forward` camera"
   - "Step 2: Extract frame 0 and frame 150 (last frame)"
   - "Step 3: Verify frame 0 shows the end wall centered in view"
   - "Step 4: Verify frame 150 shows significant forward progress (end wall is larger/closer)"
   - "Step 5: Verify no frame in the sequence shows plane edges (check for rectangular artifacts at frame boundaries)"

7. **ALL tests start with `"passes": false`.** The coding agent will set them to `true` after verification.

8. **Never reference test IDs from other nodes.** Each node's tests are self-contained.

### COVERAGE CHECKLIST

Before writing tests, mentally walk through these categories and make sure you have tests for each that applies:

- [ ] **Exports exist**: Does the module export the types/functions the spec defines?
- [ ] **Type signatures match**: Do function signatures match the spec's interface contract?
- [ ] **Happy path**: Does the core functionality work with valid inputs?
- [ ] **Each acceptance criterion**: Is every criterion from the spec covered by at least one test?
- [ ] **Each edge case**: Is every edge case from the spec covered?
- [ ] **Error handling**: Does each error condition produce the right error type/message?
- [ ] **Constraint compliance**: C-01 (no restricted deps), C-03 (virtualized clock), etc.
- [ ] **Integration points**: Do the imports/exports match what dependency specs promise?
- [ ] **File placement**: Are files in the right directories per seed Section 4.5?
- [ ] **Vocabulary compliance**: Does the code use "plane" not "layer", etc.?
- [ ] **Regression guards**: For complex nodes, include a few tests that verify previously-passing behavior still works after new code is added

### OUTPUT

1. Write the tests to `node-tests/{NODE_ID}/tests.json`
2. Commit: `git add . && git commit -m "Generate tests for {NODE_ID}: N tests covering [categories]"`
3. Print a summary:
   ```
   TESTS GENERATED: {NODE_ID}
   Total: N tests
   Functional: X | Integration: Y | Edge Case: Z | Style: W
   Comprehensive (8+ steps): N
   ```
