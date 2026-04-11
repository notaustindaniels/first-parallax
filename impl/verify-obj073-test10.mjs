/**
 * Inline verification script for OBJ-073 Test #10:
 * "compareFrameMd5s with all identical MD5 arrays returns byte-identical verdict"
 *
 * Runs through each step and prints PASS/FAIL.
 */

import { compareFrameMd5s } from './dist/engine/determinism.js';

// ── Step 1: Create 3 identical MD5 arrays, each with 10 entries of realistic 32-char hex strings ──

const md5Row = (seed) => {
  // Deterministically build a realistic-looking 32-char hex string from a seed number
  return seed.toString(16).padStart(8, '0').repeat(4); // 32 hex chars
};

const buildRun = () => Array.from({ length: 10 }, (_, i) =>
  `a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d${i.toString(16)}`.slice(0, 32)
);

const run1 = buildRun();
const run2 = buildRun();
const run3 = buildRun();

console.log('--- OBJ-073 Test #10 Verification ---\n');

// Sanity-check: confirm the arrays are identical and the strings are 32-char hex
const allIdentical = run1.every((v, i) => v === run2[i] && v === run3[i]);
const allHex32     = run1.every(v => /^[0-9a-f]{32}$/.test(v));
console.log(`Setup: 3 runs × 10 frames, identical=${allIdentical}, all 32-char hex=${allHex32}`);
console.log(`Sample MD5[0]: "${run1[0]}" (len=${run1[0].length})\n`);

// ── Step 2: Call compareFrameMd5s([run1, run2, run3]) ──

let result;
try {
  result = compareFrameMd5s([run1, run2, run3]);
} catch (err) {
  console.error('FATAL: compareFrameMd5s threw unexpectedly:', err.message);
  process.exit(1);
}

// ── Steps 3–8: Verify each property ──

function check(stepNum, description, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  const label = pass ? 'PASS' : 'FAIL';
  console.log(`Step ${stepNum}: [${label}] ${description}`);
  if (!pass) {
    console.log(`         Expected: ${JSON.stringify(expected)}`);
    console.log(`         Got:      ${JSON.stringify(actual)}`);
  }
  return pass;
}

const results = [
  // Step 3
  check(3, "result.verdict === 'byte-identical'",
    result.verdict, 'byte-identical'),

  // Step 4
  check(4, 'result.totalFrames === 10',
    result.totalFrames, 10),

  // Step 5
  check(5, 'result.identicalFrames === 10',
    result.identicalFrames, 10),

  // Step 6
  check(6, 'result.divergentFrames === 0',
    result.divergentFrames, 0),

  // Step 7
  check(7, 'result.divergentFrameIndices is an empty array',
    result.divergentFrameIndices, []),

  // Step 8 — worstCasePsnrDb should be undefined
  check(8, 'result.worstCasePsnrDb is undefined',
    result.worstCasePsnrDb, undefined),
];

const passed = results.filter(Boolean).length;
const total  = results.length;

console.log(`\n--- Result: ${passed}/${total} steps passed ---`);
if (passed === total) {
  console.log('TEST #10: PASS');
} else {
  console.log('TEST #10: FAIL');
  process.exit(1);
}
