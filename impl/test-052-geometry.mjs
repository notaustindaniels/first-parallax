// Geometry integration tests for OBJ-052
import sharp from 'sharp';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdir } from 'fs/promises';

const TMP = join(tmpdir(), 'depthkit-test-052-geo');

async function createSolidPng(filename, width, height, color) {
  const path = join(TMP, filename);
  const c = { r: parseInt(color.slice(1,3),16), g: parseInt(color.slice(3,5),16), b: parseInt(color.slice(5,7),16) };
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i*4] = c.r; data[i*4+1] = c.g; data[i*4+2] = c.b; data[i*4+3] = 255;
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(path);
  return path;
}

async function main() {
  await mkdir(TMP, { recursive: true });

  // Import geometry files to trigger registration
  await import('./dist/scenes/geometries/stage.js');
  await import('./dist/scenes/geometries/tunnel.js');
  await import('./dist/scenes/geometries/diorama.js');
  await import('./dist/scenes/geometries/portal.js');
  await import('./dist/scenes/geometries/flyover.js');
  await import('./dist/scenes/geometries/canyon.js');
  await import('./dist/scenes/geometries/close_up.js');
  await import('./dist/scenes/geometries/panorama.js');

  const { getGeometryRegistry } = await import('./dist/scenes/geometries/registry.js');
  const { shouldRemoveBackground, getRemovalStrategyForGeometrySlot, processImageForSlot } = await import('./dist/engine/background-removal.js');
  const { checkTextureSlotCompatibility } = await import('./dist/engine/texture-warnings.js');

  const registry = getGeometryRegistry();

  // Test 23: Per-slot strategy uses geometry PlaneSlot.transparent as ground truth
  console.log('--- Test 23: Geometry slot transparency vs shouldRemoveBackground ---');
  const geoNames = ['stage', 'tunnel', 'diorama'];
  for (const geoName of geoNames) {
    const geo = registry[geoName];
    console.log(`\n  ${geoName}:`);
    for (const [slotName, slot] of Object.entries(geo.slots)) {
      const expectsTransparency = slot.transparent === true;
      const shouldRemove = shouldRemoveBackground(slotName);
      const match = shouldRemove === expectsTransparency;
      console.log(`    ${slotName}: transparent=${expectsTransparency}, shouldRemove=${shouldRemove} ${match ? 'OK' : 'FAIL'}`);
    }
  }

  // Test 51: getRemovalStrategyForGeometrySlot
  console.log('\n--- Test 51: getRemovalStrategyForGeometrySlot ---');
  const stageGeo = registry['stage'];
  const tunnelGeo = registry['tunnel'];

  const stageSubject = getRemovalStrategyForGeometrySlot(stageGeo, 'subject');
  console.log('stage/subject:', stageSubject.shouldRemove ? 'OK' : 'FAIL', stageSubject.preferredMethod);

  const stageBackdrop = getRemovalStrategyForGeometrySlot(stageGeo, 'backdrop');
  console.log('stage/backdrop:', !stageBackdrop.shouldRemove ? 'OK' : 'FAIL');

  for (const slotName of Object.keys(tunnelGeo.slots)) {
    const strategy = getRemovalStrategyForGeometrySlot(tunnelGeo, slotName);
    console.log(`tunnel/${slotName}:`, !strategy.shouldRemove ? 'OK' : 'FAIL');
  }

  // Test 84: Portal frame slots
  console.log('\n--- Test 84: Portal frame slots ---');
  const portalGeo = registry['portal'];
  for (const slotName of ['outer_frame', 'mid_frame', 'inner_frame', 'deep_frame', 'foreground']) {
    const slot = portalGeo.slots[slotName];
    console.log(`portal/${slotName}: transparent=${slot?.transparent}`, shouldRemoveBackground(slotName) ? 'OK' : 'FAIL');
  }

  // Test 85: Diorama wing slots
  console.log('\n--- Test 85: Diorama wing slots ---');
  const dioramaGeo = registry['diorama'];
  for (const slotName of ['left_wing', 'right_wing', 'mid_layer', 'subject', 'foreground']) {
    const slot = dioramaGeo.slots[slotName];
    console.log(`diorama/${slotName}: transparent=${slot?.transparent}`, shouldRemoveBackground(slotName) ? 'OK' : 'FAIL');
  }

  // Test 22: Flyover landmarks
  console.log('\n--- Test 22: Flyover landmark slots ---');
  const flyoverGeo = registry['flyover'];
  for (const slotName of ['far_landmark', 'left_landmark', 'right_landmark']) {
    const slot = flyoverGeo.slots[slotName];
    console.log(`flyover/${slotName}: transparent=${slot?.transparent}`, shouldRemoveBackground(slotName) ? 'OK' : 'FAIL');
  }

  // Test 50: Integration with texture-warnings
  console.log('\n--- Test 50: texture-warnings integration ---');
  // After processImageForSlot applies removal, the result should satisfy compatibility check
  const testImg = await createSolidPng('t50.png', 100, 100, '#FFFFFF');
  const outImg = join(TMP, 't50_out.png');
  await processImageForSlot(testImg, outImg, 'subject');
  // The output should now have alpha, so checkTextureSlotCompatibility should not warn
  const outMeta = await sharp(outImg).metadata();
  console.log('Output has alpha:', outMeta.hasAlpha ? 'OK' : 'FAIL');

  // Test 72: All geometries, all slots
  console.log('\n--- Test 72: Comprehensive strategy lookup ---');
  let totalSlots = 0;
  let transparentSlots = 0;
  let opaqueSlots = 0;

  for (const [geoName, geo] of Object.entries(registry)) {
    for (const [slotName, slot] of Object.entries(geo.slots)) {
      totalSlots++;
      const expectsTransparency = slot.transparent === true;
      const strategy = getRemovalStrategyForGeometrySlot(geo, slotName);

      if (expectsTransparency !== strategy.shouldRemove) {
        console.log(`  MISMATCH: ${geoName}/${slotName}: transparent=${expectsTransparency} vs shouldRemove=${strategy.shouldRemove}`);
      }

      if (expectsTransparency) transparentSlots++;
      else opaqueSlots++;
    }
  }
  console.log(`Total slots: ${totalSlots}, transparent: ${transparentSlots}, opaque: ${opaqueSlots}`);
  console.log(`Has transparent slots: ${transparentSlots > 0 ? 'OK' : 'FAIL'}`);
  console.log(`Has opaque slots: ${opaqueSlots > 0 ? 'OK' : 'FAIL'}`);

  // Test 87: Full diorama batch
  console.log('\n--- Test 87: Full diorama batch ---');
  const dioSlots = Object.keys(dioramaGeo.slots);
  let batchResults = [];
  for (const slotName of dioSlots) {
    const img = await createSolidPng(`t87_${slotName}.png`, 100, 100, '#FFFFFF');
    const out = join(TMP, `t87_${slotName}_out.png`);
    const r = await processImageForSlot(img, out, slotName);
    batchResults.push({ slotName, ...r });
  }
  console.log('Batch results:');
  for (const r of batchResults) {
    const slot = dioramaGeo.slots[r.slotName];
    const expectRemoval = slot.transparent === true;
    const correct = expectRemoval ? r.method !== 'none' : r.method === 'none';
    console.log(`  ${r.slotName}: method=${r.method}, success=${r.success}, correct=${correct ? 'OK' : 'FAIL'}`);
  }

  console.log('\n--- Geometry integration tests done ---');
}

main().catch(console.error);
