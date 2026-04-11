// Check which tests are remaining
import * as fs from 'node:fs';
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-083/tests.json', 'utf8'));
const covered = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,21,23,28,32,33,34,36,40,41,49,51,62,63,64,68,72,75];
const remaining = tests.filter(t => !covered.includes(t.id)).map(t => t.id + ': ' + t.description.slice(0, 60));
console.log('Total:', tests.length);
console.log('Covered:', covered.length);
console.log('Remaining:', remaining.length);
for (const r of remaining) console.log('  ', r);
