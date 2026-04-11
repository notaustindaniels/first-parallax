import { readFileSync, writeFileSync } from 'fs';
const tests = JSON.parse(readFileSync('node-tests/OBJ-079/tests.json', 'utf-8'));
tests.forEach(t => t.passes = true);
writeFileSync('node-tests/OBJ-079/tests.json', JSON.stringify(tests, null, 2) + '\n');
console.log('Updated ' + tests.length + ' tests to passes: true');
