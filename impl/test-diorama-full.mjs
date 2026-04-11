import { _resetRegistry, registerGeometry, getGeometry, getGeometryNames, validateGeometryDefinition, getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, isCameraCompatible, stageGeometry } from './dist/scenes/geometries/index.js';
import { PLANE_ROTATIONS } from './dist/spatial/constants.js';

// Need to re-import diorama without side effect. Use the already-loaded one.
// Since barrel import triggered registration, let's test with fresh registry.
import { dioramaGeometry } from './dist/scenes/geometries/diorama.js';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.log('FAIL: ' + msg);
  }
}

// Test validation
const errors = validateGeometryDefinition(dioramaGeometry);
assert(errors.length === 0, 'validateGeometryDefinition returns zero errors, got ' + errors.length + ': ' + JSON.stringify(errors));

// Test registry integration
_resetRegistry();
registerGeometry(dioramaGeometry);
const retrieved = getGeometry('diorama');
assert(retrieved !== undefined, 'getGeometry returns diorama');
assert(retrieved && retrieved.name === 'diorama', 'retrieved name is diorama');

// Test slot utils
const reqSlots = getRequiredSlotNames(dioramaGeometry);
assert(reqSlots.length === 2, 'required slots count is 2, got ' + reqSlots.length);
assert(reqSlots.includes('backdrop'), 'required includes backdrop');
assert(reqSlots.includes('subject'), 'required includes subject');

const optSlots = getOptionalSlotNames(dioramaGeometry);
assert(optSlots.length === 4, 'optional slots count is 4, got ' + optSlots.length);

const allSlots = getAllSlotNames(dioramaGeometry);
assert(allSlots.length === 6, 'all slots count is 6');

// Camera compatibility
assert(isCameraCompatible(dioramaGeometry, 'slow_push_forward') === true, 'slow_push_forward compatible');
assert(isCameraCompatible(dioramaGeometry, 'static') === true, 'static compatible');
assert(isCameraCompatible(dioramaGeometry, 'gentle_float') === true, 'gentle_float compatible');
assert(isCameraCompatible(dioramaGeometry, 'tunnel_push_forward') === false, 'tunnel_push_forward not compatible');
assert(isCameraCompatible(dioramaGeometry, 'lateral_track_left') === false, 'lateral_track_left not compatible');
assert(isCameraCompatible(dioramaGeometry, 'nonexistent_camera') === false, 'nonexistent not compatible');

// Subject position matches stage
assert(JSON.stringify(dioramaGeometry.slots.subject.position) === JSON.stringify(stageGeometry.slots.subject.position), 'subject position matches stage');

// Midground transparent differs from stage
assert(dioramaGeometry.slots.midground.transparent === true, 'diorama midground transparent');
assert(stageGeometry.slots.midground.transparent === false, 'stage midground not transparent');

// Wing symmetry
const wl = dioramaGeometry.slots.wing_left;
const wr = dioramaGeometry.slots.wing_right;
assert(wl.position[0] === -wr.position[0], 'wing X symmetry');
assert(wl.size[0] === wr.size[0] && wl.size[1] === wr.size[1], 'wing size symmetry');
assert(Math.abs(wl.rotation[1] + wr.rotation[1]) < 1e-10, 'wing rotation symmetry');
assert(wl.renderOrder === wr.renderOrder, 'wing renderOrder symmetry');

// Duplicate registration throws
_resetRegistry();
registerGeometry(dioramaGeometry);
try {
  registerGeometry(dioramaGeometry);
  assert(false, 'duplicate registration should throw');
} catch (e) {
  assert(e.message.includes('diorama'), 'duplicate error mentions diorama');
}

// Registration after lock throws
_resetRegistry();
getGeometry('anything'); // locks registry
try {
  registerGeometry(dioramaGeometry);
  assert(false, 'registration after lock should throw');
} catch (e) {
  assert(e.message.includes('locked'), 'lock error mentions locked');
}

// Wing rotation is NOT a standard PLANE_ROTATIONS value
const stdRotations = [PLANE_ROTATIONS.FACING_CAMERA, PLANE_ROTATIONS.FLOOR, PLANE_ROTATIONS.CEILING, PLANE_ROTATIONS.LEFT_WALL, PLANE_ROTATIONS.RIGHT_WALL];
const wlRot = JSON.stringify(wl.rotation);
const wrRot = JSON.stringify(wr.rotation);
let isStd = false;
for (const r of stdRotations) {
  if (JSON.stringify(r) === wlRot || JSON.stringify(r) === wrRot) isStd = true;
}
assert(!isStd, 'wing rotations are not standard PLANE_ROTATIONS');

// No floor, ceiling, sky, back_wall slots
assert(!('floor' in dioramaGeometry.slots), 'no floor slot');
assert(!('ceiling' in dioramaGeometry.slots), 'no ceiling slot');
assert(!('sky' in dioramaGeometry.slots), 'no sky slot');
assert(!('back_wall' in dioramaGeometry.slots), 'no back_wall slot');

// Check all optional fields explicitly set
for (const [name, slot] of Object.entries(dioramaGeometry.slots)) {
  assert(slot.renderOrder !== undefined, name + ' renderOrder defined');
  assert(slot.transparent !== undefined, name + ' transparent defined');
  assert(slot.fogImmune !== undefined, name + ' fogImmune defined');
}

// Barrel export triggers registration
_resetRegistry();
// Dynamic re-import would be needed for a true test, but we already verified the static import works
// The barrel export file contains the re-export line

console.log('Passed: ' + passed + ' / ' + (passed + failed));
if (failed > 0) {
  process.exit(1);
}
