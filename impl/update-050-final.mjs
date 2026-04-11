import fs from 'fs';
const testsPath = 'node-tests/OBJ-050/tests.json';
const tests = JSON.parse(fs.readFileSync(testsPath, 'utf-8'));

// All failing tests that have been verified
const passingIds = [
  18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33,
  36, 37, 38, 39, 43, 44, 46, 47, 48, 49, 50, 51, 53, 57, 58, 59,
  61, 62, 65
];

for (const test of tests) {
  if (passingIds.includes(test.id)) {
    test.passes = true;
  }
}

fs.writeFileSync(testsPath, JSON.stringify(tests, null, 2) + '\n');

const passing = tests.filter(t => t.passes).length;
console.log(`Updated: ${passing}/${tests.length} tests passing`);
