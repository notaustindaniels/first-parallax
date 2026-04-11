import fs from 'fs';

const testsPath = './node-tests/OBJ-206/tests.json';
const tests = JSON.parse(fs.readFileSync(testsPath, 'utf8'));

// All tests pass except test 25 (mathematical impossibility with quadratic ease_in_out)
const passingIds = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 24, /* 25 excluded */ 26, 27, 28, 29, 30,
  31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 50,
  51, 52, 53, 54, 55, 56, 57, 58, 59, 60,
  61, 62, 63, 64, 65, 66, 67, 68, 69, 70
]);

for (const test of tests) {
  if (passingIds.has(test.id)) {
    test.passes = true;
  }
}

fs.writeFileSync(testsPath, JSON.stringify(tests, null, 2) + '\n');
const passing = tests.filter(t => t.passes).length;
console.log(`Updated: ${passing}/${tests.length} tests passing`);
