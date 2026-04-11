import fs from 'fs';

const testsPath = 'node-tests/OBJ-078/tests.json';
const tests = JSON.parse(fs.readFileSync(testsPath, 'utf-8'));

const passingIds = [
  1, 2, 3, 4, 5, 6, 7, 8,       // Preconditions + fixtures
  9, 10, 11,                       // Smoke test
  12, 13, 14, 15, 16, 17, 18,    // Benchmark render SC01-01
  19, 20,                          // Benchmark manifest checks
  23,                              // SC03-01 environment specs
  45, 46, 47, 48, 49, 50,        // Invalid E-01 to E-06
  51, 52, 53, 54, 55, 56,        // Invalid E-07 to E-12
  57, 58, 59, 60,                  // Invalid E-13 to E-16
  61, 62, 63, 64, 65, 66,        // Invalid E-17 to E-22
  67,                              // All invalid under 1 second
  68, 69, 70, 71,                  // Preflight P-01, P-02, P-03 + timing
  72, 73, 74, 75,                  // Registries
  76,                              // Scene timing
  78,                              // CLI format functions
  79, 80,                          // OBJ-067, OBJ-068 checks
  81, 82,                          // OBJ-038, OBJ-057 checks
  87,                              // No audio produces video-only
  89, 90,                          // Non-existent file errors
  91,                              // SC-07 all geometries tuned
  97, 98,                          // File structure + C-01
  25, 26, 27, 28, 29, 30,        // SC06-FORWARD V-01 to V-06
  31, 32, 33, 34, 35,            // SC06-FORWARD V-07 to V-11
  36, 37, 38, 39, 40,            // SC06-FORWARD V-12 to V-16
  41, 42, 43, 44,                 // SC06-FORWARD V-17 to V-20
];

let count = 0;
for (const test of tests) {
  if (passingIds.includes(test.id) && !test.passes) {
    test.passes = true;
    count++;
  }
}

fs.writeFileSync(testsPath, JSON.stringify(tests, null, 2) + '\n');
console.log(`Updated ${count} tests to passing`);
console.log(`Total passing: ${tests.filter(t => t.passes).length}/${tests.length}`);
