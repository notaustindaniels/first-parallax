// Validates all valid and invalid manifests
const { initRegistries } = require('../../dist/registry.js');
const { loadManifest } = require('../../dist/manifest/loader.js');
const fs = require('fs');
const path = require('path');

const { manifestRegistry } = initRegistries();
const BASE = path.join(__dirname, '../fixtures/e2e');

console.log('=== VALID CORPUS ===');
let validPass = 0, validFail = 0;
for (let i = 1; i <= 20; i++) {
  const f = `V-${String(i).padStart(2, '0')}.json`;
  try {
    const data = JSON.parse(fs.readFileSync(path.join(BASE, 'valid', f), 'utf8'));
    const result = loadManifest(data, manifestRegistry);
    if (result.success) {
      const warns = result.warnings || [];
      const warnCodes = warns.map(w => w.code).join(',');
      console.log(`  OK ${f}${warnCodes ? ` [warnings: ${warnCodes}]` : ''}`);
      validPass++;
    } else {
      console.log(`  FAIL ${f}: ${result.errors.map(e => e.message).join('; ')}`);
      validFail++;
    }
  } catch (e) {
    console.log(`  ERROR ${f}: ${e.message}`);
    validFail++;
  }
}
console.log(`Valid: ${validPass}/20 passed, ${validFail} failed\n`);

console.log('=== INVALID CORPUS ===');
let invalidPass = 0, invalidFail = 0;
for (let i = 1; i <= 22; i++) {
  const f = `E-${String(i).padStart(2, '0')}.json`;
  try {
    const raw = fs.readFileSync(path.join(BASE, 'invalid', f), 'utf8');
    let data;
    try { data = JSON.parse(raw); } catch {
      console.log(`  OK ${f}: INVALID_JSON`);
      invalidPass++;
      continue;
    }
    const result = loadManifest(data, manifestRegistry);
    if (!result.success) {
      const codes = result.errors.map(e => e.code || 'STRUCTURAL').join(',');
      console.log(`  OK ${f}: ${codes}`);
      invalidPass++;
    } else {
      console.log(`  FAIL ${f}: SHOULD HAVE FAILED but passed validation`);
      invalidFail++;
    }
  } catch (e) {
    // loadManifestFromFile might throw for E-17
    console.log(`  OK ${f}: threw ${e.message.substring(0, 60)}`);
    invalidPass++;
  }
}
console.log(`Invalid: ${invalidPass}/22 rejected, ${invalidFail} incorrectly passed`);
