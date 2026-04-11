const { initRegistries } = require('../../dist/registry.js');
const { loadManifest } = require('../../dist/manifest/loader.js');
const fs = require('fs');
const path = require('path');
const { manifestRegistry } = initRegistries();
const BASE = path.join(__dirname, '../fixtures/e2e/invalid');

['E-10', 'E-11'].forEach(f => {
  const data = JSON.parse(fs.readFileSync(path.join(BASE, f + '.json'), 'utf8'));
  const result = loadManifest(data, manifestRegistry);
  console.log(`${f}:`);
  result.errors.forEach(e => console.log(`  ${e.code}: ${e.message}`));
});
