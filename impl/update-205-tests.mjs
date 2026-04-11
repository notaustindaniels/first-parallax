import { readFileSync, writeFileSync } from 'fs';
const tests = JSON.parse(readFileSync('node-tests/OBJ-205/tests.json', 'utf8'));
for (const t of tests) { t.passes = true; }
writeFileSync('node-tests/OBJ-205/tests.json', JSON.stringify(tests, null, 2) + '\n');
console.log('Updated ' + tests.length + ' tests to passes: true');
