/**
 * Test fixture generation utilities for OBJ-077 E2E integration tests.
 * Provides helpers for generating solid-color PNG images and sine-tone WAV files.
 */
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Generate a solid-color PNG test image using ffmpeg.
 */
export function generateTestImage(
  width: number,
  height: number,
  color: string,
  outputPath: string,
): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  execSync(
    `ffmpeg -f lavfi -i "color=c=${color}:s=${width}x${height}:d=0.04" -frames:v 1 -y "${outputPath}" 2>/dev/null`,
  );
}

/**
 * Generate a sine tone WAV audio file using ffmpeg.
 */
export function generateTestAudio(
  durationSeconds: number,
  outputPath: string,
): void {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  execSync(
    `ffmpeg -f lavfi -i "sine=frequency=440:duration=${durationSeconds}" -ar 44100 -ac 1 -y "${outputPath}" 2>/dev/null`,
  );
}

/**
 * Run ffprobe on a file and return parsed JSON output.
 */
export function probeOutput(filePath: string): {
  format: Record<string, any>;
  streams: Array<Record<string, any>>;
} {
  const raw = execSync(
    `ffprobe -v quiet -print_format json -show_format -show_streams "${filePath}"`,
    { encoding: 'utf-8' },
  );
  return JSON.parse(raw);
}
