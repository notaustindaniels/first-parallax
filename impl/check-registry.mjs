import { initRegistries } from './dist/registry.js';
const bundle = initRegistries();
const mr = bundle.manifestRegistry;
for (const [name, geo] of mr.geometries) {
  const req = Object.entries(geo.slots).filter(([,s]) => s.required).map(([k]) => k);
  const opt = Object.entries(geo.slots).filter(([,s]) => !s.required).map(([k]) => k);
  console.log(name, '| required:', req.join(', '), '| optional:', opt.join(', '), '| cameras:', geo.compatibleCameras.join(', '), '| default:', geo.defaultCamera);
}
console.log('---');
for (const [name, cam] of mr.cameras) {
  console.log(name, '| geos:', cam.compatibleGeometries.join(', '), '| fov:', cam.supportsFovAnimation);
}
