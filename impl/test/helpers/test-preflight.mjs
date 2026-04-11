import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const base = 'test/fixtures/e2e/preflight';
const outDir = path.join(base, 'output');
fs.mkdirSync(outDir, { recursive: true });

for (const name of ['P-01', 'P-02', 'P-03']) {
  const file = path.join(base, name + '.json');
  const outFile = path.join(outDir, name + '.mp4');

  // First validate
  try {
    const valOutput = execSync(`node dist/cli.js validate ${file} 2>&1`, { encoding: 'utf-8', timeout: 5000 });
    console.log(`${name} validate: PASS (exit 0) | ${valOutput.trim().substring(0, 80)}`);
  } catch (err) {
    console.log(`${name} validate: FAIL (exit ${err.status}) | ${((err.stdout || '') + (err.stderr || '')).trim().substring(0, 80)}`);
    continue;
  }

  // Then render
  const start = Date.now();
  try {
    const output = execSync(`node dist/cli.js render ${file} -o ${outFile} --gpu hardware 2>&1`, {
      encoding: 'utf-8',
      timeout: 30000
    });
    const elapsed = Date.now() - start;
    console.log(`${name} render: FAIL (should have failed, exit 0, ${elapsed}ms) | ${output.trim().substring(0, 80)}`);
  } catch (err) {
    const elapsed = Date.now() - start;
    const output = ((err.stdout || '') + (err.stderr || '')).trim();
    console.log(`${name} render: PASS (exit ${err.status}, ${elapsed}ms) | ${output.substring(0, 120)}`);
    const hasFile = fs.existsSync(outFile) && fs.statSync(outFile).size > 0;
    console.log(`  Output file exists: ${hasFile} (should be false)`);
  }
}
