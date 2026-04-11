// Test verification script for OBJ-052
import { createRequire } from 'module';

// Test 1-2: File structure and type exports
async function verifyTypes() {
  const m = await import('./dist/engine/background-removal-types.js');
  console.log('Types module keys:', Object.keys(m));
  // Types are erased at runtime, but the module should load without error
  console.log('Types module loaded OK');
}

// Test 5-11: Function exports
async function verifyExports() {
  const m = await import('./dist/engine/background-removal.js');
  const exports = Object.keys(m);
  console.log('Background removal exports:', exports);

  const required = [
    'removeBackground',
    'removeBackgroundWithRembg',
    'removeBackgroundWithChromaKey',
    'shouldRemoveBackground',
    'getRemovalStrategy',
    'isRembgAvailable',
    'isSharpAvailable',
    'processImageForSlot',
    'getRemovalStrategyForGeometrySlot',
  ];

  for (const fn of required) {
    const type = typeof m[fn];
    console.log(`  ${fn}: ${type} ${type === 'function' ? 'OK' : 'FAIL'}`);
  }
}

// Test 12-22: Per-slot strategy
async function verifySlotStrategies() {
  const { shouldRemoveBackground, getRemovalStrategy } = await import('./dist/engine/background-removal.js');

  const tests = [
    // Should remove (transparent slots)
    ['subject', true],
    ['near_fg', true],
    ['foreground', true],
    ['far_landmark', true],
    ['left_landmark', true],
    ['right_landmark', true],
    // Should NOT remove (opaque slots)
    ['sky', false],
    ['back_wall', false],
    ['floor', false],
    ['ceiling', false],
    ['left_wall', false],
    ['right_wall', false],
    ['backdrop', false],
    ['end_wall', false],
    // Unknown
    ['nonexistent_slot_type', false],
  ];

  console.log('\nSlot strategy tests:');
  for (const [slot, expected] of tests) {
    const result = shouldRemoveBackground(slot);
    const ok = result === expected;
    console.log(`  ${slot}: ${result} (expected ${expected}) ${ok ? 'OK' : 'FAIL'}`);

    if (expected) {
      const strategy = getRemovalStrategy(slot);
      console.log(`    strategy: preferred=${strategy.preferredMethod}, fallback=${strategy.fallbackMethod}`);
    }
  }
}

// Test 43-45: Availability checks
async function verifyAvailability() {
  const { isRembgAvailable, isSharpAvailable } = await import('./dist/engine/background-removal.js');

  const rembg = await isRembgAvailable();
  console.log('\nrembg available:', rembg);

  const sharp = await isSharpAvailable();
  console.log('sharp available:', sharp);
}

// Test 67: Vocabulary check
async function verifyVocabulary() {
  const fs = await import('fs');
  const content = fs.readFileSync('src/engine/background-removal.ts', 'utf8');
  const typesContent = fs.readFileSync('src/engine/background-removal-types.ts', 'utf8');

  // Check for 'layer' used where 'plane' should be
  const layerMatches = (content + typesContent).match(/\blayer\b/gi) || [];
  console.log('\nVocabulary check - "layer" occurrences:', layerMatches.length);
  if (layerMatches.length > 0) {
    console.log('  Contexts:', layerMatches);
  }
}

// Test 48: Separation of concerns
async function verifySeparation() {
  const fs = await import('fs');
  const content = fs.readFileSync('src/engine/background-removal.ts', 'utf8');

  console.log('\nSeparation of concerns:');
  console.log('  imports from src/page/:', content.includes("from '../page/") || content.includes("from '../../page/") ? 'FAIL' : 'OK');
  console.log('  imports three:', content.includes("from 'three'") ? 'FAIL' : 'OK');
  console.log('  imports puppeteer:', content.includes("from 'puppeteer'") ? 'FAIL' : 'OK');
}

// Test 78-80: Security checks
async function verifySecurity() {
  const fs = await import('fs');
  const content = fs.readFileSync('src/engine/background-removal.ts', 'utf8');

  console.log('\nSecurity checks:');
  console.log('  uses execFile (not exec):', content.includes('execFile') && !content.match(/\bexec\b[^F]/) ? 'OK' : 'CHECK');
  console.log('  rembg args as array:', content.includes("['i',") ? 'OK' : 'CHECK');
  console.log('  sharp dynamic import:', content.includes("await import('sharp')") ? 'OK' : 'FAIL');
  console.log('  no top-level sharp import:', !content.match(/^import.*sharp/m) ? 'OK' : 'FAIL');
}

async function main() {
  await verifyTypes();
  await verifyExports();
  await verifySlotStrategies();
  await verifyAvailability();
  await verifyVocabulary();
  await verifySeparation();
  await verifySecurity();
}

main().catch(console.error);
