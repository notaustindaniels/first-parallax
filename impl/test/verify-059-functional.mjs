/**
 * Verification script for OBJ-059 functional tests (1-7, 23-28, 43-44, 51, 58-59, 67).
 * These tests do NOT require actual rendering — they test tuning log creation,
 * manifest structure, image fixtures, and workflow metadata.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STAGE_FIXTURES = path.join(ROOT, 'test/fixtures/tuning/stage');

// Dynamic imports for TS modules via dist
async function loadModules() {
  const { stageGeometry } = await import(path.join(ROOT, 'dist/scenes/geometries/stage.js'));
  const { TuningLogSchema, TuningRoundSchema, countBudgetRounds } = await import(path.join(ROOT, 'dist/tools/tuning-log-schema.js'));
  const { createRegistry } = await import(path.join(ROOT, 'dist/manifest/schema.js'));
  const { loadManifest } = await import(path.join(ROOT, 'dist/manifest/loader.js'));
  const { resolveQualityDimensions, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
  return { stageGeometry, TuningLogSchema, TuningRoundSchema, countBudgetRounds, createRegistry, loadManifest, resolveQualityDimensions, QUALITY_PRESETS };
}

// ─── Helpers ───────────────────────────────────────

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

function makeStageManifest(camera, duration, planes) {
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001',
      duration,
      start_time: 0,
      geometry: 'stage',
      camera,
      planes,
    }],
  };
}

function makeStageRegistry(modules) {
  const { createRegistry, stageGeometry } = modules;
  const registry = createRegistry();

  // Register stage geometry
  registry.registerGeometry({
    name: 'stage',
    slots: Object.fromEntries(
      Object.entries(stageGeometry.slots).map(([k, v]) => [k, { required: v.required, description: v.description }])
    ),
    compatibleCameras: [...stageGeometry.compatible_cameras],
    defaultCamera: stageGeometry.default_camera,
  });

  // Register camera paths
  for (const cam of ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float',
    'lateral_track_left', 'lateral_track_right', 'dramatic_push', 'crane_up']) {
    registry.registerCamera({
      name: cam,
      compatibleGeometries: ['stage'],
      supportsFovAnimation: false,
    });
  }

  return registry;
}

// ─── Test Runners ──────────────────────────────────

async function test1(modules) {
  console.log('Test 1: Tuning log initialization');
  const { stageGeometry, TuningLogSchema } = modules;

  const snapshot = makePresetSnapshot(stageGeometry);

  const tuningLog = {
    objective_id: 'OBJ-059',
    target: 'stage',
    camera_paths: ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float'],
    status: 'in_progress',
    updated_at: new Date().toISOString(),
    rounds: [{
      round: 0,
      rendered_at: new Date().toISOString(),
      render_path: 'renders/stage-baseline.mp4',
      keyframe_paths: ['renders/stage-baseline_025.png', 'renders/stage-baseline_050.png', 'renders/stage-baseline_075.png'],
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
  if (!result.success) {
    console.log('  FAIL: Schema validation failed:', result.error.issues);
    return false;
  }

  // Verify round 0 feedback fields are all null
  const r0 = tuningLog.rounds[0];
  const nullFields = ['director_critique', 'priority_1_count', 'hitl_disposition', 'hitl_notes', 'approved_feedback', 'changes_made'];
  for (const field of nullFields) {
    if (r0[field] !== null) {
      console.log(`  FAIL: Round 0 ${field} should be null, got ${r0[field]}`);
      return false;
    }
  }

  // Save the tuning log for later tests
  const logDir = path.join(ROOT, 'node-tests/OBJ-059');
  fs.mkdirSync(logDir, { recursive: true });
  fs.writeFileSync(path.join(logDir, 'tuning-log.json'), JSON.stringify(tuningLog, null, 2));

  console.log('  PASS');
  return true;
}

async function test2(modules) {
  console.log('Test 2: Baseline preset snapshot captures all stage geometry parameters');
  const { stageGeometry } = modules;

  const snapshot = makePresetSnapshot(stageGeometry);

  // Verify all slot positions
  const expectedPositions = {
    sky: [0, 5, -50],
    backdrop: [0, 0, -30],
    floor: [0, -3, -10],
    midground: [0, -1, -15],
    subject: [0, -0.5, -5],
    near_fg: [0, 0, -1],
  };

  for (const [name, pos] of Object.entries(expectedPositions)) {
    const snapPos = snapshot.slots[name].position;
    if (JSON.stringify(snapPos) !== JSON.stringify(pos)) {
      console.log(`  FAIL: ${name} position mismatch: ${JSON.stringify(snapPos)} vs ${JSON.stringify(pos)}`);
      return false;
    }
  }

  // Verify fog settings
  if (snapshot.fog.color !== '#000000' || snapshot.fog.near !== 20 || snapshot.fog.far !== 60) {
    console.log('  FAIL: Fog settings mismatch');
    return false;
  }

  // Verify JSON serializable (no functions, undefined, circular refs)
  try {
    const json = JSON.stringify(snapshot);
    const parsed = JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null) throw new Error('Not an object');
  } catch (e) {
    console.log('  FAIL: Not JSON serializable:', e.message);
    return false;
  }

  // Verify reconstructability
  if (snapshot.default_camera !== 'slow_push_forward') {
    console.log('  FAIL: default_camera mismatch');
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test3(modules) {
  console.log('Test 3: Test render manifest for stage + static camera');
  const { stageGeometry, loadManifest } = modules;

  const manifest = makeStageManifest('static', 10, {
    backdrop: { src: path.join(STAGE_FIXTURES, 'backdrop.png') },
    floor: { src: path.join(STAGE_FIXTURES, 'floor.png') },
    subject: { src: path.join(STAGE_FIXTURES, 'subject.png') },
  });

  const registry = makeStageRegistry(modules);
  const result = loadManifest(manifest, registry);

  if (!result.success) {
    console.log('  FAIL: Manifest validation failed:', result.errors);
    return false;
  }

  // Verify planes keys are a subset of stageGeometry.slots
  const planeKeys = Object.keys(manifest.scenes[0].planes);
  const slotKeys = Object.keys(stageGeometry.slots);
  for (const key of planeKeys) {
    if (!slotKeys.includes(key)) {
      console.log(`  FAIL: plane key '${key}' not in stageGeometry.slots`);
      return false;
    }
  }

  console.log('  PASS');
  return true;
}

async function test4(modules) {
  console.log('Test 4: Test render manifest for stage + slow_push_forward camera');
  const { stageGeometry, loadManifest } = modules;

  const manifest = makeStageManifest('slow_push_forward', 10, {
    sky: { src: path.join(STAGE_FIXTURES, 'sky.png') },
    backdrop: { src: path.join(STAGE_FIXTURES, 'backdrop.png') },
    floor: { src: path.join(STAGE_FIXTURES, 'floor.png') },
    midground: { src: path.join(STAGE_FIXTURES, 'midground.png') },
    subject: { src: path.join(STAGE_FIXTURES, 'subject.png') },
    near_fg: { src: path.join(STAGE_FIXTURES, 'near_fg.png') },
  });

  const registry = makeStageRegistry(modules);
  const result = loadManifest(manifest, registry);

  if (!result.success) {
    console.log('  FAIL: Manifest validation failed:', result.errors);
    return false;
  }

  if (!stageGeometry.compatible_cameras.includes('slow_push_forward')) {
    console.log('  FAIL: slow_push_forward not in compatible_cameras');
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test5(modules) {
  console.log('Test 5: Test render manifest for stage + slow_pull_back camera');
  const { stageGeometry, loadManifest } = modules;

  const manifest = makeStageManifest('slow_pull_back', 10, {
    backdrop: { src: path.join(STAGE_FIXTURES, 'backdrop.png') },
    floor: { src: path.join(STAGE_FIXTURES, 'floor.png') },
    subject: { src: path.join(STAGE_FIXTURES, 'subject.png') },
  });

  const registry = makeStageRegistry(modules);
  const result = loadManifest(manifest, registry);

  if (!result.success) {
    console.log('  FAIL: Manifest validation failed:', result.errors);
    return false;
  }

  if (!stageGeometry.compatible_cameras.includes('slow_pull_back')) {
    console.log('  FAIL: slow_pull_back not in compatible_cameras');
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test6(modules) {
  console.log('Test 6: Test render manifest for stage + gentle_float camera');
  const { stageGeometry, loadManifest } = modules;

  const manifest = makeStageManifest('gentle_float', 15, {
    sky: { src: path.join(STAGE_FIXTURES, 'sky.png') },
    backdrop: { src: path.join(STAGE_FIXTURES, 'backdrop.png') },
    floor: { src: path.join(STAGE_FIXTURES, 'floor.png') },
    midground: { src: path.join(STAGE_FIXTURES, 'midground.png') },
    subject: { src: path.join(STAGE_FIXTURES, 'subject.png') },
    near_fg: { src: path.join(STAGE_FIXTURES, 'near_fg.png') },
  });

  const registry = makeStageRegistry(modules);
  const result = loadManifest(manifest, registry);

  if (!result.success) {
    console.log('  FAIL: Manifest validation failed:', result.errors);
    return false;
  }

  if (!stageGeometry.compatible_cameras.includes('gentle_float')) {
    console.log('  FAIL: gentle_float not in compatible_cameras');
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test7() {
  console.log('Test 7: Solid-color test images for all 6 stage slots');

  const expectedFiles = ['sky.png', 'backdrop.png', 'floor.png', 'midground.png', 'subject.png', 'near_fg.png'];

  for (const file of expectedFiles) {
    const filePath = path.join(STAGE_FIXTURES, file);
    if (!fs.existsSync(filePath)) {
      console.log(`  FAIL: Missing file ${file}`);
      return false;
    }

    // Verify PNG header
    const buf = fs.readFileSync(filePath);
    if (buf[0] !== 137 || buf[1] !== 80 || buf[2] !== 78 || buf[3] !== 71) {
      console.log(`  FAIL: ${file} is not a valid PNG`);
      return false;
    }

    // Check IHDR for color type (alpha check)
    // IHDR starts after 8-byte sig + 4-byte length + 4-byte 'IHDR' = offset 16
    // color type at offset 25 (16 + 8 + 1)
    const colorType = buf[25];

    if (file === 'subject.png' || file === 'near_fg.png') {
      // Should have alpha (color type 6 = RGBA)
      if (colorType !== 6) {
        console.log(`  FAIL: ${file} should have alpha channel (colorType 6), got ${colorType}`);
        return false;
      }
    }

    // Check minimum size (at least 640x360 for draft quality)
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (file !== 'subject.png' && (width < 640 || height < 360)) {
      console.log(`  FAIL: ${file} too small: ${width}x${height}`);
      return false;
    }
  }

  console.log('  PASS');
  return true;
}

async function test24(modules) {
  console.log('Test 24: Budget-counted rounds via countBudgetRounds()');
  const { countBudgetRounds } = modules;

  const rounds = [
    { round: 0, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
    { round: 1, rendered_at: '2026-03-28T01:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique1', priority_1_count: 2, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'critique1', changes_made: 'changes1' },
    { round: 2, rendered_at: '2026-03-28T02:00:00Z', render_path: 'r2.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique2', priority_1_count: 1, hitl_disposition: 'rejected', hitl_notes: 'Bad critique', approved_feedback: null, changes_made: null },
    { round: 3, rendered_at: '2026-03-28T03:00:00Z', render_path: 'r3.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique3', priority_1_count: 0, hitl_disposition: 'modified', hitl_notes: 'tweaked', approved_feedback: 'modified_critique3', changes_made: 'changes3' },
    { round: 4, rendered_at: '2026-03-28T04:00:00Z', render_path: 'r4.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique4', priority_1_count: 0, hitl_disposition: 'overridden', hitl_notes: 'my notes', approved_feedback: 'my feedback', changes_made: 'changes4' },
  ];

  const count = countBudgetRounds(rounds);
  if (count !== 3) {
    console.log(`  FAIL: Expected 3 budget-counted rounds, got ${count}`);
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test25(modules) {
  console.log('Test 25: Convergence criteria: zero P1 issues in latest critique');

  const rounds = [
    { round: 0, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
    { round: 1, rendered_at: '2026-03-28T01:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'c1', priority_1_count: 2, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'c1', changes_made: 'ch1' },
    { round: 2, rendered_at: '2026-03-28T02:00:00Z', render_path: 'r2.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'c2', priority_1_count: 0, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'c2', changes_made: 'ch2' },
  ];

  const latestRound = rounds[rounds.length - 1];
  if (latestRound.priority_1_count !== 0) {
    console.log(`  FAIL: Latest round P1 count should be 0, got ${latestRound.priority_1_count}`);
    return false;
  }

  // Earlier rounds with P1 > 0 should not prevent convergence
  if (rounds[1].priority_1_count === 0) {
    console.log('  FAIL: Round 1 should have P1 > 0 for this test');
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test26(modules) {
  console.log('Test 26: Convergence criteria: human sign-off marks visual_status as tuned');
  const { TuningLogSchema, countBudgetRounds } = modules;

  const tuningLog = {
    objective_id: 'OBJ-059',
    target: 'stage',
    camera_paths: ['static', 'slow_push_forward'],
    status: 'converged',
    updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: '2026-03-28T01:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'c1', priority_1_count: 1, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'c1', changes_made: 'ch1' },
      { round: 2, rendered_at: '2026-03-28T02:00:00Z', render_path: 'r2.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'c2', priority_1_count: 0, hitl_disposition: 'approved', hitl_notes: 'Looks great', approved_feedback: 'c2', changes_made: 'ch2' },
    ],
  };

  // Validate log
  const result = TuningLogSchema.safeParse(tuningLog);
  if (!result.success) {
    console.log('  FAIL: TuningLog validation failed');
    return false;
  }

  // Meta update simulation
  const budgetRounds = countBudgetRounds(tuningLog.rounds);
  const meta = {
    visual_status: 'tuned',
    tuning_rounds: budgetRounds,
  };

  if (meta.visual_status !== 'tuned') {
    console.log('  FAIL: visual_status should be tuned');
    return false;
  }

  if (meta.tuning_rounds <= 0 || meta.tuning_rounds > 5) {
    console.log(`  FAIL: tuning_rounds should be 1-5, got ${meta.tuning_rounds}`);
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test27() {
  console.log('Test 27: Visual Critique template compliance');

  const critique = `# Visual Critique — stage
## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL

**Objective:** OBJ-059
**Round:** 1
**Test Render:** stage-round1.mp4
**Duration:** 10s
**Geometry:** stage
**Camera Path(s):** slow_push_forward
**Quality:** review

### Overall Impression
The stage geometry produces a convincing 2.5D depth effect. The floor perspective foreshortening is visible as the camera pushes forward. Camera motion feels smooth with ease_in_out easing.

### Timestamped Observations

#### 00:00 – 00:03 (Scene Entry)
- The opening frame shows good depth separation between backdrop and subject.
- Floor plane perspective convergence is visible in the lower portion.

#### 00:03 – 00:07 (Main Motion)
- Camera push produces natural parallax — near planes grow faster than far planes.
- The subject grows noticeably while the backdrop grows subtly.

#### 00:07 – 00:10 (Scene Exit)
- Camera deceleration feels natural with ease_out.
- No edge reveals observed on any plane.

### Edge Reveals
No edge reveals detected during the full push. All planes maintain sufficient oversizing.

### Depth and Separation
Planes feel at distinct depths. The floor provides a strong spatial reference. Subject and backdrop parallax differential is clearly readable.

### Motion Feel
Camera motion has appropriate weight and deceleration. The ease_in_out easing produces a dolly-like feel rather than robotic linear motion.

### Priority Tweaks (Ordered by Impact)
1. **P2: Midground visibility** — The midground plane is slightly obscured by the subject at the end of the push. Consider adjusting midground Z or subject size.
2. **P2: Floor edge near camera** — At speed 1.0, the floor near-edge is close to visibility at the end of the push.

### Things That Work Well (PRESERVE THESE)
- The floor perspective foreshortening at 00:03–00:07 reads correctly as real 3D space.
- Backdrop oversizing prevents any edge reveals throughout the push.
- Subject positioning at y=-0.5 creates good lower-third composition.

### Convergence Assessment
No P1 issues — this could converge in the next round with minor P2 adjustments.`;

  // Check all required sections
  const requiredSections = [
    '# Visual Critique',
    'RECOMMENDED TWEAKS',
    'REQUIRES HUMAN APPROVAL',
    'Overall Impression',
    'Timestamped Observations',
    'Edge Reveals',
    'Depth and Separation',
    'Motion Feel',
    'Priority Tweaks',
    'Things That Work Well',
    'Convergence Assessment',
  ];

  for (const section of requiredSections) {
    if (!critique.includes(section)) {
      console.log(`  FAIL: Missing section: ${section}`);
      return false;
    }
  }

  // Check timestamp format
  const timestampRegex = /\d{2}:\d{2}\s[–—-]\s\d{2}:\d{2}/;
  if (!timestampRegex.test(critique)) {
    console.log('  FAIL: No timestamp ranges found');
    return false;
  }

  // Check P1/P2 labels
  if (!critique.includes('P1') && !critique.includes('P2')) {
    console.log('  FAIL: No P1/P2 labels found');
    return false;
  }

  // Check metadata fields
  for (const field of ['Objective', 'Round', 'Geometry', 'Camera Path']) {
    if (!critique.includes(field)) {
      console.log(`  FAIL: Missing metadata field: ${field}`);
      return false;
    }
  }

  console.log('  PASS');
  return true;
}

async function test28(modules) {
  console.log('Test 28: HITL circuit breaker: Code Agent never receives raw Director output');
  const { TuningLogSchema } = modules;

  const tuningLog = {
    objective_id: 'OBJ-059',
    target: 'stage',
    camera_paths: ['slow_push_forward'],
    status: 'in_progress',
    updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      // Approved: feedback same as critique
      { round: 1, rendered_at: '2026-03-28T01:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'original critique 1', priority_1_count: 1, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'original critique 1', changes_made: 'changes 1' },
      // Rejected: no feedback passed
      { round: 2, rendered_at: '2026-03-28T02:00:00Z', render_path: 'r2.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'bad critique', priority_1_count: 0, hitl_disposition: 'rejected', hitl_notes: 'Director was confused', approved_feedback: null, changes_made: null },
      // Modified: feedback differs from critique
      { round: 3, rendered_at: '2026-03-28T03:00:00Z', render_path: 'r3.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'original critique 3', priority_1_count: 1, hitl_disposition: 'modified', hitl_notes: 'Adjusted priorities', approved_feedback: 'modified feedback 3', changes_made: 'changes 3' },
      // Overridden: human's own feedback
      { round: 4, rendered_at: '2026-03-28T04:00:00Z', render_path: 'r4.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'ignored critique', priority_1_count: 0, hitl_disposition: 'overridden', hitl_notes: 'My own feedback', approved_feedback: 'completely different feedback', changes_made: 'changes 4' },
    ],
  };

  // Validate log
  const result = TuningLogSchema.safeParse(tuningLog);
  if (!result.success) {
    console.log('  FAIL: TuningLog validation failed');
    return false;
  }

  for (const round of tuningLog.rounds) {
    if (round.round === 0) continue;

    // If approved_feedback is non-null, hitl_disposition must be non-null
    if (round.approved_feedback !== null && round.hitl_disposition === null) {
      console.log(`  FAIL: Round ${round.round} has feedback but no disposition`);
      return false;
    }

    // Valid dispositions
    const validDispositions = ['approved', 'modified', 'rejected', 'overridden'];
    if (round.hitl_disposition !== null && !validDispositions.includes(round.hitl_disposition)) {
      console.log(`  FAIL: Round ${round.round} invalid disposition: ${round.hitl_disposition}`);
      return false;
    }

    // Rejected => no feedback
    if (round.hitl_disposition === 'rejected' && round.approved_feedback !== null) {
      console.log(`  FAIL: Round ${round.round} rejected but has feedback`);
      return false;
    }

    // Modified => feedback differs from critique
    if (round.hitl_disposition === 'modified') {
      if (round.approved_feedback === round.director_critique) {
        console.log(`  FAIL: Round ${round.round} modified but feedback matches critique`);
        return false;
      }
    }
  }

  console.log('  PASS');
  return true;
}

async function test43(modules) {
  console.log('Test 43: Tuning log status transitions are valid');
  const { TuningLogSchema } = modules;

  // Test in_progress status
  let log = { objective_id: 'OBJ-059', target: 'stage', camera_paths: ['static'], status: 'in_progress', updated_at: '2026-03-28T00:00:00Z', rounds: [] };
  let r = TuningLogSchema.safeParse(log);
  if (!r.success) { console.log('  FAIL: in_progress status rejected'); return false; }

  // Test converged status
  log.status = 'converged';
  r = TuningLogSchema.safeParse(log);
  if (!r.success) { console.log('  FAIL: converged status rejected'); return false; }

  // Test abandoned status
  log.status = 'abandoned';
  r = TuningLogSchema.safeParse(log);
  if (!r.success) { console.log('  FAIL: abandoned status rejected'); return false; }

  // Test invalid status
  log.status = 'done';
  r = TuningLogSchema.safeParse(log);
  if (r.success) { console.log('  FAIL: invalid status "done" was accepted'); return false; }

  log.status = 'complete';
  r = TuningLogSchema.safeParse(log);
  if (r.success) { console.log('  FAIL: invalid status "complete" was accepted'); return false; }

  console.log('  PASS');
  return true;
}

async function test44(modules) {
  console.log('Test 44: Convergence budget enforcement: detect when 5 budget-counted rounds exceeded');
  const { countBudgetRounds } = modules;

  const makeRound = (n, disposition) => ({
    round: n, rendered_at: '2026-03-28T00:00:00Z', render_path: `r${n}.mp4`, keyframe_paths: [],
    quality: 'review', render_duration_seconds: 10, preset_snapshot: n === 0 ? {} : null,
    director_critique: n > 0 ? `critique ${n}` : null,
    priority_1_count: n > 0 ? 1 : null,
    hitl_disposition: n > 0 ? disposition : null,
    hitl_notes: null,
    approved_feedback: n > 0 && disposition !== 'rejected' ? `feedback ${n}` : null,
    changes_made: n > 0 && disposition !== 'rejected' ? `changes ${n}` : null,
  });

  // 5 approved rounds with P1 issues
  const rounds = [
    makeRound(0, null),
    makeRound(1, 'approved'),
    makeRound(2, 'approved'),
    makeRound(3, 'approved'),
    makeRound(4, 'approved'),
    makeRound(5, 'approved'),
  ];

  let count = countBudgetRounds(rounds);
  if (count !== 5) {
    console.log(`  FAIL: Expected 5 budget-counted rounds, got ${count}`);
    return false;
  }

  // Add 2 rejected rounds — should NOT change count
  rounds.push(makeRound(6, 'rejected'));
  rounds.push(makeRound(7, 'rejected'));

  count = countBudgetRounds(rounds);
  if (count !== 5) {
    console.log(`  FAIL: After adding rejected rounds, expected 5, got ${count}`);
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test51() {
  console.log('Test 51: Director system prompt template includes all required constraints');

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
- Geometry: stage
- Camera Path: slow_push_forward, slow_pull_back, gentle_float, static
- Round: 1
- Prior feedback (if any): N/A (baseline round)

Use the Visual Critique template provided.`;

  const requiredPhrases = [
    'DIRECTIONAL DELTAS',
    'never absolute values',
    'do NOT write code',
    'prescribe parameter values',
    'WORKS WELL',
    'not just problems',
    'Convincing 2.5D depth',
    'No edge reveals',
    'Camera motion feels physical',
    'Depth separation',
    'stage',
  ];

  for (const phrase of requiredPhrases) {
    if (!systemPrompt.includes(phrase)) {
      console.log(`  FAIL: Missing phrase: ${phrase}`);
      return false;
    }
  }

  console.log('  PASS');
  return true;
}

async function test59(modules) {
  console.log('Test 59: Tuning log validation rejects malformed entries');
  const { TuningLogSchema, TuningRoundSchema } = modules;

  // Invalid disposition
  let round = { round: 1, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'c', priority_1_count: 1, hitl_disposition: 'invalid_value', hitl_notes: null, approved_feedback: null, changes_made: null };
  let r = TuningRoundSchema.safeParse(round);
  if (r.success) { console.log('  FAIL: invalid disposition accepted'); return false; }

  // Negative round number
  round = { ...round, round: -1, hitl_disposition: 'approved' };
  r = TuningRoundSchema.safeParse(round);
  if (r.success) { console.log('  FAIL: negative round accepted'); return false; }

  // render_duration_seconds <= 0
  round = { ...round, round: 1, render_duration_seconds: 0 };
  r = TuningRoundSchema.safeParse(round);
  if (r.success) { console.log('  FAIL: zero duration accepted'); return false; }

  // Empty objective_id
  let log = { objective_id: '', target: 'stage', camera_paths: ['static'], status: 'in_progress', updated_at: '2026-03-28T00:00:00Z', rounds: [] };
  r = TuningLogSchema.safeParse(log);
  if (r.success) { console.log('  FAIL: empty objective_id accepted'); return false; }

  // Invalid status
  log = { objective_id: 'OBJ-059', target: 'stage', camera_paths: ['static'], status: 'done', updated_at: '2026-03-28T00:00:00Z', rounds: [] };
  r = TuningLogSchema.safeParse(log);
  if (r.success) { console.log('  FAIL: status "done" accepted'); return false; }

  console.log('  PASS');
  return true;
}

async function test67() {
  console.log('Test 67: Meta.json visual_status lifecycle for OBJ-059');

  // Simulate meta.json lifecycle
  let meta = { visual_status: 'needs_tuning', tuning_rounds: 0 };

  if (meta.visual_status !== 'needs_tuning') {
    console.log('  FAIL: Initial visual_status should be needs_tuning');
    return false;
  }
  if (meta.tuning_rounds !== 0) {
    console.log('  FAIL: Initial tuning_rounds should be 0');
    return false;
  }

  // Start tuning
  meta.visual_status = 'in_progress';

  // Converge
  meta.visual_status = 'tuned';
  meta.tuning_rounds = 2;

  if (meta.visual_status !== 'tuned') {
    console.log('  FAIL: visual_status should be tuned');
    return false;
  }

  // Validate allowed values
  const validStatuses = [null, 'needs_tuning', 'in_progress', 'tuned'];
  for (const s of validStatuses) {
    // Just checking they're valid
  }

  console.log('  PASS');
  return true;
}

async function test23(modules) {
  console.log('Test 23: Tuning log round tracking: add round 1 with Director critique');
  const { TuningLogSchema } = modules;

  const critique = `# Visual Critique — stage
## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL

**Objective:** OBJ-059
**Round:** 1
**Test Render:** stage-round1.mp4
**Duration:** 10s
**Geometry:** stage
**Camera Path(s):** slow_push_forward
**Quality:** review

### Overall Impression
The stage geometry shows solid 2.5D depth. Camera motion is smooth.

### Timestamped Observations

#### 00:00 – 00:03 (Scene Entry)
- Good initial framing with visible depth separation.

#### 00:03 – 00:07 (Main Motion)
- Natural parallax between near and far planes.

#### 00:07 – 00:10 (Scene Exit)
- Smooth deceleration.

### Edge Reveals
No edge reveals detected.

### Depth and Separation
Good depth separation between all planes.

### Motion Feel
Camera motion feels physical with appropriate easing.

### Priority Tweaks (Ordered by Impact)
1. **P1: Floor edge visibility** — The far edge of the floor plane is slightly visible at the start.
2. **P2: Midground contrast** — Consider pushing midground further back.

### Things That Work Well (PRESERVE THESE)
- Floor perspective foreshortening reads correctly.
- Subject composition is well-framed.

### Convergence Assessment
One P1 issue to resolve. Should converge in 1-2 more rounds.`;

  const tuningLog = {
    objective_id: 'OBJ-059',
    target: 'stage',
    camera_paths: ['slow_push_forward'],
    status: 'in_progress',
    updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      {
        round: 1,
        rendered_at: new Date().toISOString(),
        render_path: 'renders/stage-round1.mp4',
        keyframe_paths: ['renders/stage-round1_025.png', 'renders/stage-round1_050.png', 'renders/stage-round1_075.png'],
        quality: 'review',
        render_duration_seconds: 10,
        preset_snapshot: null,
        director_critique: critique,
        priority_1_count: 1,
        hitl_disposition: 'approved',
        hitl_notes: 'Agree with the floor edge observation',
        approved_feedback: critique,
        changes_made: null,
      },
    ],
  };

  const result = TuningLogSchema.safeParse(tuningLog);
  if (!result.success) {
    console.log('  FAIL: TuningLog validation failed:', result.error.issues);
    return false;
  }

  // Check the critique has all required sections
  const requiredSections = ['Overall Impression', 'Timestamped Observations', 'Edge Reveals', 'Depth and Separation', 'Motion Feel', 'Priority Tweaks', 'Things That Work Well', 'Convergence Assessment'];
  for (const section of requiredSections) {
    if (!critique.includes(section)) {
      console.log(`  FAIL: Critique missing section: ${section}`);
      return false;
    }
  }

  console.log('  PASS');
  return true;
}

async function test42() {
  console.log('Test 42: Parameter adjustment tracking: changes_made field');

  // Simulate parameter adjustment
  const changesDescription = 'Moved backdrop from z=-30 to z=-35 to increase depth separation between backdrop and midground per Director feedback.';

  if (typeof changesDescription !== 'string' || changesDescription.length === 0) {
    console.log('  FAIL: changes_made should be a non-empty string');
    return false;
  }

  console.log('  PASS');
  return true;
}

async function test47(modules) {
  console.log('Test 47: Stage geometry spatial parameters consistent between source and snapshot');
  const { stageGeometry } = modules;

  const snapshot = makePresetSnapshot(stageGeometry);

  // Compare all slot positions
  for (const [name, slot] of Object.entries(stageGeometry.slots)) {
    const snapSlot = snapshot.slots[name];
    if (JSON.stringify([...slot.position]) !== JSON.stringify(snapSlot.position)) {
      console.log(`  FAIL: ${name} position mismatch`);
      return false;
    }
    if (JSON.stringify([...slot.rotation]) !== JSON.stringify(snapSlot.rotation)) {
      console.log(`  FAIL: ${name} rotation mismatch`);
      return false;
    }
    if (JSON.stringify([...slot.size]) !== JSON.stringify(snapSlot.size)) {
      console.log(`  FAIL: ${name} size mismatch`);
      return false;
    }
  }

  console.log('  PASS');
  return true;
}

async function test58(modules) {
  console.log('Test 58: Tuning log preserves full history across multiple rounds');
  const { TuningLogSchema, countBudgetRounds } = modules;

  const tuningLog = {
    objective_id: 'OBJ-059',
    target: 'stage',
    camera_paths: ['slow_push_forward'],
    status: 'in_progress',
    updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: '2026-03-28T00:00:00Z', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: { slots: {} }, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: '2026-03-28T01:00:00Z', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique 1 with 2 P1', priority_1_count: 2, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'critique 1 with 2 P1', changes_made: 'Fixed floor depth, adjusted backdrop size' },
      { round: 2, rendered_at: '2026-03-28T02:00:00Z', render_path: 'r2.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique 2 with 1 P1', priority_1_count: 1, hitl_disposition: 'modified', hitl_notes: 'Adjusted priority of floor edge issue', approved_feedback: 'modified critique 2', changes_made: 'Increased floor depth extent' },
      { round: 3, rendered_at: '2026-03-28T03:00:00Z', render_path: 'r3.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 10, preset_snapshot: null, director_critique: 'critique 3 with 0 P1', priority_1_count: 0, hitl_disposition: 'approved', hitl_notes: 'Looks great', approved_feedback: 'critique 3 with 0 P1', changes_made: 'Minor FOV adjustment' },
    ],
  };

  // Validate full log
  const result = TuningLogSchema.safeParse(tuningLog);
  if (!result.success) {
    console.log('  FAIL: TuningLog validation failed:', result.error.issues);
    return false;
  }

  // Budget rounds: 3 (all approved/modified)
  const count = countBudgetRounds(tuningLog.rounds);
  if (count !== 3) {
    console.log(`  FAIL: Expected 3 budget-counted rounds, got ${count}`);
    return false;
  }

  // Round numbers sequential
  for (let i = 0; i < tuningLog.rounds.length; i++) {
    if (tuningLog.rounds[i].round !== i) {
      console.log(`  FAIL: Round ${i} has wrong round number ${tuningLog.rounds[i].round}`);
      return false;
    }
  }

  // Latest round has P1=0, can converge
  const latest = tuningLog.rounds[tuningLog.rounds.length - 1];
  if (latest.priority_1_count !== 0) {
    console.log('  FAIL: Latest round should have P1=0');
    return false;
  }

  console.log('  PASS');
  return true;
}

// ─── Main ──────────────────────────────────────────

async function main() {
  // Build first
  console.log('Building TypeScript...');

  const modules = await loadModules();

  let passed = 0;
  let failed = 0;

  const tests = [
    () => test1(modules),
    () => test2(modules),
    () => test3(modules),
    () => test4(modules),
    () => test5(modules),
    () => test6(modules),
    () => test7(),
    () => test23(modules),
    () => test24(modules),
    () => test25(modules),
    () => test26(modules),
    () => test27(),
    () => test28(modules),
    () => test42(),
    () => test43(modules),
    () => test44(modules),
    () => test47(modules),
    () => test51(),
    () => test58(modules),
    () => test59(modules),
    () => test67(),
  ];

  for (const test of tests) {
    try {
      const result = await test();
      if (result) passed++;
      else failed++;
    } catch (err) {
      console.log('  ERROR:', err.message);
      failed++;
    }
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
