#!/usr/bin/env node
/**
 * SC-05 End-to-End Test: HTTP Server Integration
 *
 * Tests 84-86: POST topic -> poll status -> download MP4
 *
 * This script starts the depthkit HTTP server with a custom executor
 * that renders a ~30s video with audio, then runs the full SC-05 flow.
 */

import { createServer } from '../../dist/server/server.js';
import { render } from '../../dist/api.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { execSync } from 'node:child_process';

const IMPL_DIR = path.resolve(import.meta.dirname, '..', '..');
const FIXTURE_DIR = path.join(os.tmpdir(), 'depthkit-sc05-fixtures');
const OUTPUT_DIR = path.join(os.tmpdir(), 'depthkit-sc05-output');

// Ensure directories exist
fs.mkdirSync(FIXTURE_DIR, { recursive: true });
fs.mkdirSync(path.join(FIXTURE_DIR, 'images'), { recursive: true });
fs.mkdirSync(path.join(FIXTURE_DIR, 'audio'), { recursive: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

/**
 * Generate test fixtures: images and audio for a ~30s video.
 */
function generateFixtures() {
  const imgDir = path.join(FIXTURE_DIR, 'images');
  const audioDir = path.join(FIXTURE_DIR, 'audio');

  // Generate 320x240 solid-color images for 3 scenes
  const colors = [
    ['bg1.png', '#336699'],
    ['floor1.png', '#663399'],
    ['subject1.png', '#993366'],
    ['bg2.png', '#669933'],
    ['floor2.png', '#339966'],
    ['subject2.png', '#996633'],
    ['bg3.png', '#993333'],
    ['floor3.png', '#339933'],
    ['subject3.png', '#333399'],
  ];

  for (const [name, color] of colors) {
    const imgPath = path.join(imgDir, name);
    if (!fs.existsSync(imgPath)) {
      execSync(
        `ffmpeg -f lavfi -i "color=c=${color.replace('#', '0x')}:s=320x240:d=0.04" -frames:v 1 -y "${imgPath}"`,
        { stdio: 'pipe' }
      );
    }
  }

  // Generate 30-second audio file
  const audioPath = path.join(audioDir, 'test-30s.wav');
  if (!fs.existsSync(audioPath)) {
    execSync(
      `ffmpeg -f lavfi -i "sine=frequency=440:duration=30" -ar 44100 -ac 1 -y "${audioPath}"`,
      { stdio: 'pipe' }
    );
  }

  return { imgDir, audioPath };
}

/**
 * Create a ~30s manifest with audio at low resolution for fast rendering.
 */
function createManifest() {
  return {
    version: '3.0',
    composition: {
      width: 320,
      height: 240,
      fps: 10,
      audio: {
        src: './audio/test-30s.wav',
        volume: 1.0,
      },
    },
    scenes: [
      {
        id: 'sc05_001',
        duration: 10.0,
        start_time: 0.0,
        geometry: 'stage',
        camera: 'static',
        transition_in: { type: 'dip_to_black', duration: 0.5 },
        transition_out: { type: 'crossfade', duration: 1.0 },
        planes: {
          backdrop: { src: './images/bg1.png' },
          floor: { src: './images/floor1.png' },
          subject: { src: './images/subject1.png' },
        },
      },
      {
        id: 'sc05_002',
        duration: 10.0,
        start_time: 9.0,
        geometry: 'stage',
        camera: 'gentle_float',
        transition_in: { type: 'crossfade', duration: 1.0 },
        transition_out: { type: 'crossfade', duration: 1.0 },
        planes: {
          backdrop: { src: './images/bg2.png' },
          floor: { src: './images/floor2.png' },
          subject: { src: './images/subject2.png' },
        },
      },
      {
        id: 'sc05_003',
        duration: 12.0,
        start_time: 18.0,
        geometry: 'stage',
        camera: 'static',
        transition_in: { type: 'crossfade', duration: 1.0 },
        transition_out: { type: 'dip_to_black', duration: 0.5 },
        planes: {
          backdrop: { src: './images/bg3.png' },
          floor: { src: './images/floor3.png' },
          subject: { src: './images/subject3.png' },
        },
      },
    ],
  };
}

/**
 * Custom executor that renders a ~30s video with audio for the SC-05 test.
 */
async function testExecutor(job, outputPath, onProgress) {
  console.log(`[executor] Processing job ${job.id}: topic="${job.topic}", duration=${job.duration}`);

  const manifest = createManifest();

  await render({
    manifest,
    outputPath,
    assetsDir: FIXTURE_DIR,
    gpu: 'hardware',
    hooks: {
      onFrameRendered: (event) => {
        onProgress({
          frame: event.frame,
          totalFrames: event.totalFrames,
          percent: event.percent,
        });
      },
    },
  });

  console.log(`[executor] Job ${job.id} complete: ${outputPath}`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  let server;
  let exitCode = 0;

  try {
    // Generate fixtures
    console.log('[test] Generating test fixtures...');
    generateFixtures();
    console.log('[test] Fixtures ready');

    // Start server on random port
    server = createServer({
      port: 0,
      host: '127.0.0.1',
      outputDir: OUTPUT_DIR,
      maxConcurrent: 1,
      executor: testExecutor,
    });

    const { port, host } = await server.listen();
    const baseUrl = `http://${host}:${port}`;
    console.log(`[test] Server listening on ${baseUrl}`);

    // === TEST 84: POST topic and receive job ID ===
    console.log('\n=== TEST 84: POST topic and receive job ID ===');

    const createRes = await fetch(`${baseUrl}/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'Deep sea creatures',
        duration: 30,
        style: 'cinematic documentary',
      }),
    });

    console.log(`[test] POST /jobs status: ${createRes.status}`);

    if (createRes.status !== 200 && createRes.status !== 202) {
      console.error(`FAIL 84: Expected HTTP 200 or 202, got ${createRes.status}`);
      exitCode = 1;
    } else {
      console.log('PASS 84-step3: HTTP status is 200 or 202');
    }

    const createBody = await createRes.json();
    console.log('[test] Response body:', JSON.stringify(createBody));

    const jobId = createBody.job_id;
    if (!jobId || typeof jobId !== 'string' || jobId.length === 0) {
      console.error('FAIL 84: Response does not contain a non-empty job_id field');
      exitCode = 1;
    } else {
      console.log(`PASS 84-step4: Got job_id = "${jobId}"`);
    }

    // === TEST 85: Poll for completion ===
    console.log('\n=== TEST 85: Poll for job completion ===');

    const MAX_POLLS = 120;
    const POLL_INTERVAL = 3000; // 3s poll interval for test speed
    let completed = false;
    let downloadUrl = null;

    for (let i = 1; i <= MAX_POLLS; i++) {
      await sleep(POLL_INTERVAL);

      const statusRes = await fetch(`${baseUrl}/jobs/${jobId}`);
      const statusBody = await statusRes.json();
      const status = statusBody.status;

      if (i <= 5 || i % 10 === 0 || status === 'completed' || status === 'failed') {
        console.log(`[test] Poll ${i}: status="${status}"`);
      }

      if (status === 'completed') {
        completed = true;
        downloadUrl = statusBody.download_url;
        console.log(`PASS 85-step4: Job completed after ${i} polls`);
        break;
      } else if (status === 'failed') {
        console.error(`FAIL 85: Job failed: ${statusBody.error}`);
        exitCode = 1;
        break;
      }
    }

    if (!completed && exitCode === 0) {
      console.error('FAIL 85: Job did not complete within timeout');
      exitCode = 1;
    }

    if (completed && (!downloadUrl || typeof downloadUrl !== 'string')) {
      console.error('FAIL 85: Response does not contain a download_url field');
      exitCode = 1;
    } else if (completed) {
      console.log(`PASS 85-step5: Got download_url = "${downloadUrl}"`);
    }

    // === TEST 86: Download and validate MP4 ===
    if (completed && downloadUrl) {
      console.log('\n=== TEST 86: Download and validate MP4 ===');

      const downloadRes = await fetch(`${baseUrl}${downloadUrl}`);

      if (downloadRes.status !== 200) {
        console.error(`FAIL 86: Download returned status ${downloadRes.status}`);
        exitCode = 1;
      } else {
        const buffer = Buffer.from(await downloadRes.arrayBuffer());
        const downloadPath = path.join(OUTPUT_DIR, 'sc05-download.mp4');
        fs.writeFileSync(downloadPath, buffer);

        console.log(`[test] Downloaded ${buffer.length} bytes to ${downloadPath}`);

        if (buffer.length === 0) {
          console.error('FAIL 86-step3: Downloaded file is 0 bytes');
          exitCode = 1;
        } else {
          console.log(`PASS 86-step3: Downloaded file is ${buffer.length} bytes`);
        }

        // Validate with ffprobe
        try {
          const probeOutput = execSync(
            `ffprobe -v quiet -print_format json -show_format -show_streams "${downloadPath}"`,
            { encoding: 'utf-8' }
          );
          const probe = JSON.parse(probeOutput);

          // Check video stream
          const videoStream = probe.streams?.find(s => s.codec_type === 'video');
          if (!videoStream) {
            console.error('FAIL 86-step5: No video stream found');
            exitCode = 1;
          } else {
            console.log(`PASS 86-step5a: Video stream: ${videoStream.codec_name} ${videoStream.width}x${videoStream.height}`);

            if (videoStream.codec_name !== 'h264') {
              console.error(`FAIL 86-step5b: Expected h264 codec, got ${videoStream.codec_name}`);
              exitCode = 1;
            } else {
              console.log('PASS 86-step5b: Codec is h264');
            }
          }

          // Check duration within [25.0, 35.0]
          const duration = parseFloat(probe.format?.duration || '0');
          console.log(`[test] Duration: ${duration}s`);

          if (duration >= 25.0 && duration <= 35.0) {
            console.log(`PASS 86-step5c: Duration ${duration}s is within [25.0, 35.0]`);
          } else {
            console.error(`FAIL 86-step5c: Duration ${duration}s is NOT within [25.0, 35.0]`);
            exitCode = 1;
          }

          // Check audio stream
          const audioStream = probe.streams?.find(s => s.codec_type === 'audio');
          if (!audioStream) {
            console.error('FAIL 86-step5d: No audio stream found');
            exitCode = 1;
          } else {
            console.log(`PASS 86-step5d: Audio stream present: ${audioStream.codec_name}`);
          }

        } catch (err) {
          console.error('FAIL 86: ffprobe failed:', err.message);
          exitCode = 1;
        }
      }
    }

    console.log('\n=== SUMMARY ===');
    if (exitCode === 0) {
      console.log('ALL SC-05 TESTS PASSED');
    } else {
      console.log('SOME SC-05 TESTS FAILED');
    }

  } catch (err) {
    console.error('FATAL ERROR:', err);
    exitCode = 1;
  } finally {
    if (server) {
      console.log('[test] Shutting down server...');
      await server.close();
    }
    // Clean up
    try {
      fs.rmSync(FIXTURE_DIR, { recursive: true, force: true });
    } catch { /* ignore */ }
    try {
      fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    } catch { /* ignore */ }
  }

  process.exit(exitCode);
}

main();
