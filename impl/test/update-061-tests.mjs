#!/usr/bin/env node
import fs from 'node:fs';

const passingIds = new Set(process.argv.slice(2).map(Number));
const testsPath = 'node-tests/OBJ-061/tests.json';
const tests = JSON.parse(fs.readFileSync(testsPath, 'utf8'));

let updated = 0;
for (const t of tests) {
  if (passingIds.has(t.id) && !t.passes) {
    t.passes = true;
    updated++;
  }
}
fs.writeFileSync(testsPath, JSON.stringify(tests, null, 2) + '\n');
console.log(`Updated ${updated} tests to passes=true`);
