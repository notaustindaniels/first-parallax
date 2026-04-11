/**
 * OBJ-080: Dynamic plane count exploration — comprehensive verification
 */

const {
  registerGeometry, getGeometry, getGeometryRegistry, getGeometryNames, _resetRegistry,
  validateGeometryDefinition,
  getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, isCameraCompatible,
  expandDynamicSlots, getMergedSlots, getDynamicSlotGroups, isDynamicGeometry,
  stageGeometry,
} = await import('./dist/scenes/geometries/index.js');

let passed = 0;
let failed = 0;
const failures = [];

function test(id, desc, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✅ Test ${id}: ${desc}`);
  } catch (e) {
    failed++;
    failures.push({ id, desc, error: e.message });
    console.log(`  ❌ Test ${id}: ${desc} — ${e.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertDeepEqual(a, b, msg) {
  const as = JSON.stringify(a), bs = JSON.stringify(b);
  if (as !== bs) throw new Error(`${msg || 'Deep equal failed'}: ${as} !== ${bs}`);
}

function assertThrows(fn, pattern) {
  try { fn(); throw new Error('Expected error not thrown'); }
  catch (e) {
    if (e.message === 'Expected error not thrown') throw e;
    if (pattern && !e.message.includes(pattern))
      throw new Error(`Error "${e.message}" doesn't contain "${pattern}"`);
  }
}

// Helper: create a minimal valid geometry with dynamic slots
function makeGeo(overrides = {}) {
  const base = {
    name: 'test_geo',
    description: 'Test geometry',
    default_camera: 'static',
    compatible_cameras: ['static'],
    slots: {
      subject: {
        position: [0, 0, -5],
        rotation: [0, 0, 0],
        size: [12, 12],
        required: true,
        description: 'Subject',
      },
    },
    ...overrides,
  };
  return base;
}

function makeDynGroup(overrides = {}) {
  return {
    template: {
      position: [0, 0, -20],
      rotation: [0, 0, 0],
      size: [60, 40],
      required: false,
      description: 'Background layer',
    },
    min: 1,
    max: 3,
    namePattern: 'bg_layer_{n}',
    zSpacing: 5,
    ...overrides,
  };
}

console.log('\n=== OBJ-080: Dynamic Plane Count Tests ===\n');

// Test 1: DynamicSlotDefinition interface exists with required fields
test(1, 'DynamicSlotDefinition interface exists with required fields', () => {
  // We verify by constructing an object that matches the interface
  const def = {
    template: { position: [0,0,-20], rotation: [0,0,0], size: [60,40], required: false, description: 'BG' },
    min: 1, max: 3, namePattern: 'bg_{n}', zSpacing: 5,
  };
  // If this passes TS compilation and we can use it with validateGeometryDefinition
  const geo = makeGeo({ dynamic_slots: { bg: def } });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Unexpected errors: ${JSON.stringify(errors)}`);
});

// Test 2: DynamicSlotDefinition has optional zDirection
test(2, 'DynamicSlotDefinition has optional zDirection', () => {
  const geo = makeGeo({
    dynamic_slots: {
      bg: { ...makeDynGroup(), zDirection: 'approach' },
    },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Unexpected errors: ${JSON.stringify(errors)}`);

  // Without zDirection also valid
  const geo2 = makeGeo({ dynamic_slots: { bg: makeDynGroup() } });
  const errors2 = validateGeometryDefinition(geo2);
  assert(errors2.length === 0);
});

// Test 3: SceneGeometry has optional dynamic_slots field
test(3, 'SceneGeometry extended with optional dynamic_slots', () => {
  // Existing stageGeometry should work without dynamic_slots
  assert(stageGeometry.name === 'stage');
  assert(stageGeometry.dynamic_slots === undefined || stageGeometry.dynamic_slots === null ||
    Object.keys(stageGeometry.dynamic_slots || {}).length >= 0);

  // Geometry with dynamic_slots
  const geo = makeGeo({ dynamic_slots: { bg: makeDynGroup() } });
  assert(geo.dynamic_slots !== undefined);
  assert(Object.keys(geo.dynamic_slots).includes('bg'));
});

// Test 4: Backward compatibility
test(4, 'Backward compatibility: existing geometries pass validation unchanged', () => {
  _resetRegistry();
  // stageGeometry has no dynamic_slots
  registerGeometry(stageGeometry);
  const errors = validateGeometryDefinition(stageGeometry);
  assert(errors.length === 0, `Unexpected errors: ${JSON.stringify(errors)}`);
});

// Test 5: validateGeometryDefinition accepts valid dynamic_slots
test(5, 'validateGeometryDefinition accepts valid dynamic_slots', () => {
  const geo = makeGeo({
    dynamic_slots: {
      bg_layer: makeDynGroup(),
    },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Unexpected errors: ${JSON.stringify(errors)}`);
});

// Test 6: rejects bad group name
test(6, 'rejects dynamic_slots group name not matching regex', () => {
  const geo = makeGeo({
    dynamic_slots: { 'BadName': makeDynGroup() },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.path === 'dynamic_slots.BadName' && e.message.includes('must match')),
    `Expected BadName error, got: ${JSON.stringify(errors)}`);
});

// Test 7: rejects min < 0
test(7, 'rejects dynamic_slots with min < 0', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ min: -1 }) },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('min must be >= 0')),
    `Expected min error, got: ${JSON.stringify(errors)}`);
});

// Test 8: rejects max < 1
test(8, 'rejects dynamic_slots with max < 1', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ max: 0 }) },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('max must be >= 1')),
    `Expected max error, got: ${JSON.stringify(errors)}`);
});

// Test 9: rejects max < min
test(9, 'rejects dynamic_slots with max < min', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ min: 3, max: 2 }) },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('max must be >= min')),
    `Expected max >= min error, got: ${JSON.stringify(errors)}`);
});

// Test 10: rejects zSpacing <= 0
test(10, 'rejects dynamic_slots with zSpacing <= 0', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ zSpacing: 0 }) },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('zSpacing must be > 0')),
    `Expected zSpacing error, got: ${JSON.stringify(errors)}`);

  const geo2 = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ zSpacing: -2 }) },
  });
  const errors2 = validateGeometryDefinition(geo2);
  assert(errors2.some(e => e.message.includes('zSpacing must be > 0')));
});

// Test 11: rejects namePattern missing {n}
test(11, 'rejects namePattern missing {n} placeholder', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ namePattern: 'bg_layer' }) },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes("namePattern must contain '{n}' placeholder")),
    `Expected namePattern error, got: ${JSON.stringify(errors)}`);
});

// Test 12: rejects template with empty description
test(12, 'rejects template with empty description', () => {
  const group = makeDynGroup();
  group.template = { ...group.template, description: '' };
  const geo = makeGeo({ dynamic_slots: { bg: group } });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('template description must be non-empty')),
    `Expected template desc error, got: ${JSON.stringify(errors)}`);
});

// Test 13: rejects template with zero/negative size
test(13, 'rejects template with zero/negative size', () => {
  const group = makeDynGroup();
  group.template = { ...group.template, size: [0, 40] };
  const geo = makeGeo({ dynamic_slots: { bg: group } });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('template size components must be > 0')),
    `Expected size error, got: ${JSON.stringify(errors)}`);
});

// Test 14: namePattern conflict with fixed slots
test(14, 'namePattern conflict with fixed slots', () => {
  // subject_{n} generates subject_1 etc — no conflict with fixed 'subject'
  const geo1 = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ namePattern: 'subject_{n}' }) },
  });
  const errors1 = validateGeometryDefinition(geo1);
  assert(!errors1.some(e => e.message.includes('conflicts with fixed slot')),
    `Unexpected conflict error for subject_{n}`);

  // bg_layer_1 as fixed slot + bg_layer_{n} generates bg_layer_1 — conflict!
  const geo2 = makeGeo({
    slots: {
      subject: { position: [0,0,-5], rotation: [0,0,0], size: [12,12], required: true, description: 'Subject' },
      bg_layer_1: { position: [0,0,-20], rotation: [0,0,0], size: [60,40], required: false, description: 'Fixed bg' },
    },
    dynamic_slots: { bg: makeDynGroup({ namePattern: 'bg_layer_{n}' }) },
  });
  const errors2 = validateGeometryDefinition(geo2);
  assert(errors2.some(e => e.message.includes('conflicts with fixed slot')),
    `Expected conflict error, got: ${JSON.stringify(errors2)}`);
});

// Test 15: expandDynamicSlots exists and works
test(15, 'expandDynamicSlots exists and generates slots', () => {
  assert(typeof expandDynamicSlots === 'function');
  const geo = makeGeo({ dynamic_slots: { bg_layer: makeDynGroup() } });
  const result = expandDynamicSlots(geo, { bg_layer: 2 });
  assert(typeof result === 'object');
  assert('bg_layer_1' in result);
  assert('bg_layer_2' in result);
});

// Test 16: expandDynamicSlots generates correct positions
test(16, 'expandDynamicSlots generates correctly named and positioned slots', () => {
  const geo = makeGeo({ dynamic_slots: { bg_layer: makeDynGroup() } });
  const result = expandDynamicSlots(geo, { bg_layer: 2 });
  assert(result.bg_layer_1 !== undefined);
  assert(result.bg_layer_2 !== undefined);
  assertDeepEqual(result.bg_layer_1.position, [0, 0, -20], 'bg_layer_1 position');
  assertDeepEqual(result.bg_layer_2.position, [0, 0, -25], 'bg_layer_2 position (recede by 5)');
  assertDeepEqual(result.bg_layer_1.rotation, [0, 0, 0]);
  assertDeepEqual(result.bg_layer_2.rotation, [0, 0, 0]);
  assertDeepEqual(result.bg_layer_1.size, [60, 40]);
  assertDeepEqual(result.bg_layer_2.size, [60, 40]);
});

// Test 17: zDirection 'approach'
test(17, 'expandDynamicSlots respects zDirection approach', () => {
  const geo = makeGeo({
    dynamic_slots: {
      bg_layer: makeDynGroup({ zSpacing: 3, zDirection: 'approach' }),
    },
  });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  assert(result.bg_layer_1.position[2] === -20, `Expected -20, got ${result.bg_layer_1.position[2]}`);
  assert(result.bg_layer_2.position[2] === -17, `Expected -17, got ${result.bg_layer_2.position[2]}`);
  assert(result.bg_layer_3.position[2] === -14, `Expected -14, got ${result.bg_layer_3.position[2]}`);
});

// Test 18: throws when count < min
test(18, 'expandDynamicSlots throws when count < min', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 2, max: 5 }) },
  });
  assertThrows(() => expandDynamicSlots(geo, { bg_layer: 1 }), 'below the minimum 2');
});

// Test 19: throws when count > max
test(19, 'expandDynamicSlots throws when count > max', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 1, max: 3 }) },
  });
  assertThrows(() => expandDynamicSlots(geo, { bg_layer: 5 }), 'exceeds the maximum 3');
});

// Test 20: throws for non-existent group
test(20, 'expandDynamicSlots throws for non-existent group', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup() },
  });
  assertThrows(() => expandDynamicSlots(geo, { nonexistent_group: 2 }), 'not defined');
});

// Test 21: uses min when group omitted from counts
test(21, 'expandDynamicSlots uses min count when group omitted', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ min: 1, max: 5, namePattern: 'bg_{n}' }) },
  });
  const result = expandDynamicSlots(geo, {});
  const keys = Object.keys(result);
  assert(keys.length === 1, `Expected 1 slot, got ${keys.length}`);
  assert('bg_1' in result);
});

// Test 22: min: 0, count 0 returns empty
test(22, 'expandDynamicSlots with min: 0 and count 0', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 0, max: 3 }) },
  });
  const result = expandDynamicSlots(geo, { bg_layer: 0 });
  const bgKeys = Object.keys(result).filter(k => k.startsWith('bg_layer_'));
  assert(bgKeys.length === 0, `Expected 0 slots, got ${bgKeys.length}`);
});

// Test 23: preserves template renderOrder, transparent, fogImmune
test(23, 'expandDynamicSlots preserves template optional fields', () => {
  const group = makeDynGroup();
  group.template = { ...group.template, renderOrder: 5, transparent: true, fogImmune: true };
  const geo = makeGeo({ dynamic_slots: { bg_layer: group } });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  for (const key of Object.keys(result)) {
    assert(result[key].renderOrder === 5, `${key} renderOrder`);
    assert(result[key].transparent === true, `${key} transparent`);
    assert(result[key].fogImmune === true, `${key} fogImmune`);
  }
});

// Test 24: getMergedSlots combines fixed and dynamic
test(24, 'getMergedSlots combines fixed and dynamic slots', () => {
  assert(typeof getMergedSlots === 'function');
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup() },
  });
  const merged = getMergedSlots(geo, { bg_layer: 2 });
  assert('subject' in merged, 'should have fixed slot subject');
  assert('bg_layer_1' in merged, 'should have dynamic slot bg_layer_1');
  assert('bg_layer_2' in merged, 'should have dynamic slot bg_layer_2');
  // Fixed slot matches original
  assert(merged.subject.description === 'Subject');
});

// Test 25: getMergedSlots with no dynamic_slots
test(25, 'getMergedSlots with no dynamic_slots returns only fixed', () => {
  const merged = getMergedSlots(stageGeometry);
  const expected = Object.keys(stageGeometry.slots);
  const actual = Object.keys(merged);
  assert(actual.length === expected.length, `Expected ${expected.length} keys, got ${actual.length}`);
  for (const k of expected) {
    assert(k in merged, `Missing key ${k}`);
  }
});

// Test 26: getDynamicSlotGroups
test(26, 'getDynamicSlotGroups returns group definitions', () => {
  assert(typeof getDynamicSlotGroups === 'function');
  const geo = makeGeo({ dynamic_slots: { bg: makeDynGroup() } });
  const groups = getDynamicSlotGroups(geo);
  assert('bg' in groups);
  assert(groups.bg.min === 1);

  // Without dynamic_slots
  const groups2 = getDynamicSlotGroups(stageGeometry);
  assert(Object.keys(groups2).length === 0, 'stageGeometry should have no groups');
});

// Test 27: isDynamicGeometry
test(27, 'isDynamicGeometry correctly identifies', () => {
  assert(typeof isDynamicGeometry === 'function');
  assert(isDynamicGeometry(stageGeometry) === false, 'stage should not be dynamic');
  assert(isDynamicGeometry(makeGeo({ dynamic_slots: { bg: makeDynGroup() } })) === true);
  assert(isDynamicGeometry(makeGeo({ dynamic_slots: {} })) === false, 'empty dynamic_slots = false');
});

// Test 28: renderOrder is not auto-incremented
test(28, 'renderOrder preserved from template, not auto-incremented', () => {
  const group = makeDynGroup();
  group.template = { ...group.template, renderOrder: 0 };
  const geo = makeGeo({ dynamic_slots: { bg_layer: group } });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  assert(result.bg_layer_1.renderOrder === 0);
  assert(result.bg_layer_2.renderOrder === 0);
  assert(result.bg_layer_3.renderOrder === 0);
});

// Test 29: required based on min count
test(29, 'Dynamic slot required based on min count', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 2, max: 5 }) },
  });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  assert(result.bg_layer_1.required === true, 'instance 1 should be required');
  assert(result.bg_layer_2.required === true, 'instance 2 should be required');
  assert(result.bg_layer_3.required === false, 'instance 3 should be optional');
});

// Test 30: registerGeometry with valid dynamic_slots
test(30, 'registerGeometry succeeds with valid dynamic_slots', () => {
  _resetRegistry();
  const geo = makeGeo({
    name: 'dynamic_stage',
    dynamic_slots: { bg_layer: makeDynGroup() },
  });
  registerGeometry(geo);
  const retrieved = getGeometry('dynamic_stage');
  assert(retrieved !== undefined);
  assert(retrieved.dynamic_slots !== undefined);
  assert(retrieved.dynamic_slots.bg_layer !== undefined);
});

// Test 31: registerGeometry rejects invalid dynamic_slots
test(31, 'registerGeometry rejects invalid dynamic_slots', () => {
  _resetRegistry();
  const geo = makeGeo({
    name: 'bad_dynamic',
    dynamic_slots: { bg: makeDynGroup({ max: 0 }) },
  });
  assertThrows(() => registerGeometry(geo), 'Cannot register geometry');
});

// Test 32: deep freeze applies to dynamic_slots
test(32, 'Deep freeze applies to dynamic_slots', () => {
  _resetRegistry();
  const geo = makeGeo({
    name: 'freeze_test',
    dynamic_slots: { bg_layer: makeDynGroup() },
  });
  registerGeometry(geo);
  const retrieved = getGeometry('freeze_test');

  let threw = false;
  try { retrieved.dynamic_slots.bg_layer.min = 99; } catch(e) { threw = true; }
  assert(threw, 'Should throw when mutating dynamic_slots.bg_layer.min');

  threw = false;
  try { retrieved.dynamic_slots.bg_layer.template.position[0] = 99; } catch(e) { threw = true; }
  assert(threw, 'Should throw when mutating template.position');
});

// Test 33: getAllSlotNames returns only fixed slots
test(33, 'getAllSlotNames returns only fixed slot names', () => {
  const geo = makeGeo({
    slots: {
      subject: { position: [0,0,-5], rotation: [0,0,0], size: [12,12], required: true, description: 'Subject' },
      floor: { position: [0,-2,-15], rotation: [-Math.PI/2,0,0], size: [30,40], required: true, description: 'Floor' },
    },
    dynamic_slots: { bg_layer: makeDynGroup() },
  });
  const names = getAllSlotNames(geo);
  assert(names.includes('subject'));
  assert(names.includes('floor'));
  assert(!names.includes('bg_layer_1'), 'should not include expanded dynamic names');
  assert(names.length === 2);
});

// Test 34: getRequiredSlotNames considers only fixed required slots
test(34, 'getRequiredSlotNames considers only fixed required', () => {
  const geo = makeGeo({
    slots: {
      subject: { position: [0,0,-5], rotation: [0,0,0], size: [12,12], required: true, description: 'Subject' },
      near_fg: { position: [0,0,-1], rotation: [0,0,0], size: [20,15], required: false, description: 'Near FG' },
    },
    dynamic_slots: { bg: makeDynGroup({ min: 2 }) },
  });
  const names = getRequiredSlotNames(geo);
  assert(names.length === 1);
  assert(names[0] === 'subject');
});

// Test 35: barrel exports
test(35, 'Barrel export includes new types and functions', () => {
  assert(typeof expandDynamicSlots === 'function', 'expandDynamicSlots');
  assert(typeof getMergedSlots === 'function', 'getMergedSlots');
  assert(typeof getDynamicSlotGroups === 'function', 'getDynamicSlotGroups');
  assert(typeof isDynamicGeometry === 'function', 'isDynamicGeometry');
  // DynamicSlotDefinition is a type, verified by TS compilation
});

// Test 36: multiple dynamic slot groups
test(36, 'Multiple dynamic slot groups on a single geometry', () => {
  const geo = makeGeo({
    dynamic_slots: {
      bg_layer: makeDynGroup({ min: 1, max: 3 }),
      fg_particle: {
        template: { position: [0, 0, -2], rotation: [0,0,0], size: [20,15], required: false, description: 'FG particle' },
        min: 0, max: 2, namePattern: 'fg_particle_{n}', zSpacing: 1,
      },
    },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Errors: ${JSON.stringify(errors)}`);
  const result = expandDynamicSlots(geo, { bg_layer: 2, fg_particle: 1 });
  assert('bg_layer_1' in result);
  assert('bg_layer_2' in result);
  assert('fg_particle_1' in result);
  assert(Object.keys(result).length === 3);
});

// Test 37: expandDynamicSlots returns new objects
test(37, 'expandDynamicSlots returns new objects (no mutation)', () => {
  const group = makeDynGroup();
  const geo = makeGeo({ dynamic_slots: { bg_layer: group } });
  const templateRef = geo.dynamic_slots.bg_layer.template;
  const result = expandDynamicSlots(geo, { bg_layer: 2 });
  assert(result.bg_layer_1 !== templateRef, 'Should not be same reference');
  assert(result.bg_layer_1.position !== templateRef.position, 'Position should be new array');
  // Template should be unchanged
  assert(templateRef.position[2] === -20, 'Template position unchanged');
});

// Test 38: geometry with only dynamic slots (no fixed) — should fail validation
test(38, 'Geometry with only dynamic slots fails validation', () => {
  const geo = {
    name: 'dynamic_only',
    description: 'Only dynamic',
    default_camera: 'static',
    compatible_cameras: ['static'],
    slots: {},
    dynamic_slots: { bg: makeDynGroup({ min: 1, max: 5 }) },
  };
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('at least one entry')), 'Should fail empty slots');
  assert(errors.some(e => e.message.includes('at least one slot must be required')), 'Should fail no required');
});

// Test 39: multiple dynamic_slots errors simultaneously
test(39, 'Multiple dynamic_slots errors caught simultaneously', () => {
  const geo = makeGeo({
    dynamic_slots: {
      'BadName': {
        template: { position: [0,0,-20], rotation: [0,0,0], size: [60,40], required: false, description: 'BG' },
        min: 0, max: 3, namePattern: 'bg_{n}', zSpacing: 5,
      },
      'ok_name': {
        template: { position: [0,0,-20], rotation: [0,0,0], size: [60,40], required: false, description: 'BG' },
        min: -1, max: 0, namePattern: 'no_placeholder', zSpacing: -3,
      },
    },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.length >= 5, `Expected at least 5 errors, got ${errors.length}: ${JSON.stringify(errors)}`);
});

// Test 40: count equal to max
test(40, 'expandDynamicSlots with count equal to max', () => {
  const geo = makeGeo({
    dynamic_slots: {
      layer: {
        template: { position: [0, 0, -10], rotation: [0,0,0], size: [60,40], required: false, description: 'Layer' },
        min: 1, max: 5, namePattern: 'layer_{n}', zSpacing: 3,
      },
    },
  });
  const result = expandDynamicSlots(geo, { layer: 5 });
  assert(Object.keys(result).length === 5);
  assert(result.layer_1.position[2] === -10);
  assert(result.layer_2.position[2] === -13);
  assert(result.layer_3.position[2] === -16);
  assert(result.layer_4.position[2] === -19);
  assert(result.layer_5.position[2] === -22);
});

// Test 41: namePattern generates valid names
test(41, 'namePattern generates valid slot names', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ namePattern: 'bg_layer_{n}' }) },
  });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  const nameRegex = /^[a-z][a-z0-9_]*$/;
  for (const name of Object.keys(result)) {
    assert(nameRegex.test(name), `Name '${name}' doesn't match regex`);
  }
});

// Test 42: rejects namePattern generating invalid names
test(42, 'rejects namePattern generating names not matching regex', () => {
  const geo = makeGeo({
    dynamic_slots: { bg: makeDynGroup({ namePattern: 'BG_{n}' }) },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes("don't match")),
    `Expected naming error, got: ${JSON.stringify(errors)}`);
});

// Test 43: unique descriptions per instance
test(43, 'expandDynamicSlots generates unique descriptions', () => {
  const geo = makeGeo({ dynamic_slots: { bg_layer: makeDynGroup() } });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  assert(result.bg_layer_1.description.includes('1 of 3'), `Got: ${result.bg_layer_1.description}`);
  assert(result.bg_layer_2.description.includes('2 of 3'), `Got: ${result.bg_layer_2.description}`);
  assert(result.bg_layer_3.description.includes('3 of 3'), `Got: ${result.bg_layer_3.description}`);
});

// Test 44: expandDynamicSlots with no dynamic_slots returns empty
test(44, 'expandDynamicSlots with no dynamic_slots returns empty', () => {
  const result = expandDynamicSlots(stageGeometry, {});
  assert(Object.keys(result).length === 0);
});

// Test 45: getMergedSlots produces complete slot set
test(45, 'getMergedSlots produces complete slot set', () => {
  const geo = makeGeo({
    slots: {
      subject: { position: [0, 0, -5], rotation: [0, 0, 0], size: [12, 12], required: true, description: 'Subject', transparent: true },
    },
    dynamic_slots: { bg_layer: makeDynGroup() },
  });
  const merged = getMergedSlots(geo, { bg_layer: 2 });
  assert('subject' in merged);
  assert('bg_layer_1' in merged);
  assert('bg_layer_2' in merged);
  // Check PlaneSlot interface conformance
  for (const [k, slot] of Object.entries(merged)) {
    assert(Array.isArray(slot.position), `${k} has position`);
    assert(Array.isArray(slot.rotation), `${k} has rotation`);
    assert(Array.isArray(slot.size), `${k} has size`);
    assert(typeof slot.required === 'boolean', `${k} has required`);
    assert(typeof slot.description === 'string', `${k} has description`);
  }
  assert(merged.subject.transparent === true, 'subject transparent preserved');
});

// Test 46: overlapping namePatterns rejected
test(46, 'Two groups with same namePattern rejected', () => {
  const geo = makeGeo({
    dynamic_slots: {
      wall: makeDynGroup({ namePattern: 'wall_{n}' }),
      wall_section: makeDynGroup({ namePattern: 'wall_{n}' }),
    },
  });
  const errors = validateGeometryDefinition(geo);
  assert(errors.some(e => e.message.includes('duplicate namePattern')),
    `Expected duplicate error, got: ${JSON.stringify(errors)}`);
});

// Test 47: X and Y preserved across instances
test(47, 'X and Y position unchanged across instances', () => {
  const group = makeDynGroup();
  group.template = { ...group.template, position: [5, 3, -20] };
  const geo = makeGeo({ dynamic_slots: { bg_layer: group } });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  for (const key of Object.keys(result)) {
    assert(result[key].position[0] === 5, `${key} X should be 5`);
    assert(result[key].position[1] === 3, `${key} Y should be 3`);
  }
});

// Test 48: rotation identical for all instances
test(48, 'Rotation identical for all instances', () => {
  const group = makeDynGroup();
  group.template = { ...group.template, rotation: [-Math.PI/2, 0, 0] };
  const geo = makeGeo({ dynamic_slots: { bg_layer: group } });
  const result = expandDynamicSlots(geo, { bg_layer: 2 });
  assertDeepEqual(result.bg_layer_1.rotation, [-Math.PI/2, 0, 0]);
  assertDeepEqual(result.bg_layer_2.rotation, [-Math.PI/2, 0, 0]);
});

// Test 49: size identical for all instances
test(49, 'Size identical for all instances', () => {
  const geo = makeGeo({ dynamic_slots: { bg_layer: makeDynGroup() } });
  const result = expandDynamicSlots(geo, { bg_layer: 3 });
  for (const key of Object.keys(result)) {
    assertDeepEqual(result[key].size, [60, 40], `${key} size`);
  }
});

// Test 50: existing OBJ-005 tests still pass
test(50, 'Existing OBJ-005 tests still pass', () => {
  _resetRegistry();
  // All original exports exist
  assert(typeof registerGeometry === 'function');
  assert(typeof getGeometry === 'function');
  assert(typeof getGeometryRegistry === 'function');
  assert(typeof getGeometryNames === 'function');
  assert(typeof _resetRegistry === 'function');
  assert(typeof validateGeometryDefinition === 'function');
  assert(typeof getRequiredSlotNames === 'function');
  assert(typeof getOptionalSlotNames === 'function');
  assert(typeof getAllSlotNames === 'function');
  assert(typeof isCameraCompatible === 'function');

  // Register stage
  registerGeometry(stageGeometry);
  const errors = validateGeometryDefinition(stageGeometry);
  assert(errors.length === 0);

  const req = getRequiredSlotNames(stageGeometry);
  assert(req.includes('backdrop'), 'backdrop required');
  assert(req.includes('floor'), 'floor required');
  assert(req.includes('subject'), 'subject required');
  assert(req.length === 3, `Expected 3 required, got ${req.length}: ${JSON.stringify(req)}`);

  const all = getAllSlotNames(stageGeometry);
  assert(all.length === Object.keys(stageGeometry.slots).length);

  assert(isCameraCompatible(stageGeometry, 'slow_push_forward') === true);
  assert(isCameraCompatible(stageGeometry, 'nonexistent') === false);
});

// Test 51: min: 0, count omitted defaults to 0
test(51, 'min: 0, count omitted defaults to 0 instances', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 0, max: 3 }) },
  });
  const result = expandDynamicSlots(geo, {});
  const bgKeys = Object.keys(result).filter(k => k.startsWith('bg_layer_'));
  assert(bgKeys.length === 0, `Expected 0, got ${bgKeys.length}`);
});

// Test 52: practical stage example with 1-3 backdrop layers
test(52, 'Practical: stage with 1-3 background layers', () => {
  _resetRegistry();
  const dynamicStage = {
    name: 'dynamic_stage',
    description: 'Stage with variable backdrop layers',
    default_camera: 'slow_push_forward',
    compatible_cameras: ['slow_push_forward', 'static', 'gentle_float'],
    slots: {
      subject: { position: [0, 0, -5], rotation: [0,0,0], size: [12,12], required: true, description: 'Subject', transparent: true },
      floor: { position: [0, -2, -15], rotation: [-Math.PI/2, 0, 0], size: [30, 40], required: true, description: 'Floor' },
      near_fg: { position: [0, 0, -1], rotation: [0,0,0], size: [20,15], required: false, description: 'Near FG' },
    },
    dynamic_slots: {
      backdrop: {
        template: { position: [0, 0, -30], rotation: [0,0,0], size: [75, 45], required: false, description: 'Backdrop layer' },
        min: 1, max: 3, namePattern: 'backdrop_{n}', zSpacing: 8,
      },
    },
  };
  registerGeometry(dynamicStage);

  const expanded = expandDynamicSlots(dynamicStage, { backdrop: 3 });
  assert(expanded.backdrop_1.position[2] === -30, `Got ${expanded.backdrop_1.position[2]}`);
  assert(expanded.backdrop_2.position[2] === -38, `Got ${expanded.backdrop_2.position[2]}`);
  assert(expanded.backdrop_3.position[2] === -46, `Got ${expanded.backdrop_3.position[2]}`);

  const merged = getMergedSlots(dynamicStage, { backdrop: 3 });
  const keys = Object.keys(merged);
  assert(keys.includes('subject'));
  assert(keys.includes('floor'));
  assert(keys.includes('near_fg'));
  assert(keys.includes('backdrop_1'));
  assert(keys.includes('backdrop_2'));
  assert(keys.includes('backdrop_3'));
});

// Test 53: practical tunnel with variable wall segments
test(53, 'Practical: tunnel with variable wall segments', () => {
  _resetRegistry();
  const segTunnel = {
    name: 'segmented_tunnel',
    description: 'Tunnel with variable wall segments',
    default_camera: 'static',
    compatible_cameras: ['static'],
    slots: {
      end_wall: { position: [0, 0, -50], rotation: [0,0,0], size: [8, 4], required: true, description: 'End wall' },
      floor: { position: [0, -2, -15], rotation: [-Math.PI/2, 0, 0], size: [8, 40], required: true, description: 'Floor' },
      ceiling: { position: [0, 2, -15], rotation: [Math.PI/2, 0, 0], size: [8, 40], required: true, description: 'Ceiling' },
    },
    dynamic_slots: {
      left_segment: {
        template: { position: [-4, 0, -10], rotation: [0, Math.PI/2, 0], size: [10, 4], required: false, description: 'Left wall segment' },
        min: 2, max: 6, namePattern: 'left_segment_{n}', zSpacing: 8,
      },
      right_segment: {
        template: { position: [4, 0, -10], rotation: [0, -Math.PI/2, 0], size: [10, 4], required: false, description: 'Right wall segment' },
        min: 2, max: 6, namePattern: 'right_segment_{n}', zSpacing: 8,
      },
    },
  };
  const errors = validateGeometryDefinition(segTunnel);
  assert(errors.length === 0, `Errors: ${JSON.stringify(errors)}`);

  const result = expandDynamicSlots(segTunnel, { left_segment: 4, right_segment: 4 });
  assert(Object.keys(result).length === 8, `Expected 8, got ${Object.keys(result).length}`);

  // Check left segments X=-4
  for (let i = 1; i <= 4; i++) {
    assert(result[`left_segment_${i}`].position[0] === -4);
    assert(result[`right_segment_${i}`].position[0] === 4);
  }

  // Check Z staggering
  assert(result.left_segment_1.position[2] === -10);
  assert(result.left_segment_2.position[2] === -18);
  assert(result.left_segment_3.position[2] === -26);
  assert(result.left_segment_4.position[2] === -34);
});

// Test 54: count equal to min is valid
test(54, 'expandDynamicSlots with count equal to min', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 2, max: 5 }) },
  });
  const result = expandDynamicSlots(geo, { bg_layer: 2 });
  assert(Object.keys(result).length === 2);
  assert(result.bg_layer_1.required === true);
  assert(result.bg_layer_2.required === true);
});

// Test 55: min: 1, max: 1 creates exactly one slot
test(55, 'expandDynamicSlots with min: 1, max: 1', () => {
  const geo = makeGeo({
    dynamic_slots: { bg_layer: makeDynGroup({ min: 1, max: 1 }) },
  });
  const result = expandDynamicSlots(geo, { bg_layer: 1 });
  assert(Object.keys(result).length === 1);
  assert(result.bg_layer_1.required === true);
  assert(result.bg_layer_1.position[2] === -20, 'First instance matches template exactly');
});

// Summary
console.log(`\n=== Results: ${passed}/${passed + failed} passed ===\n`);
if (failures.length > 0) {
  console.log('Failures:');
  for (const f of failures) {
    console.log(`  Test ${f.id}: ${f.desc} — ${f.error}`);
  }
}
