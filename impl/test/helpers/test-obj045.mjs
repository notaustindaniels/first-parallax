// Quick verification script for OBJ-045 portrait adaptation
import { computeAspectRatioContext, adaptFovForAspect, adaptSlotSizeForAspect, adaptGeometryForAspect } from '../../dist/spatial/portrait-adaptation.js';
import { computeFrustumRect } from '../../dist/spatial/math.js';
import { PLANE_ROTATIONS, COMPOSITION_PRESETS } from '../../dist/spatial/constants.js';
import { validateGeometryDefinition } from '../../dist/scenes/geometries/validate.js';

let pass = 0;
let fail = 0;

function check(name, condition) {
  if (condition) {
    pass++;
    console.log(`  PASS: ${name}`);
  } else {
    fail++;
    console.log(`  FAIL: ${name}`);
  }
}

// Test 4: landscape
const r1 = computeAspectRatioContext(1920, 1080);
check('T4 landscape orientation', r1.orientation === 'landscape');
check('T4 landscape AR', Math.abs(r1.aspectRatio - 16/9) < 0.001);

// Test 5: portrait
const r2 = computeAspectRatioContext(1080, 1920);
check('T5 portrait orientation', r2.orientation === 'portrait');
check('T5 portrait AR', Math.abs(r2.aspectRatio - 9/16) < 0.001);

// Test 6: square
const r3 = computeAspectRatioContext(1080, 1080);
check('T6 square orientation', r3.orientation === 'square');
check('T6 square AR', r3.aspectRatio === 1.0);

// Test 7: frustum dimensions
const fLand = computeFrustumRect(30, 50, 16/9);
const fPort = computeFrustumRect(30, 50, 9/16);
check('T7 landscape wider than tall', fLand.visibleWidth > fLand.visibleHeight);
check('T7 portrait taller than wide', fPort.visibleHeight > fPort.visibleWidth);
check('T7 same visibleHeight', Math.abs(fLand.visibleHeight - fPort.visibleHeight) < 0.001);
check('T7 portrait narrower', fPort.visibleWidth < fLand.visibleWidth);

// Test 8: FOV adaptation
const adaptedFov = adaptFovForAspect(50, 9/16);
check('T8 portrait FOV > 50', adaptedFov > 50);
const landscapeFov = adaptFovForAspect(50, 16/9);
check('T8 landscape FOV unchanged', landscapeFov === 50);
check('T8 FOV in range', adaptedFov >= 10 && adaptedFov <= 120);

// Test 22: square FOV
const sqFov = adaptFovForAspect(50, 1/1);
check('T22 square FOV between 50 and portrait', sqFov >= 50 && sqFov <= adaptedFov);

// Test 23: extreme portrait
const extremeFov = adaptFovForAspect(50, 9/21);
check('T23 extreme portrait valid range', extremeFov >= 10 && extremeFov <= 120);
check('T23 extreme > 9:16', extremeFov > adaptedFov);

// Test 24: frustum math
const pf = computeFrustumRect(30, 50, 9/16);
check('T24 visibleHeight ~27.98', Math.abs(pf.visibleHeight - 27.978) < 0.1);
check('T24 visibleWidth ~15.74', Math.abs(pf.visibleWidth - 15.738) < 0.1);

// Test 32: COMPOSITION_PRESETS
check('T32 PORTRAIT_1080P exists', !!COMPOSITION_PRESETS.PORTRAIT_1080P);
check('T32 PORTRAIT_1080P width', COMPOSITION_PRESETS.PORTRAIT_1080P.width === 1080);
check('T32 PORTRAIT_1080P height', COMPOSITION_PRESETS.PORTRAIT_1080P.height === 1920);
check('T32 LANDSCAPE_1080P AR', Math.abs(COMPOSITION_PRESETS.LANDSCAPE_1080P.aspectRatio - 16/9) < 0.001);

// Test 37: error handling
let threw = false;
try { computeAspectRatioContext(0, 1080); } catch (e) { threw = true; }
check('T37 width=0 throws', threw);
threw = false;
try { computeAspectRatioContext(-1920, 1080); } catch (e) { threw = true; }
check('T37 negative width throws', threw);
threw = false;
try { computeAspectRatioContext(1920, 0); } catch (e) { threw = true; }
check('T37 height=0 throws', threw);

// Test 38: non-finite aspect ratio
threw = false;
try { adaptFovForAspect(50, NaN); } catch (e) { threw = true; }
check('T38 NaN throws', threw);
threw = false;
try { adaptFovForAspect(50, Infinity); } catch (e) { threw = true; }
check('T38 Infinity throws', threw);
threw = false;
try { adaptFovForAspect(50, 0); } catch (e) { threw = true; }
check('T38 zero throws', threw);

// Test 39: high base FOV
const highFov = adaptFovForAspect(110, 9/16);
check('T39 high FOV capped at 120', highFov <= 120);
const maxFov = adaptFovForAspect(120, 9/16);
check('T39 FOV 120 capped', maxFov <= 120);

// Test 40: low base FOV
const lowFov = adaptFovForAspect(10, 9/16);
check('T40 low FOV >= 10', lowFov >= 10);
check('T40 low FOV > 10 for portrait', lowFov > 10);
check('T40 low FOV in range', lowFov >= 10 && lowFov <= 120);

console.log(`\nResults: ${pass} passed, ${fail} failed out of ${pass + fail}`);
process.exit(fail > 0 ? 1 : 0);
