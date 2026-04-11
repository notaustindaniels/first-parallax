const fs = require('fs');
const tests = JSON.parse(fs.readFileSync('node-tests/OBJ-216/tests.json', 'utf8'));
const idsToPass = [
  13, 14, 15, 16, 17, 18, 19,
  20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
  30, 31, 32, 33,
  51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62,
  63, 64, 65, 66,
  75, 80, 81, 82, 83, 84, 85, 87, 88, 89
];
idsToPass.forEach(function(id) {
  const t = tests.find(function(x) { return x.id === id; });
  if (t) t.passes = true;
});
fs.writeFileSync('node-tests/OBJ-216/tests.json', JSON.stringify(tests, null, 2) + '\n');
const remaining = tests.filter(function(t) { return !t.passes; }).length;
console.log('Updated ' + idsToPass.length + ' tests to passing');
console.log('Remaining: ' + remaining + '/90');
