const { initRegistries } = require('../../dist/registry.js');
const { loadManifest } = require('../../dist/manifest/loader.js');
const fs = require('fs');
const data = JSON.parse(fs.readFileSync('test/fixtures/e2e/valid/V-17.json', 'utf8'));
const { manifestRegistry } = initRegistries();
const result = loadManifest(data, manifestRegistry);
console.log('success:', result.success);
console.log('warnings:', JSON.stringify(result.warnings, null, 2));
