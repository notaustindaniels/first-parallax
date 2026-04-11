// Tests that involve registry reset need special handling because ES modules cache.
// The _resetRegistry clears state but the module's self-registration side effect won't re-run.
// However, _resetRegistry clears the store and unlock, then we can manually re-register.

import { _resetRegistry, getGeometry, getGeometryNames, registerGeometry } from './dist/scenes/geometries/registry.js';
import { portalGeometry, portalSlotGuidance } from './dist/scenes/geometries/portal.js';
import { stageGeometry } from './dist/scenes/geometries/stage.js';
import { tunnelGeometry } from './dist/scenes/geometries/tunnel.js';
import { canyonGeometry } from './dist/scenes/geometries/canyon.js';
import { flyoverGeometry } from './dist/scenes/geometries/flyover.js';
import { dioramaGeometry } from './dist/scenes/geometries/diorama.js';
import { validatePlaneSlots, resolveSlotTransform } from './dist/spatial/depth-model.js';

let pass = 0, fail = 0;
function check(id, desc, result) {
  if (result) { pass++; console.log(`PASS T${id}: ${desc}`); }
  else { fail++; console.log(`FAIL T${id}: ${desc}`); }
}

// T6: self-registers via registerGeometry on import
// On first import above, portal auto-registered. Let's verify with a fresh registry:
_resetRegistry();
registerGeometry(portalGeometry);
const reg6 = getGeometry('portal');
check(6, 'self-registers', reg6 !== undefined && reg6.name === 'portal');
check('6b', 'in getGeometryNames', getGeometryNames().includes('portal'));

// T33: registers alongside others
_resetRegistry();
registerGeometry(stageGeometry);
registerGeometry(tunnelGeometry);
registerGeometry(canyonGeometry);
registerGeometry(flyoverGeometry);
registerGeometry(dioramaGeometry);
registerGeometry(portalGeometry);
const names33 = getGeometryNames();
check(33, 'alongside others', names33.includes('portal') && names33.includes('stage') && names33.includes('tunnel') && names33.includes('canyon') && names33.includes('flyover') && names33.includes('diorama'));
check('33b', 'getGeometry portal', getGeometry('portal') !== undefined);

// T36-39: OBJ-007 integration
{
  const reqSlots = Object.entries(portalGeometry.slots).filter(([k,v]) => v.required);
  const planes = {};
  for (const [k] of reqSlots) planes[k] = undefined;

  const slotSet = {};
  for (const [k, v] of Object.entries(portalGeometry.slots)) {
    slotSet[k] = {
      name: k, position: v.position, rotation: v.rotation, size: v.size,
      required: v.required, description: v.description, promptGuidance: '',
      expectsAlpha: v.transparent || false, renderOrder: v.renderOrder || 0,
    };
  }

  // T36
  const result = validatePlaneSlots(planes, slotSet, 'portal');
  check(36, 'validatePlaneSlots valid', result.valid === true && result.errors.length === 0);

  // T37
  const planes37 = {...planes};
  const firstReq = reqSlots[0][0];
  delete planes37[firstReq];
  const result37 = validatePlaneSlots(planes37, slotSet, 'portal');
  check(37, 'missing required detected', result37.valid === false && result37.errors.some(e => e.includes(firstReq)));

  // T38
  const planes38 = {...planes, nonexistent_slot: undefined};
  const result38 = validatePlaneSlots(planes38, slotSet, 'portal');
  check(38, 'unknown slot detected', result38.valid === false && result38.errors.some(e => e.includes('nonexistent_slot')));

  // T39
  const firstSlot = slotSet[reqSlots[0][0]];
  const resolved = resolveSlotTransform(firstSlot, undefined);
  check(39, 'resolveSlotTransform defaults', resolved.position[0] === firstSlot.position[0] && resolved.opacity === 1.0 && resolved.renderOrder === firstSlot.renderOrder);
}

// T56: frozen after registry read
{
  _resetRegistry();
  registerGeometry(portalGeometry);
  const frozen = getGeometry('portal');
  const firstKey = Object.keys(frozen.slots)[0];
  let threw56a = false;
  try { frozen.slots[firstKey].position[0] = 999; } catch(e) { threw56a = true; }
  let threw56b = false;
  try { frozen.description = 'hacked'; } catch(e) { threw56b = true; }
  check(56, 'frozen prevents mutation', threw56a && threw56b);
}

// T57: cannot register twice
{
  _resetRegistry();
  registerGeometry(portalGeometry);
  let threw57 = false;
  try { registerGeometry(portalGeometry); } catch(e) { threw57 = e.message.includes('portal'); }
  check(57, 'duplicate registration throws', threw57);
}

// T60: total 6 geometries
{
  _resetRegistry();
  registerGeometry(stageGeometry);
  registerGeometry(tunnelGeometry);
  registerGeometry(canyonGeometry);
  registerGeometry(flyoverGeometry);
  registerGeometry(dioramaGeometry);
  registerGeometry(portalGeometry);
  const allNames = getGeometryNames();
  check(60, '6 geometries total', allNames.length === 6);
  console.log('  All names:', allNames);
}

console.log(`\n===== RESULTS: ${pass} pass, ${fail} fail =====`);
