const { initRegistries } = require('../../dist/registry.js');
const { Orchestrator } = require('../../dist/engine/orchestrator.js');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

async function main() {
  const { manifestRegistry, geometryRegistry, cameraRegistry } = initRegistries();
  const data = JSON.parse(fs.readFileSync('test/fixtures/e2e/smoke/manifest.json', 'utf8'));
  const out = path.join(os.tmpdir(), 'faststart_check.mp4');
  const o = new Orchestrator({ manifest: data, registry: manifestRegistry, geometryRegistry, cameraRegistry, outputPath: out, assetsDir: 'test/fixtures/e2e/smoke', gpu: true, debug: false });
  await o.render();

  // Check atom ordering with ffprobe trace
  const trace = execSync(`ffprobe -v trace "${out}" 2>&1`, { encoding: 'utf8', maxBuffer: 1024*1024 });
  const lines = trace.split('\n');
  const atomLines = lines.filter(l => l.includes('type:') && (l.includes("'moov'") || l.includes("'mdat'") || l.includes("'ftyp'")));
  console.log('Atom lines:');
  atomLines.forEach(l => console.log(l));

  // Also try simple byte check - moov atom signature
  const buf = fs.readFileSync(out);
  let moovPos = -1, mdatPos = -1;
  for (let i = 0; i < buf.length - 4; i++) {
    const tag = buf.toString('ascii', i, i + 4);
    if (tag === 'moov' && moovPos === -1) moovPos = i;
    if (tag === 'mdat' && mdatPos === -1) mdatPos = i;
  }
  console.log('moov at:', moovPos, 'mdat at:', mdatPos);
  console.log('faststart:', moovPos < mdatPos ? 'YES' : 'NO');

  fs.unlinkSync(out);
}
main();
