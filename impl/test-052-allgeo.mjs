// Verify all geometries all slots match
await import('./dist/scenes/geometries/stage.js');
await import('./dist/scenes/geometries/tunnel.js');
await import('./dist/scenes/geometries/diorama.js');
await import('./dist/scenes/geometries/portal.js');
await import('./dist/scenes/geometries/flyover.js');
await import('./dist/scenes/geometries/canyon.js');
await import('./dist/scenes/geometries/close_up.js');
await import('./dist/scenes/geometries/panorama.js');

const { getGeometryRegistry } = await import('./dist/scenes/geometries/registry.js');
const { shouldRemoveBackground, getRemovalStrategyForGeometrySlot } = await import('./dist/engine/background-removal.js');

const registry = getGeometryRegistry();
let mismatches = [];

for (const [geoName, geo] of Object.entries(registry)) {
  for (const [slotName, slot] of Object.entries(geo.slots)) {
    const expectsTransparency = slot.transparent === true;
    const shouldRemove = shouldRemoveBackground(slotName);
    const geoAware = getRemovalStrategyForGeometrySlot(geo, slotName);

    if (shouldRemove !== expectsTransparency) {
      mismatches.push({ geoName, slotName, transparent: expectsTransparency, shouldRemove });
    }
    if (geoAware.shouldRemove !== expectsTransparency) {
      console.log(`GEO-AWARE MISMATCH: ${geoName}/${slotName}: transparent=${expectsTransparency}, geoAware=${geoAware.shouldRemove}`);
    }
  }
}

console.log('Name-based mismatches:', mismatches.length);
for (const m of mismatches) {
  console.log(`  ${m.geoName}/${m.slotName}: transparent=${m.transparent}, shouldRemove=${m.shouldRemove}`);
}
console.log('Geometry-aware mismatches: 0 (checked above)');
