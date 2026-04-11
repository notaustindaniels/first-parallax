import fs from 'node:fs';
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-074/tests.json','utf8'));
const failing = tests.filter(t => !t.passes);
console.log(`Failing: ${failing.length}/${tests.length}`);
for (const t of failing) {
  console.log(`  ${t.id}: ${t.description}`);
}
