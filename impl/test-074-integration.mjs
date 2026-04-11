import { runBenchmark, BenchmarkError, generateBenchmarkAssets, generateReferenceManifest } from "./dist/benchmark/runner.js";
import { Orchestrator } from "./dist/engine/orchestrator.js";
import { createRegistry } from "./dist/manifest/schema.js";
import { resolveFFmpegPath } from "./dist/engine/ffmpeg-encoder.js";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";

const tmpDir = path.join(os.tmpdir(), "benchmark-integ-" + Date.now());

async function run() {
  console.log("=== Integration Test: Scaled-down Benchmark ===\n");

  // We need to run a real benchmark, but scaled down.
  // The runBenchmark function uses the reference manifest (1920x1080, 30fps, 60s).
  // For a scaled test, we'd need to run the orchestrator directly.
  // But let's first see if runBenchmark works at all.

  // Test: Invalid FFmpeg path -> RENDER_FAILED
  console.log("Test: Invalid FFmpeg path...");
  try {
    await runBenchmark({
      gpuMode: "software",
      outputDir: path.join(tmpDir, "invalid-ffmpeg"),
      ffmpegPath: "/nonexistent/ffmpeg",
      collectFrameTimings: false,
    });
    console.log("FAIL: should have thrown");
  } catch (e) {
    if (e instanceof BenchmarkError) {
      console.log("  code:", e.code, "(expected RENDER_FAILED)");
      console.log("  has cause:", !!e.cause);
      console.log("  PASS:", e.code === "RENDER_FAILED");
    } else {
      console.log("  Unexpected error:", e.message);
    }
  }

  // Test: Read-only output dir -> REPORT_WRITE_FAILED
  console.log("\nTest: Read-only output dir...");
  const readOnlyDir = path.join(tmpDir, "readonly");
  fs.mkdirSync(readOnlyDir, { recursive: true });
  fs.chmodSync(readOnlyDir, 0o444);
  try {
    await runBenchmark({
      gpuMode: "software",
      outputDir: path.join(readOnlyDir, "subdir"),
      collectFrameTimings: false,
    });
    console.log("FAIL: should have thrown");
  } catch (e) {
    if (e instanceof BenchmarkError) {
      console.log("  code:", e.code);
      console.log("  PASS:", e.code === "REPORT_WRITE_FAILED");
    } else {
      console.log("  Error type:", e.constructor.name, e.message);
    }
  }
  // Restore permissions for cleanup
  try { fs.chmodSync(readOnlyDir, 0o755); } catch {}

  // Test: Cancelled benchmark
  console.log("\nTest: Cancelled benchmark...");
  const cancelDir = path.join(tmpDir, "cancelled");
  try {
    await runBenchmark({
      gpuMode: "software",
      outputDir: cancelDir,
      collectFrameTimings: false,
      onProgress: (progress) => {
        if (progress.frame >= 3) return false;
      },
    });
    console.log("FAIL: should have thrown");
  } catch (e) {
    if (e instanceof BenchmarkError) {
      console.log("  code:", e.code, "(expected RENDER_FAILED)");
      const hasCancelledCause = e.cause && e.cause.code === "CANCELLED";
      console.log("  cause is CANCELLED:", hasCancelledCause);
      // Check no report was written
      const reportExists = fs.existsSync(path.join(cancelDir, "benchmark-report.json"));
      console.log("  no report written:", !reportExists);
      console.log("  PASS:", e.code === "RENDER_FAILED" && !reportExists);
    } else {
      console.log("  Error:", e.constructor.name, e.message);
    }
  }

  // Cleanup
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}

  console.log("\nIntegration tests complete!");
}

run().catch(e => { console.error("FATAL:", e); process.exit(1); });
