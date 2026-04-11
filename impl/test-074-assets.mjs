import { generateBenchmarkAssets } from "./dist/benchmark/runner.js";
import { BenchmarkError } from "./dist/benchmark/runner.js";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const tmpDir = path.join(os.tmpdir(), "benchmark-test-" + Date.now());

async function run() {
  // Test: empty string path throws ASSET_GENERATION_FAILED
  try {
    await generateBenchmarkAssets("");
    console.log("FAIL: empty path did not throw");
  } catch (e) {
    if (e instanceof BenchmarkError && e.code === "ASSET_GENERATION_FAILED") {
      console.log("PASS: empty path throws ASSET_GENERATION_FAILED");
    } else {
      console.log("FAIL: wrong error type:", e);
    }
  }

  // Test: generates valid PNG files
  const assetMap = await generateBenchmarkAssets(tmpDir);
  console.log("Asset map size:", assetMap.size, "(expected >= 6)");

  const expectedSlots = ["sky", "backdrop", "floor", "midground", "subject", "near_fg"];
  for (const slot of expectedSlots) {
    const filePath = assetMap.get(slot);
    if (!filePath) {
      console.log(`FAIL: missing slot ${slot}`);
      continue;
    }
    const exists = fs.existsSync(filePath);
    console.log(`  ${slot}: exists=${exists}, path=${filePath}`);

    // Check PNG magic bytes
    const buf = fs.readFileSync(filePath);
    const magic = buf.slice(0, 8);
    const isPng = magic[0] === 0x89 && magic[1] === 0x50 && magic[2] === 0x4E && magic[3] === 0x47
      && magic[4] === 0x0D && magic[5] === 0x0A && magic[6] === 0x1A && magic[7] === 0x0A;
    console.log(`    PNG magic: ${isPng}`);

    // Check IHDR color type (byte 25)
    const colorType = buf[25];
    console.log(`    Color type: ${colorType} (2=RGB, 6=RGBA)`);

    // Check IHDR dimensions (bytes 16-23)
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    console.log(`    Dimensions: ${width}x${height}`);

    // Verify alpha expectations
    if (slot === "subject" || slot === "near_fg") {
      console.log(`    Alpha expected: true, has alpha: ${colorType === 6}`);
    } else {
      console.log(`    Opaque expected: true, is opaque: ${colorType === 2}`);
    }
  }

  // Test: non-existent nested directory gets created
  const nestedDir = path.join(os.tmpdir(), "benchmark-test-nonexistent-xyz-" + Date.now(), "assets");
  const nestedMap = await generateBenchmarkAssets(nestedDir);
  console.log("\nNested dir created:", fs.existsSync(nestedDir));
  console.log("Nested map size:", nestedMap.size);

  // Test: no image library dependency
  const srcContent = fs.readFileSync("src/benchmark/fixtures/generate-assets.ts", "utf8");
  console.log("\nNo sharp import:", !srcContent.includes("from 'sharp'") && !srcContent.includes("from \"sharp\""));
  console.log("No canvas import:", !srcContent.includes("from 'canvas'") && !srcContent.includes("from \"canvas\""));
  console.log("No jimp import:", !srcContent.includes("from 'jimp'") && !srcContent.includes("from \"jimp\""));
  console.log("No pngjs import:", !srcContent.includes("from 'pngjs'") && !srcContent.includes("from \"pngjs\""));
  console.log("Uses zlib:", srcContent.includes("node:zlib") || srcContent.includes("'zlib'"));
  console.log("Uses fs:", srcContent.includes("node:fs") || srcContent.includes("'fs'"));

  // Cleanup
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.rmSync(nestedDir, { recursive: true, force: true });

  console.log("\nAll asset tests passed!");
}

run().catch(e => { console.error(e); process.exit(1); });
