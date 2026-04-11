// OBJ-042 manifest schema fog override tests
import { SceneSchema } from './dist/manifest/schema.js';

const baseScene = {
  id: 'scene_001',
  duration: 8.5,
  start_time: 0,
  geometry: 'tunnel',
  camera: 'tunnel_push_forward',
  planes: { floor: { src: './images/floor.png' } }
};

// Test 26: SceneSchema supports optional fog field
try {
  const withFog = { ...baseScene, fog: { color: '#1a1a2e', near: 5, far: 30 } };
  const result = SceneSchema.parse(withFog);
  console.log('Test 26 (fog field exists):', result.fog !== undefined);
} catch (e) {
  console.log('Test 26 FAILED:', e.message);
}

// Test 27: valid fog config object
try {
  const withFog = { ...baseScene, fog: { color: '#1a1a2e', near: 5, far: 30 } };
  SceneSchema.parse(withFog);
  console.log('Test 27 (valid fog):', true);
} catch (e) {
  console.log('Test 27 FAILED:', e.message);
}

// Test 28: null fog disables
try {
  const withNull = { ...baseScene, fog: null };
  const result = SceneSchema.parse(withNull);
  console.log('Test 28 (null fog):', result.fog === null);
} catch (e) {
  console.log('Test 28 FAILED:', e.message);
}

// Test 29: omitting fog
try {
  const result = SceneSchema.parse(baseScene);
  console.log('Test 29 (no fog field):', true);
} catch (e) {
  console.log('Test 29 FAILED:', e.message);
}

// Test 30: invalid color
try {
  const badColor = { ...baseScene, fog: { color: 'red', near: 5, far: 30 } };
  SceneSchema.parse(badColor);
  console.log('Test 30 FAILED: should have thrown');
} catch (e) {
  console.log('Test 30 (invalid color):', true);
}

// Test 31: far <= near
try {
  const badFar = { ...baseScene, fog: { color: '#000000', near: 30, far: 10 } };
  SceneSchema.parse(badFar);
  console.log('Test 31 FAILED: should have thrown');
} catch (e) {
  console.log('Test 31 (far<=near):', true);
}

// Test 32: negative near
try {
  const badNear = { ...baseScene, fog: { color: '#000000', near: -1, far: 30 } };
  SceneSchema.parse(badNear);
  console.log('Test 32 FAILED: should have thrown');
} catch (e) {
  console.log('Test 32 (neg near):', true);
}
