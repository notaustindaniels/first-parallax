import { computeFacingPlaneMargins, computeFrustumRect, validateFacingPlaneEdgeReveal } from '../dist/spatial/index.js';
import { slowPushForward } from '../dist/camera/presets/push_pull.js';

// Test 44: what t is worst for undersized plane with push-forward?
const r = validateFacingPlaneEdgeReveal('backdrop', [0, 0, -25], [30, 20], slowPushForward, undefined, 16/9);
console.log('Test 44: worstCheck.t =', r.worstCheck.t, 'safe =', r.safe, 'worstMargin =', r.worstCheck.worstMargin);

// Test 106: portrait vs landscape margins
const mL = computeFacingPlaneMargins([0, 0, -25], [50, 50], [0, 0, 5], [0, 0, 0], 50, 16/9);
const mP = computeFacingPlaneMargins([0, 0, -25], [50, 50], [0, 0, 5], [0, 0, 0], 50, 9/16);
console.log('Landscape:', JSON.stringify(mL));
console.log('Portrait:', JSON.stringify(mP));
const fL = computeFrustumRect(30, 50, 16/9);
const fP = computeFrustumRect(30, 50, 9/16);
console.log('Landscape frustum: w=', fL.visibleWidth, 'h=', fL.visibleHeight);
console.log('Portrait frustum: w=', fP.visibleWidth, 'h=', fP.visibleHeight);
