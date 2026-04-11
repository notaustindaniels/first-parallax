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

console.log("Blend zone 1 (push->orbit around t=0.19-0.25):");
for (let t = 0.18; t <= 0.26; t += 0.01) {
  const pos = cp.getPosition(t);
  console.log(`  t=${t.toFixed(2)}: [${pos.map(v => v.toFixed(2)).join(', ')}]`);
}

console.log("\nBlend zone 2 (orbit->push around t=0.49-0.55):");
for (let t = 0.48; t <= 0.56; t += 0.01) {
  const pos = cp.getPosition(t);
  console.log(`  t=${t.toFixed(2)}: [${pos.map(v => v.toFixed(2)).join(', ')}]`);
}

// Check consecutive distance
console.log("\nConsecutive distances (blend zone 1):");
const samples = [];
for (let t = 0.19; t <= 0.25; t += 0.005) {
  samples.push({ t, pos: cp.getPosition(t) });
}
for (let i = 1; i < samples.length; i++) {
  const d = Math.sqrt(samples[i].pos.reduce((s, v, j) => s + (v - samples[i-1].pos[j])**2, 0));
  console.log(`  t=${samples[i-1].t.toFixed(3)}->${samples[i].t.toFixed(3)}: dist=${d.toFixed(3)}`);
}
