import { portalGeometry, portalSlotGuidance } from './dist/scenes/geometries/portal.js';
import { validateGeometryDefinition } from './dist/scenes/geometries/validate.js';
import { getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, isCameraCompatible } from './dist/scenes/geometries/slot-utils.js';
import { PLANE_ROTATIONS, DEFAULT_CAMERA } from './dist/spatial/constants.js';
import { computeFrustumRect } from './dist/spatial/math.js';
import { validatePlaneSlots, resolveSlotTransform } from './dist/spatial/depth-model.js';
import { _resetRegistry, getGeometry, getGeometryNames, registerGeometry } from './dist/scenes/geometries/registry.js';

const namePattern = /^[a-z][a-z0-9_]*$/;
const slots = portalGeometry.slots;
const slotKeys = Object.keys(slots);
const frameSlots = Object.entries(slots).filter(([k]) => k.startsWith('frame_'));
// Sort nearest first (least negative Z)
frameSlots.sort((a, b) => b[1].position[2] - a[1].position[2]);

let pass = 0;
let fail = 0;
function check(id, desc, result) {
  if (result) { pass++; console.log(`PASS T${id}: ${desc}`); }
  else { fail++; console.log(`FAIL T${id}: ${desc}`); }
}

// T1-2
check(1, 'file exists & exports', typeof portalGeometry === 'object' && portalGeometry !== null);
check(2, 'exports portalGeometry', portalGeometry !== undefined);

// T3
check(3, 'name=portal', portalGeometry.name === 'portal');

// T4
check(4, 'description mentions concentric/layers', portalGeometry.description.length > 0 && /concentric|looking through layers/i.test(portalGeometry.description));

// T5
check(5, 'SceneGeometry interface', typeof portalGeometry.name === 'string' && typeof portalGeometry.slots === 'object' && Array.isArray(portalGeometry.compatible_cameras) && typeof portalGeometry.default_camera === 'string' && typeof portalGeometry.description === 'string' && portalGeometry.fog && /^#[0-9a-fA-F]{6}$/.test(portalGeometry.fog.color) && portalGeometry.fog.near >= 0 && portalGeometry.fog.far > portalGeometry.fog.near && ['landscape','portrait','both'].includes(portalGeometry.preferred_aspect));

// T7
const errors = validateGeometryDefinition(portalGeometry);
check(7, 'validateGeometryDefinition no errors', errors.length === 0);
if (errors.length > 0) console.log('  Errors:', errors);

// T8
let t8pass = frameSlots.length >= 3;
for (let i = 1; i < frameSlots.length; i++) {
  if (frameSlots[i][1].position[2] >= frameSlots[i-1][1].position[2]) t8pass = false;
}
t8pass = t8pass && frameSlots.every(([k,v]) => v.rotation[0]===0 && v.rotation[1]===0 && v.rotation[2]===0);
check(8, 'concentric frames at increasing Z-depth', t8pass);

// T9
const reqSlots = getRequiredSlotNames(portalGeometry);
check(9, 'at least one required slot', reqSlots.length >= 1);

// T10
check(10, 'slot names follow convention', slotKeys.every(k => namePattern.test(k)));

// T11
check(11, 'non-empty descriptions', slotKeys.every(k => typeof slots[k].description === 'string' && slots[k].description.length > 0));

// T12
check(12, 'positive sizes', slotKeys.every(k => slots[k].size[0] > 0 && slots[k].size[1] > 0));

// T13
check(13, 'finite positions', slotKeys.every(k => slots[k].position.every(Number.isFinite)));

// T14
check(14, 'finite rotations', slotKeys.every(k => slots[k].rotation.every(Number.isFinite)));

// T15
check(15, 'PLANE_ROTATIONS.FACING_CAMERA', frameSlots.every(([k,v]) => v.rotation[0] === PLANE_ROTATIONS.FACING_CAMERA[0] && v.rotation[1] === PLANE_ROTATIONS.FACING_CAMERA[1] && v.rotation[2] === PLANE_ROTATIONS.FACING_CAMERA[2]));

// T16
check(16, 'compatible_cameras valid', portalGeometry.compatible_cameras.length > 0 && portalGeometry.compatible_cameras.includes(portalGeometry.default_camera) && portalGeometry.compatible_cameras.every(c => namePattern.test(c)));

// T17
check(17, 'default_camera implies forward push', /push|forward/.test(portalGeometry.default_camera));

// T18
check(18, 'includes slow_push_forward', portalGeometry.compatible_cameras.includes('slow_push_forward'));

// T19
check(19, 'includes static', portalGeometry.compatible_cameras.includes('static'));

// T20: frame slots decrease in size at increasing depth
let t20pass = true;
for (let i = 1; i < frameSlots.length; i++) {
  const prev = frameSlots[i-1][1];
  const curr = frameSlots[i][1];
  if (curr.size[0] >= prev.size[0] || curr.size[1] >= prev.size[1]) t20pass = false;
}
check(20, 'frames decrease in size at depth', t20pass);

// T21: backdrop at deepest Z, required
const allSlotsByZ = Object.entries(slots).sort((a,b) => a[1].position[2] - b[1].position[2]);
const deepest = allSlotsByZ[0];
check(21, 'deepest slot is backdrop/required', deepest[0] === 'backdrop' && deepest[1].required === true);

// T22: renderOrder increases back to front
const sortedByZ = [...Object.entries(slots)].sort((a,b) => a[1].position[2] - b[1].position[2]);
let t22pass = true;
for (let i = 1; i < sortedByZ.length; i++) {
  if ((sortedByZ[i][1].renderOrder ?? 0) < (sortedByZ[i-1][1].renderOrder ?? 0)) t22pass = false;
}
check(22, 'renderOrder non-decreasing back to front', t22pass);

// T23: frame slots transparent
check(23, 'frame slots transparent', frameSlots.every(([k,v]) => v.transparent === true));
// Backdrop may be false
check('23b', 'backdrop not necessarily transparent', slots.backdrop.transparent === false);

// T24: fog config valid
check(24, 'fog valid', portalGeometry.fog && /^#[0-9a-fA-F]{6}$/.test(portalGeometry.fog.color) && portalGeometry.fog.near >= 0 && portalGeometry.fog.far > portalGeometry.fog.near);

// T25: fog far extends beyond deepest slot
const deepestZ = deepest[1].position[2]; // e.g., -35
const distToDeepest = DEFAULT_CAMERA.position[2] - deepestZ; // 5 - (-35) = 40
check(25, 'fog.far >= distance to deepest', portalGeometry.fog.far >= distToDeepest);

// T26: preferred_aspect set
check(26, 'preferred_aspect set', ['landscape','portrait','both'].includes(portalGeometry.preferred_aspect));

// T27: slot keys match naming
check(27, 'slot keys match naming convention', slotKeys.every(k => namePattern.test(k)));

// T28: 3-8 total slots
check(28, '3-8 slots', slotKeys.length >= 3 && slotKeys.length <= 8);
console.log('  Slot count:', slotKeys.length);

// T29: all within frustum
let t29pass = true;
for (const [k,v] of Object.entries(slots)) {
  const dist = DEFAULT_CAMERA.position[2] - v.position[2];
  if (dist < DEFAULT_CAMERA.near || dist > DEFAULT_CAMERA.far) { t29pass = false; console.log(`  ${k} dist=${dist} out of frustum`); }
}
check(29, 'all slots within frustum', t29pass);

// T30: frame slots centered on camera axis (x=0, y~0)
check(30, 'frame slots centered', frameSlots.every(([k,v]) => v.position[0] === 0 && Math.abs(v.position[1]) < 0.01));

// T31: portalSlotGuidance
let t31pass = typeof portalSlotGuidance === 'object';
if (t31pass) {
  for (const k of slotKeys) {
    if (!portalSlotGuidance[k] || !portalSlotGuidance[k].promptGuidance || typeof portalSlotGuidance[k].expectsAlpha !== 'boolean') {
      t31pass = false;
      console.log(`  Missing guidance for ${k}`);
    }
  }
}
check(31, 'portalSlotGuidance matches slots', t31pass);

// T32: barrel export
import('./dist/scenes/geometries/index.js').then(mod => {
  check(32, 'barrel export portalGeometry', mod.portalGeometry && mod.portalGeometry.name === 'portal');
});

// T34: slot-utils compatible
check(34, 'slot-utils work', getAllSlotNames(portalGeometry).length === slotKeys.length && isCameraCompatible(portalGeometry, portalGeometry.default_camera) === true && isCameraCompatible(portalGeometry, 'nonexistent_camera') === false);

// T35: PlaneSlot extends PlaneTransform
check(35, 'PlaneSlot fields', slotKeys.every(k => {
  const s = slots[k];
  return Array.isArray(s.position) && s.position.length === 3 && Array.isArray(s.rotation) && s.rotation.length === 3 && Array.isArray(s.size) && s.size.length === 2 && typeof s.required === 'boolean' && typeof s.description === 'string';
}));

// T40: reserved slot names used correctly
const reserved = { sky: 'FACING_CAMERA', backdrop: 'FACING_CAMERA', back_wall: 'FACING_CAMERA', floor: 'FLOOR', ceiling: 'CEILING', left_wall: 'LEFT_WALL', right_wall: 'RIGHT_WALL', end_wall: 'FACING_CAMERA', midground: null, subject: 'FACING_CAMERA', near_fg: 'FACING_CAMERA' };
let t40pass = true;
for (const k of slotKeys) {
  if (k in reserved && reserved[k]) {
    const expected = PLANE_ROTATIONS[reserved[k]];
    const actual = slots[k].rotation;
    if (actual[0] !== expected[0] || actual[1] !== expected[1] || actual[2] !== expected[2]) {
      t40pass = false; console.log(`  Reserved slot ${k} has wrong rotation`);
    }
  }
}
check(40, 'reserved slot semantics correct', t40pass);

// T41: Z-positions in range
check(41, 'Z-positions in range', slotKeys.every(k => slots[k].position[2] < 0 && slots[k].position[2] >= -60 && slots[k].position[2] < 4.9));

// T42: nearest slot has safety buffer for near-plane
const nearest = [...Object.entries(slots)].sort((a,b) => b[1].position[2] - a[1].position[2])[0];
const nearDist = DEFAULT_CAMERA.position[2] - nearest[1].position[2];
check(42, 'near slot safety buffer >= 1', nearDist >= 1.0);
console.log(`  Nearest: ${nearest[0]} z=${nearest[1].position[2]} dist=${nearDist}`);

// T43: fogImmune on backdrop
const backdropSlot = slots.backdrop;
check(43, 'backdrop fogImmune=true', backdropSlot.fogImmune === true);

// T44: required slots form coherent portal
const reqNames = reqSlots;
const reqFrames = reqNames.filter(n => n.startsWith('frame_'));
check(44, 'required slots coherent (backdrop + >=2 frames)', reqNames.includes('backdrop') && reqFrames.length >= 2 && reqNames.length >= 3);

// T45: no size > 200
check(45, 'sizes <= 200', slotKeys.every(k => slots[k].size[0] <= 200 && slots[k].size[1] <= 200));

// T46: looking-through-layers depth arrangement
const nearestFrame = frameSlots[0];
const farthestFrame = frameSlots[frameSlots.length - 1];
let t46pass = true;
for (let i = 1; i < frameSlots.length; i++) {
  const spacing = frameSlots[i-1][1].position[2] - frameSlots[i][1].position[2];
  if (spacing < 3) { t46pass = false; console.log(`  Frame spacing ${frameSlots[i-1][0]}-${frameSlots[i][0]}: ${spacing}`); }
}
t46pass = t46pass && nearestFrame[1].position[2] >= -10;
t46pass = t46pass && farthestFrame[1].position[2] <= -20;
t46pass = t46pass && slots.backdrop.position[2] < farthestFrame[1].position[2];
check(46, 'depth arrangement', t46pass);

// T47: frame sizes create nesting effect
let t47pass = true;
for (let i = 1; i < frameSlots.length; i++) {
  if (frameSlots[i][1].size[0] >= frameSlots[i-1][1].size[0]) t47pass = false;
  if (frameSlots[i][1].size[1] >= frameSlots[i-1][1].size[1]) t47pass = false;
}
check(47, 'frame sizes create nesting', t47pass);

// T48: backdrop fills view at its distance
const backdropDist = DEFAULT_CAMERA.position[2] - slots.backdrop.position[2]; // 40
const frustum = computeFrustumRect(backdropDist, DEFAULT_CAMERA.fov, 16/9);
check(48, 'backdrop fills view', slots.backdrop.size[0] >= frustum.visibleWidth && slots.backdrop.size[1] >= frustum.visibleHeight);
console.log(`  Backdrop size: ${slots.backdrop.size[0]}x${slots.backdrop.size[1]}, visible: ${frustum.visibleWidth.toFixed(1)}x${frustum.visibleHeight.toFixed(1)}`);

// T49: dark fog color
const fogColor = portalGeometry.fog.color;
const r = parseInt(fogColor.slice(1,3), 16);
const g = parseInt(fogColor.slice(3,5), 16);
const b = parseInt(fogColor.slice(5,7), 16);
check(49, 'dark fog color', (r + g + b) / 3 < 80);

// T50: file pattern (checked via source)
import('fs').then(fs => {
  const src = fs.readFileSync('src/scenes/geometries/portal.ts', 'utf8');
  check(50, 'follows pattern', src.includes("from './types.js'") && src.includes("from '../../spatial/constants.js'") && src.includes("from './registry.js'") && src.includes('portalGeometry') && src.includes('registerGeometry(portalGeometry)') && /OBJ-023/.test(src));
});

// T51: as const
import('fs').then(fs => {
  const src = fs.readFileSync('src/scenes/geometries/portal.ts', 'utf8');
  check(51, 'uses as const', (src.match(/as const/g) || []).length >= 3);
});

// T52: barrel export with comment
import('fs').then(fs => {
  const idx = fs.readFileSync('src/scenes/geometries/index.ts', 'utf8');
  check(52, 'barrel export with OBJ-023 comment', idx.includes('portalGeometry') && idx.includes("'./portal.js'") && /OBJ-023/.test(idx) && idx.includes('portalSlotGuidance'));
});

// T54: frame vs non-frame slots
const nonFrameSlots = slotKeys.filter(k => !k.startsWith('frame_'));
check(54, 'frame + non-frame slots', frameSlots.length >= 3 && nonFrameSlots.length >= 1);

// T55: no conflicting reserved names
const portalCustom = slotKeys.filter(k => k.startsWith('frame_'));
const reservedNames = ['sky','backdrop','back_wall','floor','ceiling','left_wall','right_wall','end_wall','midground','subject','near_fg'];
let t55pass = true;
for (const k of slotKeys) {
  if (reservedNames.includes(k)) {
    // Check semantic consistency
    if (k === 'backdrop' && slots[k].rotation.some((v,i) => v !== PLANE_ROTATIONS.FACING_CAMERA[i])) t55pass = false;
    if (k === 'near_fg' && slots[k].rotation.some((v,i) => v !== PLANE_ROTATIONS.FACING_CAMERA[i])) t55pass = false;
  }
}
check(55, 'no conflicting reserved names', t55pass);

// T58: no tunnel/flyover specific cameras
check(58, 'no tunnel/flyover cameras', !portalGeometry.compatible_cameras.includes('tunnel_push_forward') && !portalGeometry.compatible_cameras.includes('flyover_glide'));

// T59: visible area differs by 10% between adjacent frames
let t59pass = true;
for (let i = 1; i < frameSlots.length; i++) {
  const dist1 = DEFAULT_CAMERA.position[2] - frameSlots[i-1][1].position[2];
  const dist2 = DEFAULT_CAMERA.position[2] - frameSlots[i][1].position[2];
  const f1 = computeFrustumRect(dist1, DEFAULT_CAMERA.fov, 16/9);
  const f2 = computeFrustumRect(dist2, DEFAULT_CAMERA.fov, 16/9);
  const area1 = f1.visibleWidth * f1.visibleHeight;
  const area2 = f2.visibleWidth * f2.visibleHeight;
  const diff = Math.abs(area2 - area1) / area1;
  if (diff < 0.10) { t59pass = false; console.log(`  Area diff ${frameSlots[i-1][0]}-${frameSlots[i][0]}: ${(diff*100).toFixed(1)}%`); }
}
check(59, 'visible area differs by 10%+', t59pass);

// T53: comprehensive
check(53, 'comprehensive validation', errors.length === 0 && reqSlots.length >= 2 && getAllSlotNames(portalGeometry).length === slotKeys.length && isCameraCompatible(portalGeometry, portalGeometry.default_camera));

setTimeout(() => {
  console.log(`\n===== RESULTS: ${pass} pass, ${fail} fail =====`);
}, 100);
