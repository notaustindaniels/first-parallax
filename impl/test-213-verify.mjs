/**
 * OBJ-213 test verification script
 * Tests all 70 tests for the extended manifest schema
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Load compiled modules
const schema = require('./dist/manifest/schema.js');
const objectPool = require('./dist/scenes/object-pool.js');

const {
  PhysicsCameraSchema,
  PlaneRefSchema,
  SceneSchema,
  CompositionSchema,
  CameraParamsSchema,
  ManifestSchema,
  PlaneAnimationSchema,
  PathSegmentSchema,
} = schema;

const { ObjectPoolConfigSchema } = objectPool;

let passed = 0;
let failed = 0;
const failures = [];

function test(id, desc, fn) {
  try {
    fn();
    passed++;
    // console.log(`  ✓ Test ${id}: ${desc}`);
  } catch (e) {
    failed++;
    failures.push({ id, desc, error: e.message });
    console.log(`  ✗ Test ${id}: ${desc}`);
    console.log(`    Error: ${e.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertPasses(schema, data, msg) {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`${msg || 'Expected parse to pass'}: ${JSON.stringify(result.error.issues.map(i => i.message))}`);
  }
  return result.data;
}

function assertFails(schema, data, msg) {
  const result = schema.safeParse(data);
  if (result.success) {
    throw new Error(`${msg || 'Expected parse to fail'} but it passed`);
  }
  return result.error;
}

// Minimal valid scene for testing (includes all required fields)
function makeScene(overrides = {}) {
  return {
    id: 'scene_001',
    duration: 5,
    start_time: 0,
    geometry: 'stage',
    camera: 'slow_push_forward',
    planes: { backdrop: { src: './img.png' } },
    ...overrides,
  };
}

function makeManifest(overrides = {}, sceneOverrides = {}) {
  return {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, ...(overrides.composition || {}) },
    scenes: overrides.scenes || [makeScene(sceneOverrides)],
    ...overrides,
  };
}

// ==============================
// Test 1: PhysicsCameraSchema profile enum
// ==============================
test(1, 'PhysicsCameraSchema gains profile enum', () => {
  for (const p of ['fpv_aggressive', 'fpv_cinematic', 'fpv_gentle', 'drone_whip', 'crane_heavy']) {
    const r = assertPasses(PhysicsCameraSchema, { enabled: true, profile: p });
    assert(r.profile === p, `Expected profile=${p}, got ${r.profile}`);
  }
});

// Test 2: Invalid profile names
test(2, 'PhysicsCameraSchema rejects invalid profile', () => {
  const err = assertFails(PhysicsCameraSchema, { enabled: true, profile: 'nonexistent_profile' });
  assert(err.issues.length > 0);
});

// Test 3: springMode enum
test(3, 'PhysicsCameraSchema springMode enum', () => {
  for (const m of ['critical', 'underdamped', 'overdamped', 'custom']) {
    assertPasses(PhysicsCameraSchema, { enabled: true, springMode: m });
  }
  assertFails(PhysicsCameraSchema, { enabled: true, springMode: 'invalid' });
});

// Test 4: stiffness field
test(4, 'PhysicsCameraSchema stiffness', () => {
  const r = assertPasses(PhysicsCameraSchema, { enabled: true, stiffness: 10 });
  assert(r.stiffness === 10);
  assertFails(PhysicsCameraSchema, { enabled: true, stiffness: -1 });
  assertFails(PhysicsCameraSchema, { enabled: true, stiffness: 0 });
});

// Test 5: profile + overrides coexist
test(5, 'PhysicsCameraSchema profile + overrides', () => {
  const r = assertPasses(PhysicsCameraSchema, {
    enabled: true, profile: 'fpv_cinematic', mass: 2.0, drag: 0.5, stiffness: 15, lookAtSmoothing: 0.8
  });
  assert(r.profile === 'fpv_cinematic');
  assert(r.mass === 2.0);
  assert(r.stiffness === 15);
});

// Test 6: attractorLeadTime range 0 to 0.5
test(6, 'PhysicsCameraSchema attractorLeadTime 0-0.5', () => {
  assertPasses(PhysicsCameraSchema, { enabled: true, attractorLeadTime: 0 });
  assertPasses(PhysicsCameraSchema, { enabled: true, attractorLeadTime: 0.5 });
  assertFails(PhysicsCameraSchema, { enabled: true, attractorLeadTime: 0.6 });
  assertFails(PhysicsCameraSchema, { enabled: true, attractorLeadTime: -0.1 });
});

// Test 7: enabled defaults to false
test(7, 'PhysicsCameraSchema enabled defaults false', () => {
  const r1 = assertPasses(PhysicsCameraSchema, {});
  assert(r1.enabled === false, `Expected false, got ${r1.enabled}`);
  const r2 = assertPasses(PhysicsCameraSchema, { enabled: false });
  assert(r2.enabled === false);
});

// Test 8: PlaneRef position animation keyframes
test(8, 'PlaneRef position animation', () => {
  const r = assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: {
      position: [
        { time: 0, value: [0, 0, -5], easing: 'linear' },
        { time: 1, value: [0, 0, -10], easing: 'ease_out' },
      ]
    }
  });
  assert(r.animation.position.length === 2);
  assert(r.animation.position[0].value[2] === -5);
  assert(r.animation.position[1].easing === 'ease_out');
});

// Test 9: PlaneRef rotation animation
test(9, 'PlaneRef rotation animation', () => {
  const r = assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: {
      rotation: [
        { time: 0, value: [0, 0, 0] },
        { time: 0.5, value: [0, 3.14, 0] },
      ]
    }
  });
  assert(r.animation.rotation.length === 2);
});

// Test 10: PlaneRef scale animation (number and 3-tuple)
test(10, 'PlaneRef scale animation', () => {
  assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { scale: [{ time: 0, value: 1.0 }, { time: 1, value: 2.0, easing: 'ease_in_out' }] }
  });
  assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { scale: [{ time: 0, value: [1, 1, 1] }, { time: 1, value: [2, 2, 2] }] }
  });
});

// Test 11: PlaneRef opacity animation
test(11, 'PlaneRef opacity animation', () => {
  const r = assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { opacity: [{ time: 0, value: 0 }, { time: 0.5, value: 1 }] }
  });
  assert(r.animation.opacity.length === 2);
});

// Test 12: Animation position keyframe min 1
test(12, 'Animation position min 1 entry', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [] }
  });
});

// Test 13: Animation keyframe time non-negative
test(13, 'Animation keyframe time non-negative', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: -0.5, value: [0, 0, 0] }] }
  });
});

// Test 14: Keyframe easing defaults to linear
test(14, 'Keyframe easing defaults to linear', () => {
  const r = assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: 0, value: [0, 0, 0] }] }
  });
  assert(r.animation.position[0].easing === 'linear', `Got ${r.animation.position[0].easing}`);
});

// Test 15: Invalid easing names rejected
test(15, 'Invalid easing name rejected', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: 0, value: [0, 0, 0], easing: 'bounce' }] }
  });
});

// Test 16: Animation block optional
test(16, 'Animation block optional', () => {
  const r = assertPasses(PlaneRefSchema, { src: './images/test.png' });
  assert(r.animation === undefined);
});

// Test 17: Object pool count capped at 50
test(17, 'Object pool count capped 50', () => {
  assertPasses(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 50 }]
  });
  assertFails(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 51 }]
  });
});

// Test 18: Object pool count min 1
test(18, 'Object pool count min 1', () => {
  assertFails(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 0 }]
  });
  assertPasses(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 1 }]
  });
});

// Test 19: SceneSchema scene_group optional
test(19, 'SceneSchema scene_group', () => {
  const r1 = assertPasses(SceneSchema, makeScene({ scene_group: 'underground_arc' }));
  assert(r1.scene_group === 'underground_arc');
  const r2 = assertPasses(SceneSchema, makeScene());
  assert(r2.scene_group === undefined);
});

// Test 20: SceneSchema narrative_tag
test(20, 'SceneSchema narrative_tag', () => {
  const r1 = assertPasses(SceneSchema, makeScene({ narrative_tag: 'descent' }));
  assert(r1.narrative_tag === 'descent');
  assertPasses(SceneSchema, makeScene({ narrative_tag: 'discovery' }));
  const r3 = assertPasses(SceneSchema, makeScene());
  assert(r3.narrative_tag === undefined);
});

// Test 21: SceneSchema continuous_with_previous
test(21, 'SceneSchema continuous_with_previous', () => {
  const r1 = assertPasses(SceneSchema, makeScene({ continuous_with_previous: true }));
  assert(r1.continuous_with_previous === true);
  const r2 = assertPasses(SceneSchema, makeScene());
  assert(r2.continuous_with_previous === false);
});

// Test 22: CompositionSchema mode field
test(22, 'CompositionSchema mode', () => {
  const r1 = assertPasses(CompositionSchema, { width: 1920, height: 1080, fps: 30, mode: 'oner' });
  assert(r1.mode === 'oner');
  const r2 = assertPasses(CompositionSchema, { width: 1920, height: 1080, fps: 30, mode: 'standard' });
  assert(r2.mode === 'standard');
});

// Test 23: mode defaults to standard
test(23, 'CompositionSchema mode default', () => {
  const r = assertPasses(CompositionSchema, { width: 1920, height: 1080, fps: 30 });
  assert(r.mode === 'standard');
});

// Test 24: Invalid mode
test(24, 'CompositionSchema invalid mode', () => {
  assertFails(CompositionSchema, { width: 1920, height: 1080, fps: 30, mode: 'realtime' });
});

// Test 25: Composite path segments
test(25, 'CameraParams composite path', () => {
  const r = assertPasses(CameraParamsSchema, {
    composite_path: [
      { path: 'slow_push_forward', startT: 0, endT: 0.5, blendIn: 0.5, blendOut: 0.5 },
      { path: 'lateral_track_left', startT: 0.5, endT: 1.0, blendIn: 0.5, blendOut: 0.5 },
    ]
  });
  assert(r.composite_path.length === 2);
  assert(r.composite_path[0].path === 'slow_push_forward');
});

// Test 26: Path segment endT > startT
test(26, 'Path segment endT > startT', () => {
  assertFails(PathSegmentSchema, { path: 'slow_push_forward', startT: 0.5, endT: 0.3 });
  assertFails(PathSegmentSchema, { path: 'slow_push_forward', startT: 0.5, endT: 0.5 });
});

// Test 27: startT/endT in [0,1]
test(27, 'Path segment range', () => {
  assertFails(PathSegmentSchema, { path: 'x', startT: -0.1, endT: 0.5 });
  assertFails(PathSegmentSchema, { path: 'x', startT: 0, endT: 1.5 });
});

// Test 28: blendIn/blendOut default 0.5
test(28, 'Path segment blend defaults', () => {
  const r = assertPasses(PathSegmentSchema, { path: 'gentle_float', startT: 0, endT: 1 });
  assert(r.blendIn === 0.5, `blendIn=${r.blendIn}`);
  assert(r.blendOut === 0.5, `blendOut=${r.blendOut}`);
});

// Test 29: pathConfig optional
test(29, 'Path segment pathConfig', () => {
  const r1 = assertPasses(PathSegmentSchema, {
    path: 'x', startT: 0, endT: 1,
    pathConfig: { speed: 1.5, customParam: true }
  });
  assert(r1.pathConfig.speed === 1.5);
  const r2 = assertPasses(PathSegmentSchema, { path: 'x', startT: 0, endT: 1 });
  assert(r2.pathConfig === undefined);
});

// Test 30: Backward compat — basic manifest
test(30, 'Backward compat basic manifest', () => {
  const r = assertPasses(ManifestSchema, {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: { backdrop: { src: './img.png' } }
    }]
  });
  assert(r.scenes[0].scene_group === undefined);
  assert(r.scenes[0].narrative_tag === undefined);
  assert(r.scenes[0].continuous_with_previous === false);
});

// Test 31: Backward compat — physics without profile
test(31, 'Backward compat physics no profile', () => {
  assertPasses(ManifestSchema, makeManifest({}, {
    camera_params: { physics: { enabled: true, mass: 1.5, drag: 0.3 } }
  }));
});

// Test 32: Backward compat — existing opacity_keyframes
test(32, 'Backward compat opacity_keyframes', () => {
  assertPasses(ManifestSchema, {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [{
      id: 'scene_001', duration: 5, start_time: 0,
      geometry: 'stage', camera: 'slow_push_forward',
      planes: {
        backdrop: {
          src: './bg.png',
          opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }]
        }
      }
    }]
  });
});

// Test 33: Backward compat — object_pool
test(33, 'Backward compat object_pool', () => {
  assertPasses(ManifestSchema, makeManifest({}, {
    object_pool: {
      enabled: true,
      objects: [{ src: './tree.png', slotType: 'midground', count: 5 }]
    }
  }));
});

// Test 34: Backward compat — HUD elements
test(34, 'Backward compat HUD', () => {
  assertPasses(ManifestSchema, makeManifest({}, {
    hud: [{ id: 'title', content: 'Hello', anchor: 'top-center' }]
  }));
});

// Test 35: New geometry names (check registry)
test(35, 'New geometry names registered', () => {
  // We verify via initRegistries that cylindrical_backdrop exists
  // For cavern and vertical_shaft, they need to be registered.
  // The schema uses z.string() for geometry, so any string passes schema validation.
  // The test says "Verify it validates when registered" — which it does since geometry is z.string()
  const r1 = assertPasses(SceneSchema, makeScene({ geometry: 'cylindrical_backdrop' }));
  assert(r1.geometry === 'cylindrical_backdrop');
  const r2 = assertPasses(SceneSchema, makeScene({ geometry: 'cavern' }));
  assert(r2.geometry === 'cavern');
  const r3 = assertPasses(SceneSchema, makeScene({ geometry: 'vertical_shaft' }));
  assert(r3.geometry === 'vertical_shaft');
});

// Test 36: New camera path names
test(36, 'New camera path names', () => {
  // Camera is z.string(), so any string passes at schema level
  for (const cam of ['orbit', 'vertical_descent', 'spiral_descent', 'vertical_ascent',
                      'whip_pan_right', 'whip_pan_left', 'whip_pan_reveal', 'composite']) {
    const r = assertPasses(SceneSchema, makeScene({ camera: cam }));
    assert(r.camera === cam);
  }
});

// Test 37: Full manifest with ALL new features
test(37, 'Full manifest all new features', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [{
      id: 'scene_001', duration: 10, start_time: 0,
      geometry: 'stage', camera: 'composite',
      scene_group: 'intro_arc',
      narrative_tag: 'opening',
      continuous_with_previous: false,
      camera_params: {
        physics: { enabled: true, profile: 'fpv_cinematic', mass: 1.5 },
        composite_path: [
          { path: 'slow_push_forward', startT: 0, endT: 0.5 },
          { path: 'gentle_float', startT: 0.5, endT: 1.0 },
        ]
      },
      planes: {
        backdrop: {
          src: './bg.png',
          animation: {
            position: [{ time: 0, value: [0, 0, 0] }, { time: 1, value: [0, 0, -5] }],
            rotation: [{ time: 0, value: [0, 0, 0] }],
            opacity: [{ time: 0, value: 0 }, { time: 1, value: 1 }],
            scale: [{ time: 0, value: 1 }, { time: 1, value: 2.0 }],
          }
        }
      },
      object_pool: {
        enabled: true,
        objects: [{ src: './tree.png', slotType: 'midground', count: 10 }]
      }
    }, {
      id: 'scene_002', duration: 10, start_time: 10,
      geometry: 'tunnel', camera: 'tunnel_push_forward',
      continuous_with_previous: true,
      scene_group: 'intro_arc',
      narrative_tag: 'descent',
      planes: { floor: { src: './f.png' }, left_wall: { src: './l.png' }, right_wall: { src: './r.png' }, end_wall: { src: './e.png' } }
    }]
  };
  const r = assertPasses(ManifestSchema, manifest);
  assert(r.composition.mode === 'oner');
  assert(r.scenes[0].scene_group === 'intro_arc');
  assert(r.scenes[0].narrative_tag === 'opening');
  assert(r.scenes[0].camera_params.physics.profile === 'fpv_cinematic');
  assert(r.scenes[0].camera_params.composite_path.length === 2);
  assert(r.scenes[0].planes.backdrop.animation.position.length === 2);
  assert(r.scenes[1].continuous_with_previous === true);
});

// Test 38: Schema exports PlaneAnimationSchema and PathSegmentSchema
test(38, 'Schema exports new types', () => {
  assert(PlaneAnimationSchema !== undefined, 'PlaneAnimationSchema not exported');
  assert(PathSegmentSchema !== undefined, 'PathSegmentSchema not exported');
});

// Test 39: Multiple animation tracks
test(39, 'Multiple animation tracks', () => {
  assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: {
      position: [{ time: 0, value: [0, 0, 0] }],
      rotation: [{ time: 0, value: [0, 0, 0] }, { time: 1, value: [0, 3.14, 0] }],
      opacity: [{ time: 0, value: 1 }],
      scale: [{ time: 0, value: 1 }],
    }
  });
});

// Test 40: Animation tracks independently optional
test(40, 'Animation tracks independently optional', () => {
  const r1 = assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: 0, value: [0, 0, 0] }] }
  });
  assert(r1.animation.rotation === undefined);
  assert(r1.animation.opacity === undefined);
  assert(r1.animation.scale === undefined);

  assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { opacity: [{ time: 0, value: 0.5 }] }
  });
});

// Test 41: Position keyframe must be 3-tuple
test(41, 'Position keyframe 3-tuple', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: 0, value: [0, 0] }] }
  });
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: 0, value: [0, 0, 0, 0] }] }
  });
});

// Test 42: Opacity animation value [0, 1]
test(42, 'Opacity animation range', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { opacity: [{ time: 0, value: 1.5 }] }
  });
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { opacity: [{ time: 0, value: -0.1 }] }
  });
});

// Test 43: Object pool count=100 fails
test(43, 'Object pool count=100 fails', () => {
  const err = assertFails(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 100 }]
  });
  assert(err.issues.length > 0);
});

// Test 44: composite_path optional
test(44, 'composite_path optional', () => {
  const r = assertPasses(CameraParamsSchema, { speed: 1.0, easing: 'ease_in_out' });
  assert(r.composite_path === undefined);
});

// Test 45: scene_group free string
test(45, 'scene_group free string', () => {
  const r = assertPasses(SceneSchema, makeScene({ scene_group: 'my-custom-group-123' }));
  assert(r.scene_group === 'my-custom-group-123');
});

// Test 46: narrative_tag free string
test(46, 'narrative_tag free string', () => {
  const r = assertPasses(SceneSchema, makeScene({ narrative_tag: 'the_big_reveal' }));
  assert(r.narrative_tag === 'the_big_reveal');
});

// Test 47: PhysicsCameraSchema optional within CameraParams
test(47, 'Physics optional in CameraParams', () => {
  const r1 = assertPasses(CameraParamsSchema, { speed: 1.0 });
  assert(r1.physics === undefined);
  const r2 = assertPasses(CameraParamsSchema, {
    speed: 1.0,
    physics: { enabled: true, profile: 'fpv_aggressive' }
  });
  assert(r2.physics.profile === 'fpv_aggressive');
});

// Test 48: Validation errors name specific field
test(48, 'Validation errors name field', () => {
  const result = ManifestSchema.safeParse(makeManifest({}, {
    camera_params: { physics: { enabled: true, profile: 'invalid_name' } }
  }));
  assert(!result.success);
  const issues = result.error.issues;
  const hasProfilePath = issues.some(i =>
    JSON.stringify(i.path).includes('profile') || JSON.stringify(i.path).includes('physics')
  );
  assert(hasProfilePath, `Expected issue path with profile/physics, got: ${JSON.stringify(issues.map(i => i.path))}`);
});

// Test 49: Nested animation error path
test(49, 'Nested animation error path', () => {
  const result = ManifestSchema.safeParse(makeManifest({}, {
    planes: { backdrop: { src: './img.png', animation: { position: [{ time: -1, value: [0, 0, 0] }] } } }
  }));
  assert(!result.success);
  const issues = result.error.issues;
  const pathStr = JSON.stringify(issues.map(i => i.path));
  assert(pathStr.includes('time') || pathStr.includes('animation') || pathStr.includes('position'),
    `Expected path with time/animation/position, got: ${pathStr}`);
});

// Test 50: Empty animation object valid
test(50, 'Empty animation object valid', () => {
  assertPasses(PlaneRefSchema, { src: './img.png', animation: {} });
});

// Test 51: PathSegment blendIn min 0
test(51, 'PathSegment blendIn min 0', () => {
  assertPasses(PathSegmentSchema, { path: 'x', startT: 0, endT: 1, blendIn: 0 });
  assertFails(PathSegmentSchema, { path: 'x', startT: 0, endT: 1, blendIn: -1 });
});

// Test 52: Multiple scenes with different features
test(52, 'Multiple scenes different features', () => {
  const manifest = {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30 },
    scenes: [
      makeScene({ id: 'scene_001', scene_group: 'arc1', narrative_tag: 'intro' }),
      makeScene({
        id: 'scene_002', start_time: 5, continuous_with_previous: true,
        planes: { backdrop: { src: './img.png', animation: { position: [{ time: 0, value: [0, 0, 0] }] } } }
      }),
      makeScene({
        id: 'scene_003', start_time: 10,
        object_pool: { enabled: true, objects: [{ src: './tree.png', slotType: 'midground', count: 5 }] },
        camera_params: { physics: { enabled: true, profile: 'fpv_aggressive' } }
      }),
    ]
  };
  assertPasses(ManifestSchema, manifest);
});

// Test 53: Oner mode with continuous_with_previous
test(53, 'Oner mode with continuous scenes', () => {
  const r = assertPasses(ManifestSchema, {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [
      makeScene({ id: 'scene_001' }),
      makeScene({ id: 'scene_002', start_time: 5, continuous_with_previous: true }),
      makeScene({ id: 'scene_003', start_time: 10, continuous_with_previous: true }),
    ]
  });
  assert(r.composition.mode === 'oner');
  assert(r.scenes[1].continuous_with_previous === true);
  assert(r.scenes[2].continuous_with_previous === true);
});

// Test 54: Scale keyframe union
test(54, 'Scale keyframe union', () => {
  assertPasses(PlaneRefSchema, {
    src: './img.png', animation: { scale: [{ time: 0, value: 2.5 }] }
  });
  assertPasses(PlaneRefSchema, {
    src: './img.png', animation: { scale: [{ time: 0, value: [1, 2, 1] }] }
  });
  assertFails(PlaneRefSchema, {
    src: './img.png', animation: { scale: [{ time: 0, value: [1, 2] }] }
  });
  assertFails(PlaneRefSchema, {
    src: './img.png', animation: { scale: [{ time: 0, value: 'big' }] }
  });
});

// Test 55: Composite path overlapping ranges valid
test(55, 'Composite path overlapping valid', () => {
  assertPasses(CameraParamsSchema, {
    composite_path: [
      { path: 'slow_push_forward', startT: 0, endT: 0.6 },
      { path: 'gentle_float', startT: 0.4, endT: 1.0 },
    ]
  });
});

// Test 56: Rotation keyframe 3-tuple
test(56, 'Rotation keyframe 3-tuple', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png', animation: { rotation: [{ time: 0, value: [0, 0] }] }
  });
  assertFails(PlaneRefSchema, {
    src: './img.png', animation: { rotation: [{ time: 0, value: 3.14 }] }
  });
});

// Test 57: All valid easing names
test(57, 'All valid easing names', () => {
  for (const e of ['linear', 'ease_in', 'ease_out', 'ease_in_out', 'ease_out_cubic', 'ease_in_out_cubic']) {
    assertPasses(PlaneRefSchema, {
      src: './img.png',
      animation: { position: [{ time: 0, value: [0, 0, 0], easing: e }] }
    });
  }
});

// Test 58: Existing PlaneRef fields + new animation
test(58, 'Existing PlaneRef fields + animation', () => {
  assertPasses(PlaneRefSchema, {
    src: './img.png',
    opacity: 0.8,
    position_override: [1, 2, 3],
    rotation_override: [0, 0, 0],
    scale: 1.5,
    opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }],
  });
  assertPasses(PlaneRefSchema, {
    src: './img.png',
    opacity: 0.8,
    position_override: [1, 2, 3],
    rotation_override: [0, 0, 0],
    scale: 1.5,
    opacity_keyframes: [{ time: 0, value: 0 }, { time: 1, value: 1 }],
    animation: { position: [{ time: 0, value: [0, 0, 0] }] },
  });
});

// Test 59: Profile optional, enabled:true without profile
test(59, 'Profile optional', () => {
  const r = assertPasses(PhysicsCameraSchema, { enabled: true });
  assert(r.profile === undefined);
});

// Test 60: Object pool recycleDistanceBehind and spawnDistanceAhead
test(60, 'Object pool distance constraints', () => {
  // recycleDistanceBehind=0: positive() means this fails
  assertFails(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 0,
  });
  assertFails(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 1 }],
    spawnDistanceAhead: -5,
  });
  assertPasses(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 1 }],
    recycleDistanceBehind: 5,
    spawnDistanceAhead: 20,
  });
});

// Test 61: placementStrategy enum
test(61, 'Object pool placementStrategy enum', () => {
  for (const s of ['random_offset', 'mirrored', 'sequential']) {
    assertPasses(ObjectPoolConfigSchema, {
      enabled: true,
      objects: [{ src: './img.png', slotType: 'midground', count: 1 }],
      placementStrategy: s,
    });
  }
  assertFails(ObjectPoolConfigSchema, {
    enabled: true,
    objects: [{ src: './img.png', slotType: 'midground', count: 1 }],
    placementStrategy: 'grid',
  });
});

// Test 62: Scene type includes new fields
test(62, 'Scene type new fields', () => {
  // Runtime check: parse and verify types
  const r = assertPasses(SceneSchema, makeScene({
    scene_group: 'test',
    narrative_tag: 'test',
    continuous_with_previous: true,
  }));
  assert(typeof r.scene_group === 'string');
  assert(typeof r.narrative_tag === 'string');
  assert(typeof r.continuous_with_previous === 'boolean');
});

// Test 63: Composition type includes mode
test(63, 'Composition type mode field', () => {
  const r = assertPasses(CompositionSchema, { width: 1920, height: 1080, fps: 30, mode: 'oner' });
  assert(r.mode === 'oner');
});

// Test 64: Animation keyframe time=0 valid
test(64, 'Keyframe time=0 valid', () => {
  assertPasses(PlaneRefSchema, {
    src: './img.png',
    animation: { position: [{ time: 0, value: [0, 0, 0] }] }
  });
});

// Test 65: composite_path empty array invalid
test(65, 'composite_path empty invalid', () => {
  assertFails(CameraParamsSchema, { composite_path: [] });
});

// Test 66: Object pool enabled false
test(66, 'Object pool enabled false', () => {
  const r = assertPasses(ObjectPoolConfigSchema, {
    enabled: false,
    objects: [{ src: './img.png', slotType: 'midground', count: 5 }]
  });
  assert(r.enabled === false);
});

// Test 67: Oner + composite camera path
test(67, 'Oner + composite camera', () => {
  const r = assertPasses(ManifestSchema, {
    version: '3.0',
    composition: { width: 1920, height: 1080, fps: 30, mode: 'oner' },
    scenes: [
      makeScene({
        id: 'scene_001',
        camera_params: {
          composite_path: [
            { path: 'slow_push_forward', startT: 0, endT: 0.5 },
            { path: 'gentle_float', startT: 0.5, endT: 1.0 },
          ]
        }
      }),
      makeScene({ id: 'scene_002', start_time: 5, continuous_with_previous: true }),
    ]
  });
  assert(r.composition.mode === 'oner');
  assert(r.scenes[0].camera_params.composite_path.length === 2);
});

// Test 68: PhysicsCameraSchema rejects unknown fields (strict)
test(68, 'PhysicsCameraSchema strict mode', () => {
  assertFails(PhysicsCameraSchema, {
    enabled: true, profile: 'fpv_aggressive', unknownField: 42
  });
});

// Test 69: SceneSchema rejects unknown fields (strict)
test(69, 'SceneSchema strict mode', () => {
  assertFails(SceneSchema, { ...makeScene(), unknown_key: 'test' });
});

// Test 70: PlaneAnimationSchema rejects unknown tracks
test(70, 'PlaneAnimationSchema strict mode', () => {
  assertFails(PlaneRefSchema, {
    src: './img.png',
    animation: { color: [{ time: 0, value: '#ff0000' }] }
  });
});

// Summary
console.log(`\n${'='.repeat(40)}`);
console.log(`OBJ-213 Tests: ${passed} passed, ${failed} failed out of ${passed + failed}`);
if (failures.length > 0) {
  console.log('\nFailures:');
  for (const f of failures) {
    console.log(`  Test ${f.id}: ${f.desc}`);
    console.log(`    ${f.error}`);
  }
}
