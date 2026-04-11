#!/usr/bin/env node
import fs from 'node:fs';
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-061/tests.json', 'utf8'));
for (const t of tests) {
  console.log(`${t.id}: [${t.category}] ${t.description.slice(0, 70)}`);
}
