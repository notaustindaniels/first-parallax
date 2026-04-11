import { dioramaGeometry } from './dist/scenes/geometries/diorama.js';

console.log('name: ' + dioramaGeometry.name);
console.log('slot count: ' + Object.keys(dioramaGeometry.slots).length);
console.log('slot keys: ' + Object.keys(dioramaGeometry.slots).sort().join(', '));
console.log('cameras: ' + dioramaGeometry.compatible_cameras.length);
console.log('fog: ' + JSON.stringify(dioramaGeometry.fog));
console.log('preferred_aspect: ' + dioramaGeometry.preferred_aspect);
console.log('default_camera: ' + dioramaGeometry.default_camera);
console.log('backdrop required: ' + dioramaGeometry.slots.backdrop.required);
console.log('subject required: ' + dioramaGeometry.slots.subject.required);
console.log('wing_left required: ' + dioramaGeometry.slots.wing_left.required);
console.log('wing_left rotation: ' + JSON.stringify(dioramaGeometry.slots.wing_left.rotation));
console.log('wing_right rotation: ' + JSON.stringify(dioramaGeometry.slots.wing_right.rotation));
console.log('description length: ' + dioramaGeometry.description.length);
