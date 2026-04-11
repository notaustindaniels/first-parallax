import { initRegistries } from '../../dist/registry.js';

const bundle = initRegistries();
const geoReg = bundle.geometryRegistry;
const camReg = bundle.cameraRegistry;

console.log('=== Geometries ===');
const expectedGeos = ['stage', 'tunnel', 'canyon', 'flyover', 'diorama', 'portal', 'panorama', 'close_up'];
expectedGeos.forEach(name => {
  const geo = geoReg[name];
  if (!geo) {
    console.log(`MISSING: ${name}`);
  } else {
    const requiredSlots = Object.entries(geo.slots).filter(([_, s]) => s.required).map(([n]) => n);
    console.log(`OK: ${name} (${requiredSlots.length} required slots: ${requiredSlots.join(', ')})`);
  }
});
console.log(`Total geometries: ${Object.keys(geoReg).length}`);

console.log('\n=== Cameras ===');
const expectedCams = ['static', 'slow_push_forward', 'slow_pull_back', 'tunnel_push_forward', 'flyover_glide', 'lateral_track_left', 'lateral_track_right', 'gentle_float'];
expectedCams.forEach(name => {
  const cam = camReg[name];
  if (!cam) {
    console.log(`MISSING: ${name}`);
  } else {
    console.log(`OK: ${name} (compatible: ${cam.compatibleGeometries.join(', ')})`);
  }
});
console.log(`Total cameras: ${Object.keys(camReg).length}`);

console.log('\n=== Benchmark manifest camera/geometry compatibility ===');
import fs from 'fs';
const manifest = JSON.parse(fs.readFileSync('test/fixtures/e2e/benchmark/manifest.json', 'utf-8'));
manifest.scenes.forEach((scene, i) => {
  const cam = camReg[scene.camera];
  const geo = geoReg[scene.geometry];
  if (!cam) { console.log(`Scene ${i}: camera ${scene.camera} NOT FOUND`); return; }
  if (!geo) { console.log(`Scene ${i}: geometry ${scene.geometry} NOT FOUND`); return; }
  const compatible = cam.compatibleGeometries.includes(scene.geometry);
  console.log(`Scene ${i}: ${scene.geometry} + ${scene.camera} = ${compatible ? 'COMPATIBLE' : 'INCOMPATIBLE!'}`);

  const manifestSlots = Object.keys(scene.planes);
  const geoSlots = Object.keys(geo.slots);
  const requiredSlots = Object.entries(geo.slots).filter(([_, s]) => s.required).map(([n]) => n);
  const missingRequired = requiredSlots.filter(s => !manifestSlots.includes(s));
  const unknownSlots = manifestSlots.filter(s => !geoSlots.includes(s));
  if (missingRequired.length) console.log(`  MISSING required: ${missingRequired.join(', ')}`);
  if (unknownSlots.length) console.log(`  UNKNOWN slots: ${unknownSlots.join(', ')}`);
  if (!missingRequired.length && !unknownSlots.length) console.log('  Slots OK');
});
