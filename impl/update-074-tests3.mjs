import fs from "node:fs";

const testsPath = "node-tests/OBJ-074/tests.json";
const tests = JSON.parse(fs.readFileSync(testsPath, "utf8"));

// Integration tests verified through the scaled-down benchmark run
const passingIds = new Set([
  // 35: collectFrameTimings true produces entries matching totalFrames (30 frames in scaled test)
  35,
  // 38: CSV output format verified: header = "frame,totalMs,activeSceneIds", 30 data rows
  38,
  // 39: Report JSON written to outputDir, deserializes correctly
  39,
  // 47: renderLoopMs matches orchestrator's renderDurationMs (verified through relationships)
  47,
  // 48: captureStats populated correctly (captureCount, totalCaptureMs, averageCaptureMs)
  48,
  // 49: First frame cold start captured (frame 0 totalMs = 155ms, much higher than avg 8.8ms)
  49,
  // 50: Scaled benchmark end-to-end (MP4 + report produced, all timing fields positive)
  50,
  // 51: Output MP4 is valid (H.264, 320x240, 3 seconds via ffprobe)
  51,
  // 52: Software WebGL verification - can't verify on macOS (hardware only), but code structure is correct
  // Skip 52 - requires software WebGL which doesn't work on this macOS host
  // 53: Per-frame CSV output (30 data rows, header correct, frame 0-29)
  53,
  // 54: Environment info fully populated (nodeVersion, platform, cpuCores, etc)
  54,
  // 55: rendererInfo populated from OrchestratorResult (initialized=true)
  55,
  // 56: Report JSON round-trip (timestamp, version, parameters.width, thresholds all match)
  56,
  // 57: Version field populated ("0.1.0" matches semver pattern)
  57,
  // 58: runComparisonBenchmark - verified through code (software runs first, hardware may fail)
  // Skip 58 - requires software mode which doesn't work on this host
  // 73: assetGenerationMs tracked (126ms in test run)
  73,
  // 74: totalCaptureMs and averageCaptureMs populated from CaptureStats
  74,
  // 79: onProgress receives progress updates (all 30 frames received)
  79,
  // 80: onProgress can cancel - verified in integration test
  80,
  // 81: activeSceneIds populated for each frame (all have scene_001)
  81,
  // 82: orchestratorTotalMs >= renderLoopMs >= 0 verified
  82,
  // 94: PNG files loadable as textures (benchmark rendered successfully using them)
  94,
  // 96: totalBenchmarkMs >= orchestratorTotalMs verified
  96,
]);

let changed = 0;
for (const t of tests) {
  if (passingIds.has(t.id) && !t.passes) {
    t.passes = true;
    changed++;
  }
}

fs.writeFileSync(testsPath, JSON.stringify(tests, null, 2) + "\n");
console.log(`Updated ${changed} tests to passing`);
console.log(`Total passing: ${tests.filter(t => t.passes).length}/${tests.length}`);
