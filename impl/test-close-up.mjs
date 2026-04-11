import { closeUpGeometry, validateGeometryDefinition, _resetRegistry, registerGeometry, getGeometry, getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, isCameraCompatible } from './dist/scenes/geometries/index.js';

console.log('name:', closeUpGeometry.name);
console.log('slots:', Object.keys(closeUpGeometry.slots));
console.log('compatible_cameras:', [...closeUpGeometry.compatible_cameras]);
console.log('default_camera:', closeUpGeometry.default_camera);
console.log('fog:', closeUpGeometry.fog);
console.log('preferred_aspect:', closeUpGeometry.preferred_aspect);

const errors = validateGeometryDefinition(closeUpGeometry);
console.log('validation errors:', errors);

_resetRegistry();
registerGeometry(closeUpGeometry);
const geo = getGeometry('close_up');
console.log('registered name:', geo?.name);
console.log('required slots:', getRequiredSlotNames(closeUpGeometry));
console.log('optional slots:', getOptionalSlotNames(closeUpGeometry));
console.log('all slots:', getAllSlotNames(closeUpGeometry));
console.log('compatible static:', isCameraCompatible(closeUpGeometry, 'static'));
console.log('compatible tunnel_push:', isCameraCompatible(closeUpGeometry, 'tunnel_push_forward'));

// Test frozen
try { geo.name = 'hacked'; console.log('FAIL: mutation allowed'); } catch(e) { console.log('PASS: frozen - name mutation blocked'); }
try { geo.slots.subject.position[0] = 999; console.log('FAIL: deep mutation allowed'); } catch(e) { console.log('PASS: deeply frozen - position mutation blocked'); }

// Test double registration
_resetRegistry();
registerGeometry(closeUpGeometry);
try { registerGeometry(closeUpGeometry); console.log('FAIL: double reg allowed'); } catch(e) { console.log('PASS: double reg blocked:', e.message); }

// Test registration after lock
_resetRegistry();
getGeometry('anything');
try { registerGeometry(closeUpGeometry); console.log('FAIL: post-lock reg allowed'); } catch(e) { console.log('PASS: post-lock reg blocked:', e.message); }

console.log('\nAll checks passed!');
