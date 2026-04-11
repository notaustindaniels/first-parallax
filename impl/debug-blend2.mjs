import fs from 'fs';
const { CompositePath } = await import('./dist/scenes/cameras/composite-path.js');
const { initRegistries } = await import('./dist/registry.js');

const manifest = JSON.parse(fs.readFileSync('test/fixtures/oner-219/manifest.json', 'utf-8'));
const registries = initRegistries();
const cameraMap = new Map();
for (const [name, preset] of Object.entries(registries.cameraRegistry)) {
  cameraMap.set(name, preset);
}

const compositeConfig = {
  segments: manifest.oner.compositeCamera.segments.map(s => ({
    ...s,
    blendIn: s.blendIn ?? 0.5,
    blendOut: s.blendOut ?? 0.5,
    weight: s.weight ?? 1.0,
  })),
  blendEasing: 'ease_in_out',
};

const cp = new CompositePath(compositeConfig, cameraMap);

console.log("Detailed blend zone 2 (orbit->push2 around t=0.49-0.56):");
for (let t = 0.49; t <= 0.56; t += 0.005) {
  const pos = cp.getPosition(t);
  console.log(`  t=${t.toFixed(3)}: [${pos.map(v => v.toFixed(2)).join(', ')}]`);
}

// Calculate the test's sample points distances
const samples2 = [0.49, 0.50, 0.52, 0.55].map(t => ({ t, pos: cp.getPosition(t) }));
console.log("\nTest sample distances (zone 2):");
for (let i = 1; i < samples2.length; i++) {
  const d = Math.sqrt(samples2[i].pos.reduce((s, v, j) => s + (v - samples2[i-1].pos[j])**2, 0));
  console.log(`  t=${samples2[i-1].t} -> ${samples2[i].t}: dist=${d.toFixed(3)}`);
}

// The second push starts at z=5 (default slow_push_forward start) with speed=0.8
// At its t=0 point, it's at z=5. The orbit at its end should be near z=5 too.
console.log("\nOrbit endpoint analysis:");
// Orbit segment: startT=0.20, endT=0.55. At localT=1.0:
// With startAngle=1.5708, endAngle=4.71, the orbit travels from π/2 to 4.71
// Final angle = 1.5708 + (4.71-1.5708)*1*1*1 = 4.71 rad
// cos(4.71) ≈ -0.0008, sin(4.71) ≈ -1.0
// pos = [10*-0.0008, 1, -15+10*-1] = [~0, 1, -25]
console.log("Orbit end (computed): [~0, 1, -25]");
console.log("Push2 start: [0, 0, 5]");
console.log("Distance: ~30 units");
