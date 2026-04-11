import fs from 'fs';

const testsPath = 'node-tests/OBJ-078/tests.json';
const tests = JSON.parse(fs.readFileSync(testsPath, 'utf-8'));

const passingIds = [
  21,   // Determinism - verified
  22,   // Audio duration drives video length
  24,   // Performance benchmark
  77,   // Orchestrator instantiation
  83,   // SC-05 gate check (both OBJs are done)
  88,   // Verbose output
  92,   // Comprehensive E2E benchmark
  93,   // Comprehensive SC-06 forward sweep
  94,   // Comprehensive SC-06 backward sweep
  95,   // SC-06 forward biconditional
  96,   // SC-06 backward biconditional
  99,   // C-10 actionable messages
  100,  // Large scene count stress test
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
const failing = tests.filter(t => !t.passes);
failing.forEach(t => console.log(`  Still failing: Test ${t.id}: ${t.description}`));
