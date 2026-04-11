import ffprobeStatic from "ffprobe-static";
import { execSync } from "node:child_process";

const mp4Path = process.argv[2];
if (!mp4Path) {
  console.log("Usage: node test-074-ffprobe.mjs <path-to-mp4>");
  process.exit(1);
}

const cmd = `"${ffprobeStatic.path}" -v quiet -print_format json -show_streams -show_format "${mp4Path}"`;
const output = execSync(cmd, { encoding: "utf8", timeout: 10000 });
const probe = JSON.parse(output);

for (const stream of probe.streams || []) {
  console.log(`Stream: ${stream.codec_type}, codec=${stream.codec_name}, ${stream.width}x${stream.height}, duration=${stream.duration}`);
}
console.log("Format duration:", probe.format?.duration);
