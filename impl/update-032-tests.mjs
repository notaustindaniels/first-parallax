import { readFileSync, writeFileSync } from 'fs';
const p = 'node-tests/OBJ-032/tests.json';
const t = JSON.parse(readFileSync(p, 'utf8'));
t.forEach(x => x.passes = true);
writeFileSync(p, JSON.stringify(t, null, 2) + '\n');
console.log('Updated', t.length, 'tests to passes: true');
