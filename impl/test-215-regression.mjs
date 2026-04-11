/**
 * OBJ-215: Regression check for existing manifest schema functionality.
 */
import { strict as assert } from 'assert';

const { ManifestSchema } = await import('./dist/manifest/schema.js');

// Test 1: Standard manifest still validates
const stdManifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    { id: 'scene_001', duration: 8.5, start_time: 0, geometry: 'tunnel', camera: 'tunnel_push_forward',
      camera_params: { speed: 1.0, easing: 'ease_in_out' },
      transition_in: { type: 'crossfade', duration: 1.0 },
      transition_out: { type: 'dip_to_black', duration: 0.5 },
      planes: {
        floor: { src: './images/floor.png' },
        ceiling: { src: './images/ceiling.png' },
        left_wall: { src: './images/left.png' },
        right_wall: { src: './images/right.png' },
        end_wall: { src: './images/end.png' }
      }
    }
  ]
};
const r1 = ManifestSchema.safeParse(stdManifest);
assert.ok(r1.success, 'Standard manifest should validate');
assert.strictEqual(r1.data.composition.mode, 'standard', 'Default mode should be standard');
console.log('PASS: Standard manifest validates');

// Test 2: Physics camera block
const physicsManifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    { id: 's1', duration: 5, start_time: 0, geometry: 'stage', camera: 'slow_push_forward',
      camera_params: { physics: { enabled: true, profile: 'fpv_cinematic', mass: 2.0 } },
      planes: { backdrop: { src: 'bg.png' } }
    }
  ]
};
const r2 = ManifestSchema.safeParse(physicsManifest);
assert.ok(r2.success, 'Physics manifest should validate');
console.log('PASS: Physics camera manifest validates');

// Test 3: Composite path
const compositePath = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    { id: 's1', duration: 10, start_time: 0, geometry: 'stage', camera: 'composite',
      camera_params: {
        composite_path: [
          { path: 'slow_push_forward', startT: 0, endT: 0.5 },
          { path: 'orbit', startT: 0.45, endT: 1.0 },
        ]
      },
      planes: { backdrop: { src: 'bg.png' } }
    }
  ]
};
const r3 = ManifestSchema.safeParse(compositePath);
assert.ok(r3.success, 'Composite path manifest should validate');
console.log('PASS: Composite path manifest validates');

// Test 4: OBJ-213 narrative fields
const narrativeManifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    { id: 's1', duration: 5, start_time: 0, geometry: 'stage', camera: 'static',
      scene_group: 'underground_arc',
      narrative_tag: 'descent',
      continuous_with_previous: false,
      planes: { backdrop: { src: 'bg.png' } }
    }
  ]
};
const r4 = ManifestSchema.safeParse(narrativeManifest);
assert.ok(r4.success, 'Narrative manifest should validate');
console.log('PASS: Narrative manifest validates');

// Test 5: OBJ-214 environment transitions
const envTransManifest = {
  version: '3.0',
  composition: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    { id: 's1', duration: 5, start_time: 0, geometry: 'stage', camera: 'static',
      transition_out: { type: 'descent', duration: 2.0, shaftGeometry: 'vertical_shaft',
        fogFrom: { color: '#87CEEB', near: 20, far: 60 },
        fogTo: { color: '#1a1a1a', near: 8, far: 25 } },
      planes: { backdrop: { src: 'bg.png' } }
    },
    { id: 's2', duration: 5, start_time: 3, geometry: 'cavern', camera: 'static',
      transition_in: { type: 'descent', duration: 2.0 },
      planes: { ceiling: { src: 'c.png' } }
    }
  ]
};
const r5 = ManifestSchema.safeParse(envTransManifest);
assert.ok(r5.success, 'Environment transition manifest should validate');
console.log('PASS: Environment transition manifest validates');

console.log('\nAll regression checks passed!');
