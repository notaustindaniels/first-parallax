// OBJ-204 Test 29: Full registry check
import { _resetRegistry, getGeometryRegistry } from './dist/scenes/geometries/registry.js';

// Import all geometries to trigger registration
import './dist/scenes/geometries/stage.js';
import './dist/scenes/geometries/tunnel.js';
import './dist/scenes/geometries/canyon.js';
import './dist/scenes/geometries/flyover.js';
import './dist/scenes/geometries/diorama.js';
import './dist/scenes/geometries/portal.js';
import './dist/scenes/geometries/panorama.js';
import './dist/scenes/geometries/close_up.js';
import './dist/scenes/geometries/cylindrical_backdrop.js';
import './dist/scenes/geometries/sky_dome.js';

const registry = getGeometryRegistry();
const keys = Object.keys(registry);
console.log('Registry keys:', keys);

const expected = ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal', 'panorama', 'close_up', 'cylindrical_backdrop', 'sky_dome'];
let pass = 0;
let fail = 0;

for (const name of expected) {
  if (keys.includes(name)) {
    pass++;
    console.log(`  PASS: ${name} in registry`);
  } else {
    fail++;
    console.log(`  FAIL: ${name} NOT in registry`);
  }
}

// Also check via barrel import
import * as barrel from './dist/scenes/geometries/index.js';
if (barrel.skyDomeGeometry) { pass++; console.log('  PASS: skyDomeGeometry in barrel'); }
else { fail++; console.log('  FAIL: skyDomeGeometry not in barrel'); }
if (barrel.skyDomeSlotGuidance) { pass++; console.log('  PASS: skyDomeSlotGuidance in barrel'); }
else { fail++; console.log('  FAIL: skyDomeSlotGuidance not in barrel'); }

// Test 31: validation accepts sphere meshType
import { validateGeometryDefinition } from './dist/scenes/geometries/validate.js';
const minGeo = {
  name: 'test_sphere',
  description: 'test',
  default_camera: 'static',
  compatible_cameras: ['static'],
  slots: {
    dome: {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      size: [10, 10],
      required: true,
      description: 'test dome',
      meshType: 'sphere',
      sphereConfig: { radius: 10, widthSegments: 16, heightSegments: 8, phiStart: 0, phiLength: Math.PI * 2, thetaStart: 0, thetaLength: Math.PI / 2 },
    },
  },
};
const errs = validateGeometryDefinition(minGeo);
if (errs.length === 0) { pass++; console.log('  PASS: validation accepts sphere meshType'); }
else { fail++; console.log('  FAIL: validation rejects sphere meshType:', errs.map(e=>e.message)); }

console.log(`\n=== RESULTS: ${pass} passed, ${fail} failed ===`);
process.exit(fail > 0 ? 1 : 0);
