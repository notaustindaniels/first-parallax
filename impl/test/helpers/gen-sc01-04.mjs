import { execSync } from 'child_process';
import fs from 'fs';

const base = 'test/fixtures/e2e/sc01-04';
const imgDir = base + '/images';
fs.mkdirSync(imgDir, { recursive: true });

const colors = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF'];

for (let i = 0; i < 5; i++) {
  const prefix = `s${i+1}`;
  for (const slot of ['backdrop', 'floor', 'subject']) {
    const file = `${imgDir}/${prefix}_${slot}.png`;
    if (!fs.existsSync(file)) {
      execSync(`ffmpeg -f lavfi -i "color=c=${colors[i]}:s=320x240:d=0.04" -frames:v 1 -y ${file} 2>/dev/null`);
    }
  }
}

const manifest = {
  version: '3.0',
  composition: {
    width: 320,
    height: 240,
    fps: 10,
    audio: { src: './audio.wav', volume: 1.0 }
  },
  scenes: Array.from({length: 5}, (_, i) => ({
    id: `sc04_${i+1}`,
    duration: 9.0,
    start_time: i * 9.0,
    geometry: 'stage',
    camera: 'static',
    planes: {
      backdrop: { src: `./images/s${i+1}_backdrop.png` },
      floor: { src: `./images/s${i+1}_floor.png` },
      subject: { src: `./images/s${i+1}_subject.png` },
    }
  }))
};

fs.writeFileSync(base + '/manifest.json', JSON.stringify(manifest, null, 2));
console.log('Generated sc01-04 fixtures');
