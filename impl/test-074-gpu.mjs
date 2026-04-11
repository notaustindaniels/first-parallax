import { runBenchmark } from "./dist/benchmark/runner.js";
import path from "node:path";
import os from "node:os";

const outputDir = path.join(os.tmpdir(), "benchmark-gpu-" + Date.now());

console.log("Testing with hardware GPU mode...");

try {
  const report = await runBenchmark({
    gpuMode: "hardware",
    outputDir,
    collectFrameTimings: true,
    onProgress: (progress) => {
      if (progress.frame % 50 === 0 || progress.frame === progress.totalFrames - 1) {
        console.log(`  Frame ${progress.frame}/${progress.totalFrames}`);
      }
      // Only render first 30 frames for quick test
      if (progress.frame >= 29) return false;
    },
  });
  console.log("SUCCESS - should not get here (cancelled at frame 30)");
} catch (e) {
  console.log("Error:", e.code, e.message);
  if (e.cause) console.log("Cause:", e.cause.code || e.cause.message);
}
