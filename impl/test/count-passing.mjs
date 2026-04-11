#!/usr/bin/env node
import fs from 'node:fs';
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-061/tests.json', 'utf8'));
const passing = tests.filter(t => t.passes).length;
const failing = tests.filter(t => !t.passes).length;
console.log(`Total: ${tests.length}, Passing: ${passing}, Failing: ${failing}`);
if (failing > 0) {
  console.log('Failing tests:');
  tests.filter(t => !t.passes).forEach(t => console.log(`  ${t.id}: ${t.description.slice(0, 60)}`));
}
