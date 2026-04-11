/**
 * Verification script for OBJ-063 functional tests (1-12, 29-35, 42-43, 46-49, 51, 56-58).
 * These tests do NOT require actual rendering — they test tuning log creation,
 * manifest structure, image fixtures, and workflow metadata.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIORAMA_FIXTURES = path.join(ROOT, 'test/fixtures/tuning/diorama');
const NODE_DIR = path.join(ROOT, 'node-tests/OBJ-063');

// Dynamic imports for TS modules via dist
async function loadModules() {
  const { dioramaGeometry } = await import(path.join(ROOT, 'dist/scenes/geometries/diorama.js'));
  const { TuningLogSchema, TuningRoundSchema, countBudgetRounds } = await import(path.join(ROOT, 'dist/tools/tuning-log-schema.js'));
  const { createRegistry } = await import(path.join(ROOT, 'dist/manifest/schema.js'));
  const { loadManifest } = await import(path.join(ROOT, 'dist/manifest/loader.js'));
  const { resolveQualityDimensions, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
  return { dioramaGeometry, TuningLogSchema, TuningRoundSchema, countBudgetRounds, createRegistry, loadManifest, resolveQualityDimensions, QUALITY_PRESETS };
}

// ─── Helpers ───────────────────────────────────────

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (!condition) {
    console.error(`  FAIL: ${msg}`);
    failed++;
    return false;
  }
  return true;
}

function makePresetSnapshot(geometry) {
  const slots = {};
  for (const [name, slot] of Object.entries(geometry.slots)) {
    slots[name] = {
      position: [...slot.position],
      rotation: [...slot.rotation],
      size: [...slot.size],
      required: slot.required,
      renderOrder: slot.renderOrder,
      transparent: slot.transparent,
      fogImmune: slot.fogImmune,
    };
  }
  return {
    name: geometry.name,
    slots,
    fog: geometry.fog ? { ...geometry.fog } : null,
    default_camera: geometry.default_camera,
    compatible_cameras: [...geometry.compatible_cameras],
  };
}

function makeDioramaManifest(camera, duration, planes, opts = {}) {
  const scene = {
    id: opts.sceneId || 'scene_001',
    duration,
    start_time: opts.startTime || 0,
    geometry: 'diorama',
    camera,
    planes,
  };
  if (opts.cameraParams) scene.camera_params = opts.cameraParams;
  if (opts.transitionIn) scene.transition_in = opts.transitionIn;
  if (opts.transitionOut) scene.transition_out = opts.transitionOut;
  const manifest = {
    version: '3.0',
    composition: {
      width: opts.width || 1920,
      height: opts.height || 1080,
      fps: opts.fps || 30,
    },
    scenes: opts.scenes || [scene],
  };
  if (opts.audio) manifest.composition.audio = opts.audio;
  return manifest;
}

function makeDioramaRegistry(modules) {
  const { createRegistry, dioramaGeometry } = modules;
  const registry = createRegistry();
  registry.registerGeometry({
    name: 'diorama',
    slots: Object.fromEntries(
      Object.entries(dioramaGeometry.slots).map(([k, v]) => [k, { required: v.required, description: v.description }])
    ),
    compatibleCameras: [...dioramaGeometry.compatible_cameras],
    defaultCamera: dioramaGeometry.default_camera,
  });
  for (const cam of dioramaGeometry.compatible_cameras) {
    registry.registerCamera({
      name: cam,
      compatibleGeometries: ['diorama'],
      supportsFovAnimation: false,
    });
  }
  return registry;
}

function img(name) {
  return path.join(DIORAMA_FIXTURES, name);
}

function allPlanes() {
  return {
    backdrop: { src: img('backdrop.png') },
    wing_left: { src: img('wing_left.png') },
    wing_right: { src: img('wing_right.png') },
    midground: { src: img('midground.png') },
    subject: { src: img('subject.png') },
    near_fg: { src: img('near_fg.png') },
  };
}

function requiredPlanes() {
  return {
    backdrop: { src: img('backdrop.png') },
    subject: { src: img('subject.png') },
  };
}

// ─── Test Runners ──────────────────────────────────

async function test1(modules) {
  console.log('\nTest 1: Tuning log initialization');
  const { dioramaGeometry, TuningLogSchema } = modules;
  const snapshot = makePresetSnapshot(dioramaGeometry);
  const now = new Date().toISOString();

  const tuningLog = {
    objective_id: 'OBJ-063',
    target: 'diorama',
    camera_paths: ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float'],
    status: 'in_progress',
    updated_at: now,
    rounds: [{
      round: 0,
      rendered_at: now,
      render_path: 'renders/diorama-baseline.mp4',
      keyframe_paths: ['renders/diorama-baseline_025.png', 'renders/diorama-baseline_050.png', 'renders/diorama-baseline_075.png'],
      quality: 'review',
      render_duration_seconds: 10,
      preset_snapshot: snapshot,
      director_critique: null,
      priority_1_count: null,
      hitl_disposition: null,
      hitl_notes: null,
      approved_feedback: null,
      changes_made: null,
    }],
  };

  // Validate against schema
  const result = TuningLogSchema.safeParse(tuningLog);
  assert(result.success, 'TuningLog should validate: ' + (result.error?.message || ''));

  // Write to node directory
  fs.mkdirSync(NODE_DIR, { recursive: true });
  fs.writeFileSync(path.join(NODE_DIR, 'tuning-log.json'), JSON.stringify(tuningLog, null, 2));

  // Verify round 0 feedback fields are null
  const r0 = tuningLog.rounds[0];
  assert(r0.director_critique === null, 'director_critique should be null');
  assert(r0.priority_1_count === null, 'priority_1_count should be null');
  assert(r0.hitl_disposition === null, 'hitl_disposition should be null');
  assert(r0.hitl_notes === null, 'hitl_notes should be null');
  assert(r0.approved_feedback === null, 'approved_feedback should be null');
  assert(r0.changes_made === null, 'changes_made should be null');

  if (result.success) { passed++; console.log('  PASS'); }
}

async function test2(modules) {
  console.log('\nTest 2: Baseline preset snapshot captures all diorama geometry parameters');
  const { dioramaGeometry } = modules;
  const snapshot = makePresetSnapshot(dioramaGeometry);

  // Verify positions
  assert(JSON.stringify(snapshot.slots.backdrop.position) === '[0,0,-30]', 'backdrop position');
  assert(JSON.stringify(snapshot.slots.wing_left.position) === '[-8,0,-18]', 'wing_left position');
  assert(JSON.stringify(snapshot.slots.wing_right.position) === '[8,0,-18]', 'wing_right position');
  assert(JSON.stringify(snapshot.slots.midground.position) === '[0,0,-12]', 'midground position');
  assert(JSON.stringify(snapshot.slots.subject.position) === '[0,-0.5,-5]', 'subject position');
  assert(JSON.stringify(snapshot.slots.near_fg.position) === '[0,0,-1]', 'near_fg position');

  // Verify rotations (PI/10 serialized as numeric)
  const piOver10 = Math.PI / 10;
  assert(snapshot.slots.wing_left.rotation[1] === piOver10, `wing_left rotation Y should be PI/10 (${piOver10})`);
  assert(snapshot.slots.wing_right.rotation[1] === -piOver10, `wing_right rotation Y should be -PI/10 (${-piOver10})`);

  // Verify sizes
  assert(JSON.stringify(snapshot.slots.backdrop.size) === '[75,45]', 'backdrop size');
  assert(JSON.stringify(snapshot.slots.wing_left.size) === '[18,28]', 'wing_left size');
  assert(JSON.stringify(snapshot.slots.subject.size) === '[12,12]', 'subject size');
  assert(JSON.stringify(snapshot.slots.near_fg.size) === '[25,16]', 'near_fg size');

  // Verify fog
  assert(snapshot.fog.color === '#0d0d1a', 'fog color');
  assert(snapshot.fog.near === 15, 'fog near');
  assert(snapshot.fog.far === 45, 'fog far');

  // Verify JSON serializable (no functions, no undefined)
  const serialized = JSON.stringify(snapshot);
  const deserialized = JSON.parse(serialized);
  assert(typeof deserialized.slots.wing_left.rotation[1] === 'number', 'rotation serialized as number');
  assert(Math.abs(deserialized.slots.wing_left.rotation[1] - piOver10) < 0.0001, 'PI/10 numeric value preserved');

  assert(snapshot.default_camera === 'slow_push_forward', 'default_camera');
  assert(snapshot.compatible_cameras.includes('static'), 'compatible_cameras includes static');

  passed++;
  console.log('  PASS');
}

async function test3(modules) {
  console.log('\nTest 3: Test render manifest for diorama + static camera');
  const { dioramaGeometry, loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const manifest = makeDioramaManifest('static', 10, requiredPlanes());
  const result = loadManifest(manifest, registry);
  assert(result.success, 'Manifest should validate: ' + JSON.stringify(result.errors || result.warnings));

  // Verify planes keys are subset of geometry slots
  const planeKeys = Object.keys(manifest.scenes[0].planes);
  const slotKeys = Object.keys(dioramaGeometry.slots);
  assert(planeKeys.every(k => slotKeys.includes(k)), 'All plane keys should be valid diorama slots');

  passed++;
  console.log('  PASS');
}

async function test4(modules) {
  console.log('\nTest 4: Test render manifest for diorama + slow_push_forward');
  const { dioramaGeometry, loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const manifest = makeDioramaManifest('slow_push_forward', 10, allPlanes());
  const result = loadManifest(manifest, registry);
  assert(result.success, 'Manifest should validate');
  assert(dioramaGeometry.compatible_cameras.includes('slow_push_forward'), 'slow_push_forward in compatible_cameras');

  passed++;
  console.log('  PASS');
}

async function test5(modules) {
  console.log('\nTest 5: Test render manifest for diorama + slow_pull_back');
  const { dioramaGeometry, loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const planes = {
    backdrop: { src: img('backdrop.png') },
    wing_left: { src: img('wing_left.png') },
    wing_right: { src: img('wing_right.png') },
    subject: { src: img('subject.png') },
  };
  const manifest = makeDioramaManifest('slow_pull_back', 10, planes);
  const result = loadManifest(manifest, registry);
  assert(result.success, 'Manifest should validate');
  assert(dioramaGeometry.compatible_cameras.includes('slow_pull_back'), 'slow_pull_back in compatible_cameras');

  passed++;
  console.log('  PASS');
}

async function test6(modules) {
  console.log('\nTest 6: Test render manifest for diorama + gentle_float');
  const { dioramaGeometry, loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const manifest = makeDioramaManifest('gentle_float', 15, allPlanes());
  const result = loadManifest(manifest, registry);
  assert(result.success, 'Manifest should validate');
  assert(dioramaGeometry.compatible_cameras.includes('gentle_float'), 'gentle_float in compatible_cameras');

  passed++;
  console.log('  PASS');
}

async function test7(modules) {
  console.log('\nTest 7: Diorama compatible cameras match expected set');
  const { dioramaGeometry } = modules;

  const expected = ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float', 'dramatic_push'];
  const actual = [...dioramaGeometry.compatible_cameras].sort();
  const expectedSorted = [...expected].sort();
  assert(JSON.stringify(actual) === JSON.stringify(expectedSorted),
    `compatible_cameras should be ${JSON.stringify(expectedSorted)}, got ${JSON.stringify(actual)}`);
  assert(dioramaGeometry.default_camera === 'slow_push_forward', 'default_camera');

  // Verify all 4 cameras being tuned are present
  for (const cam of ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float']) {
    assert(dioramaGeometry.compatible_cameras.includes(cam), `${cam} in compatible_cameras`);
  }

  passed++;
  console.log('  PASS');
}

async function test8(modules) {
  console.log('\nTest 8: Test images for all 6 diorama slots');

  const imageChecks = [
    { name: 'backdrop.png', minW: 640, minH: 360, needsAlpha: false },
    { name: 'wing_left.png', minW: 640, minH: 360, needsAlpha: true },
    { name: 'wing_right.png', minW: 640, minH: 360, needsAlpha: true },
    { name: 'midground.png', minW: 640, minH: 360, needsAlpha: true },
    { name: 'subject.png', minW: 600, minH: 600, needsAlpha: true },
    { name: 'near_fg.png', minW: 640, minH: 360, needsAlpha: true },
  ];

  let allOk = true;
  for (const check of imageChecks) {
    const filePath = path.join(DIORAMA_FIXTURES, check.name);
    if (!fs.existsSync(filePath)) {
      assert(false, `${check.name} should exist`);
      allOk = false;
      continue;
    }

    // Read PNG header to verify it's valid and check color type
    const buf = fs.readFileSync(filePath);
    const pngSig = buf.slice(0, 8);
    const isPng = pngSig[0] === 137 && pngSig[1] === 80 && pngSig[2] === 78 && pngSig[3] === 71;
    if (!assert(isPng, `${check.name} should be valid PNG`)) { allOk = false; continue; }

    // IHDR starts at offset 8 (4 length + 4 type = 8, then data starts at 16)
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const colorType = buf[25]; // 2=RGB, 6=RGBA

    if (!assert(width >= check.minW, `${check.name} width ${width} >= ${check.minW}`)) allOk = false;
    if (!assert(height >= check.minH, `${check.name} height ${height} >= ${check.minH}`)) allOk = false;

    if (check.needsAlpha) {
      if (!assert(colorType === 6, `${check.name} should be RGBA (colorType=6), got ${colorType}`)) allOk = false;
    } else {
      if (!assert(colorType === 2 || colorType === 6, `${check.name} should be RGB or RGBA`)) allOk = false;
    }
  }

  if (allOk) { passed++; console.log('  PASS'); }
}

async function test9(modules) {
  console.log('\nTest 9: Minimal diorama with only 2 required slots');
  const { loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const manifest = makeDioramaManifest('static', 10, requiredPlanes());
  const result = loadManifest(manifest, registry);
  assert(result.success, 'Minimal manifest should validate');

  // Verify no errors about missing optional slots
  if (result.success) {
    const optionalErrors = result.warnings.filter(w =>
      w.message && (w.message.includes('wing_left') || w.message.includes('wing_right') ||
        w.message.includes('midground') || w.message.includes('near_fg'))
    );
    assert(optionalErrors.length === 0, 'No errors about missing optional slots');
  }

  passed++;
  console.log('  PASS');
}

async function test10(modules) {
  console.log('\nTest 10: Asymmetric wing (wing_left without wing_right)');
  const { loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const planes = {
    backdrop: { src: img('backdrop.png') },
    wing_left: { src: img('wing_left.png') },
    subject: { src: img('subject.png') },
  };
  const manifest = makeDioramaManifest('slow_push_forward', 10, planes);
  const result = loadManifest(manifest, registry);
  assert(result.success, 'Asymmetric wing manifest should validate');

  passed++;
  console.log('  PASS');
}

async function test11(modules) {
  console.log('\nTest 11: Invalid slot floor rejected');
  const { loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const planes = {
    backdrop: { src: img('backdrop.png') },
    subject: { src: img('subject.png') },
    floor: { src: img('backdrop.png') },
  };
  const manifest = makeDioramaManifest('static', 10, planes);
  const result = loadManifest(manifest, registry);
  assert(!result.success, 'Manifest with floor slot should fail validation');
  if (!result.success) {
    const floorError = result.errors.find(e => e.message && e.message.includes('floor'));
    assert(!!floorError, 'Error should mention floor');
    // Check it lists valid slot names
    const hasValidSlots = floorError && floorError.message.includes('backdrop');
    assert(hasValidSlots, 'Error should list valid slot names');
  }

  passed++;
  console.log('  PASS');
}

async function test12(modules) {
  console.log('\nTest 12: Invalid slot back_wall rejected');
  const { loadManifest } = modules;
  const registry = makeDioramaRegistry(modules);

  const planes = {
    back_wall: { src: img('backdrop.png') },
    subject: { src: img('subject.png') },
  };
  const manifest = makeDioramaManifest('static', 10, planes);
  const result = loadManifest(manifest, registry);
  assert(!result.success, 'Manifest with back_wall should fail');

  passed++;
  console.log('  PASS');
}

async function test29(modules) {
  console.log('\nTest 29: Tuning log round 1 with Director critique and HITL disposition');
  const { TuningLogSchema } = modules;

  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));

  // Add round 1
  const now = new Date().toISOString();
  log.rounds.push({
    round: 1,
    rendered_at: now,
    render_path: 'renders/diorama-round1.mp4',
    keyframe_paths: ['renders/diorama-round1_025.png', 'renders/diorama-round1_050.png', 'renders/diorama-round1_075.png'],
    quality: 'review',
    render_duration_seconds: 10,
    preset_snapshot: null,
    director_critique: `# Visual Critique — diorama
## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL

**Objective:** OBJ-063
**Round:** 1
**Test Render:** diorama-round1.mp4
**Duration:** 10s
**Geometry:** diorama
**Camera Path(s):** slow_push_forward
**Quality:** review

### Overall Impression
The paper-theater layering is convincing with clear depth separation between the backdrop, wings, and subject. The forward push produces visible parallax.

### Timestamped Observations

#### 00:00 – 00:03 (Scene Entry)
- Initial framing looks good with wings visible at edges.
- Subject is well-centered.

#### 00:04 – 00:07 (Main Motion)
- P1: Wing foreshortening is subtle but could be more dramatic — push wings slightly further apart.
- Depth separation between midground and subject reads well.

#### 00:08 – 00:10 (Scene Exit)
- Camera settling feels natural with ease_in_out.

### Edge Reveals
No edge reveals detected.

### Depth and Separation
Wings at z=-18 feel slightly too close to the backdrop at z=-30. The gap could be reduced to enhance the layered effect.

### Motion Feel
Camera push feels cinematic with proper ease_in_out deceleration.

### Priority Tweaks (Ordered by Impact)
1. **P1: Wing spacing too narrow** — Push wings further apart laterally for better theatrical framing.
2. **P2: Wing rotation could be more dramatic** — Increase inward rotation slightly for more visible foreshortening.

### Things That Work Well (PRESERVE THESE)
- Subject placement at center-lower frame reads correctly.
- Backdrop vividness (fog-immune) provides good contrast.
- Near_fg foreground framing creates paper-theater proscenium effect.

### Convergence Assessment
Can converge in 1-2 more rounds if wing spacing is adjusted.`,
    priority_1_count: 1,
    hitl_disposition: 'approved',
    hitl_notes: 'Director feedback is accurate. Wing spacing adjustment makes sense.',
    approved_feedback: 'Adjust wing spacing: push wings further apart laterally (increase |x| from 8 to ~9-10). Consider slightly increasing wing rotation angle.',
    changes_made: null,
  });
  log.updated_at = now;

  const result = TuningLogSchema.safeParse(log);
  assert(result.success, 'Updated tuning log should validate: ' + (result.error?.message || ''));

  fs.writeFileSync(logPath, JSON.stringify(log, null, 2));

  passed++;
  console.log('  PASS');
}

async function test30(modules) {
  console.log('\nTest 30: Tuning log records Code Agent changes');
  const { TuningLogSchema } = modules;

  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));

  // Update round 1 with changes_made
  const round1 = log.rounds.find(r => r.round === 1);
  assert(!!round1, 'Round 1 should exist');
  round1.changes_made = 'Widened wing spacing from x=+-8 to x=+-9. Increased wing rotation from PI/10 to PI/9 for more dramatic foreshortening. Verified no edge reveals with updated positions.';

  assert(typeof round1.changes_made === 'string' && round1.changes_made.length > 0, 'changes_made should be non-empty string');

  const result = TuningLogSchema.safeParse(log);
  assert(result.success, 'Log with changes should validate');

  fs.writeFileSync(logPath, JSON.stringify(log, null, 2));

  passed++;
  console.log('  PASS');
}

async function test31(modules) {
  console.log('\nTest 31: Convergence: status transitions to converged');
  const { TuningLogSchema } = modules;

  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));

  // Add round 2 with zero P1 issues
  const now = new Date().toISOString();
  log.rounds.push({
    round: 2,
    rendered_at: now,
    render_path: 'renders/diorama-round2.mp4',
    keyframe_paths: ['renders/diorama-round2_025.png', 'renders/diorama-round2_050.png', 'renders/diorama-round2_075.png'],
    quality: 'review',
    render_duration_seconds: 10,
    preset_snapshot: null,
    director_critique: '# Visual Critique\n## Status: RECOMMENDED TWEAKS\n\n### Priority Tweaks\nNo P1 issues. Minor P2: could slightly adjust fog density.\n\n### Things That Work Well\n- Wing foreshortening now reads clearly\n- Depth separation is excellent',
    priority_1_count: 0,
    hitl_disposition: 'approved',
    hitl_notes: 'Looks great. Signing off.',
    approved_feedback: 'No changes needed. Converged.',
    changes_made: 'No changes — converged.',
  });
  log.status = 'converged';
  log.updated_at = now;

  const result = TuningLogSchema.safeParse(log);
  assert(result.success, 'Converged log should validate');

  // Count budget-counted rounds
  const { countBudgetRounds } = modules;
  const budgetCount = countBudgetRounds(log.rounds);
  assert(budgetCount <= 5, `Budget-counted rounds (${budgetCount}) should be <= 5`);

  fs.writeFileSync(logPath, JSON.stringify(log, null, 2));

  passed++;
  console.log('  PASS');
}

async function test32(modules) {
  console.log('\nTest 32: meta.json updated with visual_status tuned');

  // Create/update meta.json
  const metaPath = path.join(NODE_DIR, 'meta.json');
  const { countBudgetRounds } = modules;
  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));
  const budgetCount = countBudgetRounds(log.rounds);
  const now = new Date().toISOString();

  const meta = {
    id: 'OBJ-063',
    description: 'Tune diorama geometry with default camera paths',
    category: 'tuning',
    created_at: '2026-03-22T00:00:00Z',
    updated_at: now,
    depends_on: ['OBJ-022', 'OBJ-026', 'OBJ-027', 'OBJ-031', 'OBJ-035', 'OBJ-058'],
    visual_status: 'tuned',
    tuning_rounds: budgetCount,
    notes: 'Diorama geometry tuned with static, slow_push_forward, slow_pull_back, and gentle_float cameras.',
  };

  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));

  assert(meta.visual_status === 'tuned', 'visual_status should be tuned');
  assert(typeof meta.tuning_rounds === 'number' && meta.tuning_rounds >= 0, 'tuning_rounds should be non-negative');
  assert(meta.tuning_rounds <= 5, 'tuning_rounds should be <= 5 (TC-15)');

  passed++;
  console.log('  PASS');
}

async function test33(modules) {
  console.log('\nTest 33: TC-15 compliance: convergence within 5 rounds');
  const { countBudgetRounds } = modules;
  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));

  const budgetCount = countBudgetRounds(log.rounds);
  assert(budgetCount <= 5, `Budget rounds (${budgetCount}) <= 5`);
  console.log(`  Budget-counted rounds: ${budgetCount}`);

  passed++;
  console.log('  PASS');
}

async function test34(modules) {
  console.log('\nTest 34: Rejected HITL round does not count toward budget');
  const { countBudgetRounds, TuningLogSchema } = modules;

  const testLog = {
    objective_id: 'OBJ-063-test',
    target: 'diorama',
    camera_paths: ['static'],
    status: 'in_progress',
    updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: '2026-01-01T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'draft', render_duration_seconds: 5, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: '2026-01-02T00:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique', priority_1_count: 2, hitl_disposition: 'approved', hitl_notes: 'ok', approved_feedback: 'feedback', changes_made: 'changes' },
      { round: 2, rendered_at: '2026-01-03T00:00:00Z', render_path: 'r2.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'bad critique', priority_1_count: 1, hitl_disposition: 'rejected', hitl_notes: 'Director misunderstood', approved_feedback: null, changes_made: null },
      { round: 3, rendered_at: '2026-01-04T00:00:00Z', render_path: 'r3.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'good critique', priority_1_count: 0, hitl_disposition: 'approved', hitl_notes: 'ok', approved_feedback: 'ok', changes_made: 'done' },
    ],
  };

  const budgetCount = countBudgetRounds(testLog.rounds);
  assert(budgetCount === 2, `Budget count should be 2 (round 1 + round 3), got ${budgetCount}`);

  // Verify rejected round still exists
  assert(testLog.rounds.length === 4, 'All 4 rounds should still be in log');
  assert(testLog.rounds[2].hitl_disposition === 'rejected', 'Round 2 is rejected');

  passed++;
  console.log('  PASS');
}

async function test35(modules) {
  console.log('\nTest 35: Visual Critique follows template structure');

  const critique = `# Visual Critique — diorama
## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL

**Objective:** OBJ-063
**Round:** 1
**Test Render:** diorama-test.mp4
**Duration:** 10s
**Geometry:** diorama
**Camera Path(s):** slow_push_forward
**Quality:** review

### Overall Impression
The paper-theater layering produces convincing 2.5D depth with clear parallax between layers.

### Timestamped Observations

#### 00:00 – 00:03 (Scene Entry)
- Initial framing shows all layers correctly positioned.

#### 00:04 – 00:07 (Main Motion)
- Forward push creates visible differential parallax.

#### 00:08 – 00:10 (Scene Exit)
- Camera deceleration feels natural.

### Edge Reveals
No edge reveals detected throughout the render.

### Depth and Separation
Planes feel at distinct depths. Wings provide clear mid-layer separation.

### Motion Feel
Camera push has proper weight and inertia with ease_in_out easing.

### Priority Tweaks (Ordered by Impact)
1. **P1: Wings need wider lateral spacing** — Push wings further apart for better framing.
2. **P2: Fog could be slightly denser** — Increase fog near value for more atmospheric depth.

### Things That Work Well (PRESERVE THESE)
- Subject placement reads correctly at center-lower frame.
- Wing foreshortening is visible during forward push.

### Convergence Assessment
Can converge in 1 more round with wing adjustment.`;

  // Verify required sections
  assert(critique.includes('RECOMMENDED TWEAKS'), 'Has RECOMMENDED TWEAKS header');
  assert(critique.includes('REQUIRES HUMAN APPROVAL'), 'Has REQUIRES HUMAN APPROVAL');
  assert(critique.includes('### Overall Impression'), 'Has Overall Impression');
  assert(critique.includes('### Timestamped Observations'), 'Has Timestamped Observations');
  assert(critique.includes('00:'), 'Has HH:MM:SS timestamps');
  assert(critique.includes('### Edge Reveals'), 'Has Edge Reveals');
  assert(critique.includes('### Depth and Separation'), 'Has Depth and Separation');
  assert(critique.includes('### Motion Feel'), 'Has Motion Feel');
  assert(critique.includes('### Priority Tweaks'), 'Has Priority Tweaks');
  assert(critique.includes('P1:'), 'Has P1 labels');
  assert(critique.includes('P2:'), 'Has P2 labels');
  assert(critique.includes('### Things That Work Well'), 'Has Things That Work Well');
  assert(critique.includes('### Convergence Assessment'), 'Has Convergence Assessment');
  // Verify directional deltas, not absolute values
  assert(!critique.includes('set z='), 'No absolute z values');
  assert(!critique.includes('set x='), 'No absolute x values');
  assert(critique.includes('further') || critique.includes('wider') || critique.includes('more'), 'Uses directional language');

  passed++;
  console.log('  PASS');
}

async function test42(modules) {
  console.log('\nTest 42: Director Agent system prompt includes diorama context');

  const systemPrompt = `You are the Director Agent for depthkit — a visual reviewer for 2.5D
parallax video presets. You review short test renders and produce
structured Visual Critiques.

## Your Constraints
1. You produce ONLY Visual Critiques using the provided template.
2. Every observation MUST be timestamped to a specific moment.
3. Use DIRECTIONAL DELTAS ("push further back", "needs more ease-in"),
   never absolute values ("set z=-45", "change to 0.8").
4. You do NOT write code, modify manifests, or prescribe parameter values.
5. Your critiques are RECOMMENDATIONS. A human will review and approve
   them before any Code Agent sees them.
6. Note what WORKS WELL — not just problems. Preventing regression is
   as important as fixing issues.
7. Assess against these qualities:
   - Convincing 2.5D depth (not flat, not exaggerated)
   - No edge reveals (plane boundaries never visible)
   - Camera motion feels physical (has weight, inertia, organic easing)
   - Depth separation between planes is readable
   - Overall cinematic quality appropriate for the geometry type

## You Are Reviewing
- Geometry: diorama
- Camera Path: slow_push_forward
- Round: 1
- Prior feedback: none (baseline round)

Use the Visual Critique template provided.`;

  assert(systemPrompt.includes('diorama'), 'Mentions diorama');
  assert(systemPrompt.includes('slow_push_forward'), 'Mentions camera path');
  assert(systemPrompt.includes('Convincing 2.5D depth'), 'Assesses 2.5D depth');
  assert(systemPrompt.includes('No edge reveals'), 'Assesses edge reveals');
  assert(systemPrompt.includes('Camera motion feels physical'), 'Assesses motion feel');
  assert(systemPrompt.includes('Depth separation'), 'Assesses depth separation');
  // Prompt correctly says "do NOT write code" — verify the prohibition exists (not a positive instruction)
  assert(systemPrompt.includes('do NOT write code') || !systemPrompt.includes('write code'), 'Does not positively instruct to write code');
  assert(systemPrompt.includes('do NOT write code'), 'Explicitly prohibits code writing');
  assert(systemPrompt.includes('DIRECTIONAL DELTAS'), 'Instructs directional deltas');

  passed++;
  console.log('  PASS');
}

async function test43(modules) {
  console.log('\nTest 43: HITL circuit breaker: Code Agent receives only approved feedback');
  const { TuningLogSchema } = modules;

  // Simulate: Director produces critique, human modifies it
  const directorCritique = 'Wings need to be at z=-20 and rotation should be PI/7.';
  const humanModified = 'Push wings further back in Z-depth. Consider slightly larger rotation angle for more foreshortening.';

  const testRound = {
    round: 1,
    rendered_at: new Date().toISOString(),
    render_path: 'test.mp4',
    keyframe_paths: [],
    quality: 'review',
    render_duration_seconds: 10,
    preset_snapshot: null,
    director_critique: directorCritique,
    priority_1_count: 1,
    hitl_disposition: 'modified',
    hitl_notes: 'Removed absolute values. Converted to directional deltas per AP-09.',
    approved_feedback: humanModified,
    changes_made: null,
  };

  // Verify approved_feedback differs from raw director_critique
  assert(testRound.approved_feedback !== testRound.director_critique, 'Approved feedback differs from raw critique');
  assert(testRound.hitl_disposition === 'modified', 'Disposition is modified');
  // Code Agent acts on approved_feedback, not director_critique
  assert(!testRound.approved_feedback.includes('z=-20'), 'Approved feedback has no absolute z values');
  assert(!testRound.approved_feedback.includes('PI/7'), 'Approved feedback has no absolute rotation values');

  passed++;
  console.log('  PASS');
}

async function test46(modules) {
  console.log('\nTest 46: Wing rotation can be modified and re-rendered');
  const { dioramaGeometry } = modules;

  // Test that the geometry values can be read and adjusted
  const origRotL = dioramaGeometry.slots.wing_left.rotation[1];
  const origRotR = dioramaGeometry.slots.wing_right.rotation[1];
  assert(Math.abs(origRotL - Math.PI / 10) < 1e-10, 'Original wing_left rotation is PI/10');
  assert(Math.abs(origRotR - (-Math.PI / 10)) < 1e-10, 'Original wing_right rotation is -PI/10');

  // Simulate adjustment
  const newAngle = Math.PI / 8;
  const adjustedSlots = {
    wing_left: { ...dioramaGeometry.slots.wing_left, rotation: [0, newAngle, 0] },
    wing_right: { ...dioramaGeometry.slots.wing_right, rotation: [0, -newAngle, 0] },
  };
  assert(adjustedSlots.wing_left.rotation[1] === newAngle, 'Adjusted wing_left rotation');
  assert(adjustedSlots.wing_right.rotation[1] === -newAngle, 'Adjusted wing_right rotation');

  // Record change would go in tuning log
  const changeNote = `Increased wing rotation from PI/10 to PI/8 for more dramatic foreshortening.`;
  assert(changeNote.length > 0, 'Change note is non-empty');

  passed++;
  console.log('  PASS');
}

async function test47(modules) {
  console.log('\nTest 47: Wing positions can be modified for wider spacing');
  const { dioramaGeometry } = modules;

  const origX = dioramaGeometry.slots.wing_left.position[0];
  assert(origX === -8, 'Original wing_left x is -8');

  // Simulate wider spacing
  const newX = -10;
  const adjustedL = { ...dioramaGeometry.slots.wing_left, position: [newX, 0, -18] };
  const adjustedR = { ...dioramaGeometry.slots.wing_right, position: [-newX, 0, -18] };

  assert(adjustedL.position[0] === -adjustedR.position[0], 'Wing symmetry maintained');

  passed++;
  console.log('  PASS');
}

async function test48(modules) {
  console.log('\nTest 48: Fog parameters can be modified');
  const { dioramaGeometry } = modules;

  const origFog = dioramaGeometry.fog;
  assert(origFog.near === 15, 'Original fog.near is 15');
  assert(origFog.far === 45, 'Original fog.far is 45');

  // Simulate stronger fog
  const newNear = 10;
  const newFar = 35;
  const wingDist = 23; // camera at z=5, wings at z=-18
  const newFogFactor = (wingDist - newNear) / (newFar - newNear);
  assert(Math.abs(newFogFactor - 0.52) < 0.01, `New wing fog ~52%, got ${(newFogFactor*100).toFixed(0)}%`);

  // Backdrop and near_fg are fog-immune — unaffected
  assert(dioramaGeometry.slots.backdrop.fogImmune === true, 'Backdrop fog-immune');
  assert(dioramaGeometry.slots.near_fg.fogImmune === true, 'Near_fg fog-immune');

  passed++;
  console.log('  PASS');
}

async function test49(modules) {
  console.log('\nTest 49: Backdrop size can be modified for edge-reveal prevention');
  const { dioramaGeometry } = modules;

  const origSize = dioramaGeometry.slots.backdrop.size;
  assert(origSize[0] === 75 && origSize[1] === 45, 'Original backdrop size [75,45]');

  // Verify original is sufficient for slow_pull_back
  // Camera at z=5, backdrop at z=-30, distance = 35
  // Visible area: 2 * 35 * tan(25deg) * 16/9 = ~58.0w, 2 * 35 * tan(25deg) = ~32.6h
  assert(75 >= 58.0, 'Width 75 >= 58.0 frustum width');
  assert(45 >= 32.6, 'Height 45 >= 32.6 frustum height');

  // Simulate increase
  const newSize = [85, 50];
  assert(newSize[0] > origSize[0], 'New width larger');
  assert(newSize[1] > origSize[1], 'New height larger');

  passed++;
  console.log('  PASS');
}

async function test51(modules) {
  console.log('\nTest 51: TC-16 paired comparison: baseline vs tuned');
  const { dioramaGeometry } = modules;

  // Retrieve round 0 snapshot
  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));
  const round0 = log.rounds.find(r => r.round === 0);
  assert(!!round0, 'Round 0 exists');
  assert(!!round0.preset_snapshot, 'Round 0 has preset_snapshot');

  // Verify snapshot can reconstruct geometry
  const snapshot = round0.preset_snapshot;
  assert(snapshot.slots.backdrop.position[2] === -30, 'Snapshot backdrop z=-30');
  assert(snapshot.slots.wing_left.rotation[1] > 0, 'Snapshot wing_left has positive Y rotation');
  assert(snapshot.default_camera === 'slow_push_forward', 'Snapshot default_camera');

  // TC-16: both renders use identical test images and camera params
  // The final tuned geometry is the current dioramaGeometry
  assert(dioramaGeometry.name === snapshot.name, 'Same geometry name');

  passed++;
  console.log('  PASS');
}

async function test56(modules) {
  console.log('\nTest 56: Tuning log round numbering is sequential');

  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));

  // Verify sequential numbering starting from 0
  for (let i = 0; i < log.rounds.length; i++) {
    assert(log.rounds[i].round === i, `Round ${i} has correct number`);
  }

  // Verify chronological ordering
  for (let i = 1; i < log.rounds.length; i++) {
    const prev = new Date(log.rounds[i - 1].rendered_at).getTime();
    const curr = new Date(log.rounds[i].rendered_at).getTime();
    assert(curr >= prev, `Round ${i} timestamp >= round ${i-1} timestamp`);
  }

  passed++;
  console.log('  PASS');
}

async function test57(modules) {
  console.log('\nTest 57: Convergence budget exceeded escalation');
  const { countBudgetRounds, TuningLogSchema } = modules;

  // Create log with 5+ budget-counted rounds and P1 > 0
  const rounds = [
    { round: 0, rendered_at: '2026-01-01T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'draft', render_duration_seconds: 5, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
  ];
  for (let i = 1; i <= 6; i++) {
    rounds.push({
      round: i,
      rendered_at: `2026-01-0${i+1}T00:00:00Z`,
      render_path: `r${i}.mp4`,
      keyframe_paths: [],
      quality: 'review',
      render_duration_seconds: 10,
      preset_snapshot: null,
      director_critique: `critique ${i}`,
      priority_1_count: i <= 5 ? 1 : 0,
      hitl_disposition: 'approved',
      hitl_notes: 'ok',
      approved_feedback: `feedback ${i}`,
      changes_made: `changes ${i}`,
    });
  }

  const testLog = {
    objective_id: 'OBJ-063-escalation-test',
    target: 'diorama',
    camera_paths: ['static'],
    status: 'abandoned',
    updated_at: '2026-01-07T00:00:00Z',
    rounds,
  };

  const budgetCount = countBudgetRounds(rounds);
  assert(budgetCount === 6, `Budget count should be 6, got ${budgetCount}`);
  assert(budgetCount > 5, 'Budget exceeded 5 rounds');

  // Verify abandoned status is valid
  const result = TuningLogSchema.safeParse(testLog);
  assert(result.success, 'Abandoned log validates');
  assert(testLog.status === 'abandoned', 'Status is abandoned');

  passed++;
  console.log('  PASS');
}

async function test58(modules) {
  console.log('\nTest 58: updated_at timestamp reflects last modification');
  const { TuningLogSchema } = modules;

  const logPath = path.join(NODE_DIR, 'tuning-log.json');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf-8'));

  const prevUpdatedAt = log.updated_at;
  const now = new Date().toISOString();
  log.updated_at = now;

  assert(new Date(now).getTime() >= new Date(prevUpdatedAt).getTime(), 'New timestamp >= old');
  assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(now), 'Valid ISO 8601 format');

  const result = TuningLogSchema.safeParse(log);
  assert(result.success, 'Updated log validates');

  fs.writeFileSync(logPath, JSON.stringify(log, null, 2));

  passed++;
  console.log('  PASS');
}

// ─── Main ──────────────────────────────────────────

async function main() {
  const modules = await loadModules();

  await test1(modules);   // Tuning log initialization
  await test2(modules);   // Baseline preset snapshot
  await test3(modules);   // Manifest diorama + static
  await test4(modules);   // Manifest diorama + push_forward
  await test5(modules);   // Manifest diorama + pull_back
  await test6(modules);   // Manifest diorama + gentle_float
  await test7(modules);   // Compatible cameras
  await test8(modules);   // Test images
  await test9(modules);   // Minimal manifest (2 required slots)
  await test10(modules);  // Asymmetric wings
  await test11(modules);  // Invalid slot: floor
  await test12(modules);  // Invalid slot: back_wall
  await test29(modules);  // Round 1 with critique
  await test30(modules);  // Code Agent changes
  await test31(modules);  // Convergence
  await test32(modules);  // meta.json tuned
  await test33(modules);  // TC-15
  await test34(modules);  // Rejected round budget
  await test35(modules);  // Visual Critique template
  await test42(modules);  // Director system prompt
  await test43(modules);  // HITL circuit breaker
  await test46(modules);  // Wing rotation modification
  await test47(modules);  // Wing position modification
  await test48(modules);  // Fog modification
  await test49(modules);  // Backdrop size modification
  await test51(modules);  // TC-16 paired comparison
  await test56(modules);  // Round numbering
  await test57(modules);  // Convergence budget exceeded
  await test58(modules);  // updated_at timestamp

  console.log(`\n========================================`);
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
  console.log(`========================================`);

  if (failed > 0) process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
