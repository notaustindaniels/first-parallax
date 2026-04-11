// OBJ-042 geometry-specific fog tests
import { getGeometryRegistry } from './dist/scenes/geometries/registry.js';
import './dist/scenes/geometries/stage.js';
import './dist/scenes/geometries/tunnel.js';
import './dist/scenes/geometries/canyon.js';
import './dist/scenes/geometries/flyover.js';
import './dist/scenes/geometries/diorama.js';
import './dist/scenes/geometries/portal.js';
import './dist/scenes/geometries/panorama.js';
import './dist/scenes/geometries/close_up.js';

const registry = getGeometryRegistry();
const hexRegex = /^#[0-9a-fA-F]{6}$/;

// Test 37: colors are valid and dark/atmospheric
for (const [name, geo] of Object.entries(registry)) {
  if (geo.fog) {
    const valid = hexRegex.test(geo.fog.color);
    // Check if dark: convert hex to RGB and check luminance
    const r = parseInt(geo.fog.color.slice(1,3), 16);
    const g = parseInt(geo.fog.color.slice(3,5), 16);
    const b = parseInt(geo.fog.color.slice(5,7), 16);
    const luminance = (r + g + b) / 3;
    console.log(`  ${name}: color=${geo.fog.color}, valid=${valid}, luminance=${luminance}, dark=${luminance < 128}`);
  }
}
const allValid = Object.values(registry).filter(g => g.fog).every(g => hexRegex.test(g.fog.color));
const allDark = Object.values(registry).filter(g => g.fog).every(g => {
  const r = parseInt(g.fog.color.slice(1,3), 16);
  const gg = parseInt(g.fog.color.slice(3,5), 16);
  const b = parseInt(g.fog.color.slice(5,7), 16);
  return (r + gg + b) / 3 < 128;
});
console.log('Test 37 (valid dark colors):', allValid && allDark);

// Test 38: near < far for all
const allNearLtFar = Object.values(registry).filter(g => g.fog).every(g => g.fog.near < g.fog.far);
console.log('Test 38 (near < far):', allNearLtFar);

// Test 39: tunnel fog distances vs slot positions
const tunnel = registry.tunnel;
const tunnelSlotZs = Object.values(tunnel.slots).map(s => s.position[2]);
const deepestZ = Math.min(...tunnelSlotZs);
const cameraStartZ = 5; // typical camera start
const distToDeepest = cameraStartZ - deepestZ;
console.log('Test 39 tunnel: fog.far=' + tunnel.fog.far + ' distToDeepest=' + distToDeepest);
console.log('Test 39 (spatial coherence):', tunnel.fog.far >= distToDeepest * 0.5);

// Test 49: frozen fog
try {
  tunnel.fog.near = 999;
  console.log('Test 49 FAILED: should have thrown');
} catch (e) {
  console.log('Test 49 (frozen fog):', e instanceof TypeError);
}

// Test 68: frozen fog mutation
try {
  const t2 = registry.tunnel;
  t2.fog.near = 999;
  console.log('Test 68 FAILED: should have thrown');
} catch (e) {
  console.log('Test 68 (frozen):', e instanceof TypeError);
  console.log('  original value unchanged:', registry.tunnel.fog.near !== 999);
}

// Test 51: stage geometry fog
const stage = registry.stage;
console.log('Test 51 stage fog:', stage.fog ? `color=${stage.fog.color} near=${stage.fog.near} far=${stage.fog.far}` : 'NO FOG');
if (stage.slots.backdrop) console.log('  backdrop fogImmune:', stage.slots.backdrop.fogImmune);
if (stage.slots.sky) console.log('  sky fogImmune:', stage.slots.sky.fogImmune);

// Test 52: canyon
const canyon = registry.canyon;
console.log('Test 52 canyon fog:', canyon.fog ? `color=${canyon.fog.color} near=${canyon.fog.near} far=${canyon.fog.far}` : 'NO FOG');

// Test 53: flyover
const flyover = registry.flyover;
console.log('Test 53 flyover fog:', flyover.fog ? `color=${flyover.fog.color}` : 'NO FOG');
if (flyover.slots.sky) console.log('  sky fogImmune:', flyover.slots.sky.fogImmune);

// Test 54: panorama
const panorama = registry.panorama;
console.log('Test 54 panorama fog:', panorama.fog ? `color=${panorama.fog.color} near=${panorama.fog.near} far=${panorama.fog.far}` : 'NO FOG');

// Test 55: portal
const portal = registry.portal;
console.log('Test 55 portal fog:', portal.fog ? `color=${portal.fog.color} near=${portal.fog.near} far=${portal.fog.far}` : 'NO FOG');

// Test 56: close_up
const closeUp = registry.close_up;
console.log('Test 56 close_up fog:', closeUp.fog ? `color=${closeUp.fog.color} near=${closeUp.fog.near} far=${closeUp.fog.far}` : 'NO FOG');
