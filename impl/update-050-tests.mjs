import fs from 'fs';
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-050/tests.json', 'utf8'));
const functionalPassing = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 34, 35, 40, 41, 42, 45, 52, 54, 55, 56, 60, 63, 64];
for (const t of tests) {
  if (functionalPassing.includes(t.id)) {
    t.passes = true;
  }
}
fs.writeFileSync('node-tests/OBJ-050/tests.json', JSON.stringify(tests, null, 2) + '\n');
console.log('Updated ' + functionalPassing.length + ' tests to passing');
console.log('Remaining: ' + tests.filter(t => !t.passes).length + ' tests');
