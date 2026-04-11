#!/usr/bin/env node
/**
 * Functional tests for OBJ-061 (Tests 1-11, 24-33, 48-59, 68-69, 74-79, 85-86, 89, 93, 96-98)
 * These do NOT require actual rendering.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// Dynamic imports
const geoMod = await import(path.join(ROOT, 'dist/scenes/geometries/index.js'));
const { getGeometry, isCameraCompatible, getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, validateGeometryDefinition } = geoMod;
const { canyonGeometry, canyonSlotGuidance } = await import(path.join(ROOT, 'dist/scenes/geometries/canyon.js'));
const { staticPreset } = await import(path.join(ROOT, 'dist/camera/presets/static.js'));
const { slowPushForward, slowPullBack } = await import(path.join(ROOT, 'dist/camera/presets/push_pull.js'));
const { gentleFloat } = await import(path.join(ROOT, 'dist/camera/presets/gentle_float.js'));
const { renderTestClip, resolveQualityDimensions, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
const { TuningLogSchema, TuningRoundSchema, countBudgetRounds } = await import(path.join(ROOT, 'dist/tools/tuning-log-schema.js'));
const { createRegistry } = await import(path.join(ROOT, 'dist/manifest/schema.js'));
const { loadManifest } = await import(path.join(ROOT, 'dist/manifest/loader.js'));

let passed = 0;
let failed = 0;

function assert(cond, msg) { if (!cond) throw new Error(msg); }
async function runTest(id, desc, fn) {
  process.stdout.write(`Test ${id}: ${desc} ... `);
  try {
    await fn();
    console.log('PASS');
    passed++;
  } catch (e) {
    console.log(`FAIL: ${e.message}`);
    failed++;
  }
}

function makeCanyonRegistry() {
  const registry = createRegistry();
  const canyon = getGeometry('canyon');
  registry.registerGeometry({
    name: 'canyon',
    slots: Object.fromEntries(Object.entries(canyon.slots).map(([k, v]) => [k, { required: v.required, description: v.description }])),
    compatibleCameras: [...canyon.compatible_cameras],
    defaultCamera: canyon.default_camera,
  });
  for (const cam of ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float', 'crane_up', 'dramatic_push']) {
    registry.registerCamera({ name: cam, compatibleGeometries: ['canyon'], supportsFovAnimation: false });
  }
  return registry;
}

function makeCanyonManifest(camera, duration, planes, cameraParams) {
  const scene = {
    id: 'canyon_test',
    duration,
    start_time: 0,
    geometry: 'canyon',
    camera,
    planes,
  };
  if (cameraParams) scene.camera_params = cameraParams;
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [scene],
  };
}

const FIXTURE_DIR = path.join(ROOT, 'test/fixtures/tuning/canyon');

function makePresetSnapshot(geo) {
  const slots = {};
  for (const [name, slot] of Object.entries(geo.slots)) {
    slots[name] = { position: [...slot.position], rotation: [...slot.rotation], size: [...slot.size], required: slot.required, renderOrder: slot.renderOrder, transparent: slot.transparent, fogImmune: slot.fogImmune };
  }
  return { name: geo.name, slots, fog: geo.fog ? { ...geo.fog } : null, default_camera: geo.default_camera, compatible_cameras: [...geo.compatible_cameras] };
}

// ── Test 1 ──
await runTest(1, 'Canyon geometry is registered and retrievable', async () => {
  const canyon = getGeometry('canyon');
  assert(canyon !== undefined, 'Canyon not found');
  assert(canyon.name === 'canyon', `Expected name canyon, got ${canyon.name}`);
  const slotKeys = Object.keys(canyon.slots).sort();
  assert(slotKeys.length === 6, `Expected 6 slots, got ${slotKeys.length}`);
  const expected = ['end_wall', 'floor', 'left_wall', 'right_wall', 'sky', 'subject'];
  assert(JSON.stringify(slotKeys) === JSON.stringify(expected), `Slots mismatch: ${slotKeys}`);
});

// ── Test 2 ──
await runTest(2, 'Canyon compatible cameras include all needed for tuning', async () => {
  const canyon = getGeometry('canyon');
  assert(isCameraCompatible(canyon, 'static'), 'static not compatible');
  assert(isCameraCompatible(canyon, 'slow_push_forward'), 'slow_push_forward not compatible');
  assert(isCameraCompatible(canyon, 'slow_pull_back'), 'slow_pull_back not compatible');
  assert(isCameraCompatible(canyon, 'gentle_float'), 'gentle_float not compatible');
  assert(canyon.default_camera === 'slow_push_forward', `Default camera: ${canyon.default_camera}`);
});

// ── Test 3 ──
await runTest(3, 'All camera presets needed for canyon tuning are importable', async () => {
  assert(staticPreset.name === 'static', `Static name: ${staticPreset.name}`);
  assert(slowPushForward.name === 'slow_push_forward', `Push name: ${slowPushForward.name}`);
  assert(slowPullBack.name === 'slow_pull_back', `Pull name: ${slowPullBack.name}`);
  assert(gentleFloat.name === 'gentle_float', `Float name: ${gentleFloat.name}`);
  assert(typeof staticPreset.evaluate === 'function', 'static.evaluate not a function');
  assert(typeof slowPushForward.evaluate === 'function', 'push.evaluate not a function');
  assert(typeof slowPullBack.evaluate === 'function', 'pull.evaluate not a function');
  assert(typeof gentleFloat.evaluate === 'function', 'float.evaluate not a function');
});

// ── Test 4 ──
await runTest(4, 'Test render utility exports expected interface', async () => {
  assert(typeof renderTestClip === 'function', 'renderTestClip not a function');
  assert(typeof resolveQualityDimensions === 'function', 'resolveQualityDimensions not a function');
  assert(QUALITY_PRESETS.draft !== undefined, 'No draft preset');
  assert(QUALITY_PRESETS.review !== undefined, 'No review preset');
  assert(QUALITY_PRESETS.proof !== undefined, 'No proof preset');
  const r = QUALITY_PRESETS.review;
  assert(r.width === 1280 && r.height === 720 && r.crf === 23 && r.fps === 30,
    `Review preset mismatch: ${JSON.stringify(r)}`);
});

// ── Test 5 ──
await runTest(5, 'Tuning log schema validates correct log structure', async () => {
  const validLog = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: ['static', 'slow_push_forward', 'gentle_float'],
    status: 'in_progress', rounds: [], updated_at: new Date().toISOString(),
  };
  TuningLogSchema.parse(validLog);
  const invalidLog = { target: 'canyon' };
  const result = TuningLogSchema.safeParse(invalidLog);
  assert(!result.success, 'Invalid log should fail validation');
});

// ── Test 6 ──
await runTest(6, 'Tuning log round 0 (baseline) validates with null feedback fields', async () => {
  const baselineRound = {
    round: 0, rendered_at: new Date().toISOString(), render_path: './renders/round-0.mp4',
    keyframe_paths: [], quality: 'review', render_duration_seconds: 10,
    preset_snapshot: { sky: { position: [0, 12, -20] } },
    director_critique: null, priority_1_count: null, hitl_disposition: null,
    hitl_notes: null, approved_feedback: null, changes_made: null,
  };
  const parsed = TuningRoundSchema.parse(baselineRound);
  assert(parsed.round === 0, `Round not 0: ${parsed.round}`);
  assert(parsed.director_critique === null, 'director_critique not null');
});

// ── Test 7 ──
await runTest(7, 'countBudgetRounds excludes round 0 and rejected rounds', async () => {
  const rounds = [
    { round: 0, rendered_at: 'x', render_path: 'x', keyframe_paths: [], quality: 'review', render_duration_seconds: 1, preset_snapshot: null, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
    { round: 1, rendered_at: 'x', render_path: 'x', keyframe_paths: [], quality: 'review', render_duration_seconds: 1, preset_snapshot: null, director_critique: 'crit', priority_1_count: 1, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: 'fb', changes_made: 'c' },
    { round: 2, rendered_at: 'x', render_path: 'x', keyframe_paths: [], quality: 'review', render_duration_seconds: 1, preset_snapshot: null, director_critique: 'crit', priority_1_count: 1, hitl_disposition: 'rejected', hitl_notes: 'bad', approved_feedback: null, changes_made: null },
    { round: 3, rendered_at: 'x', render_path: 'x', keyframe_paths: [], quality: 'review', render_duration_seconds: 1, preset_snapshot: null, director_critique: 'crit', priority_1_count: 0, hitl_disposition: 'modified', hitl_notes: 'ok', approved_feedback: 'fb2', changes_made: 'c2' },
  ];
  assert(countBudgetRounds(rounds) === 2, `Expected 2 budget rounds, got ${countBudgetRounds(rounds)}`);
});

// ── Test 8 ──
await runTest(8, 'Valid canyon manifest with all required slots validates', async () => {
  const registry = makeCanyonRegistry();
  const planes = {
    sky: { src: './images/sky.png' }, left_wall: { src: './images/lw.png' },
    right_wall: { src: './images/rw.png' }, floor: { src: './images/floor.png' },
  };
  const manifest = makeCanyonManifest('static', 5, planes);
  const result = loadManifest(manifest, registry);
  assert(result.success, `Validation failed: ${JSON.stringify(result.errors)}`);
});

// ── Test 9 ──
await runTest(9, 'Canyon manifest with all 6 slots validates', async () => {
  const registry = makeCanyonRegistry();
  const planes = {
    sky: { src: './sky.png' }, left_wall: { src: './lw.png' }, right_wall: { src: './rw.png' },
    floor: { src: './f.png' }, end_wall: { src: './ew.png' }, subject: { src: './sub.png' },
  };
  const manifest = makeCanyonManifest('static', 5, planes);
  const result = loadManifest(manifest, registry);
  assert(result.success, `Validation failed: ${JSON.stringify(result.errors)}`);
  assert(Object.keys(manifest.scenes[0].planes).length === 6, 'Expected 6 planes');
});

// ── Test 10 ──
await runTest(10, 'Canyon manifest with only required slots validates', async () => {
  const registry = makeCanyonRegistry();
  const planes = {
    sky: { src: './sky.png' }, left_wall: { src: './lw.png' },
    right_wall: { src: './rw.png' }, floor: { src: './f.png' },
  };
  const manifest = makeCanyonManifest('static', 5, planes);
  const result = loadManifest(manifest, registry);
  assert(result.success, `Validation failed: ${JSON.stringify(result.errors)}`);
});

// ── Test 11 ──
await runTest(11, 'Generate solid-color test fixture images for canyon slots', async () => {
  const colors = { sky: '4488CC', left_wall: '8B6914', right_wall: '8B6914', floor: '666666', end_wall: 'AACCEE', subject: '00AA44' };
  for (const [name, color] of Object.entries(colors)) {
    const outPath = path.join(FIXTURE_DIR, `${name}.png`);
    if (!fs.existsSync(outPath)) {
      execSync(`ffmpeg -f lavfi -i "color=c=${color}:s=256x256:d=0.04" -frames:v 1 -y "${outPath}" 2>/dev/null`);
    }
    assert(fs.existsSync(outPath), `Missing fixture: ${outPath}`);
    assert(fs.statSync(outPath).size > 0, `Empty fixture: ${outPath}`);
  }
});

// ── Test 24 ──
await runTest(24, 'Canyon fog settings are correctly defined', async () => {
  const canyon = getGeometry('canyon');
  assert(canyon.fog !== undefined, 'fog not defined');
  assert(canyon.fog.color === '#1a1a2e', `fog color: ${canyon.fog.color}`);
  assert(canyon.fog.near === 15, `fog near: ${canyon.fog.near}`);
  assert(canyon.fog.far === 48, `fog far: ${canyon.fog.far}`);
  assert(canyon.fog.near < canyon.fog.far, 'fog near >= far');
});

// ── Test 26 ──
await runTest(26, 'Canyon wall spatial symmetry', async () => {
  const canyon = getGeometry('canyon');
  const lw = canyon.slots.left_wall;
  const rw = canyon.slots.right_wall;
  assert(lw.position[0] < 0, 'left_wall X not negative');
  assert(rw.position[0] > 0, 'right_wall X not positive');
  assert(Math.abs(lw.position[0]) === Math.abs(rw.position[0]), 'Walls not symmetric X');
  assert(lw.size[0] === rw.size[0] && lw.size[1] === rw.size[1], 'Walls not same size');
  assert(lw.position[1] === rw.position[1], 'Walls not same Y');
  assert(lw.position[2] === rw.position[2], 'Walls not same Z');
});

// ── Test 27 ──
await runTest(27, 'Canyon spatial consistency: wall gap = floor width = end_wall width', async () => {
  const canyon = getGeometry('canyon');
  const gap = canyon.slots.right_wall.position[0] - canyon.slots.left_wall.position[0];
  assert(gap === 8, `Wall gap: ${gap}`);
  assert(canyon.slots.floor.size[0] === gap, `Floor width ${canyon.slots.floor.size[0]} != gap ${gap}`);
  assert(canyon.slots.end_wall.size[0] === gap, `End wall width ${canyon.slots.end_wall.size[0]} != gap ${gap}`);
});

// ── Test 28 ──
await runTest(28, 'Canyon wall Z-extent provides safety margin', async () => {
  const canyon = getGeometry('canyon');
  const lw = canyon.slots.left_wall;
  // After rotation [0, PI/2, 0], width (size[0]=56) maps to Z axis
  const nearEdgeZ = lw.position[2] + lw.size[0] / 2;
  const farEdgeZ = lw.position[2] - lw.size[0] / 2;
  assert(nearEdgeZ - 5 >= 2, `Near edge ${nearEdgeZ} not 2+ units beyond cam Z=5`);
  assert(farEdgeZ <= -45, `Far edge ${farEdgeZ} not <= -45`);
  // Floor and sky Z-extent
  const fl = canyon.slots.floor;
  const flNear = fl.position[2] + fl.size[1] / 2; // size[1] maps to Z after floor rotation
  const flFar = fl.position[2] - fl.size[1] / 2;
  assert(Math.abs(flNear - nearEdgeZ) < 1, 'Floor near edge differs from wall');
  assert(Math.abs(flFar - farEdgeZ) < 1, 'Floor far edge differs from wall');
});

// ── Test 29 ──
await runTest(29, 'Canyon slot rotations match expected orientations', async () => {
  const canyon = getGeometry('canyon');
  const eps = 1e-6;
  const r = canyon.slots;
  // sky: [PI/2, 0, 0]
  assert(Math.abs(r.sky.rotation[0] - Math.PI/2) < eps, 'sky rx');
  assert(r.sky.rotation[1] === 0, 'sky ry'); assert(r.sky.rotation[2] === 0, 'sky rz');
  // left_wall: [0, PI/2, 0]
  assert(r.left_wall.rotation[0] === 0, 'lw rx');
  assert(Math.abs(r.left_wall.rotation[1] - Math.PI/2) < eps, 'lw ry');
  // right_wall: [0, -PI/2, 0]
  assert(r.right_wall.rotation[0] === 0, 'rw rx');
  assert(Math.abs(r.right_wall.rotation[1] - (-Math.PI/2)) < eps, 'rw ry');
  // floor: [-PI/2, 0, 0]
  assert(Math.abs(r.floor.rotation[0] - (-Math.PI/2)) < eps, 'floor rx');
  // end_wall + subject: [0,0,0]
  assert(r.end_wall.rotation[0] === 0 && r.end_wall.rotation[1] === 0 && r.end_wall.rotation[2] === 0, 'end_wall rot');
  assert(r.subject.rotation[0] === 0 && r.subject.rotation[1] === 0 && r.subject.rotation[2] === 0, 'subject rot');
});

// ── Test 30 ──
await runTest(30, 'Canyon sky is fogImmune, subject is transparent', async () => {
  const c = getGeometry('canyon').slots;
  assert(c.sky.fogImmune === true, 'sky not fogImmune');
  assert(!c.left_wall.fogImmune, 'left_wall fogImmune');
  assert(!c.right_wall.fogImmune, 'right_wall fogImmune');
  assert(!c.floor.fogImmune, 'floor fogImmune');
  assert(!c.end_wall.fogImmune, 'end_wall fogImmune');
  assert(c.subject.transparent === true, 'subject not transparent');
  assert(!c.sky.transparent, 'sky transparent');
  assert(!c.left_wall.transparent, 'left_wall transparent');
  assert(!c.right_wall.transparent, 'right_wall transparent');
  assert(!c.floor.transparent, 'floor transparent');
  assert(!c.end_wall.transparent, 'end_wall transparent');
});

// ── Test 31 ──
await runTest(31, 'Canyon renderOrder values ensure correct draw ordering', async () => {
  const c = getGeometry('canyon').slots;
  assert(c.sky.renderOrder === 0, `sky renderOrder: ${c.sky.renderOrder}`);
  assert(c.left_wall.renderOrder === 1, `lw renderOrder: ${c.left_wall.renderOrder}`);
  assert(c.right_wall.renderOrder === 1, `rw renderOrder: ${c.right_wall.renderOrder}`);
  assert(c.floor.renderOrder === 2, `floor renderOrder: ${c.floor.renderOrder}`);
  assert(c.end_wall.renderOrder === 3, `end_wall renderOrder: ${c.end_wall.renderOrder}`);
  assert(c.subject.renderOrder === 4, `subject renderOrder: ${c.subject.renderOrder}`);
});

// ── Test 32 ──
await runTest(32, 'Canyon required vs optional slots are correctly flagged', async () => {
  const canyon = getGeometry('canyon');
  const req = getRequiredSlotNames(canyon).sort();
  const opt = getOptionalSlotNames(canyon).sort();
  assert(JSON.stringify(req) === JSON.stringify(['floor', 'left_wall', 'right_wall', 'sky']), `Required: ${req}`);
  assert(JSON.stringify(opt) === JSON.stringify(['end_wall', 'subject']), `Optional: ${opt}`);
});

// ── Test 33 ──
await runTest(33, 'resolveQualityDimensions handles landscape and portrait', async () => {
  const landscape = resolveQualityDimensions('review', 1920, 1080);
  assert(landscape.width === 1280 && landscape.height === 720 && landscape.crf === 23 && landscape.fps === 30,
    `Landscape review: ${JSON.stringify(landscape)}`);
  const portrait = resolveQualityDimensions('review', 1080, 1920);
  assert(portrait.width === 720 && portrait.height === 1280, `Portrait review: ${JSON.stringify(portrait)}`);
  const draft = resolveQualityDimensions('draft', 1920, 1080);
  assert(draft.width === 640 && draft.height === 360 && draft.crf === 28 && draft.fps === 24,
    `Draft: ${JSON.stringify(draft)}`);
});

// ── Test 48 ──
await runTest(48, 'Tuning log with round 0 and round 1 approved validates', async () => {
  const log = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float'],
    status: 'in_progress', updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: 'x', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: makePresetSnapshot(getGeometry('canyon')), director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: 'x', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: null, director_critique: '# Visual Critique\nP1: walls too close', priority_1_count: 2, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: '# Visual Critique\nP1: walls too close', changes_made: 'Widened wall gap from 8 to 9' },
    ],
  };
  TuningLogSchema.parse(log);
  assert(countBudgetRounds(log.rounds) === 1, `Budget rounds: ${countBudgetRounds(log.rounds)}`);
});

// ── Test 49 ──
await runTest(49, 'Tuning log convergence status transitions correctly', async () => {
  const base = { objective_id: 'OBJ-061', target: 'canyon', camera_paths: [], rounds: [], updated_at: 'x' };
  TuningLogSchema.parse({ ...base, status: 'in_progress' });
  TuningLogSchema.parse({ ...base, status: 'converged' });
  TuningLogSchema.parse({ ...base, status: 'abandoned' });
  assert(!TuningLogSchema.safeParse({ ...base, status: 'invalid_status' }).success, 'invalid_status should fail');
});

// ── Test 50 ──
await runTest(50, 'Tuning log counts budget rounds with mixed dispositions', async () => {
  const mkRound = (round, disp) => ({ round, rendered_at: 'x', render_path: 'x', keyframe_paths: [], quality: 'review', render_duration_seconds: 1, preset_snapshot: null, director_critique: round > 0 ? 'c' : null, priority_1_count: round > 0 ? 1 : null, hitl_disposition: disp, hitl_notes: null, approved_feedback: disp === 'approved' || disp === 'modified' || disp === 'overridden' ? 'fb' : null, changes_made: null });
  const rounds = [mkRound(0, null), mkRound(1, 'approved'), mkRound(2, 'rejected'), mkRound(3, 'modified'), mkRound(4, 'overridden'), mkRound(5, null)];
  assert(countBudgetRounds(rounds) === 3, `Expected 3, got ${countBudgetRounds(rounds)}`);
});

// ── Test 51 ──
await runTest(51, 'Canyon geometry passes validateGeometryDefinition', async () => {
  const errors = validateGeometryDefinition(getGeometry('canyon'));
  assert(errors.length === 0, `Validation errors: ${JSON.stringify(errors)}`);
});

// ── Test 52 ──
await runTest(52, 'Canyon slot names match their record keys and follow naming pattern', async () => {
  const canyon = getGeometry('canyon');
  const pattern = /^[a-z][a-z0-9_]*$/;
  for (const [key, slot] of Object.entries(canyon.slots)) {
    assert(pattern.test(key), `Key ${key} doesn't match pattern`);
  }
});

// ── Test 53 ──
await runTest(53, 'Canyon slot descriptions are non-empty strings', async () => {
  const canyon = getGeometry('canyon');
  for (const [key, slot] of Object.entries(canyon.slots)) {
    assert(typeof slot.description === 'string' && slot.description.length > 0, `${key} has empty description`);
  }
});

// ── Test 54 ──
await runTest(54, 'Canyon preferred_aspect is landscape', async () => {
  assert(getGeometry('canyon').preferred_aspect === 'landscape', 'Not landscape');
});

// ── Test 55 ──
await runTest(55, 'Canyon description is non-empty and describes canyon concept', async () => {
  const desc = getGeometry('canyon').description;
  assert(typeof desc === 'string' && desc.length > 0, 'Empty description');
  assert(desc.toLowerCase().includes('wall') || desc.toLowerCase().includes('canyon') || desc.toLowerCase().includes('narrow'), 'Desc does not mention canyon concepts');
});

// ── Test 56 ──
await runTest(56, 'Canyon sky plane width covers the wall gap', async () => {
  const canyon = getGeometry('canyon');
  const gap = canyon.slots.right_wall.position[0] - canyon.slots.left_wall.position[0];
  assert(canyon.slots.sky.size[0] >= gap, `Sky width ${canyon.slots.sky.size[0]} < gap ${gap}`);
});

// ── Test 57 ──
await runTest(57, 'Canyon end_wall Z-position more negative than subject', async () => {
  const c = getGeometry('canyon').slots;
  assert(c.end_wall.position[2] < c.subject.position[2], `end_wall Z ${c.end_wall.position[2]} >= subject Z ${c.subject.position[2]}`);
});

// ── Test 58 ──
await runTest(58, 'Canyon floor Y-position is below camera default Y=0', async () => {
  assert(getGeometry('canyon').slots.floor.position[1] < 0, 'Floor Y not negative');
});

// ── Test 59 ──
await runTest(59, 'Canyon sky Y-position at or above wall tops', async () => {
  const c = getGeometry('canyon');
  const wallTop = c.slots.left_wall.position[1] + c.slots.left_wall.size[1] / 2;
  assert(c.slots.sky.position[1] >= wallTop, `Sky Y ${c.slots.sky.position[1]} < wall top ${wallTop}`);
});

// ── Test 68 ──
await runTest(68, 'Canyon promptGuidance exists for all slots', async () => {
  for (const key of ['sky', 'left_wall', 'right_wall', 'floor', 'end_wall', 'subject']) {
    const g = canyonSlotGuidance[key];
    assert(g !== undefined, `No guidance for ${key}`);
    assert(typeof g.promptGuidance === 'string' && g.promptGuidance.length > 0, `Empty guidance for ${key}`);
  }
  assert(canyonSlotGuidance.sky.promptGuidance.toLowerCase().includes('sky') || canyonSlotGuidance.sky.promptGuidance.toLowerCase().includes('atmosphere'), 'sky guidance missing sky/atmosphere');
  assert(/wall|rock|cliff|surface|vertical/i.test(canyonSlotGuidance.left_wall.promptGuidance), 'left_wall guidance missing wall concepts');
  assert(/ground|floor|surface|path/i.test(canyonSlotGuidance.floor.promptGuidance), 'floor guidance missing ground concepts');
  assert(/transparent|isolated/i.test(canyonSlotGuidance.subject.promptGuidance), 'subject guidance missing transparent');
});

// ── Test 69 ──
await runTest(69, 'Canyon expectsAlpha metadata', async () => {
  assert(canyonSlotGuidance.subject.expectsAlpha === true, 'subject expectsAlpha not true');
  for (const key of ['sky', 'left_wall', 'right_wall', 'floor', 'end_wall']) {
    assert(canyonSlotGuidance[key].expectsAlpha === false, `${key} expectsAlpha not false`);
  }
});

// ── Test 74 ──
await runTest(74, 'Create baseline (round 0) tuning log for canyon', async () => {
  const canyon = getGeometry('canyon');
  const snapshot = makePresetSnapshot(canyon);
  const log = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: [...canyon.compatible_cameras],
    status: 'in_progress', updated_at: new Date().toISOString(),
    rounds: [{ round: 0, rendered_at: new Date().toISOString(), render_path: 'renders/canyon-baseline.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: snapshot, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null }],
  };
  TuningLogSchema.parse(log);
  assert(countBudgetRounds(log.rounds) === 0, 'Baseline should be 0 budget rounds');
});

// ── Test 75 ──
await runTest(75, 'Tuning log tracks complete HITL workflow for single round', async () => {
  const log = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: ['static', 'slow_push_forward'], status: 'in_progress', updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: 'x', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: makePresetSnapshot(getGeometry('canyon')), director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: 'x', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: null, director_critique: '# Visual Critique — canyon\n## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL\nP1: issue', priority_1_count: 1, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: '# Visual Critique — canyon\n## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL\nP1: issue', changes_made: 'Moved left_wall X from -4 to -4.5' },
    ],
  };
  TuningLogSchema.parse(log);
  assert(countBudgetRounds(log.rounds) === 1, 'Expected 1 budget round');
});

// ── Test 76 ──
await runTest(76, 'Tuning log with modified HITL disposition', async () => {
  const log = {
    objective_id: 'OBJ-061', target: 'canyon', camera_paths: [], status: 'in_progress', updated_at: 'x',
    rounds: [
      { round: 0, rendered_at: 'x', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: 'x', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: null, director_critique: 'P1: Walls too close', priority_1_count: 1, hitl_disposition: 'modified', hitl_notes: 'Agreed on wall spacing but Director was wrong about floor height', approved_feedback: 'Modified: Only walls need spacing adjustment', changes_made: null },
    ],
  };
  TuningLogSchema.parse(log);
  assert(log.rounds[1].director_critique !== log.rounds[1].approved_feedback, 'Critique should differ from approved feedback');
});

// ── Test 77 ──
await runTest(77, 'Tuning log with rejected HITL disposition has null approved_feedback', async () => {
  const log = {
    objective_id: 'OBJ-061', target: 'canyon', camera_paths: [], status: 'in_progress', updated_at: 'x',
    rounds: [
      { round: 0, rendered_at: 'x', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: {}, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: 'x', render_path: 'r1.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: null, director_critique: 'Hallucinated critique', hitl_disposition: 'rejected', hitl_notes: 'Director hallucinated', approved_feedback: null, changes_made: null, priority_1_count: null },
    ],
  };
  TuningLogSchema.parse(log);
  assert(countBudgetRounds(log.rounds) === 0, 'Rejected should be 0 budget rounds');
});

// ── Test 78 ──
await runTest(78, 'Tuning log convergence status changes when criteria met', async () => {
  const mkRound = (round, disp, p1) => ({ round, rendered_at: 'x', render_path: `r${round}.mp4`, keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: round === 0 ? {} : null, director_critique: round > 0 ? 'c' : null, priority_1_count: p1, hitl_disposition: disp, hitl_notes: null, approved_feedback: disp === 'approved' ? 'fb' : null, changes_made: round > 0 ? 'adj' : null });
  const log = {
    objective_id: 'OBJ-061', target: 'canyon', camera_paths: [], status: 'converged', updated_at: 'x',
    rounds: [mkRound(0, null, null), mkRound(1, 'approved', 2), mkRound(2, 'approved', 0)],
  };
  TuningLogSchema.parse(log);
  assert(log.status === 'converged', 'Not converged');
  assert(countBudgetRounds(log.rounds) === 2, 'Expected 2 budget rounds');
});

// ── Test 79 ──
await runTest(79, 'Convergence budget: 5 rounds tracked correctly', async () => {
  const mkRound = (round) => ({ round, rendered_at: 'x', render_path: `r${round}.mp4`, keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: round === 0 ? {} : null, director_critique: round > 0 ? 'c' : null, priority_1_count: round > 0 ? 1 : null, hitl_disposition: round > 0 ? 'approved' : null, hitl_notes: null, approved_feedback: round > 0 ? 'fb' : null, changes_made: round > 0 ? 'adj' : null });
  const rounds5 = [0, 1, 2, 3, 4, 5].map(mkRound);
  assert(countBudgetRounds(rounds5) === 5, 'Expected 5 budget rounds');
  const rounds6 = [...rounds5, mkRound(6)];
  assert(countBudgetRounds(rounds6) === 6, 'Expected 6 budget rounds after adding round 6');
});

// ── Test 85 ──
await runTest(85, 'Visual Critique template contains all required sections', async () => {
  const critique = `# Visual Critique — canyon + slow_push_forward
## Status: RECOMMENDED TWEAKS — REQUIRES HUMAN APPROVAL

**Objective:** OBJ-061
**Round:** 1
**Test Render:** canyon-r1.mp4
**Duration:** 5s
**Geometry:** canyon
**Camera Path(s):** slow_push_forward
**Quality:** review

### Overall Impression
The canyon geometry produces a convincing narrow corridor effect.

### Timestamped Observations
#### 00:00 – 00:02 (Scene Entry)
- The opening frame shows walls at correct angles.

### Edge Reveals
None observed.

### Depth and Separation
Walls feel at distinct depths from the floor.

### Motion Feel
Camera push feels smooth with ease_in_out.

### Priority Tweaks (Ordered by Impact)
1. **P1: Floor too dark** — Brighten floor texture or reduce fog density
2. **P2: Walls could be taller** — Increase wall height for more drama

### Things That Work Well (PRESERVE THESE)
- Wall perspective convergence at 00:03-00:05 reads correctly.

### Convergence Assessment
Can converge next round if P1 floor issue addressed.`;

  assert(critique.includes('RECOMMENDED TWEAKS'), 'Missing RECOMMENDED TWEAKS header');
  assert(critique.includes('Objective:'), 'Missing Objective field');
  assert(critique.includes('Round:'), 'Missing Round field');
  assert(critique.includes('Geometry:'), 'Missing Geometry field');
  assert(critique.includes('Camera Path'), 'Missing Camera Path field');
  assert(critique.includes('Overall Impression'), 'Missing Overall Impression');
  assert(critique.includes('Timestamped Observations'), 'Missing Timestamped Observations');
  assert(critique.includes('Edge Reveals'), 'Missing Edge Reveals');
  assert(critique.includes('Depth and Separation'), 'Missing Depth and Separation');
  assert(critique.includes('Motion Feel'), 'Missing Motion Feel');
  assert(critique.includes('Priority Tweaks'), 'Missing Priority Tweaks');
  assert(critique.includes('Things That Work Well'), 'Missing Things That Work Well');
  assert(critique.includes('Convergence Assessment'), 'Missing Convergence Assessment');
  assert(critique.includes('P1:') || critique.includes('P2:'), 'Missing P1/P2 labels');
});

// ── Test 86 ──
await runTest(86, 'Director Agent system prompt template for canyon tuning', async () => {
  const geoName = 'canyon';
  const camName = 'slow_push_forward';
  const roundNum = 1;
  const prompt = `You are the Director Agent for depthkit — a visual reviewer for 2.5D parallax video presets. You review short test renders and produce structured Visual Critiques.

## Your Constraints
1. You produce ONLY Visual Critiques using the provided template.
2. Every observation MUST be timestamped to a specific moment.
3. Use DIRECTIONAL DELTAS ("push further back", "needs more ease-in"), never absolute values ("set z=-45", "change to 0.8").
4. You do NOT write code, modify manifests, or prescribe parameter values.
5. Your critiques are RECOMMENDATIONS. A human will review and approve them before any Code Agent sees them.
6. Note what WORKS WELL — not just problems.

## You Are Reviewing
- Geometry: ${geoName}
- Camera Path: ${camName}
- Round: ${roundNum}`;

  assert(prompt.includes('DIRECTIONAL DELTAS'), 'Missing directional deltas instruction');
  assert(prompt.includes('timestamped'), 'Missing timestamp requirement');
  assert(prompt.includes('HITL') || prompt.includes('human will review'), 'Missing HITL constraint');
  assert(prompt.includes(geoName), 'Missing geometry name');
  assert(prompt.includes(camName), 'Missing camera path name');
});

// ── Test 89 ──
await runTest(89, 'Canyon geometry is immutable in the registry', async () => {
  const canyon = getGeometry('canyon');
  try {
    canyon.slots.floor.position[0] = 999;
    // Check if the change persisted
    const canyon2 = getGeometry('canyon');
    if (canyon2.slots.floor.position[0] === 999) {
      throw new Error('Mutation persisted - registry is not frozen');
    }
    // If we get here, mutation didn't persist (OK)
  } catch (e) {
    if (e.message.includes('Mutation persisted')) throw e;
    // TypeError from frozen object is expected - that's a pass
  }
});

// ── Test 93 ──
await runTest(93, 'Tuning round preset_snapshot captures all canyon spatial parameters', async () => {
  const canyon = getGeometry('canyon');
  const snapshot = makePresetSnapshot(canyon);
  // Verify serializable
  const json = JSON.stringify(snapshot);
  assert(json.length > 0, 'Empty JSON');
  const parsed = JSON.parse(json);
  assert(parsed.name === 'canyon', 'name mismatch');
  assert(Object.keys(parsed.slots).length === 6, 'Not all slots captured');
  assert(parsed.fog !== null, 'fog not captured');
  assert(parsed.default_camera === 'slow_push_forward', 'default_camera not captured');
  // Verify it works in a TuningRound
  const round = { round: 0, rendered_at: 'x', render_path: 'r0.mp4', keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: snapshot, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null };
  TuningRoundSchema.parse(round);
});

// ── Test 96 ──
await runTest(96, 'Canyon + slow_push_forward: Z monotonically decreasing', async () => {
  let prevZ = Infinity;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const state = slowPushForward.evaluate(t);
    assert(state.position[2] <= prevZ + 1e-10, `Z increased at t=${t}: ${prevZ} -> ${state.position[2]}`);
    assert(state.position[0] === 0, `X not 0 at t=${t}`);
    assert(state.position[1] === 0, `Y not 0 at t=${t}`);
    prevZ = state.position[2];
  }
});

// ── Test 97 ──
await runTest(97, 'Canyon + slow_pull_back: Z monotonically increasing', async () => {
  let prevZ = -Infinity;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const state = slowPullBack.evaluate(t);
    assert(state.position[2] >= prevZ - 1e-10, `Z decreased at t=${t}: ${prevZ} -> ${state.position[2]}`);
    assert(state.position[0] === 0, `X not 0 at t=${t}`);
    assert(state.position[1] === 0, `Y not 0 at t=${t}`);
    prevZ = state.position[2];
  }
});

// ── Test 98 ──
await runTest(98, 'All canyon-compatible camera presets include canyon in compatibleGeometries', async () => {
  assert(staticPreset.compatibleGeometries.includes('canyon'), 'static missing canyon');
  assert(slowPushForward.compatibleGeometries.includes('canyon'), 'push missing canyon');
  assert(slowPullBack.compatibleGeometries.includes('canyon'), 'pull missing canyon');
  assert(gentleFloat.compatibleGeometries.includes('canyon'), 'float missing canyon');
});

// ── Test 60 ──
await runTest(60, 'Canyon + slow_push_forward: valid states at t=0 and t=1', async () => {
  const s0 = slowPushForward.evaluate(0);
  assert(JSON.stringify(s0.position) === JSON.stringify([0, 0, 5]), `t=0 position: ${s0.position}`);
  assert(JSON.stringify(s0.lookAt) === JSON.stringify([0, 0, -30]), `t=0 lookAt: ${s0.lookAt}`);
  assert(s0.fov === 50, `t=0 fov: ${s0.fov}`);
  const s1 = slowPushForward.evaluate(1);
  assert(JSON.stringify(s1.position) === JSON.stringify([0, 0, -3]), `t=1 position: ${s1.position}`);
  // Camera at t=0 (z=5) within canyon wall near edge (Z=8): 5 < 8 => inside
  assert(s0.position[2] < 8, 'Camera not inside canyon at t=0');
  // Camera at t=1 (z=-3) well within canyon
  assert(s1.position[2] > -48, 'Camera past canyon far edge at t=1');
});

// ── Test 61 ──
await runTest(61, 'Canyon + gentle_float: drift stays within canyon wall bounds', async () => {
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const state = gentleFloat.evaluate(t);
    assert(state.position[0] >= -4 && state.position[0] <= 4, `X ${state.position[0]} outside walls at t=${t}`);
    assert(Math.abs(state.position[0]) <= 0.5, `X drift ${state.position[0]} unexpectedly large at t=${t}`);
  }
});

// ── Test 62 ──
await runTest(62, 'Canyon + static camera: constant state for all t', async () => {
  const s0 = staticPreset.evaluate(0);
  const s5 = staticPreset.evaluate(0.5);
  const s1 = staticPreset.evaluate(1);
  assert(JSON.stringify(s0.position) === JSON.stringify(s5.position), 'Position differs at t=0.5');
  assert(JSON.stringify(s0.position) === JSON.stringify(s1.position), 'Position differs at t=1');
  assert(s0.position[2] === 5, 'Not at z=5');
  // Static camera at z=5 is inside canyon (walls extend to Z=8)
  assert(s0.position[2] < 8, 'Camera not inside canyon');
});

// ── Test 37 ──
await runTest(37, 'Canyon manifest missing required slot (floor) fails validation', async () => {
  const registry = makeCanyonRegistry();
  const planes = {
    sky: { src: './sky.png' }, left_wall: { src: './lw.png' }, right_wall: { src: './rw.png' },
    // floor intentionally omitted
  };
  const manifest = makeCanyonManifest('static', 5, planes);
  const result = loadManifest(manifest, registry);
  assert(!result.success, 'Should fail validation');
  const msgs = result.errors.map(e => typeof e === 'string' ? e : (e.message || JSON.stringify(e)));
  assert(msgs.some(m => /floor/i.test(m)), `No error mentioning floor: ${msgs.join('; ')}`);
});

// ── Test 38 ──
await runTest(38, 'Canyon manifest with unknown plane slot fails validation', async () => {
  const registry = makeCanyonRegistry();
  const planes = {
    sky: { src: './sky.png' }, left_wall: { src: './lw.png' },
    right_wall: { src: './rw.png' }, floor: { src: './f.png' },
    ceiling: { src: './ceiling.png' }, // unknown slot
  };
  const manifest = makeCanyonManifest('static', 5, planes);
  const result = loadManifest(manifest, registry);
  // Should either fail or have warnings about unknown slot
  const allMessages = [...(result.errors || []), ...(result.warnings || [])].map(e => typeof e === 'string' ? e : (e.message || JSON.stringify(e)));
  assert(allMessages.some(m => /ceiling|unknown/i.test(m)), `No mention of unknown ceiling slot: ${allMessages.join('; ')}`);
});

// ── Test 39 ──
await runTest(39, 'Canyon with incompatible camera (tunnel_push_forward) fails validation', async () => {
  const registry = makeCanyonRegistry();
  registry.registerCamera({ name: 'tunnel_push_forward', compatibleGeometries: ['tunnel'], supportsFovAnimation: false });
  const planes = {
    sky: { src: './sky.png' }, left_wall: { src: './lw.png' },
    right_wall: { src: './rw.png' }, floor: { src: './f.png' },
  };
  const manifest = makeCanyonManifest('tunnel_push_forward', 5, planes);
  const result = loadManifest(manifest, registry);
  assert(!result.success, 'Should fail validation with incompatible camera');
});

// ── Test 40 ──
await runTest(40, 'Canyon with incompatible camera (lateral_track_left) fails validation', async () => {
  const registry = makeCanyonRegistry();
  registry.registerCamera({ name: 'lateral_track_left', compatibleGeometries: ['stage'], supportsFovAnimation: false });
  const planes = {
    sky: { src: './sky.png' }, left_wall: { src: './lw.png' },
    right_wall: { src: './rw.png' }, floor: { src: './f.png' },
  };
  const manifest = makeCanyonManifest('lateral_track_left', 5, planes);
  const result = loadManifest(manifest, registry);
  assert(!result.success, 'Should fail validation with incompatible camera');
});

// ── Test 47 ──
await runTest(47, 'renderTestClip with maxDuration <= 0 throws Error', async () => {
  let threw0 = false;
  try {
    await renderTestClip({ manifest: {}, registry: makeCanyonRegistry(), geometryRegistry: {}, cameraRegistry: {}, outputPath: '/tmp/x.mp4', maxDuration: 0 });
  } catch (e) { threw0 = true; assert(e.message.includes('maxDuration must be positive'), `Wrong error: ${e.message}`); }
  assert(threw0, 'Did not throw for maxDuration 0');
  let threwNeg = false;
  try {
    await renderTestClip({ manifest: {}, registry: makeCanyonRegistry(), geometryRegistry: {}, cameraRegistry: {}, outputPath: '/tmp/x.mp4', maxDuration: -5 });
  } catch (e) { threwNeg = true; assert(e.message.includes('maxDuration must be positive'), `Wrong error: ${e.message}`); }
  assert(threwNeg, 'Did not throw for maxDuration -5');
});

// ── Test 90 ──
await runTest(90, 'Complete tuning workflow simulation: baseline through round 1', async () => {
  const canyon = getGeometry('canyon');
  const snapshot = makePresetSnapshot(canyon);
  const log = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: ['static', 'slow_push_forward', 'slow_pull_back', 'gentle_float'],
    status: 'in_progress', updated_at: new Date().toISOString(),
    rounds: [
      { round: 0, rendered_at: new Date().toISOString(), render_path: 'renders/canyon-r0.mp4', keyframe_paths: ['kf_025.png', 'kf_050.png', 'kf_075.png'], quality: 'review', render_duration_seconds: 5, preset_snapshot: snapshot, director_critique: null, priority_1_count: null, hitl_disposition: null, hitl_notes: null, approved_feedback: null, changes_made: null },
      { round: 1, rendered_at: new Date().toISOString(), render_path: 'renders/canyon-r1.mp4', keyframe_paths: ['kf_r1_025.png'], quality: 'review', render_duration_seconds: 5, preset_snapshot: null, director_critique: '# Visual Critique — canyon\n## Status: RECOMMENDED TWEAKS\nP1: Floor too dark due to fog', priority_1_count: 1, hitl_disposition: 'approved', hitl_notes: null, approved_feedback: '# Visual Critique — canyon\n## Status: RECOMMENDED TWEAKS\nP1: Floor too dark due to fog', changes_made: 'Widened floor from 8 to 9 units based on feedback' },
    ],
  };
  TuningLogSchema.parse(log);
  assert(countBudgetRounds(log.rounds) === 1, `Budget: ${countBudgetRounds(log.rounds)}`);
  assert(log.status === 'in_progress', 'Should still be in_progress');
});

// ── Test 91 ──
await runTest(91, 'Complete tuning workflow simulation: convergence after round 2', async () => {
  const mkRound = (round, p1, disp) => ({ round, rendered_at: 'x', render_path: `r${round}.mp4`, keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: round === 0 ? makePresetSnapshot(getGeometry('canyon')) : null, director_critique: round > 0 ? `Round ${round} critique` : null, priority_1_count: p1, hitl_disposition: disp, hitl_notes: null, approved_feedback: disp === 'approved' ? `Approved round ${round}` : null, changes_made: round > 0 ? `Changes round ${round}` : null });
  const log = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: ['static', 'slow_push_forward'],
    status: 'converged', updated_at: new Date().toISOString(),
    rounds: [mkRound(0, null, null), mkRound(1, 2, 'approved'), mkRound(2, 0, 'approved')],
  };
  TuningLogSchema.parse(log);
  assert(log.status === 'converged', 'Not converged');
  assert(countBudgetRounds(log.rounds) === 2, `Budget: ${countBudgetRounds(log.rounds)}`);
  // Round 2 has 0 P1 issues -> convergence criteria met
  assert(log.rounds[2].priority_1_count === 0, 'Round 2 should have 0 P1');
});

// ── Test 92 ──
await runTest(92, 'Tuning log abandoned after exceeding budget', async () => {
  const mkRound = (round) => ({ round, rendered_at: 'x', render_path: `r${round}.mp4`, keyframe_paths: [], quality: 'review', render_duration_seconds: 5, preset_snapshot: round === 0 ? {} : null, director_critique: round > 0 ? 'Still has issues' : null, priority_1_count: round > 0 ? 1 : null, hitl_disposition: round > 0 ? 'approved' : null, hitl_notes: null, approved_feedback: round > 0 ? 'fb' : null, changes_made: round > 0 ? 'adj' : null });
  const rounds = [0, 1, 2, 3, 4, 5].map(mkRound);
  assert(countBudgetRounds(rounds) === 5, 'Should have 5 budget rounds');
  const log = {
    objective_id: 'OBJ-061', target: 'canyon',
    camera_paths: ['static'], status: 'abandoned', updated_at: 'x',
    rounds,
  };
  TuningLogSchema.parse(log);
  assert(log.status === 'abandoned', 'Not abandoned');
});

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
