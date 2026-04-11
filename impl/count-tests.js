const fs = require('fs');
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-007/tests.json', 'utf8'));
const passing = tests.filter(t => t.passes).length;
const failing = tests.filter(t => t.passes === false);
console.log('Passing: ' + passing + '/' + tests.length);
failing.forEach(t => console.log('FAILING: Test ' + t.id + ' - ' + t.description));
