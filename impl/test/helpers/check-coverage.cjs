// Check which test IDs from 1-97 are covered
const verify = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,55,56,57,58,63,81,92,96];
const integration = [30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,59,60,61,62,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,82,83,84,85,86,87,88,89,90,91,93,94,95,97];
const all = new Set([...verify, ...integration]);
const missing = [];
for (let i = 1; i <= 97; i++) {
  if (!all.has(i)) missing.push(i);
}
console.log('Total covered:', all.size);
console.log('Missing:', missing.length > 0 ? missing.join(', ') : 'none');
