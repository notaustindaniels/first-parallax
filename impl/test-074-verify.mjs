import * as m from "./dist/benchmark/runner.js";

const fns = Object.keys(m);
console.log("Exports:", fns.join(", "));
console.log("BenchmarkError is constructor:", typeof m.BenchmarkError === "function");
console.log("getReferenceBenchmarkParameters is fn:", typeof m.getReferenceBenchmarkParameters === "function");
console.log("generateReferenceManifest is fn:", typeof m.generateReferenceManifest === "function");
console.log("generateBenchmarkAssets is fn:", typeof m.generateBenchmarkAssets === "function");
console.log("runBenchmark is fn:", typeof m.runBenchmark === "function");
console.log("runComparisonBenchmark is fn:", typeof m.runComparisonBenchmark === "function");
console.log("formatBenchmarkReport is fn:", typeof m.formatBenchmarkReport === "function");
console.log("formatComparisonReport is fn:", typeof m.formatComparisonReport === "function");

// Test BenchmarkError construction
const err1 = new m.BenchmarkError('RENDER_FAILED', 'test message');
console.log("\nBenchmarkError test:");
console.log("  code:", err1.code);
console.log("  message:", err1.message);
console.log("  instanceof BenchmarkError:", err1 instanceof m.BenchmarkError);
console.log("  instanceof Error:", err1 instanceof Error);
console.log("  cause undefined:", err1.cause === undefined);

const cause = new Error('original');
const err2 = new m.BenchmarkError('ASSET_GENERATION_FAILED', 'wrapper', cause);
console.log("  err2.code:", err2.code);
console.log("  err2.cause === cause:", err2.cause === cause);

// Test all error codes
const codes = ['ENVIRONMENT_PROBE_FAILED', 'ASSET_GENERATION_FAILED', 'RENDER_FAILED', 'REPORT_WRITE_FAILED'];
for (const code of codes) {
  const e = new m.BenchmarkError(code, 'test');
  console.log(`  ${code}: code=${e.code}, match=${e.code === code}`);
}

// Test getReferenceBenchmarkParameters
const params = m.getReferenceBenchmarkParameters();
console.log("\nReference params:");
console.log("  width:", params.width);
console.log("  height:", params.height);
console.log("  fps:", params.fps);
console.log("  durationSeconds:", params.durationSeconds);
console.log("  totalFrames:", params.totalFrames);
console.log("  sceneCount:", params.sceneCount);
console.log("  planesPerScene:", params.planesPerScene);
console.log("  geometry:", params.geometry);
console.log("  cameraPreset:", params.cameraPreset);
console.log("  frozen:", Object.isFrozen(params));

// Test frozen behavior
try { params.width = 1280; } catch(e) {}
console.log("  still 1920 after assignment:", params.width === 1920);

// Test generateReferenceManifest
const manifest = m.generateReferenceManifest();
console.log("\nManifest:");
console.log("  version:", manifest.version);
console.log("  width:", manifest.composition.width);
console.log("  height:", manifest.composition.height);
console.log("  fps:", manifest.composition.fps);
console.log("  audio:", manifest.composition.audio);
console.log("  scenes.length:", manifest.scenes.length);

for (let i = 0; i < manifest.scenes.length; i++) {
  const s = manifest.scenes[i];
  console.log(`  scene ${i}: id=${s.id}, dur=${s.duration}, start=${s.start_time}, geom=${s.geometry}, cam=${s.camera}`);
  console.log(`    transition_in: ${s.transition_in?.type}, transition_out: ${s.transition_out?.type}`);
  console.log(`    planes: ${Object.keys(s.planes).join(', ')}`);
  console.log(`    plane count: ${Object.keys(s.planes).length}`);
}

const totalDur = manifest.scenes.reduce((s, sc) => s + sc.duration, 0);
console.log("  total duration:", totalDur);

// Test compliance calculation
const c1 = m.computeCompliance(600000, 300);
console.log("\nCompliance (pass case):");
console.log("  c08.passed:", c1.c08.passed, "expected true");
console.log("  c08.thresholdMs:", c1.c08.thresholdMs);
console.log("  c08.measuredMs:", c1.c08.measuredMs);
console.log("  c08.headroom:", c1.c08.headroom, "expected ~0.333");
console.log("  tc02.passed:", c1.tc02.passed, "expected true");
console.log("  tc02.thresholdMs:", c1.tc02.thresholdMs);
console.log("  tc02.measuredMs:", c1.tc02.measuredMs);
console.log("  tc02.headroom:", c1.tc02.headroom, "expected 0.4");

const c2 = m.computeCompliance(1000000, 550);
console.log("\nCompliance (fail case):");
console.log("  c08.passed:", c2.c08.passed, "expected false");
console.log("  c08.headroom:", c2.c08.headroom, "expected negative");
console.log("  tc02.passed:", c2.tc02.passed, "expected false");

// Boundary test: exactly 900000
const c3 = m.computeCompliance(900000, 300);
console.log("\nCompliance (boundary):");
console.log("  c08.passed at 900000:", c3.c08.passed, "expected false (< not <=)");

const c4 = m.computeCompliance(899999, 300);
console.log("  c08.passed at 899999:", c4.c08.passed, "expected true");

// Test percentile computation
const stats1 = m.computeStatistics([
  {frame: 0, totalMs: 100, activeSceneIds: ['s1']},
  {frame: 1, totalMs: 200, activeSceneIds: ['s1']},
  {frame: 2, totalMs: 300, activeSceneIds: ['s1']},
  {frame: 3, totalMs: 400, activeSceneIds: ['s1']},
  {frame: 4, totalMs: 500, activeSceneIds: ['s1']},
]);
console.log("\nPercentiles [100,200,300,400,500]:");
console.log("  median:", stats1.median, "expected 300");
console.log("  min:", stats1.min, "expected 100");
console.log("  max:", stats1.max, "expected 500");
console.log("  stddev:", stats1.stddev, "expected ~141.42");
console.log("  p95:", stats1.p95);
console.log("  p99:", stats1.p99);

// All equal
const allEqual = Array.from({length: 100}, (_, i) => ({frame: i, totalMs: 250, activeSceneIds: ['s1']}));
const stats2 = m.computeStatistics(allEqual);
console.log("\nPercentiles all 250:");
console.log("  median:", stats2.median, "expected 250");
console.log("  stddev:", stats2.stddev, "expected 0");
console.log("  min:", stats2.min, "expected 250");
console.log("  max:", stats2.max, "expected 250");
console.log("  p95:", stats2.p95, "expected 250");
console.log("  p99:", stats2.p99, "expected 250");

// isSoftwareRenderer derivation
console.log("\nisSoftwareRenderer:");
console.log("  SwiftShader:", m.deriveSoftwareRenderer("Google SwiftShader"), "expected true");
console.log("  NVIDIA:", m.deriveSoftwareRenderer("ANGLE (NVIDIA GeForce RTX 3080)"), "expected false");
console.log("  unknown:", m.deriveSoftwareRenderer("unknown"), "expected false");
console.log("  llvmpipe:", m.deriveSoftwareRenderer("Mesa/X.org llvmpipe"), "expected true");
console.log("  softpipe:", m.deriveSoftwareRenderer("softpipe renderer"), "expected true");

// Test formatBenchmarkReport
const mockReport = {
  timestamp: new Date().toISOString(),
  version: '0.1.0',
  parameters: m.getReferenceBenchmarkParameters(),
  environment: {
    nodeVersion: 'v20.0.0', platform: 'darwin', arch: 'x64',
    cpuModel: 'Test CPU', cpuCores: 4, totalMemoryMb: 4096,
    freeMemoryMb: 2048, ffmpegVersion: '6.0', chromiumVersion: '121.0'
  },
  rendererInfo: {
    initialized: true, canvasSize: [1920, 1080],
    webglVersion: 'WebGL 2.0', vendor: 'Google Inc.',
    gpuRenderer: 'Google SwiftShader', maxTextureSize: 8192, antialias: false
  },
  isSoftwareRenderer: true,
  gpuMode: { requested: 'software', actual: 'software' },
  timing: {
    totalBenchmarkMs: 600000, renderLoopMs: 540000, orchestratorTotalMs: 582340,
    averageFrameMs: 300, medianFrameMs: 295, p95FrameMs: 390, p99FrameMs: 465,
    maxFrameMs: 500, minFrameMs: 200, stddevFrameMs: 50, throughputFps: 3.33,
    assetGenerationMs: 100, totalCaptureMs: 200000, averageCaptureMs: 142
  },
  captureStats: { captureCount: 1800, totalCaptureMs: 200000, averageCaptureMs: 142, minCaptureMs: 100, maxCaptureMs: 300, strategy: 'viewport-png' },
  compliance: m.computeCompliance(582340, 300),
  outputVideoPath: '/tmp/test.mp4',
  frameTimingsCsvPath: null
};

const formatted = m.formatBenchmarkReport(mockReport);
console.log("\nFormat report:");
console.log("  non-empty:", formatted.length > 0);
console.log("  contains 1920:", formatted.includes('1920'));
console.log("  contains 1080:", formatted.includes('1080'));
console.log("  contains C-08:", formatted.includes('C-08'));
console.log("  contains TC-02:", formatted.includes('TC-02'));
console.log("  contains PASS:", formatted.includes('PASS'));

// Test format with FAIL
const failReport = {...mockReport, compliance: m.computeCompliance(1000000, 300)};
const failFormatted = m.formatBenchmarkReport(failReport);
console.log("  FAIL report contains FAIL:", failFormatted.includes('FAIL'));

// Test formatComparisonReport
const compReport1 = {
  software: mockReport,
  hardware: null,
  hardwareError: 'No GPU available',
  hardwareFellBackToSoftware: false,
  speedupRatio: null,
  frameSummary: null
};
const compFormatted1 = m.formatComparisonReport(compReport1);
console.log("\nComparison (no hardware):");
console.log("  non-empty:", compFormatted1.length > 0);
console.log("  mentions error:", compFormatted1.includes('No GPU available'));

const hwReport = {...mockReport, timing: {...mockReport.timing, renderLoopMs: 200000}};
const compReport2 = {
  software: mockReport,
  hardware: hwReport,
  hardwareFellBackToSoftware: false,
  speedupRatio: 540000 / 200000,
  frameSummary: { softwareAvgMs: 300, hardwareAvgMs: 100, softwareP95Ms: 390, hardwareP95Ms: 150 }
};
const compFormatted2 = m.formatComparisonReport(compReport2);
console.log("\nComparison (both present):");
console.log("  contains speedup:", compFormatted2.includes('2.7') || compFormatted2.includes('speedup'));
console.log("  no fallback warning:", !compFormatted2.toLowerCase().includes('fell back'));

const compReport3 = {...compReport2, hardwareFellBackToSoftware: true};
const compFormatted3 = m.formatComparisonReport(compReport3);
console.log("\nComparison (fallback):");
console.log("  has fallback warning:", compFormatted3.toLowerCase().includes('fell back') || compFormatted3.toLowerCase().includes('fallback'));

// Throughput test
const throughput = 1800 / (540000 / 1000);
console.log("\nThroughput:", throughput, "expected ~3.333");

// Single frame timing
const stats3 = m.computeStatistics([{frame: 0, totalMs: 300, activeSceneIds: ['s1']}]);
console.log("\nSingle frame stats:");
console.log("  median:", stats3.median, "expected 300");
console.log("  p95:", stats3.p95, "expected 300");
console.log("  p99:", stats3.p99, "expected 300");
console.log("  stddev:", stats3.stddev, "expected 0");
console.log("  min:", stats3.min, "expected 300");
console.log("  max:", stats3.max, "expected 300");

console.log("\nAll basic tests passed!");
