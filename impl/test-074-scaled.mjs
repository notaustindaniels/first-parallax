import { runBenchmark } from "./dist/benchmark/runner.js";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";

const outputDir = path.join(os.tmpdir(), "benchmark-scaled-" + Date.now());

console.log("Running scaled-down benchmark (320x240, 10fps, 3s = 30 frames, 1 scene)...");
console.log("Output dir:", outputDir);

try {
  const report = await runBenchmark({
    gpuMode: "hardware",  // Use hardware since software doesn't work on macOS
    outputDir,
    collectFrameTimings: true,
    parametersOverride: {
      width: 320,
      height: 240,
      fps: 10,
      durationSeconds: 3,
      sceneCount: 1,
    },
    onProgress: (progress) => {
      console.log(`  Frame ${progress.frame}/${progress.totalFrames} (${(progress.ratio * 100).toFixed(0)}%)`);
    },
  });

  console.log("\n=== Benchmark Complete ===");
  console.log("Version:", report.version);
  console.log("Parameters:", report.parameters);
  console.log("GPU Mode:", report.gpuMode);
  console.log("isSoftwareRenderer:", report.isSoftwareRenderer);
  console.log("RendererInfo:", report.rendererInfo);

  console.log("\n--- Timing ---");
  console.log("totalBenchmarkMs:", report.timing.totalBenchmarkMs);
  console.log("orchestratorTotalMs:", report.timing.orchestratorTotalMs);
  console.log("renderLoopMs:", report.timing.renderLoopMs);
  console.log("averageFrameMs:", report.timing.averageFrameMs);
  console.log("medianFrameMs:", report.timing.medianFrameMs);
  console.log("p95FrameMs:", report.timing.p95FrameMs);
  console.log("p99FrameMs:", report.timing.p99FrameMs);
  console.log("maxFrameMs:", report.timing.maxFrameMs);
  console.log("minFrameMs:", report.timing.minFrameMs);
  console.log("stddevFrameMs:", report.timing.stddevFrameMs);
  console.log("throughputFps:", report.timing.throughputFps);
  console.log("assetGenerationMs:", report.timing.assetGenerationMs);
  console.log("totalCaptureMs:", report.timing.totalCaptureMs);
  console.log("averageCaptureMs:", report.timing.averageCaptureMs);

  console.log("\n--- Compliance ---");
  console.log("C-08:", report.compliance.c08);
  console.log("TC-02:", report.compliance.tc02);

  console.log("\n--- Environment ---");
  console.log("nodeVersion:", report.environment.nodeVersion);
  console.log("platform:", report.environment.platform);
  console.log("cpuCores:", report.environment.cpuCores);
  console.log("totalMemoryMb:", report.environment.totalMemoryMb);
  console.log("ffmpegVersion:", report.environment.ffmpegVersion);
  console.log("chromiumVersion:", report.environment.chromiumVersion);

  console.log("\n--- Frame Timings ---");
  console.log("Count:", report.frameTimings?.length);
  if (report.frameTimings) {
    console.log("First:", report.frameTimings[0]);
    console.log("Last:", report.frameTimings[report.frameTimings.length - 1]);
  }

  console.log("\n--- Files ---");
  console.log("MP4 exists:", fs.existsSync(report.outputVideoPath));
  console.log("MP4 path:", report.outputVideoPath);
  const reportJsonPath = path.join(outputDir, "benchmark-report.json");
  console.log("Report JSON exists:", fs.existsSync(reportJsonPath));
  console.log("CSV path:", report.frameTimingsCsvPath);
  if (report.frameTimingsCsvPath) {
    console.log("CSV exists:", fs.existsSync(report.frameTimingsCsvPath));
    const csvContent = fs.readFileSync(report.frameTimingsCsvPath, "utf8");
    const csvLines = csvContent.trim().split("\n");
    console.log("CSV header:", csvLines[0]);
    console.log("CSV data rows:", csvLines.length - 1);
    console.log("First data row:", csvLines[1]);
    console.log("Last data row:", csvLines[csvLines.length - 1]);
  }

  // Verify MP4 with ffprobe
  try {
    const ffprobeOutput = execSync(
      `npx ffprobe -v quiet -print_format json -show_streams -show_format "${report.outputVideoPath}"`,
      { encoding: "utf8", timeout: 10000 }
    );
    const probe = JSON.parse(ffprobeOutput);
    console.log("\n--- FFprobe ---");
    for (const stream of probe.streams || []) {
      console.log(`Stream: ${stream.codec_type}, codec=${stream.codec_name}, ${stream.width}x${stream.height}, duration=${stream.duration}`);
    }
    console.log("Format duration:", probe.format?.duration);
  } catch (e) {
    console.log("FFprobe failed:", e.message);
  }

  // Report JSON round-trip
  const reportJson = JSON.parse(fs.readFileSync(reportJsonPath, "utf8"));
  console.log("\n--- JSON Round-trip ---");
  console.log("timestamp match:", reportJson.timestamp === report.timestamp);
  console.log("version match:", reportJson.version === report.version);
  console.log("parameters.width match:", reportJson.parameters.width === report.parameters.width);
  console.log("c08.thresholdMs:", reportJson.compliance.c08.thresholdMs);
  console.log("tc02.thresholdMs:", reportJson.compliance.tc02.thresholdMs);

  // Verify relationships
  console.log("\n--- Relationships ---");
  console.log("orchestratorTotalMs >= renderLoopMs:", report.timing.orchestratorTotalMs >= report.timing.renderLoopMs);
  console.log("totalBenchmarkMs >= orchestratorTotalMs:", report.timing.totalBenchmarkMs >= report.timing.orchestratorTotalMs);
  console.log("c08.measuredMs === orchestratorTotalMs:", report.compliance.c08.measuredMs === report.timing.orchestratorTotalMs);
  console.log("tc02.measuredMs === averageFrameMs:", report.compliance.tc02.measuredMs === report.timing.averageFrameMs);

  console.log("\nSCALED BENCHMARK PASSED!");

} catch (e) {
  console.error("BENCHMARK FAILED:", e.code, e.message);
  if (e.cause) console.error("Cause:", e.cause.code || "?", e.cause.message);
  process.exit(1);
}
