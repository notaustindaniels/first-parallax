// Test verification script for OBJ-083
const { ParallelRenderer, ParallelRendererError, splitFrameRanges, concatenateChunks } = await import('./dist/engine/parallel-renderer.js');

let passed = 0;
let failed = 0;
const failures = [];

function test(id, desc, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS Test ${id}: ${desc}`);
  } catch(e) {
    failed++;
    failures.push({ id, desc, error: e.message });
    console.log(`  FAIL Test ${id}: ${desc} - ${e.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertEq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg || `Expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

// Test 1: Module exports
test(1, 'Module exports exist', () => {
  assert(typeof ParallelRenderer === 'function', 'ParallelRenderer is a function');
  assert(typeof ParallelRendererError === 'function', 'ParallelRendererError is a function');
  assert(typeof splitFrameRanges === 'function', 'splitFrameRanges is a function');
  assert(typeof concatenateChunks === 'function', 'concatenateChunks is a function');
});

// Test 5: ParallelRendererError
test(5, 'ParallelRendererError class', () => {
  const err = new ParallelRendererError('WORKER_FAILED', 'Worker 2 crashed', { workerId: 2, cause: new Error('OOM') });
  assert(err instanceof Error, 'extends Error');
  assert(err.code === 'WORKER_FAILED', `code is WORKER_FAILED, got ${err.code}`);
  assert(err.workerId === 2, `workerId is 2, got ${err.workerId}`);
  assert(err.cause?.message === 'OOM', `cause.message is OOM, got ${err.cause?.message}`);
});

// Test 6: splitFrameRanges(100, 4)
test(6, 'splitFrameRanges(100, 4)', () => {
  const r = splitFrameRanges(100, 4);
  assert(r.length === 4, `4 ranges, got ${r.length}`);
  assertEq(r, [
    {startFrame:0,endFrame:24,frameCount:25},
    {startFrame:25,endFrame:49,frameCount:25},
    {startFrame:50,endFrame:74,frameCount:25},
    {startFrame:75,endFrame:99,frameCount:25}
  ]);
  assert(r.reduce((s, x) => s + x.frameCount, 0) === 100, 'sum is 100');
  // Check contiguous
  for (let i = 1; i < r.length; i++) {
    assert(r[i].startFrame === r[i-1].endFrame + 1, `contiguous at ${i}`);
  }
});

// Test 7: splitFrameRanges(103, 4) - uneven
test(7, 'splitFrameRanges(103, 4) uneven', () => {
  const r = splitFrameRanges(103, 4);
  assert(r.length === 4, `4 ranges, got ${r.length}`);
  assert(r.reduce((s, x) => s + x.frameCount, 0) === 103, 'sum is 103');
  const maxC = Math.max(...r.map(x => x.frameCount));
  const minC = Math.min(...r.map(x => x.frameCount));
  assert(maxC - minC <= 1, `balanced: max-min=${maxC-minC}`);
  // Check contiguous
  for (let i = 1; i < r.length; i++) {
    assert(r[i].startFrame === r[i-1].endFrame + 1, `contiguous at ${i}`);
  }
});

// Test 8: splitFrameRanges(1800, 1)
test(8, 'splitFrameRanges(1800, 1)', () => {
  const r = splitFrameRanges(1800, 1);
  assertEq(r, [{startFrame:0, endFrame:1799, frameCount:1800}]);
});

// Test 9: splitFrameRanges(3, 8) clamp
test(9, 'splitFrameRanges(3, 8) clamps', () => {
  const r = splitFrameRanges(3, 8);
  assert(r.length === 3, `3 ranges, got ${r.length}`);
  assertEq(r, [
    {startFrame:0,endFrame:0,frameCount:1},
    {startFrame:1,endFrame:1,frameCount:1},
    {startFrame:2,endFrame:2,frameCount:1}
  ]);
});

// Test 10: Invalid inputs
test(10, 'splitFrameRanges invalid inputs', () => {
  try { splitFrameRanges(0, 4); assert(false, 'should throw'); } catch(e) { assert(e.code === 'INSUFFICIENT_FRAMES', `code=${e.code}`); }
  try { splitFrameRanges(100, 0); assert(false, 'should throw'); } catch(e) { assert(e instanceof Error); }
  try { splitFrameRanges(-1, 4); assert(false, 'should throw'); } catch(e) { assert(e instanceof Error); }
});

// Test 11: splitFrameRanges(1, 1)
test(11, 'splitFrameRanges(1, 1)', () => {
  assertEq(splitFrameRanges(1, 1), [{startFrame:0, endFrame:0, frameCount:1}]);
});

// Test 12: splitFrameRanges(1800, 4)
test(12, 'splitFrameRanges(1800, 4)', () => {
  const r = splitFrameRanges(1800, 4);
  assert(r.length === 4, `4 ranges, got ${r.length}`);
  for (const x of r) assert(x.frameCount === 450, `each has 450, got ${x.frameCount}`);
  assertEq(r.map(x => [x.startFrame, x.endFrame]), [[0,449],[450,899],[900,1349],[1350,1799]]);
  assert(r.reduce((s, x) => s + x.frameCount, 0) === 1800, 'sum is 1800');
});

// Test 64: splitFrameRanges production scenarios
test(64, 'splitFrameRanges(1800, 4) and (1800, 8)', () => {
  const r4 = splitFrameRanges(1800, 4);
  assert(r4.length === 4);
  for (const x of r4) assert(x.frameCount === 450);
  assertEq(r4.map(x => ({s:x.startFrame,e:x.endFrame,c:x.frameCount})), [
    {s:0,e:449,c:450},{s:450,e:899,c:450},{s:900,e:1349,c:450},{s:1350,e:1799,c:450}
  ]);

  const r8 = splitFrameRanges(1800, 8);
  assert(r8.length === 8);
  for (const x of r8) assert(x.frameCount === 225, `each has 225, got ${x.frameCount}`);
});

// Test 72: splitFrameRanges(2, 2)
test(72, 'splitFrameRanges(2, 2)', () => {
  assertEq(splitFrameRanges(2, 2), [
    {startFrame:0, endFrame:0, frameCount:1},
    {startFrame:1, endFrame:1, frameCount:1}
  ]);
});

console.log(`\n${passed} passed, ${failed} failed out of ${passed + failed} tests`);
if (failures.length > 0) {
  console.log('Failures:');
  for (const f of failures) console.log(`  Test ${f.id}: ${f.error}`);
}
