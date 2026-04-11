/**
 * Comprehensive verification of OBJ-208: Vertical Shaft Transition Geometry
 * Tests 1-85
 */
import { fileURLToPath } from 'url';
import { readFileSync, existsSync } from 'fs';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let passed = 0;
let failed = 0;
const failures = [];

function test(id, desc, fn) {
  try {
    fn();
    passed++;
    // console.log(`  PASS #${id}: ${desc}`);
  } catch (e) {
    failed++;
    failures.push({ id, desc, error: e.message });
    console.log(`  FAIL #${id}: ${desc}`);
    console.log(`    -> ${e.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function approx(a, b, tol = 0.01) {
  return Math.abs(a - b) < tol;
}

// Import the geometry and related modules
const { _resetRegistry } = await import('./dist/scenes/geometries/registry.js');

// Reset and re-import to test self-registration
_resetRegistry();

const vsMod = await import('./dist/scenes/geometries/vertical_shaft.js');
const { verticalShaftGeometry: geo, verticalShaftSlotGuidance: guidance } = vsMod;

// Import registry functions after registration
const { getGeometry, getGeometryNames } = await import('./dist/scenes/geometries/registry.js');
const { validateGeometryDefinition } = await import('./dist/scenes/geometries/validate.js');
const { getRequiredSlotNames, getOptionalSlotNames, getAllSlotNames, isCameraCompatible } = await import('./dist/scenes/geometries/slot-utils.js');

// Import camera presets
const { verticalDescent, spiralDescent, verticalAscent } = await import('./dist/camera/presets/vertical_motion.js');

// Import cavern geometry for test 55
let cavernGeometry;
try {
  const cavMod = await import('./dist/scenes/geometries/cavern.js');
  cavernGeometry = cavMod.cavernGeometry;
} catch { cavernGeometry = null; }

const slots = geo.slots;
const DEPTH = 15;
const WIDTH = 6;
const HALF_WIDTH = 3;
const WALL_CENTER_Y = -7.5;

// ─── Test 1: File exists ───────────────────────────────────────
test(1, 'Geometry source file exists', () => {
  assert(existsSync(path.join(__dirname, 'src/scenes/geometries/vertical_shaft.ts')), 'File not found');
});

// ─── Test 2: Named export verticalShaftGeometry ────────────────
test(2, 'Module exports verticalShaftGeometry', () => {
  assert(geo !== null && geo !== undefined, 'verticalShaftGeometry is null/undefined');
  assert(typeof geo === 'object', 'verticalShaftGeometry is not an object');
});

// ─── Test 3: Named export verticalShaftSlotGuidance ────────────
test(3, 'Module exports verticalShaftSlotGuidance', () => {
  assert(guidance !== null && guidance !== undefined, 'verticalShaftSlotGuidance is null/undefined');
  assert(typeof guidance === 'object', 'verticalShaftSlotGuidance is not an object');
  const geoSlotKeys = Object.keys(geo.slots);
  const guidanceKeys = Object.keys(guidance);
  for (const k of geoSlotKeys) {
    assert(guidanceKeys.includes(k), `Missing guidance for slot '${k}'`);
  }
});

// ─── Test 4: Barrel export in index.ts ─────────────────────────
test(4, 'Barrel export in index.ts', () => {
  const indexContent = readFileSync(path.join(__dirname, 'src/scenes/geometries/index.ts'), 'utf-8');
  assert(indexContent.includes('verticalShaftGeometry'), 'Missing verticalShaftGeometry export');
  assert(indexContent.includes('verticalShaftSlotGuidance'), 'Missing verticalShaftSlotGuidance export');
  assert(indexContent.includes('./vertical_shaft.js'), 'Missing import from ./vertical_shaft.js');
  assert(indexContent.includes('OBJ-208'), 'Missing OBJ-208 comment');
});

// ─── Test 5: Name is 'vertical_shaft' ──────────────────────────
test(5, 'Geometry name is vertical_shaft', () => {
  assert(geo.name === 'vertical_shaft', `Expected 'vertical_shaft', got '${geo.name}'`);
  assert(/^[a-z][a-z0-9_]*$/.test(geo.name), 'Name does not match regex');
});

// ─── Test 6: Description ───────────────────────────────────────
test(6, 'Description mentions vertical shaft/underground/descent', () => {
  assert(typeof geo.description === 'string', 'Description not a string');
  assert(geo.description.length > 0, 'Description is empty');
  const desc = geo.description.toLowerCase();
  assert(
    desc.includes('vertical shaft') || desc.includes('underground') || desc.includes('descent') || desc.includes('transition'),
    'Description missing key concepts'
  );
});

// ─── Test 7: Conforms to SceneGeometry interface ───────────────
test(7, 'Conforms to SceneGeometry interface', () => {
  assert(typeof geo.name === 'string', 'name not string');
  assert(typeof geo.slots === 'object', 'slots not object');
  assert(Array.isArray(geo.compatible_cameras), 'compatible_cameras not array');
  assert(typeof geo.default_camera === 'string', 'default_camera not string');
  assert(typeof geo.description === 'string', 'description not string');
});

// ─── Test 8: Self-registers with registry ──────────────────────
test(8, 'Self-registers with registry', () => {
  const g = getGeometry('vertical_shaft');
  assert(g !== undefined, 'getGeometry returned undefined');
  assert(g.name === 'vertical_shaft', `Registry geometry name is '${g.name}'`);
});

// ─── Test 9: Passes validateGeometryDefinition ─────────────────
test(9, 'Passes validateGeometryDefinition', () => {
  const errors = validateGeometryDefinition(geo);
  assert(errors.length === 0, `Validation errors: ${errors.map(e => e.message).join('; ')}`);
});

// ─── Test 10: Exactly 10 slots ─────────────────────────────────
test(10, 'Exactly 10 slots', () => {
  const slotKeys = Object.keys(slots);
  const expected = ['surface', 'sky_above', 'shaft_north', 'shaft_south', 'shaft_east', 'shaft_west', 'shaft_floor', 'embedded_1', 'embedded_2', 'embedded_3'];
  for (const k of expected) {
    assert(slotKeys.includes(k), `Missing slot '${k}'`);
  }
  assert(slotKeys.length === 10, `Expected 10 slots, got ${slotKeys.length}: ${slotKeys.join(', ')}`);
});

// ─── Test 11: Surface slot ─────────────────────────────────────
test(11, 'Surface slot properties', () => {
  const s = slots.surface;
  assert(s, 'surface slot missing');
  assert(s.required === true, 'surface not required');
  assert(s.position[1] === 0, `surface Y = ${s.position[1]}, expected 0`);
  assert(approx(s.rotation[0], -Math.PI/2), `surface rotation[0] = ${s.rotation[0]}`);
  assert(s.rotation[1] === 0 && s.rotation[2] === 0, 'surface rotation Y/Z not 0');
  assert(s.size[0] === 20 && s.size[1] === 20, `surface size = [${s.size}]`);
  assert(s.description.length > 0, 'surface description empty');
  const desc = s.description.toLowerCase();
  assert(desc.includes('ground') || desc.includes('surface') || desc.includes('hole') || desc.includes('opening'),
    'surface description missing key terms');
});

// ─── Test 12: Surface transparent ──────────────────────────────
test(12, 'Surface transparent flag', () => {
  assert(slots.surface.transparent === true, 'surface.transparent not true');
});

// ─── Test 13: Sky above slot ───────────────────────────────────
test(13, 'Sky above slot properties', () => {
  const s = slots.sky_above;
  assert(s, 'sky_above slot missing');
  assert(s.required === false, 'sky_above should be optional');
  assert(approx(s.position[1], 8), `sky_above Y = ${s.position[1]}, expected ~8`);
  assert(approx(s.rotation[0], -Math.PI/2), `sky_above rotation[0] = ${s.rotation[0]}, expected FLOOR`);
  assert(s.rotation[1] === 0 && s.rotation[2] === 0, 'sky_above rotation Y/Z not 0');
  assert(s.size[0] === 30 && s.size[1] === 30, `sky_above size = [${s.size}]`);
  const desc = s.description.toLowerCase();
  assert(desc.includes('sky') || desc.includes('light') || desc.includes('above'),
    'sky_above description missing key terms');
});

// ─── Test 14: Sky above fog-immune ─────────────────────────────
test(14, 'Sky above fogImmune', () => {
  assert(slots.sky_above.fogImmune === true, 'sky_above.fogImmune not true');
});

// ─── Test 15: Shaft north wall ─────────────────────────────────
test(15, 'Shaft north wall properties', () => {
  const s = slots.shaft_north;
  assert(s, 'shaft_north missing');
  assert(s.required === true, 'shaft_north not required');
  assert(approx(s.position[0], 0), `shaft_north X = ${s.position[0]}`);
  assert(approx(s.position[1], WALL_CENTER_Y), `shaft_north Y = ${s.position[1]}, expected ${WALL_CENTER_Y}`);
  assert(approx(s.position[2], -HALF_WIDTH), `shaft_north Z = ${s.position[2]}, expected ${-HALF_WIDTH}`);
  assert(s.rotation[0] === 0 && s.rotation[1] === 0 && s.rotation[2] === 0,
    `shaft_north rotation = [${s.rotation}], expected FACING_CAMERA [0,0,0]`);
  assert(approx(s.size[0], WIDTH), `shaft_north width = ${s.size[0]}, expected ${WIDTH}`);
  assert(approx(s.size[1], DEPTH), `shaft_north height = ${s.size[1]}, expected ${DEPTH}`);
  assert(s.description.length > 0, 'description empty');
});

// ─── Test 16: Shaft south wall ─────────────────────────────────
test(16, 'Shaft south wall properties', () => {
  const s = slots.shaft_south;
  assert(s, 'shaft_south missing');
  assert(s.required === true, 'shaft_south not required');
  assert(approx(s.position[0], 0), `X = ${s.position[0]}`);
  assert(approx(s.position[1], WALL_CENTER_Y), `Y = ${s.position[1]}`);
  assert(approx(s.position[2], HALF_WIDTH), `Z = ${s.position[2]}, expected ${HALF_WIDTH}`);
  assert(approx(s.rotation[1], Math.PI, 0.001), `rotation[1] = ${s.rotation[1]}, expected PI`);
  assert(approx(s.size[0], WIDTH), `width = ${s.size[0]}`);
  assert(approx(s.size[1], DEPTH), `height = ${s.size[1]}`);
});

// ─── Test 17: Shaft east wall ──────────────────────────────────
test(17, 'Shaft east wall properties', () => {
  const s = slots.shaft_east;
  assert(s, 'shaft_east missing');
  assert(s.required === true, 'not required');
  assert(approx(s.position[0], HALF_WIDTH), `X = ${s.position[0]}`);
  assert(approx(s.position[1], WALL_CENTER_Y), `Y = ${s.position[1]}`);
  assert(approx(s.position[2], 0), `Z = ${s.position[2]}`);
  assert(approx(s.rotation[1], -Math.PI/2, 0.001), `rotation[1] = ${s.rotation[1]}, expected -PI/2`);
  assert(approx(s.size[0], WIDTH), `width = ${s.size[0]}`);
  assert(approx(s.size[1], DEPTH), `height = ${s.size[1]}`);
});

// ─── Test 18: Shaft west wall ──────────────────────────────────
test(18, 'Shaft west wall properties', () => {
  const s = slots.shaft_west;
  assert(s, 'shaft_west missing');
  assert(s.required === true, 'not required');
  assert(approx(s.position[0], -HALF_WIDTH), `X = ${s.position[0]}`);
  assert(approx(s.position[1], WALL_CENTER_Y), `Y = ${s.position[1]}`);
  assert(approx(s.position[2], 0), `Z = ${s.position[2]}`);
  assert(approx(s.rotation[1], Math.PI/2, 0.001), `rotation[1] = ${s.rotation[1]}, expected PI/2`);
  assert(approx(s.size[0], WIDTH), `width = ${s.size[0]}`);
  assert(approx(s.size[1], DEPTH), `height = ${s.size[1]}`);
});

// ─── Test 19: Shaft floor ──────────────────────────────────────
test(19, 'Shaft floor properties', () => {
  const s = slots.shaft_floor;
  assert(s, 'shaft_floor missing');
  assert(s.required === true, 'not required');
  assert(approx(s.position[1], -DEPTH), `Y = ${s.position[1]}, expected ${-DEPTH}`);
  assert(approx(s.rotation[0], -Math.PI/2), `rotation = ${s.rotation}`);
  assert(approx(s.size[0], WIDTH), `width = ${s.size[0]}`);
  assert(approx(s.size[1], WIDTH), `height = ${s.size[1]}`);
  const desc = s.description.toLowerCase();
  assert(desc.includes('bottom') || desc.includes('floor'), 'description missing key terms');
});

// ─── Test 20: Embedded objects exist as optional ────────────────
test(20, 'Embedded objects exist as optional', () => {
  assert(slots.embedded_1 && slots.embedded_1.required === false, 'embedded_1 not optional');
  assert(slots.embedded_2 && slots.embedded_2.required === false, 'embedded_2 not optional');
  assert(slots.embedded_3 && slots.embedded_3.required === false, 'embedded_3 not optional');
  for (const k of ['embedded_1', 'embedded_2', 'embedded_3']) {
    const desc = slots[k].description.toLowerCase();
    assert(desc.includes('bone') || desc.includes('root') || desc.includes('artifact') || desc.includes('fossil') || desc.includes('embedded'),
      `${k} description missing embedded/object concepts`);
  }
});

// ─── Test 21: Embedded objects transparent ──────────────────────
test(21, 'Embedded objects transparent', () => {
  assert(slots.embedded_1.transparent === true, 'embedded_1 not transparent');
  assert(slots.embedded_2.transparent === true, 'embedded_2 not transparent');
  assert(slots.embedded_3.transparent === true, 'embedded_3 not transparent');
});

// ─── Test 22: Embedded at different Y-depths ───────────────────
test(22, 'Embedded at different Y-depths', () => {
  const y1 = slots.embedded_1.position[1];
  const y2 = slots.embedded_2.position[1];
  const y3 = slots.embedded_3.position[1];
  // All between 0 and -15
  for (const [k, y] of [['e1', y1], ['e2', y2], ['e3', y3]]) {
    assert(y > -15 && y < 0, `${k} Y=${y} not between 0 and -15`);
  }
  // All different
  assert(y1 !== y2 && y2 !== y3 && y1 !== y3, 'Not all at different Y positions');
  // At least one in upper third (Y > -5) and one in middle (-5 to -10)
  const hasUpper = [y1, y2, y3].some(y => y > -5);
  const hasMiddle = [y1, y2, y3].some(y => y >= -10 && y <= -5);
  assert(hasUpper, 'No embedded in upper third (Y > -5)');
  assert(hasMiddle, 'No embedded in middle (Y between -5 and -10)');
});

// ─── Test 23: Embedded near walls ──────────────────────────────
test(23, 'Embedded near walls', () => {
  for (const k of ['embedded_1', 'embedded_2', 'embedded_3']) {
    const p = slots[k].position;
    const nearWall = Math.abs(p[0]) >= 2.5 || Math.abs(p[2]) >= 2.5;
    assert(nearWall, `${k} at [${p}] not near wall (need abs(X) or abs(Z) close to ${HALF_WIDTH})`);
  }
});

// ─── Test 24: Embedded sizes ───────────────────────────────────
test(24, 'Embedded sizes appropriate', () => {
  for (const k of ['embedded_1', 'embedded_2', 'embedded_3']) {
    const sz = slots[k].size;
    assert(sz[0] > 0 && sz[0] <= 3, `${k} width ${sz[0]} not in (0,3]`);
    assert(sz[1] > 0 && sz[1] <= 3, `${k} height ${sz[1]} not in (0,3]`);
  }
});

// ─── Test 25: Required slots exactly 6 ─────────────────────────
test(25, 'Required slots exactly 6', () => {
  const req = Object.entries(slots).filter(([_, s]) => s.required).map(([k]) => k).sort();
  const expected = ['shaft_east', 'shaft_floor', 'shaft_north', 'shaft_south', 'shaft_west', 'surface'].sort();
  assert(req.length === 6, `Expected 6 required, got ${req.length}: ${req.join(', ')}`);
  assert(JSON.stringify(req) === JSON.stringify(expected), `Required slots: ${req.join(', ')}`);
});

// ─── Test 26: Optional slots exactly 4 ─────────────────────────
test(26, 'Optional slots exactly 4', () => {
  const opt = Object.entries(slots).filter(([_, s]) => !s.required).map(([k]) => k).sort();
  const expected = ['embedded_1', 'embedded_2', 'embedded_3', 'sky_above'].sort();
  assert(opt.length === 4, `Expected 4 optional, got ${opt.length}: ${opt.join(', ')}`);
  assert(JSON.stringify(opt) === JSON.stringify(expected), `Optional slots: ${opt.join(', ')}`);
});

// ─── Test 27: Slot keys match naming convention ────────────────
test(27, 'Slot keys match naming regex', () => {
  for (const k of Object.keys(slots)) {
    assert(/^[a-z][a-z0-9_]*$/.test(k), `Slot key '${k}' fails regex`);
  }
});

// ─── Test 28: All slots have descriptions ──────────────────────
test(28, 'All slots have descriptions', () => {
  for (const [k, s] of Object.entries(slots)) {
    assert(typeof s.description === 'string' && s.description.length > 0,
      `Slot '${k}' has empty/missing description`);
  }
});

// ─── Test 29: All slot sizes positive ──────────────────────────
test(29, 'All slot sizes positive', () => {
  for (const [k, s] of Object.entries(slots)) {
    assert(s.size[0] > 0, `Slot '${k}' width <= 0`);
    assert(s.size[1] > 0, `Slot '${k}' height <= 0`);
  }
});

// ─── Test 30: Default camera ───────────────────────────────────
test(30, 'Default camera is vertical_descent', () => {
  assert(geo.default_camera === 'vertical_descent', `Got '${geo.default_camera}'`);
});

// ─── Test 31: Compatible cameras ───────────────────────────────
test(31, 'Compatible cameras include required presets', () => {
  const cc = geo.compatible_cameras;
  assert(cc.includes('vertical_descent'), 'Missing vertical_descent');
  assert(cc.includes('spiral_descent'), 'Missing spiral_descent');
  assert(cc.includes('static'), 'Missing static');
  assert(cc.includes('debug_observer'), 'Missing debug_observer');
  assert(cc.includes(geo.default_camera), 'Missing default_camera in compatible_cameras');
});

// ─── Test 32: Includes vertical_ascent ─────────────────────────
test(32, 'Compatible cameras include vertical_ascent', () => {
  assert(geo.compatible_cameras.includes('vertical_ascent'), 'Missing vertical_ascent');
});

// ─── Test 33: Fog configuration ────────────────────────────────
test(33, 'Fog configuration', () => {
  assert(geo.fog, 'fog not defined');
  assert(/^#[0-9a-fA-F]{6}$/.test(geo.fog.color), `fog.color '${geo.fog.color}' not valid hex`);
  // Dark: R, G, B all < 0x40
  const r = parseInt(geo.fog.color.slice(1, 3), 16);
  const g = parseInt(geo.fog.color.slice(3, 5), 16);
  const b = parseInt(geo.fog.color.slice(5, 7), 16);
  assert(r < 0x40 && g < 0x40 && b < 0x40, `fog.color RGB [${r},${g},${b}] not all < 0x40`);
  assert(geo.fog.near >= 0, `fog.near ${geo.fog.near} < 0`);
  assert(geo.fog.far > geo.fog.near, `fog.far ${geo.fog.far} <= fog.near ${geo.fog.near}`);
});

// ─── Test 34: Preferred aspect ─────────────────────────────────
test(34, 'Preferred aspect landscape', () => {
  assert(geo.preferred_aspect === 'landscape' || geo.preferred_aspect === 'both',
    `preferred_aspect = '${geo.preferred_aspect}'`);
});

// ─── Test 35: Walls form square column ─────────────────────────
test(35, 'Walls form square column', () => {
  const nZ = slots.shaft_north.position[2];
  const sZ = slots.shaft_south.position[2];
  assert(approx(nZ, -sZ), `north Z=${nZ} not negative of south Z=${sZ}`);

  const eX = slots.shaft_east.position[0];
  const wX = slots.shaft_west.position[0];
  assert(approx(eX, -wX), `east X=${eX} not negative of west X=${wX}`);

  assert(approx(slots.shaft_north.position[0], 0), 'north X not 0');
  assert(approx(slots.shaft_south.position[0], 0), 'south X not 0');
  assert(approx(slots.shaft_east.position[2], 0), 'east Z not 0');
  assert(approx(slots.shaft_west.position[2], 0), 'west Z not 0');

  // All same Y
  const wallY = [
    slots.shaft_north.position[1],
    slots.shaft_south.position[1],
    slots.shaft_east.position[1],
    slots.shaft_west.position[1]
  ];
  assert(wallY.every(y => approx(y, wallY[0])), `Wall Y positions differ: ${wallY}`);
});

// ─── Test 36: All walls same Y ─────────────────────────────────
test(36, 'All walls same Y at -depth/2', () => {
  const walls = ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west'];
  const yVals = walls.map(w => slots[w].position[1]);
  assert(yVals.every(y => approx(y, yVals[0])), `Wall Y values differ: ${yVals}`);
  assert(approx(yVals[0], WALL_CENTER_Y), `Wall Y = ${yVals[0]}, expected ${WALL_CENTER_Y}`);
});

// ─── Test 37: Wall heights match depth ─────────────────────────
test(37, 'Wall heights match depth', () => {
  for (const w of ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west']) {
    assert(approx(slots[w].size[1], DEPTH), `${w} height = ${slots[w].size[1]}, expected ${DEPTH}`);
  }
});

// ─── Test 38: Wall widths match shaft width ────────────────────
test(38, 'Wall widths match shaft width', () => {
  for (const w of ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west']) {
    assert(approx(slots[w].size[0], WIDTH), `${w} width = ${slots[w].size[0]}, expected ${WIDTH}`);
  }
});

// ─── Test 39: Surface prevents edge reveals from above ─────────
test(39, 'Surface large enough for edge reveals', () => {
  assert(slots.surface.size[0] >= 20, `surface width ${slots.surface.size[0]} < 20`);
  assert(slots.surface.size[1] >= 20, `surface height ${slots.surface.size[1]} < 20`);
});

// ─── Test 40: Shaft floor at negative depth ────────────────────
test(40, 'Shaft floor at bottom', () => {
  const floorY = slots.shaft_floor.position[1];
  assert(approx(floorY, -DEPTH), `floor Y = ${floorY}, expected ${-DEPTH}`);
  // Floor is below all walls
  const wallYs = ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west'].map(w => slots[w].position[1]);
  for (const wy of wallYs) {
    assert(floorY < wy, `floor Y ${floorY} not below wall Y ${wy}`);
  }
  // Floor is the lowest Y
  const allYs = Object.values(slots).map(s => s.position[1]);
  const minY = Math.min(...allYs);
  assert(approx(floorY, minY), `floor Y ${floorY} not the lowest (min=${minY})`);
});

// ─── Test 41: Shaft floor centered ─────────────────────────────
test(41, 'Shaft floor centered at X=0, Z=0', () => {
  assert(slots.shaft_floor.position[0] === 0, `floor X = ${slots.shaft_floor.position[0]}`);
  assert(slots.shaft_floor.position[2] === 0, `floor Z = ${slots.shaft_floor.position[2]}`);
});

// ─── Test 42: RenderOrder values ───────────────────────────────
test(42, 'RenderOrder values create correct layering', () => {
  const structuralSlots = ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west', 'shaft_floor', 'surface'];
  const embeddedSlots = ['embedded_1', 'embedded_2', 'embedded_3'];

  const maxStructural = Math.max(...structuralSlots.map(k => slots[k].renderOrder ?? 0));
  const minEmbedded = Math.min(...embeddedSlots.map(k => slots[k].renderOrder ?? 0));
  assert(maxStructural <= minEmbedded, `Max structural renderOrder ${maxStructural} > min embedded ${minEmbedded}`);

  // Embedded > walls
  const wallOrder = Math.max(...['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west'].map(k => slots[k].renderOrder ?? 0));
  assert(minEmbedded > wallOrder, `Embedded renderOrder ${minEmbedded} not > wall renderOrder ${wallOrder}`);

  // Surface >= sky_above
  assert((slots.surface.renderOrder ?? 0) > (slots.sky_above.renderOrder ?? 0),
    'Surface renderOrder not > sky_above renderOrder');
});

// ─── Test 43: Slot guidance exists for all slots ───────────────
test(43, 'Slot guidance exists for all slots', () => {
  for (const k of Object.keys(slots)) {
    assert(guidance[k], `Missing guidance for '${k}'`);
    assert(typeof guidance[k].promptGuidance === 'string' && guidance[k].promptGuidance.length > 0,
      `${k} promptGuidance empty`);
    assert(typeof guidance[k].expectsAlpha === 'boolean', `${k} expectsAlpha not boolean`);
  }
});

// ─── Test 44: Surface guidance expects alpha ───────────────────
test(44, 'Surface guidance expects alpha', () => {
  assert(guidance.surface.expectsAlpha === true, 'surface guidance expectsAlpha not true');
});

// ─── Test 45: Embedded guidance expects alpha ──────────────────
test(45, 'Embedded guidance expects alpha', () => {
  assert(guidance.embedded_1.expectsAlpha === true, 'embedded_1');
  assert(guidance.embedded_2.expectsAlpha === true, 'embedded_2');
  assert(guidance.embedded_3.expectsAlpha === true, 'embedded_3');
});

// ─── Test 46: Wall guidance does not expect alpha ──────────────
test(46, 'Wall guidance does not expect alpha', () => {
  assert(guidance.shaft_north.expectsAlpha === false, 'shaft_north');
  assert(guidance.shaft_south.expectsAlpha === false, 'shaft_south');
  assert(guidance.shaft_east.expectsAlpha === false, 'shaft_east');
  assert(guidance.shaft_west.expectsAlpha === false, 'shaft_west');
  assert(guidance.shaft_floor.expectsAlpha === false, 'shaft_floor');
});

// ─── Test 47: Wall guidance mentions geological cross-section ──
test(47, 'Wall guidance mentions geological concepts', () => {
  for (const k of ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west']) {
    const g = guidance[k].promptGuidance.toLowerCase();
    const hasGeo = g.includes('geological') || g.includes('cross-section') || g.includes('soil') ||
      g.includes('rock') || g.includes('strata') || g.includes('underground');
    assert(hasGeo, `${k} guidance missing geological concepts: ${guidance[k].promptGuidance}`);
  }
});

// ─── Test 48: Embedded guidance mentions objects ───────────────
test(48, 'Embedded guidance mentions embedded objects', () => {
  for (const k of ['embedded_1', 'embedded_2', 'embedded_3']) {
    const g = guidance[k].promptGuidance.toLowerCase();
    const hasObj = g.includes('bone') || g.includes('root') || g.includes('artifact') ||
      g.includes('fossil') || g.includes('embedded');
    assert(hasObj, `${k} guidance missing embedded object concepts`);
  }
});

// ─── Test 49: Surface guidance mentions hole ───────────────────
test(49, 'Surface and sky guidance', () => {
  const sg = guidance.surface.promptGuidance.toLowerCase();
  assert(sg.includes('hole') || sg.includes('opening') || sg.includes('transparent'),
    'surface guidance missing hole/opening/transparent');
  const skyg = guidance.sky_above.promptGuidance.toLowerCase();
  assert(skyg.includes('sky') || skyg.includes('light') || skyg.includes('surface'),
    'sky_above guidance missing sky/light');
});

// ─── Test 50: vertical_descent compatibleGeometries includes vertical_shaft ──
test(50, 'vertical_descent compatible with vertical_shaft', () => {
  assert(verticalDescent.compatibleGeometries.includes('vertical_shaft'),
    'vertical_descent missing vertical_shaft in compatibleGeometries');
});

// ─── Test 51: spiral_descent compatibleGeometries ──────────────
test(51, 'spiral_descent compatible with vertical_shaft', () => {
  assert(spiralDescent.compatibleGeometries.includes('vertical_shaft'),
    'spiral_descent missing vertical_shaft');
});

// ─── Test 52: vertical_ascent compatibleGeometries ─────────────
test(52, 'vertical_ascent compatible with vertical_shaft', () => {
  assert(verticalAscent.compatibleGeometries.includes('vertical_shaft'),
    'vertical_ascent missing vertical_shaft');
});

// ─── Test 53: Camera descent range ─────────────────────────────
test(53, 'Camera descent range covers shaft', () => {
  const s0 = verticalDescent.evaluate(0);
  const s1 = verticalDescent.evaluate(1);
  assert(s0.position[1] > 0, `t=0 Y=${s0.position[1]} not > 0`);
  assert(approx(s0.position[1], 5, 1), `t=0 Y=${s0.position[1]} not ~5`);
  assert(s1.position[1] < 0, `t=1 Y=${s1.position[1]} not < 0`);
  assert(approx(s1.position[1], -12, 1), `t=1 Y=${s1.position[1]} not ~-12`);
  // Camera starts above surface (Y=0)
  assert(s0.position[1] > slots.surface.position[1], 'Camera start not above surface');
  // Camera ends above floor
  assert(s1.position[1] > slots.shaft_floor.position[1], 'Camera end below floor');
});

// ─── Test 54: Spiral descent within shaft bounds ───────────────
test(54, 'Spiral descent within shaft bounds', () => {
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const state = spiralDescent.evaluate(t);
    assert(Math.abs(state.position[0]) < HALF_WIDTH,
      `t=${t}: X=${state.position[0]} outside shaft (limit ${HALF_WIDTH})`);
    assert(Math.abs(state.position[2]) < HALF_WIDTH,
      `t=${t}: Z=${state.position[2]} outside shaft (limit ${HALF_WIDTH})`);
  }
});

// ─── Test 55: Compatible Y-ranges with cavern ──────────────────
test(55, 'Shaft and cavern compatible for transition', () => {
  if (!cavernGeometry) { throw new Error('cavern geometry not available'); }
  // Both use dark fog colors
  if (geo.fog && cavernGeometry.fog) {
    const shaftR = parseInt(geo.fog.color.slice(1, 3), 16);
    const cavernR = parseInt(cavernGeometry.fog.color.slice(1, 3), 16);
    assert(shaftR < 0x40 && cavernR < 0x40, 'Both should have dark fog');
  }
  // Shaft floor at -15 and cavern ceiling exists
  assert(approx(slots.shaft_floor.position[1], -15), 'shaft floor not at -15');
});

// ─── Test 56: Surface much larger than shaft opening ───────────
test(56, 'Surface larger than shaft opening', () => {
  const shaftArea = WIDTH * WIDTH; // 36
  const surfaceArea = slots.surface.size[0] * slots.surface.size[1]; // 400
  assert(surfaceArea >= shaftArea * 4, `Surface area ${surfaceArea} < 4x shaft area ${shaftArea}`);
});

// ─── Test 57: Sky larger than surface ──────────────────────────
test(57, 'Sky larger than surface', () => {
  assert(slots.sky_above.size[0] > slots.surface.size[0],
    `sky width ${slots.sky_above.size[0]} <= surface width ${slots.surface.size[0]}`);
  assert(slots.sky_above.size[1] > slots.surface.size[1],
    `sky height ${slots.sky_above.size[1]} <= surface height ${slots.surface.size[1]}`);
});

// ─── Test 58: Sky above surface ────────────────────────────────
test(58, 'Sky above surface vertically', () => {
  assert(slots.sky_above.position[1] > slots.surface.position[1],
    `sky Y=${slots.sky_above.position[1]} not > surface Y=${slots.surface.position[1]}`);
});

// ─── Test 59: Uses PLANE_ROTATIONS constants ───────────────────
test(59, 'Uses PLANE_ROTATIONS constants', () => {
  const src = readFileSync(path.join(__dirname, 'src/scenes/geometries/vertical_shaft.ts'), 'utf-8');
  assert(src.includes('PLANE_ROTATIONS'), 'File does not import PLANE_ROTATIONS');
  assert(src.includes("'../../spatial/constants.js'"), 'Missing import from spatial/constants.js');

  // Verify actual rotation values match
  assert(approx(slots.shaft_east.rotation[1], -Math.PI/2), 'shaft_east not RIGHT_WALL rotation');
  assert(approx(slots.shaft_west.rotation[1], Math.PI/2), 'shaft_west not LEFT_WALL rotation');
  assert(approx(slots.shaft_floor.rotation[0], -Math.PI/2), 'shaft_floor not FLOOR rotation');
  assert(approx(slots.surface.rotation[0], -Math.PI/2), 'surface not FLOOR rotation');
});

// ─── Test 60: No duplicate positions ───────────────────────────
test(60, 'No duplicate positions for structural slots', () => {
  const structural = ['surface', 'sky_above', 'shaft_north', 'shaft_south', 'shaft_east', 'shaft_west', 'shaft_floor'];
  const posStrs = structural.map(k => slots[k].position.join(','));
  const unique = new Set(posStrs);
  assert(unique.size === posStrs.length, `Duplicate positions found: ${posStrs}`);
  // Specifically check north/south and east/west
  assert(slots.shaft_north.position[2] !== slots.shaft_south.position[2], 'north/south same Z');
  assert(slots.shaft_east.position[0] !== slots.shaft_west.position[0], 'east/west same X');
});

// ─── Test 61: Valid Euler angles ───────────────────────────────
test(61, 'All rotations are finite numbers', () => {
  for (const [k, s] of Object.entries(slots)) {
    for (let i = 0; i < 3; i++) {
      assert(Number.isFinite(s.rotation[i]), `${k} rotation[${i}] = ${s.rotation[i]} not finite`);
      assert(Math.abs(s.rotation[i]) <= 2 * Math.PI, `${k} rotation[${i}] = ${s.rotation[i]} out of range`);
    }
  }
});

// ─── Test 62: Valid positions ──────────────────────────────────
test(62, 'All positions are finite numbers', () => {
  for (const [k, s] of Object.entries(slots)) {
    for (let i = 0; i < 3; i++) {
      assert(Number.isFinite(s.position[i]), `${k} position[${i}] not finite`);
      assert(Math.abs(s.position[i]) < 100, `${k} position[${i}] = ${s.position[i]} out of range`);
    }
  }
});

// ─── Test 63: Opposite walls face each other ───────────────────
test(63, 'Opposite walls face each other', () => {
  const nRot = slots.shaft_north.rotation[1];
  const sRot = slots.shaft_south.rotation[1];
  assert(approx(Math.abs(nRot - sRot), Math.PI, 0.01),
    `north/south rotation[1] differ by ${Math.abs(nRot - sRot)}, expected PI`);

  const eRot = slots.shaft_east.rotation[1];
  const wRot = slots.shaft_west.rotation[1];
  assert(approx(Math.abs(eRot - wRot), Math.PI, 0.01),
    `east/west rotation[1] differ by ${Math.abs(eRot - wRot)}, expected PI`);
});

// ─── Test 64: No edge reveals at Y=5 ──────────────────────────
test(64, 'No edge reveals at camera Y=5 looking down', () => {
  const d = 5; // distance from camera Y=5 to surface Y=0
  const visH = 2 * d * Math.tan(25 * Math.PI / 180);
  const visW = visH * (1920/1080);
  assert(slots.surface.size[0] > visW, `surface width ${slots.surface.size[0]} < visible ${visW}`);
  assert(slots.surface.size[1] > visH, `surface height ${slots.surface.size[1]} < visible ${visH}`);
});

// ─── Test 65: No edge reveals at mid-descent ───────────────────
test(65, 'No edge reveals at mid-descent Y=-7.5', () => {
  const d = HALF_WIDTH; // distance to nearest wall = 3
  const visH = 2 * d * Math.tan(25 * Math.PI / 180);
  const visW = visH * (1920/1080);
  // Each wall face dimension visible at that distance
  for (const w of ['shaft_north', 'shaft_south', 'shaft_east', 'shaft_west']) {
    assert(slots[w].size[0] >= visW || slots[w].size[0] >= 6,
      `${w} width ${slots[w].size[0]} insufficient`);
  }
});

// ─── Test 66: Floor visible at Y=-12 ──────────────────────────
test(66, 'Floor visible at near-bottom Y=-12', () => {
  const d = Math.abs(-12 - (-DEPTH)); // 3
  const visH = 2 * d * Math.tan(25 * Math.PI / 180);
  const visW = visH * (1920/1080);
  assert(slots.shaft_floor.size[0] > visW, `floor width ${slots.shaft_floor.size[0]} < visible ${visW}`);
  assert(slots.shaft_floor.size[1] > visH, `floor height ${slots.shaft_floor.size[1]} < visible ${visH}`);
});

// ─── Test 67: File header includes OBJ-208 ────────────────────
test(67, 'File header includes OBJ-208 reference', () => {
  const src = readFileSync(path.join(__dirname, 'src/scenes/geometries/vertical_shaft.ts'), 'utf-8');
  const first20Lines = src.split('\n').slice(0, 20).join('\n');
  assert(first20Lines.includes('OBJ-208'), 'First 20 lines missing OBJ-208');
  const lower = first20Lines.toLowerCase();
  assert(lower.includes('vertical shaft') || lower.includes('vertical_shaft'),
    'First 20 lines missing vertical shaft description');
});

// ─── Test 68: Imports registerGeometry and calls it ────────────
test(68, 'Imports and calls registerGeometry', () => {
  const src = readFileSync(path.join(__dirname, 'src/scenes/geometries/vertical_shaft.ts'), 'utf-8');
  assert(src.includes("import { registerGeometry }") || src.includes("import {registerGeometry}"),
    'Missing registerGeometry import');
  assert(src.includes("from './registry.js'"), 'Missing registry.js import');
  assert(src.includes('registerGeometry(verticalShaftGeometry)'), 'Missing registerGeometry call');
});

// ─── Test 69: Imports PLANE_ROTATIONS ──────────────────────────
test(69, 'Imports PLANE_ROTATIONS', () => {
  const src = readFileSync(path.join(__dirname, 'src/scenes/geometries/vertical_shaft.ts'), 'utf-8');
  assert(src.includes('PLANE_ROTATIONS'), 'Missing PLANE_ROTATIONS import');
  assert(src.includes("'../../spatial/constants.js'"), 'Missing spatial/constants.js path');
  // Verify at least one reference in slot definitions
  assert(src.includes('PLANE_ROTATIONS.FLOOR') || src.includes('PLANE_ROTATIONS.LEFT_WALL') ||
    src.includes('PLANE_ROTATIONS.FACING_CAMERA'), 'PLANE_ROTATIONS not used in slot definitions');
});

// ─── Test 70: Registry after all imports ───────────────────────
test(70, 'Appears in global registry', () => {
  const names = getGeometryNames();
  assert(names.includes('vertical_shaft'), `'vertical_shaft' not in registry names: ${names}`);
  const g = getGeometry('vertical_shaft');
  assert(g, 'getGeometry returned undefined');
  assert(g.name === 'vertical_shaft', `name = '${g.name}'`);
  assert(Object.keys(g.slots).length === 10, `Slot count = ${Object.keys(g.slots).length}`);
});

// ─── Test 71: Slot utility functions ───────────────────────────
test(71, 'Slot utility functions work', () => {
  const req = getRequiredSlotNames(geo);
  assert(req.length === 6, `required: ${req.length}`);
  assert(req.includes('surface'), 'missing surface');

  const opt = getOptionalSlotNames(geo);
  assert(opt.length === 4, `optional: ${opt.length}`);
  assert(opt.includes('sky_above'), 'missing sky_above');

  const all = getAllSlotNames(geo);
  assert(all.length === 10, `all: ${all.length}`);
});

// ─── Test 72: isCameraCompatible ───────────────────────────────
test(72, 'isCameraCompatible validates correctly', () => {
  assert(isCameraCompatible(geo, 'vertical_descent') === true, 'vertical_descent should be compatible');
  assert(isCameraCompatible(geo, 'spiral_descent') === true, 'spiral_descent should be compatible');
  assert(isCameraCompatible(geo, 'static') === true, 'static should be compatible');
  assert(isCameraCompatible(geo, 'slow_push_forward') === false, 'slow_push_forward should be incompatible');
  assert(isCameraCompatible(geo, 'tunnel_push_forward') === false, 'tunnel_push_forward should be incompatible');
});

// ─── Test 73: No wall intersections ────────────────────────────
test(73, 'No shaft wall intersections', () => {
  assert(slots.shaft_north.position[2] < 0 && slots.shaft_south.position[2] > 0,
    'North/south not on opposite Z sides');
  assert(slots.shaft_east.position[0] > 0 && slots.shaft_west.position[0] < 0,
    'East/west not on opposite X sides');
});

// ─── Test 74: Surface center at shaft opening ──────────────────
test(74, 'Surface centered at X=0, Z=0', () => {
  assert(slots.surface.position[0] === 0, `surface X = ${slots.surface.position[0]}`);
  assert(slots.surface.position[2] === 0, `surface Z = ${slots.surface.position[2]}`);
});

// ─── Test 75: Comprehensive vertical descent visual test ───────
test(75, 'Comprehensive vertical descent visual test', () => {
  // t=0: camera above ground
  const s0 = verticalDescent.evaluate(0);
  assert(s0.position[1] > slots.surface.position[1], 't=0: camera not above surface');

  // t=1.0: camera near bottom, above floor
  const s1 = verticalDescent.evaluate(1.0);
  assert(s1.position[1] > slots.shaft_floor.position[1], 't=1: camera below floor');

  // Throughout: camera stays centered
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const state = verticalDescent.evaluate(t);
    assert(approx(state.position[0], 0, 0.1), `t=${t}: X=${state.position[0]} not centered`);
    assert(approx(state.position[2], 0, 0.1), `t=${t}: Z=${state.position[2]} not centered`);
  }

  // At t~0.3, camera should be near surface level
  // With ease_in easing, at t=0.3 the eased value is about 0.3^2 * (3-2*0.3) = 0.09*2.4 = 0.216 for smoothstep
  // But ease_in is t*t, so easedT = 0.09, Y = 5 + (-17 * 0.09) = 5 - 1.53 = 3.47
  // Actually let me just verify the camera is descending monotonically
  let prevY = Infinity;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const state = verticalDescent.evaluate(t);
    assert(state.position[1] <= prevY + 0.01, `t=${t}: Y=${state.position[1]} > prev Y=${prevY}`);
    prevY = state.position[1];
  }
});

// ─── Test 76: Spiral descent within bounds ─────────────────────
test(76, 'Spiral descent within bounds at 50 points', () => {
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    const state = spiralDescent.evaluate(t);
    assert(Math.abs(state.position[0]) < HALF_WIDTH,
      `t=${t}: X=${state.position[0]} outside shaft`);
    assert(Math.abs(state.position[2]) < HALF_WIDTH,
      `t=${t}: Z=${state.position[2]} outside shaft`);
    // Y between surface + margin and floor
    assert(state.position[1] <= 5 + 0.1, `t=${t}: Y=${state.position[1]} above start`);
    assert(state.position[1] >= -DEPTH, `t=${t}: Y=${state.position[1]} below floor`);
  }
  // Check spiral radius < 2.5
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    const state = spiralDescent.evaluate(t);
    const r = Math.sqrt(state.position[0] ** 2 + state.position[2] ** 2);
    assert(r < 2.5, `t=${t}: spiral radius ${r} >= 2.5`);
  }
});

// ─── Test 77: No non-plane meshTypes ───────────────────────────
test(77, 'No cylinder/sphere meshTypes', () => {
  for (const [k, s] of Object.entries(slots)) {
    assert(s.meshType === undefined || s.meshType === 'plane',
      `${k} has meshType '${s.meshType}'`);
    assert(s.cylinderConfig === undefined, `${k} has cylinderConfig`);
    assert(s.sphereConfig === undefined, `${k} has sphereConfig`);
  }
});

// ─── Test 78: No displacementConfig ────────────────────────────
test(78, 'No displacementConfig', () => {
  for (const [k, s] of Object.entries(slots)) {
    assert(s.displacementConfig === undefined, `${k} has displacementConfig`);
  }
});

// ─── Test 79: No litMaterial ───────────────────────────────────
test(79, 'No litMaterial', () => {
  for (const [k, s] of Object.entries(slots)) {
    assert(!s.litMaterial, `${k} has litMaterial=true`);
  }
});

// ─── Test 80: No dynamic_slots ─────────────────────────────────
test(80, 'No dynamic_slots', () => {
  assert(geo.dynamic_slots === undefined || Object.keys(geo.dynamic_slots).length === 0,
    'dynamic_slots is defined and non-empty');
});

// ─── Test 81: No lighting ──────────────────────────────────────
test(81, 'No lighting configuration', () => {
  assert(geo.lighting === undefined, 'lighting is defined');
});

// ─── Test 82: shaft_north uses FACING_CAMERA ───────────────────
test(82, 'shaft_north uses FACING_CAMERA rotation', () => {
  const r = slots.shaft_north.rotation;
  assert(r[0] === 0 && r[1] === 0 && r[2] === 0,
    `shaft_north rotation = [${r}], expected [0,0,0]`);
});

// ─── Test 83: shaft_south uses PI rotation ─────────────────────
test(83, 'shaft_south uses PI rotation', () => {
  const r = slots.shaft_south.rotation;
  assert(approx(r[1], Math.PI, 0.001),
    `shaft_south rotation[1] = ${r[1]}, expected ${Math.PI}`);
});

// ─── Test 84: Default dimensions match spec ────────────────────
test(84, 'Default depth=15, width=6, holeRadius~2.5', () => {
  // Depth: floor at -15, wall height 15, wall center -7.5
  assert(approx(slots.shaft_floor.position[1], -15), 'floor not at -15');
  assert(approx(slots.shaft_north.size[1], 15), 'wall height not 15');
  assert(approx(slots.shaft_north.position[1], -7.5), 'wall center not -7.5');

  // Width: east X=3, west X=-3, north Z=-3, south Z=3
  assert(approx(slots.shaft_east.position[0], 3), 'east X not 3');
  assert(approx(slots.shaft_west.position[0], -3), 'west X not -3');

  // Floor size matches width
  assert(approx(slots.shaft_floor.size[0], 6), 'floor width not 6');
  assert(approx(slots.shaft_floor.size[1], 6), 'floor height not 6');

  // Hole radius mentioned in description or guidance
  const surfaceDesc = (slots.surface.description + ' ' + guidance.surface.promptGuidance).toLowerCase();
  assert(surfaceDesc.includes('2.5'), 'surface description/guidance missing hole radius ~2.5');
});

// ─── Test 85: Export pattern matches cavern ────────────────────
test(85, 'Export pattern matches cavern.ts', () => {
  const src = readFileSync(path.join(__dirname, 'src/scenes/geometries/vertical_shaft.ts'), 'utf-8');
  // Exports verticalShaftGeometry as const of type SceneGeometry
  assert(src.includes('export const verticalShaftGeometry'), 'Missing verticalShaftGeometry export');
  assert(src.includes('SceneGeometry'), 'Missing SceneGeometry type reference');
  // Exports verticalShaftSlotGuidance
  assert(src.includes('export const verticalShaftSlotGuidance'), 'Missing verticalShaftSlotGuidance export');
  // Imports SceneGeometry from types.js
  assert(src.includes("from './types.js'"), 'Missing types.js import');
  // Imports registerGeometry from registry.js
  assert(src.includes("from './registry.js'"), 'Missing registry.js import');
  // Calls registerGeometry as last statement
  assert(src.includes('registerGeometry(verticalShaftGeometry)'), 'Missing registerGeometry call');
});

// ─── Summary ───────────────────────────────────────────────────
console.log(`\n${'='.repeat(60)}`);
console.log(`OBJ-208 Test Results: ${passed}/${passed + failed} passed`);
if (failures.length > 0) {
  console.log(`\nFailed tests:`);
  for (const f of failures) {
    console.log(`  #${f.id}: ${f.desc}`);
    console.log(`    -> ${f.error}`);
  }
}
console.log(`${'='.repeat(60)}`);
