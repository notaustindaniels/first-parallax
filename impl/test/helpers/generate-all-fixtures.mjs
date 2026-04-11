/**
 * Generates ALL e2e test fixtures for OBJ-077.
 * Run via: node test/helpers/generate-all-fixtures.mjs
 */
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE = path.resolve(__dirname, '../fixtures/e2e');

function img(w, h, color, outPath) {
  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  execSync(`ffmpeg -f lavfi -i "color=c=${color}:s=${w}x${h}:d=0.04" -frames:v 1 -y "${outPath}" 2>/dev/null`);
}

function audio(dur, outPath) {
  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  execSync(`ffmpeg -f lavfi -i "sine=frequency=440:duration=${dur}" -ar 44100 -ac 1 -y "${outPath}" 2>/dev/null`);
}

function writeJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
}

function writeRaw(filePath, content) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, content);
}

function makeManifest(opts) {
  return {
    version: '3.0',
    composition: {
      width: opts.w ?? 320,
      height: opts.h ?? 240,
      fps: opts.fps ?? 10,
      ...(opts.audio ? { audio: opts.audio } : {}),
    },
    scenes: opts.scenes,
  };
}

const VALID_DIR = path.join(BASE, 'valid');
const VIMG = path.join(VALID_DIR, 'images');

const COLORS = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF', '#FFA500', '#800080'];

function genValidImages(prefix, slots, w = 320, h = 240) {
  const planes = {};
  slots.forEach((slot, i) => {
    const fName = `${prefix}_${slot}.png`;
    img(w, h, COLORS[i % COLORS.length], path.join(VIMG, fName));
    planes[slot] = { src: `./images/${fName}` };
  });
  return planes;
}

// ═══════ VALID CORPUS V-01 to V-20 ═══════
function generateValidCorpus() {
  console.log('Generating valid corpus V-01 to V-20...');

  // V-01: Minimal
  writeJson(path.join(VALID_DIR, 'V-01.json'), makeManifest({
    scenes: [{
      id: 'v01_001', duration: 1.0, start_time: 0.0,
      geometry: 'stage', camera: 'static',
      planes: genValidImages('v01', ['backdrop', 'floor', 'subject']),
    }],
  }));

  // V-02: All tunnel slots
  writeJson(path.join(VALID_DIR, 'V-02.json'), makeManifest({
    scenes: [{
      id: 'v02_001', duration: 2.0, start_time: 0.0,
      geometry: 'tunnel', camera: 'tunnel_push_forward',
      planes: genValidImages('v02', ['floor', 'ceiling', 'left_wall', 'right_wall', 'end_wall']),
    }],
  }));

  // V-03: 3 stage scenes with cuts
  writeJson(path.join(VALID_DIR, 'V-03.json'), makeManifest({
    scenes: [
      { id: 'v03_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', transition_out: { type: 'cut', duration: 0 }, planes: genValidImages('v03a', ['backdrop', 'floor', 'subject']) },
      { id: 'v03_002', duration: 1.0, start_time: 1.0, geometry: 'stage', camera: 'static', transition_in: { type: 'cut', duration: 0 }, transition_out: { type: 'cut', duration: 0 }, planes: genValidImages('v03b', ['backdrop', 'floor', 'subject']) },
      { id: 'v03_003', duration: 1.0, start_time: 2.0, geometry: 'stage', camera: 'static', transition_in: { type: 'cut', duration: 0 }, planes: genValidImages('v03c', ['backdrop', 'floor', 'subject']) },
    ],
  }));

  // V-04: 2 scenes with crossfade
  writeJson(path.join(VALID_DIR, 'V-04.json'), makeManifest({
    scenes: [
      { id: 'v04_001', duration: 2.0, start_time: 0.0, geometry: 'stage', camera: 'static', transition_out: { type: 'crossfade', duration: 1.0 }, planes: genValidImages('v04a', ['backdrop', 'floor', 'subject']) },
      { id: 'v04_002', duration: 2.0, start_time: 1.0, geometry: 'tunnel', camera: 'slow_push_forward', transition_in: { type: 'crossfade', duration: 1.0 }, planes: genValidImages('v04b', ['floor', 'ceiling', 'left_wall', 'right_wall', 'end_wall']) },
    ],
  }));

  // V-05: 2 scenes with dip_to_black
  writeJson(path.join(VALID_DIR, 'V-05.json'), makeManifest({
    scenes: [
      { id: 'v05_001', duration: 2.0, start_time: 0.0, geometry: 'canyon', camera: 'static', transition_out: { type: 'dip_to_black', duration: 0.5 }, planes: genValidImages('v05a', ['sky', 'left_wall', 'right_wall', 'floor']) },
      { id: 'v05_002', duration: 2.0, start_time: 1.5, geometry: 'flyover', camera: 'static', transition_in: { type: 'dip_to_black', duration: 0.5 }, planes: genValidImages('v05b', ['sky', 'ground']) },
    ],
  }));

  // V-06: Mixed transitions
  writeJson(path.join(VALID_DIR, 'V-06.json'), makeManifest({
    scenes: [
      { id: 'v06_001', duration: 1.5, start_time: 0.0, geometry: 'stage', camera: 'static', transition_in: { type: 'dip_to_black', duration: 0.5 }, transition_out: { type: 'cut', duration: 0 }, planes: genValidImages('v06a', ['backdrop', 'floor', 'subject']) },
      { id: 'v06_002', duration: 1.5, start_time: 1.5, geometry: 'tunnel', camera: 'static', transition_in: { type: 'cut', duration: 0 }, transition_out: { type: 'crossfade', duration: 0.5 }, planes: genValidImages('v06b', ['floor', 'left_wall', 'right_wall', 'end_wall']) },
      { id: 'v06_003', duration: 1.5, start_time: 2.5, geometry: 'canyon', camera: 'static', transition_in: { type: 'crossfade', duration: 0.5 }, planes: genValidImages('v06c', ['sky', 'left_wall', 'right_wall', 'floor']) },
    ],
  }));

  // V-07: Audio with matching durations
  audio(3.0, path.join(VALID_DIR, 'audio', 'v07.wav'));
  writeJson(path.join(VALID_DIR, 'V-07.json'), makeManifest({
    audio: { src: './audio/v07.wav', volume: 1.0 },
    scenes: [
      { id: 'v07_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v07a', ['backdrop', 'floor', 'subject']) },
      { id: 'v07_002', duration: 1.0, start_time: 1.0, geometry: 'stage', camera: 'static', planes: genValidImages('v07b', ['backdrop', 'floor', 'subject']) },
      { id: 'v07_003', duration: 1.0, start_time: 2.0, geometry: 'stage', camera: 'static', planes: genValidImages('v07c', ['backdrop', 'floor', 'subject']) },
    ],
  }));

  // V-08: Audio mismatch (scenes=4s, audio=3s)
  writeJson(path.join(VALID_DIR, 'V-08.json'), makeManifest({
    audio: { src: './audio/v07.wav', volume: 1.0 },
    scenes: [
      { id: 'v08_001', duration: 2.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v08a', ['backdrop', 'floor', 'subject']) },
      { id: 'v08_002', duration: 2.0, start_time: 2.0, geometry: 'stage', camera: 'static', planes: genValidImages('v08b', ['backdrop', 'floor', 'subject']) },
    ],
  }));

  // V-09: Portrait 240x320
  writeJson(path.join(VALID_DIR, 'V-09.json'), makeManifest({
    w: 240, h: 320,
    scenes: [{ id: 'v09_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v09', ['backdrop', 'floor', 'subject'], 240, 320) }],
  }));

  // V-10: 24fps
  writeJson(path.join(VALID_DIR, 'V-10.json'), makeManifest({
    fps: 24,
    scenes: [{ id: 'v10_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v10', ['backdrop', 'floor', 'subject']) }],
  }));

  // V-11: 30fps tunnel
  writeJson(path.join(VALID_DIR, 'V-11.json'), makeManifest({
    fps: 30,
    scenes: [{ id: 'v11_001', duration: 2.0, start_time: 0.0, geometry: 'tunnel', camera: 'slow_push_forward', planes: genValidImages('v11', ['floor', 'left_wall', 'right_wall', 'end_wall']) }],
  }));

  // V-12: 0.1s at 30fps
  writeJson(path.join(VALID_DIR, 'V-12.json'), makeManifest({
    fps: 30,
    scenes: [{ id: 'v12_001', duration: 0.1, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v12', ['backdrop', 'floor', 'subject']) }],
  }));

  // V-13: camera_params speed
  writeJson(path.join(VALID_DIR, 'V-13.json'), makeManifest({
    scenes: [{ id: 'v13_001', duration: 2.0, start_time: 0.0, geometry: 'tunnel', camera: 'tunnel_push_forward', camera_params: { speed: 0.5 }, planes: genValidImages('v13', ['floor', 'left_wall', 'right_wall', 'end_wall']) }],
  }));

  // V-14: camera_params easing
  writeJson(path.join(VALID_DIR, 'V-14.json'), makeManifest({
    scenes: [{ id: 'v14_001', duration: 2.0, start_time: 0.0, geometry: 'stage', camera: 'gentle_float', camera_params: { easing: 'ease_out_cubic' }, planes: genValidImages('v14', ['backdrop', 'floor', 'subject']) }],
  }));

  // V-15: Only required slots
  writeJson(path.join(VALID_DIR, 'V-15.json'), makeManifest({
    scenes: [{ id: 'v15_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v15', ['backdrop', 'floor', 'subject']) }],
  }));

  // V-16: Scale override
  const v16p = genValidImages('v16', ['backdrop', 'floor', 'subject']);
  v16p['subject'] = { ...v16p['subject'], scale: 1.5 };
  writeJson(path.join(VALID_DIR, 'V-16.json'), makeManifest({
    scenes: [{ id: 'v16_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: v16p }],
  }));

  // V-17: Wrong order (SCENE_ORDER_MISMATCH)
  writeJson(path.join(VALID_DIR, 'V-17.json'), makeManifest({
    scenes: [
      { id: 'v17_001', duration: 1.0, start_time: 2.0, geometry: 'stage', camera: 'static', planes: genValidImages('v17a', ['backdrop', 'floor', 'subject']) },
      { id: 'v17_002', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static', planes: genValidImages('v17b', ['backdrop', 'floor', 'subject']) },
    ],
  }));

  // V-18: Full tunnel
  writeJson(path.join(VALID_DIR, 'V-18.json'), makeManifest({
    scenes: [{ id: 'v18_001', duration: 2.0, start_time: 0.0, geometry: 'tunnel', camera: 'tunnel_push_forward', planes: genValidImages('v18', ['floor', 'ceiling', 'left_wall', 'right_wall', 'end_wall']) }],
  }));

  // V-19: Canyon with slow_push_forward
  writeJson(path.join(VALID_DIR, 'V-19.json'), makeManifest({
    scenes: [{ id: 'v19_001', duration: 2.0, start_time: 0.0, geometry: 'canyon', camera: 'slow_push_forward', planes: genValidImages('v19', ['sky', 'left_wall', 'right_wall', 'floor']) }],
  }));

  // V-20: 10 scenes stress test
  const v20scenes = [];
  for (let i = 0; i < 10; i++) {
    v20scenes.push({
      id: `v20_${String(i + 1).padStart(3, '0')}`,
      duration: 0.3, start_time: +(i * 0.3).toFixed(1),
      geometry: 'stage', camera: 'static',
      planes: genValidImages(`v20_${i}`, ['backdrop', 'floor', 'subject']),
    });
  }
  writeJson(path.join(VALID_DIR, 'V-20.json'), makeManifest({ scenes: v20scenes }));

  console.log('Valid corpus: 20 manifests generated');
}

// ═══════ INVALID CORPUS E-01 to E-22 ═══════
function generateInvalidCorpus() {
  console.log('Generating invalid corpus E-01 to E-22...');
  const IDIR = path.join(BASE, 'invalid');

  const base = {
    version: '3.0',
    composition: { width: 320, height: 240, fps: 10 },
    scenes: [{
      id: 'test_001', duration: 1.0, start_time: 0.0,
      geometry: 'stage', camera: 'static',
      planes: { backdrop: { src: './x.png' }, floor: { src: './x.png' }, subject: { src: './x.png' } },
    }],
  };

  // E-01: Missing version
  writeJson(path.join(IDIR, 'E-01.json'), { composition: base.composition, scenes: base.scenes });

  // E-02: Wrong version
  writeJson(path.join(IDIR, 'E-02.json'), { ...base, version: '1.0' });

  // E-03: Missing composition
  writeJson(path.join(IDIR, 'E-03.json'), { version: '3.0', scenes: base.scenes });

  // E-04: width=0
  writeJson(path.join(IDIR, 'E-04.json'), { ...base, composition: { ...base.composition, width: 0 } });

  // E-05: fps=0
  writeJson(path.join(IDIR, 'E-05.json'), { ...base, composition: { ...base.composition, fps: 0 } });

  // E-06: Empty scenes
  writeJson(path.join(IDIR, 'E-06.json'), { ...base, scenes: [] });

  // E-07: Missing geometry
  const e07s = { ...base.scenes[0] }; delete e07s.geometry;
  writeJson(path.join(IDIR, 'E-07.json'), { ...base, scenes: [e07s] });

  // E-08: Missing duration
  const e08s = { ...base.scenes[0] }; delete e08s.duration;
  writeJson(path.join(IDIR, 'E-08.json'), { ...base, scenes: [e08s] });

  // E-09: Negative duration
  writeJson(path.join(IDIR, 'E-09.json'), { ...base, scenes: [{ ...base.scenes[0], duration: -1 }] });

  // E-10: Unknown geometry
  writeJson(path.join(IDIR, 'E-10.json'), { ...base, scenes: [{ ...base.scenes[0], geometry: 'tunl' }] });

  // E-11: Unknown camera
  writeJson(path.join(IDIR, 'E-11.json'), { ...base, scenes: [{ ...base.scenes[0], camera: 'push_fast' }] });

  // E-12: Incompatible camera (tunnel_push_forward only for tunnel)
  writeJson(path.join(IDIR, 'E-12.json'), { ...base, scenes: [{ ...base.scenes[0], camera: 'tunnel_push_forward' }] });

  // E-13: Missing required slot 'floor' for tunnel
  writeJson(path.join(IDIR, 'E-13.json'), { ...base, scenes: [{
    ...base.scenes[0], geometry: 'tunnel', camera: 'slow_push_forward',
    planes: { left_wall: { src: './x.png' }, right_wall: { src: './x.png' }, end_wall: { src: './x.png' } }
  }] });

  // E-14: Extra unknown slot
  writeJson(path.join(IDIR, 'E-14.json'), { ...base, scenes: [{
    ...base.scenes[0],
    planes: { ...base.scenes[0].planes, nonexistent_slot: { src: './x.png' } }
  }] });

  // E-15: Crossfade on first scene
  writeJson(path.join(IDIR, 'E-15.json'), { ...base, scenes: [{
    ...base.scenes[0], transition_in: { type: 'crossfade', duration: 1.0 }
  }] });

  // E-16: Duplicate IDs
  writeJson(path.join(IDIR, 'E-16.json'), { ...base, scenes: [
    { ...base.scenes[0], id: 'scene_001' },
    { ...base.scenes[0], id: 'scene_001', start_time: 1.0 }
  ] });

  // E-17: Invalid JSON
  writeRaw(path.join(IDIR, 'E-17.json'), 'not valid json{');

  // E-18: JSON array
  writeRaw(path.join(IDIR, 'E-18.json'), '[]');

  // E-19: JSON string
  writeRaw(path.join(IDIR, 'E-19.json'), '"hello"');

  // E-20: Empty geometry
  writeJson(path.join(IDIR, 'E-20.json'), { ...base, scenes: [{ ...base.scenes[0], geometry: '' }] });

  // E-21: Empty camera
  writeJson(path.join(IDIR, 'E-21.json'), { ...base, scenes: [{ ...base.scenes[0], camera: '' }] });

  // E-22: Non-integer width
  writeJson(path.join(IDIR, 'E-22.json'), { ...base, composition: { ...base.composition, width: 1.5 } });

  console.log('Invalid corpus: 22 manifests generated');
}

// ═══════ PREFLIGHT CORPUS P-01 to P-03 ═══════
function generatePreflightCorpus() {
  console.log('Generating preflight corpus P-01 to P-03...');
  const PDIR = path.join(BASE, 'preflight');

  // P-01: Nonexistent image
  writeJson(path.join(PDIR, 'P-01.json'), makeManifest({
    scenes: [{
      id: 'p01_001', duration: 1.0, start_time: 0.0,
      geometry: 'stage', camera: 'static',
      planes: {
        backdrop: { src: './images/nonexistent.png' },
        floor: { src: './images/nonexistent2.png' },
        subject: { src: './images/nonexistent3.png' },
      },
    }],
  }));

  // P-02: Multiple missing across scenes
  writeJson(path.join(PDIR, 'P-02.json'), makeManifest({
    scenes: [
      { id: 'p02_001', duration: 1.0, start_time: 0.0, geometry: 'stage', camera: 'static',
        planes: { backdrop: { src: './images/ghost1.png' }, floor: { src: './images/ghost2.png' }, subject: { src: './images/ghost3.png' } } },
      { id: 'p02_002', duration: 1.0, start_time: 1.0, geometry: 'stage', camera: 'static',
        planes: { backdrop: { src: './images/ghost4.png' }, floor: { src: './images/ghost5.png' }, subject: { src: './images/ghost6.png' } } },
    ],
  }));

  // P-03: Nonexistent audio, valid images
  img(320, 240, '#FF0000', path.join(PDIR, 'images', 'p03_backdrop.png'));
  img(320, 240, '#00FF00', path.join(PDIR, 'images', 'p03_floor.png'));
  img(320, 240, '#0000FF', path.join(PDIR, 'images', 'p03_subject.png'));
  writeJson(path.join(PDIR, 'P-03.json'), makeManifest({
    audio: { src: './audio/nonexistent.wav', volume: 1.0 },
    scenes: [{
      id: 'p03_001', duration: 1.0, start_time: 0.0,
      geometry: 'stage', camera: 'static',
      planes: {
        backdrop: { src: './images/p03_backdrop.png' },
        floor: { src: './images/p03_floor.png' },
        subject: { src: './images/p03_subject.png' },
      },
    }],
  }));

  console.log('Preflight corpus: 3 manifests generated');
}

// ═══════ MAIN ═══════
console.log('Starting fixture generation...');
generateValidCorpus();
generateInvalidCorpus();
generatePreflightCorpus();
console.log('All fixtures generated!');
