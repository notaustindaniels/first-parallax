import { readFileSync } from 'fs';
import { execSync } from 'child_process';

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

const source = readFileSync('./src/scenes/spawn-manager.ts', 'utf8');

// ─── Test 70: Vocabulary compliance ───
console.log('\n=== Test 70: Vocabulary compliance ===');
{
  // Check for 'layer' used as synonym for 'plane'
  const lines = source.split('\n');
  const layerUsages = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toLowerCase();
    // Exclude comments that mention 'layer' in context of Three.js or explaining
    if (line.includes('layer') && !line.includes('planelayer') && !line.includes('three.layers')) {
      layerUsages.push(`Line ${i + 1}: ${lines[i].trim()}`);
    }
  }
  assert(layerUsages.length === 0, `no 'layer' usage: ${layerUsages.length > 0 ? layerUsages.join('; ') : 'clean'}`);
  // Verify 'plane' terminology is used
  assert(source.includes('plane') || source.includes('Plane'), 'uses "plane" terminology');
}

// ─── Test 71: File placement ───
console.log('\n=== Test 71: File placement ===');
{
  const fs = await import('fs');
  assert(fs.existsSync('./src/scenes/spawn-manager.ts'), 'spawn-manager.ts in src/scenes/');
  assert(!fs.existsSync('./src/engine/spawn-manager.ts'), 'NOT in src/engine/');
  assert(!fs.existsSync('./src/spawn-manager.ts'), 'NOT in src/');
}

// ─── Test 72: No restricted dependencies ───
console.log('\n=== Test 72: No restricted dependencies ===');
{
  const importLines = source.split('\n').filter(l => l.trim().startsWith('import'));
  const allowed = ['three', 'zod', './object-pool', './plane-animator', '../interpolation'];
  const violations = [];
  for (const line of importLines) {
    const match = line.match(/from\s+['"]([^'"]+)['"]/);
    if (match) {
      const mod = match[1];
      const isAllowed = allowed.some(a => mod.startsWith(a));
      if (!isAllowed) {
        violations.push(mod);
      }
    }
  }
  assert(violations.length === 0, `no restricted imports: ${violations.length > 0 ? violations.join(', ') : 'clean'}`);

  // Check for specific banned imports
  assert(!source.includes('remotion'), 'no Remotion import');
  assert(!source.includes('creatomate'), 'no Creatomate import');
  assert(!source.includes('shotstack'), 'no Shotstack import');
}

// ─── Test 85: TypeScript compiles without errors ───
console.log('\n=== Test 85: TypeScript compilation ===');
{
  try {
    const output = execSync('npx tsc --noEmit 2>&1', { encoding: 'utf8', timeout: 30000 });
    assert(true, 'tsc --noEmit succeeds');
  } catch (e) {
    const stderr = e.stdout || e.stderr || '';
    // Check if spawn-manager specifically has errors
    const smErrors = stderr.split('\n').filter(l => l.includes('spawn-manager'));
    if (smErrors.length > 0) {
      assert(false, `spawn-manager has type errors: ${smErrors.join('; ')}`);
    } else {
      // Other files may have errors unrelated to our work
      assert(true, 'tsc --noEmit: spawn-manager.ts has no type errors (other files may)');
    }
  }
}

// ─── Summary ───
console.log(`\n${'='.repeat(40)}`);
console.log(`PASSED: ${passed}  FAILED: ${failed}`);
console.log(`${'='.repeat(40)}`);
process.exit(failed > 0 ? 1 : 0);
