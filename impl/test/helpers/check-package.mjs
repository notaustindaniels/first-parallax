import fs from 'fs';
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf-8'));
const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
const forbidden = ['remotion', 'creatomate', 'shotstack'];
const found = forbidden.filter(f => Object.keys(allDeps).some(d => d === f || d.startsWith('@' + f + '/')));
if (found.length) {
  console.log('FAIL: Found forbidden deps:', found.join(', '));
} else {
  console.log('OK: No forbidden deps');
}
const required = ['three', 'puppeteer', 'zod', 'commander'];
const missing = required.filter(r => !allDeps[r]);
if (missing.length) {
  console.log('FAIL: Missing required deps:', missing.join(', '));
} else {
  console.log('OK: All required deps present');
}
