import { PhysicsCameraSchema } from './dist/manifest/schema.js';

const valid = PhysicsCameraSchema.safeParse({ enabled: true, springMode: 'underdamped', stiffness: 180, mass: 1.5 });
console.log('Valid:', valid.success);

const invalid = PhysicsCameraSchema.safeParse({ enabled: true, springMode: 'invalid_mode' });
console.log('Invalid rejected:', !invalid.success);

for (const mode of ['critical', 'underdamped', 'overdamped', 'custom']) {
  const r = PhysicsCameraSchema.safeParse({ enabled: true, springMode: mode });
  console.log('Mode', mode, ':', r.success);
}
