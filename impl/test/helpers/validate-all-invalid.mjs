import { execSync } from 'child_process';
import path from 'path';

const base = 'test/fixtures/e2e/invalid';
const results = [];

for (let i = 1; i <= 22; i++) {
  const name = 'E-' + String(i).padStart(2, '0');
  const file = path.join(base, name + '.json');
  try {
    const output = execSync(`node dist/cli.js validate ${file} 2>&1`, { encoding: 'utf-8', timeout: 5000 });
    results.push({ name, exitCode: 0, output: output.trim() });
  } catch (err) {
    results.push({ name, exitCode: err.status || 1, output: (err.stdout || '').trim() + (err.stderr || '').trim() });
  }
}

for (const r of results) {
  const status = r.exitCode === 1 ? 'PASS (rejected)' : 'FAIL (accepted!)';
  console.log(`${r.name}: ${status} | ${r.output.substring(0, 120)}`);
}

const allRejected = results.every(r => r.exitCode === 1);
console.log('\n' + (allRejected ? 'ALL 22 REJECTED - PASS' : 'SOME ACCEPTED - FAIL'));
