import fs from 'fs';
const t = JSON.parse(fs.readFileSync('./node-tests/OBJ-219/tests.json', 'utf-8'));
const passing = t.filter(x => x.passes).length;
const failing = t.filter(x => !x.passes).length;
console.log('Passing:', passing, 'Failing:', failing);
console.log('Failing IDs:', t.filter(x => !x.passes).map(x => x.id).join(', '));
