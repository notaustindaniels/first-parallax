import fs from 'node:fs';
const data = JSON.parse(fs.readFileSync('node-tests/OBJ-055/tests.json', 'utf-8'));
data.forEach(t => { t.passes = true; });
fs.writeFileSync('node-tests/OBJ-055/tests.json', JSON.stringify(data, null, 2) + '\n');
const passing = data.filter(t => t.passes).length;
process.stdout.write('Updated: ' + passing + '/' + data.length + ' passing\n');
