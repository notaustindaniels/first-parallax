import { runBenchmark, getReferenceBenchmarkParameters } from "./dist/benchmark/runner.js";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const outputDir = path.join(os.tmpdir(), "benchmark-fullrun-" + Date.now());

console.log("Starting benchmark...");
console.log("Output dir:", outputDir);
console.log("Parameters:", getReferenceBenchmarkParameters());

const startTime = Date.now();
let lastLog = 0;

try {
  const report = await runBenchmark({
    gpuMode: "software",
    outputDir,
    collectFrameTimings: true,
    onProgress: (progress) => {
      const now = Date.now();
      if (now - lastLog > 5000 || progress.frame === 0 || progress.frame === progress.totalFrames - 1) {
        lastLog = now;
        const elapsed = ((now - startTime) / 1000).toFixed(1);
        console.log(`  Frame ${progress.frame}/${progress.totalFrames} (${(progress.ratio * 100).toFixed(1)}%) - ${elapsed}s elapsed, est remaining: ${(progress.estimatedRemainingMs/1000).toFixed(0)}s`);
      }
    },
  });

  console.log("\n=== Benchmark Complete ===");
  console.log("Version:", report.version);
  console.log("GPU Mode:", report.gpuMode);
  console.log("Is Software:", report.isSoftwareRenderer);
  console.log("Total frames:", report.parameters.totalFrames);
  console.log("Orchestrator total:", report.timing.orchestratorTotalMs, "ms");
  console.log("Render loop:", report.timing.renderLoopMs, "ms");
  console.log("Avg frame:", report.timing.averageFrameMs, "ms");
  console.log("Median frame:", report.timing.medianFrameMs, "ms");
  console.log("P95:", report.timing.p95FrameMs, "ms");
  console.log("P99:", report.timing.p99FrameMs, "ms");
  console.log("Throughput:", report.timing.throughputFps, "fps");
  console.log("C-08:", report.compliance.c08.passed ? "PASS" : "FAIL", `(${report.compliance.c08.measuredMs}ms / ${report.compliance.c08.thresholdMs}ms)`);
  console.log("TC-02:", report.compliance.tc02.passed ? "PASS" : "FAIL", `(${report.compliance.tc02.measuredMs}ms / ${report.compliance.tc02.thresholdMs}ms)`);
  console.log("Output video:", report.outputVideoPath);
  console.log("CSV path:", report.frameTimingsCsvPath);
  console.log("Frame timings count:", report.frameTimings?.length);

  // Verify output files
  console.log("\n=== File Verification ===");
  console.log("MP4 exists:", fs.existsSync(report.outputVideoPath));
  console.log("Report JSON exists:", fs.existsSync(path.join(outputDir, "benchmark-report.json")));
  if (report.frameTimingsCsvPath) {
    console.log("CSV exists:", fs.existsSync(report.frameTimingsCsvPath));
  }

  // Check rendererInfo
  console.log("\n=== Renderer Info ===");
  console.log("initialized:", report.rendererInfo.initialized);
  console.log("webglVersion:", report.rendererInfo.webglVersion);
  console.log("gpuRenderer:", report.rendererInfo.gpuRenderer);

  // Check environment info
  console.log("\n=== Environment ===");
  console.log("node:", report.environment.nodeVersion);
  console.log("platform:", report.environment.platform);
  console.log("cpuCores:", report.environment.cpuCores);
  console.log("totalMemory:", report.environment.totalMemoryMb, "MB");
  console.log("ffmpeg:", report.environment.ffmpegVersion);
  console.log("chromium:", report.environment.chromiumVersion);

} catch (e) {
  console.error("BENCHMARK FAILED:", e.code, e.message);
  if (e.cause) console.error("Cause:", e.cause.code, e.cause.message);
}
