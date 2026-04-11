// OBJ-042 verification script
import { validateGeometryDefinition } from './dist/scenes/geometries/validate.js';
import { getGeometryRegistry, getGeometry } from './dist/scenes/geometries/registry.js';
import { _resetRegistry } from './dist/scenes/geometries/registry.js';

// Import all geometries to trigger registration
import './dist/scenes/geometries/stage.js';
import './dist/scenes/geometries/tunnel.js';
import './dist/scenes/geometries/canyon.js';
import './dist/scenes/geometries/flyover.js';
import './dist/scenes/geometries/diorama.js';
import './dist/scenes/geometries/portal.js';
import './dist/scenes/geometries/panorama.js';
import './dist/scenes/geometries/close_up.js';

const validGeo = {
  name: 'test', description: 'test',
  slots: { s: { position: [0,0,0], rotation: [0,0,0], size: [1,1], required: true, description: 'x' }},
  compatible_cameras: ['static'], default_camera: 'static',
  fog: { color: '#000000', near: 10, far: 40 }
};

// Test 4: valid fog
console.log('Test 4 (valid fog):', validateGeometryDefinition(validGeo).length === 0);

// Test 5: no fog
const noFog = { ...validGeo, fog: undefined };
console.log('Test 5 (no fog):', validateGeometryDefinition(noFog).length === 0);

// Test 6: negative near
const negNear = { ...validGeo, fog: { color: '#000000', near: -5, far: 40 } };
const e6 = validateGeometryDefinition(negNear);
console.log('Test 6 (neg near):', e6.some(e => e.path === 'fog.near'));

// Test 7: far <= near
const farLtNear = { ...validGeo, fog: { color: '#000000', near: 10, far: 5 } };
const e7 = validateGeometryDefinition(farLtNear);
console.log('Test 7 (far<near):', e7.some(e => e.path === 'fog.far'));

// Test 8: far == near
const farEqNear = { ...validGeo, fog: { color: '#000000', near: 10, far: 10 } };
const e8 = validateGeometryDefinition(farEqNear);
console.log('Test 8 (far=near):', e8.some(e => e.path === 'fog.far'));

// Test 9: invalid color
const badColor = { ...validGeo, fog: { color: 'black', near: 10, far: 40 } };
const e9 = validateGeometryDefinition(badColor);
console.log('Test 9 (bad color):', e9.some(e => e.path === 'fog.color'));

// Test 10: 3-digit hex
const shortHex = { ...validGeo, fog: { color: '#000', near: 10, far: 40 } };
const e10 = validateGeometryDefinition(shortHex);
console.log('Test 10 (3-digit):', e10.some(e => e.path === 'fog.color'));

// Test 11: near=0
const nearZero = { ...validGeo, fog: { color: '#1a1a2e', near: 0, far: 50 } };
console.log('Test 11 (near=0):', validateGeometryDefinition(nearZero).length === 0);

// Test 12: at least 4 geometries with fog
const registry = getGeometryRegistry();
const geoNames = Object.keys(registry);
const withFog = geoNames.filter(n => registry[n].fog);
console.log('Test 12 (>=4 with fog):', withFog.length >= 4, '- count:', withFog.length, withFog);

// Test 13: tunnel fog
const tunnel = registry.tunnel;
console.log('Test 13 (tunnel fog):', tunnel && tunnel.fog && tunnel.fog.color === '#000000' && tunnel.fog.near >= 0 && tunnel.fog.far > tunnel.fog.near);

// Test 14: diorama fogImmune
const diorama = registry.diorama;
const dBackdrop = diorama.slots.backdrop;
const dNearFg = diorama.slots.near_fg;
console.log('Test 14 (diorama fogImmune):', diorama.fog && dBackdrop.fogImmune === true && dNearFg.fogImmune === true);

// Test 15: fogImmune defaults
console.log('Test 15 (fogImmune default):', tunnel.slots.floor.fogImmune === false || tunnel.slots.floor.fogImmune === undefined);

// Test 44: uppercase hex
const upperHex = { ...validGeo, fog: { color: '#FF00AA', near: 10, far: 40 } };
console.log('Test 44 (uppercase hex):', validateGeometryDefinition(upperHex).length === 0);

// Test 45: 8-digit hex
const longHex = { ...validGeo, fog: { color: '#000000FF', near: 10, far: 40 } };
const e45 = validateGeometryDefinition(longHex);
console.log('Test 45 (8-digit hex):', e45.some(e => e.path === 'fog.color'));

// Test 50: multiple fog errors
const multiBad = { ...validGeo, fog: { color: 'bad', near: -5, far: -10 } };
const e50 = validateGeometryDefinition(multiBad);
const fogErrors = e50.filter(e => e.path.startsWith('fog'));
console.log('Test 50 (multi errors):', fogErrors.length >= 3, '- count:', fogErrors.length, fogErrors.map(e => e.path));

// Test 63: lowercase hex
const lowerHex = { ...validGeo, fog: { color: '#aabbcc', near: 5, far: 30 } };
console.log('Test 63 (lowercase hex):', validateGeometryDefinition(lowerHex).length === 0);

// Test 64: missing # prefix
const noHash = { ...validGeo, fog: { color: '000000', near: 5, far: 30 } };
const e64 = validateGeometryDefinition(noHash);
console.log('Test 64 (no hash):', e64.some(e => e.path === 'fog.color'));

// Test 43: very large far
const bigFar = { ...validGeo, fog: { color: '#000000', near: 10, far: 1000 } };
console.log('Test 43 (big far):', validateGeometryDefinition(bigFar).length === 0);
