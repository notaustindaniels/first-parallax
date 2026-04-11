/**
 * OBJ-219: Additional render-dependent frame analysis tests.
 * Tests 71 (no edge reveals during orbit), 72 (floor visible),
 * 73 (floor changes between regions), 82 (no visual pops), 83 (pool objects visible).
 *
 * Runs a full 45-second oner render, then extracts and analyzes frames.
 */
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';
import sharp from 'sharp';

const FIXTURE_DIR = 'test/fixtures/oner-219';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    console.error(`  FAIL: ${message}`);
    failed++;
    return false;
  }
  console.log(`  PASS: ${message}`);
  passed++;
  return true;
}

const manifest = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, 'manifest.json'), 'utf-8'));
const { initRegistries } = await import('./dist/registry.js');
const { Orchestrator } = await import('./dist/engine/orchestrator.js');
const registries = initRegistries();

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'depthkit-219-extra-'));
const outputPath = path.join(tmpDir, 'oner_extra.mp4');

// Render
console.log('Rendering full 45s oner...');
const orch = new Orchestrator({
  manifest,
  registry: registries.manifestRegistry,
  geometryRegistry: registries.geometryRegistry,
  cameraRegistry: registries.cameraRegistry,
  outputPath,
  assetsDir: process.cwd(),
  gpu: true,
  skipValidation: true,
  encodingPreset: 'ultrafast',
  crf: 28,
});
const renderResult = await orch.render();
console.log(`Rendered ${renderResult.totalFrames} frames in ${(renderResult.renderDurationMs/1000).toFixed(1)}s`);

const videoPath = renderResult.outputPath;
const framesDir = path.join(tmpDir, 'frames');
fs.mkdirSync(framesDir, { recursive: true });

async function extractFrame(timeSec, outName) {
  const outPath = path.join(framesDir, outName);
  execSync(`ffmpeg -y -ss ${timeSec} -i "${videoPath}" -frames:v 1 -f image2 "${outPath}" 2>/dev/null`);
  return outPath;
}

async function getFrameStats(framePath) {
  const { data, info } = await sharp(framePath).raw().toBuffer({ resolveWithObject: true });
  let rSum = 0, gSum = 0, bSum = 0;
  const pixels = info.width * info.height;
  for (let i = 0; i < data.length; i += info.channels) {
    rSum += data[i];
    gSum += data[i+1];
    bSum += data[i+2];
  }
  return {
    width: info.width,
    height: info.height,
    channels: info.channels,
    data,
    avgR: rSum / pixels,
    avgG: gSum / pixels,
    avgB: bSum / pixels,
    luminance: (0.299 * rSum + 0.587 * gSum + 0.114 * bSum) / pixels,
  };
}

async function getRegionStats(framePath, yStart, yEnd) {
  const { data, info } = await sharp(framePath).raw().toBuffer({ resolveWithObject: true });
  const rowStart = Math.floor(info.height * yStart);
  const rowEnd = Math.floor(info.height * yEnd);
  let rSum = 0, gSum = 0, bSum = 0, count = 0;
  for (let y = rowStart; y < rowEnd; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * info.channels;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      count++;
    }
  }
  return {
    avgR: rSum / count,
    avgG: gSum / count,
    avgB: bSum / count,
    luminance: (0.299 * rSum + 0.587 * gSum + 0.114 * bSum) / count,
  };
}

// ============================================================
// TEST 71: No edge reveals during orbit segment
// ============================================================
console.log('\n=== TEST 71: No edge reveals during orbit ===');
{
  // The orbit segment runs approximately t=0.20-0.55 (9s-24.75s)
  // Extract frames during the orbit and check for large black/white edge regions
  const orbitFrames = [];
  for (let sec = 10; sec <= 22; sec += 2) {
    const fp = await extractFrame(sec, `orbit_${sec}.png`);
    orbitFrames.push({ sec, path: fp });
  }

  let allFramesHaveContent = true;
  for (const { sec, path: fp } of orbitFrames) {
    const stats = await getFrameStats(fp);

    // Check that the frame is not dominated by black or white (edge reveal)
    const isBlackish = stats.luminance < 5;
    const isWhitish = stats.luminance > 250;
    if (isBlackish || isWhitish) {
      allFramesHaveContent = false;
    }

    // Check edges: sample left/right 10% columns
    const edgeStats = await getRegionStats(fp, 0, 1);
    // Left edge
    const { data, width, height, channels } = await sharp(fp).raw().toBuffer({ resolveWithObject: true }).then(r => ({
      data: r.data, width: r.info.width, height: r.info.height, channels: r.info.channels
    }));

    // Check 10% left edge columns
    const edgeWidth = Math.floor(width * 0.1);
    let edgeBlackPixels = 0;
    let edgeTotal = edgeWidth * height;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < edgeWidth; x++) {
        const idx = (y * width + x) * channels;
        if (data[idx] < 5 && data[idx+1] < 5 && data[idx+2] < 5) {
          edgeBlackPixels++;
        }
      }
    }
    const leftBlackRatio = edgeBlackPixels / edgeTotal;

    // Check 10% right edge
    edgeBlackPixels = 0;
    for (let y = 0; y < height; y++) {
      for (let x = width - edgeWidth; x < width; x++) {
        const idx = (y * width + x) * channels;
        if (data[idx] < 5 && data[idx+1] < 5 && data[idx+2] < 5) {
          edgeBlackPixels++;
        }
      }
    }
    const rightBlackRatio = edgeBlackPixels / edgeTotal;

    assert(leftBlackRatio < 0.5, `sec ${sec}: left edge not black (${(leftBlackRatio*100).toFixed(0)}% < 50%)`);
    assert(rightBlackRatio < 0.5, `sec ${sec}: right edge not black (${(rightBlackRatio*100).toFixed(0)}% < 50%)`);
  }
  assert(allFramesHaveContent, 'all orbit frames have visual content (not all-black/white)');
}

// ============================================================
// TEST 72: Floor visible in early frames
// ============================================================
console.log('\n=== TEST 72: Floor visible ===');
{
  const fp = await extractFrame(2, 'floor_2s.png');

  // Compare upper third and lower third
  const upperStats = await getRegionStats(fp, 0, 0.33);
  const lowerStats = await getRegionStats(fp, 0.67, 1.0);

  // Floor should make the lower region visually different from upper
  const colorDist = Math.sqrt(
    (upperStats.avgR - lowerStats.avgR)**2 +
    (upperStats.avgG - lowerStats.avgG)**2 +
    (upperStats.avgB - lowerStats.avgB)**2
  );

  // The lower region (floor) should differ from upper (panorama + sky/fog)
  // With fog affecting the panorama, we expect at least some color difference
  assert(colorDist > 3, `upper vs lower region color dist = ${colorDist.toFixed(1)} > 3 (floor is visible)`);
  assert(lowerStats.luminance > 1, `floor region is not pure black (lum=${lowerStats.luminance.toFixed(1)})`);
}

// ============================================================
// TEST 73: Floor changes between forest and cave
// ============================================================
console.log('\n=== TEST 73: Floor changes between regions ===');
{
  const fpForest = await extractFrame(5, 'floor_5s.png');
  const fpCave = await extractFrame(38, 'floor_38s.png');

  const forestLower = await getRegionStats(fpForest, 0.67, 1.0);
  const caveLower = await getRegionStats(fpCave, 0.67, 1.0);

  const colorDist = Math.sqrt(
    (forestLower.avgR - caveLower.avgR)**2 +
    (forestLower.avgG - caveLower.avgG)**2 +
    (forestLower.avgB - caveLower.avgB)**2
  );

  // Forest floor and cave floor should look different (different fog at minimum)
  assert(colorDist > 5, `forest vs cave floor color dist = ${colorDist.toFixed(1)} > 5`);
  assert(caveLower.luminance < forestLower.luminance + 5,
    `cave floor darker than or ≈ forest floor (cave=${caveLower.luminance.toFixed(1)}, forest=${forestLower.luminance.toFixed(1)})`);
}

// ============================================================
// TEST 82: No visual pops (per-second frame analysis)
// ============================================================
console.log('\n=== TEST 82: No visual pops ===');
{
  // Extract one frame every 2 seconds
  const frameStats = [];
  for (let sec = 0; sec < 45; sec += 2) {
    const fp = await extractFrame(sec, `pop_${sec}.png`);
    frameStats.push({ sec, stats: await getFrameStats(fp) });
  }

  let maxDiff = 0;
  const diffs = [];
  for (let i = 1; i < frameStats.length; i++) {
    const a = frameStats[i-1].stats;
    const b = frameStats[i].stats;
    const diff = Math.sqrt(
      (a.avgR - b.avgR)**2 + (a.avgG - b.avgG)**2 + (a.avgB - b.avgB)**2
    );
    diffs.push(diff);
    maxDiff = Math.max(maxDiff, diff);
  }

  // No visual pops: max per-2s diff should be < 100 (doubled from 50/s threshold for 2s intervals)
  assert(maxDiff < 100, `max 2-second diff = ${maxDiff.toFixed(1)} < 100 (no pops)`);

  // Standard deviation of diffs should be moderate (consistent gradual change)
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance = diffs.reduce((sum, d) => sum + (d - mean)**2, 0) / diffs.length;
  const stddev = Math.sqrt(variance);
  assert(stddev < 30, `diff standard deviation = ${stddev.toFixed(1)} < 30 (consistent change)`);
}

// ============================================================
// TEST 83: Pool objects visible (foreground content)
// ============================================================
console.log('\n=== TEST 83: Pool objects / foreground content ===');
{
  // Extract frames from the forest region where pool objects should be visible
  // With procedural test assets (solid colors), pool objects are simple colored rectangles
  // The presence of pool objects means more visual variety in the frame

  // Extract multiple frames from forest region (t=2-8s)
  const forestFrameStats = [];
  for (let sec = 2; sec <= 8; sec += 2) {
    const fp = await extractFrame(sec, `pool_${sec}.png`);
    forestFrameStats.push(await getFrameStats(fp));
  }

  // The frames should have actual content (non-zero, non-uniform)
  let hasContent = true;
  for (const stats of forestFrameStats) {
    if (stats.luminance < 1 || stats.luminance > 254) {
      hasContent = false;
    }
  }
  assert(hasContent, 'forest frames have visual content (not blank)');

  // Check that frames vary slightly (camera movement + fog changes create variation)
  const firstStats = forestFrameStats[0];
  const lastStats = forestFrameStats[forestFrameStats.length - 1];
  const variation = Math.sqrt(
    (firstStats.avgR - lastStats.avgR)**2 +
    (firstStats.avgG - lastStats.avgG)**2 +
    (firstStats.avgB - lastStats.avgB)**2
  );
  assert(variation > 0.5, `forest frame variation over time = ${variation.toFixed(1)} > 0.5 (not static)`);
}

// ============================================================
// SUMMARY
// ============================================================
console.log(`\n${'='.repeat(50)}`);
console.log(`RESULTS: ${passed} passed, ${failed} failed`);

// Cleanup
try { fs.rmSync(tmpDir, { recursive: true }); } catch {}

if (failed > 0) process.exit(1);
