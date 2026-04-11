const fs = require('fs');
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-216/tests.json', 'utf8'));
const idsToPass = [1,2,3,4,5,6,7,8,9,10,11,12];
idsToPass.forEach(function(id) {
  const t = tests.find(function(x) { return x.id === id; });
  if (t) t.passes = true;
});
fs.writeFileSync('node-tests/OBJ-216/tests.json', JSON.stringify(tests, null, 2) + '\n');
console.log('Updated tests 1-12 to passes: true');
const remaining = tests.filter(function(t) { return !t.passes; }).length;
console.log('Remaining: ' + remaining + '/90');
