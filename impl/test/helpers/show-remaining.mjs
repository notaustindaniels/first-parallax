import fs from 'fs';
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-078/tests.json', 'utf-8'));
const failing = tests.filter(t => !t.passes);
failing.forEach(t => console.log(`Test ${t.id}: ${t.description}`));
console.log(`\nRemaining: ${failing.length}`);
