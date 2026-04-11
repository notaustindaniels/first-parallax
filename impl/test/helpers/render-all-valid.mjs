import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const base = 'test/fixtures/e2e/valid';
const outDir = path.join(base, 'output');
fs.mkdirSync(outDir, { recursive: true });

const results = [];

for (let i = 1; i <= 20; i++) {
  const name = 'V-' + String(i).padStart(2, '0');
  const file = path.join(base, name + '.json');
  const outFile = path.join(outDir, name + '.mp4');

  const start = Date.now();
  try {
    const output = execSync(`node dist/cli.js render ${file} -o ${outFile} --gpu hardware 2>&1`, {
      encoding: 'utf-8',
      timeout: 120000
    });
    const elapsed = Date.now() - start;

    // Probe the output
    let probeData = {};
    try {
      const probeJson = execSync(`ffprobe -v quiet -print_format json -show_format -show_streams ${outFile} 2>&1`, { encoding: 'utf-8' });
      probeData = JSON.parse(probeJson);
    } catch {}

    results.push({ name, exitCode: 0, elapsed, output: output.trim(), probeData });
  } catch (err) {
    const elapsed = Date.now() - start;
    results.push({ name, exitCode: err.status || 1, elapsed, output: ((err.stdout || '') + (err.stderr || '')).trim(), probeData: {} });
  }
}

for (const r of results) {
  const status = r.exitCode === 0 ? 'OK' : 'FAIL';
  const dur = r.probeData?.format?.duration || 'N/A';
  const w = r.probeData?.streams?.[0]?.width || 'N/A';
  const h = r.probeData?.streams?.[0]?.height || 'N/A';
  console.log(`${r.name}: ${status} (${r.elapsed}ms) | ${w}x${h} | dur=${dur}s`);
}

const allOk = results.every(r => r.exitCode === 0);
console.log('\n' + (allOk ? 'ALL 20 RENDERED - PASS' : 'SOME FAILED'));
