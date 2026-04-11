const fs = require('fs');
const path = require('path');

const baseDir = __dirname;
const imagesDir = path.join(baseDir, 'images');
const audioDir = path.join(baseDir, 'audio');

let passed = 0;
let failed = 0;

function test(id, desc, fn) {
  try {
    fn();
    console.log('PASS test ' + id + ': ' + desc);
    passed++;
  } catch (e) {
    console.log('FAIL test ' + id + ': ' + desc);
    console.log('  Error: ' + e.message);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

// Test 1: Directory structure
test(1, 'Directory structure', () => {
  assert(fs.existsSync(baseDir), 'base dir');
  assert(fs.existsSync(imagesDir), 'images dir');
  assert(fs.existsSync(audioDir), 'audio dir');
  assert(fs.statSync(baseDir).isDirectory(), 'base is dir');
  assert(fs.statSync(imagesDir).isDirectory(), 'images is dir');
  assert(fs.statSync(audioDir).isDirectory(), 'audio is dir');
});

// Test 2: Scene 1 (stage) PNGs
test(2, 'Scene 1 PNGs', () => {
  const files = [
    { name: 'forest_bg.png', w: 200, h: 150, ct: 2 },
    { name: 'forest_floor.png', w: 200, h: 150, ct: 2 },
    { name: 'ancient_tree.png', w: 100, h: 150, ct: 6 },
    { name: 'ferns.png', w: 150, h: 100, ct: 6 },
  ];
  files.forEach(f => {
    const p = path.join(imagesDir, f.name);
    assert(fs.existsSync(p), f.name + ' exists');
    const buf = fs.readFileSync(p);
    assert(buf.slice(0, 4).toString('hex') === '89504e47', f.name + ' PNG sig');
    assert(buf.readUInt32BE(16) === f.w, f.name + ' width=' + f.w);
    assert(buf.readUInt32BE(20) === f.h, f.name + ' height=' + f.h);
    assert(buf[25] === f.ct, f.name + ' colorType=' + f.ct);
  });
});

// Test 3: Scene 2 (vertical_shaft) PNGs
test(3, 'Scene 2 PNGs', () => {
  const files = [
    { name: 'ground_with_hole.png', w: 200, h: 200, ct: 6 },
    { name: 'soil_cross_section.png', w: 200, h: 200, ct: 2 },
    { name: 'rock_layers.png', w: 200, h: 200, ct: 2 },
    { name: 'cave_floor.png', w: 100, h: 100, ct: 2 },
    { name: 'bones_in_dirt.png', w: 80, h: 60, ct: 6 },
    { name: 'tree_roots.png', w: 60, h: 40, ct: 6 },
  ];
  files.forEach(f => {
    const p = path.join(imagesDir, f.name);
    assert(fs.existsSync(p), f.name + ' exists');
    const buf = fs.readFileSync(p);
    assert(buf.slice(0, 4).toString('hex') === '89504e47', f.name + ' PNG sig');
    assert(buf.readUInt32BE(16) === f.w, f.name + ' width=' + f.w);
    assert(buf.readUInt32BE(20) === f.h, f.name + ' height=' + f.h);
    assert(buf[25] === f.ct, f.name + ' colorType=' + f.ct + ' got=' + buf[25]);
  });
  // ground_with_hole not counted in the 7 PNG files - actually there are 6 unique new ones
  // Plus ground_with_hole = 7 total
});

// Test 4: Scene 3 (cavern) PNGs
test(4, 'Scene 3 PNGs', () => {
  const files = [
    { name: 'cave_ceiling.png', w: 200, h: 200, ct: 2 },
    { name: 'cave_floor_rubble.png', w: 200, h: 200, ct: 2 },
    { name: 'cave_wall_left.png', w: 200, h: 200, ct: 2 },
    { name: 'cave_wall_right.png', w: 200, h: 200, ct: 2 },
    { name: 'cave_deep_darkness.png', w: 200, h: 200, ct: 2 },
    { name: 'light_beam.png', w: 80, h: 120, ct: 6 },
    { name: 'ancient_artifact.png', w: 60, h: 80, ct: 6 },
  ];
  files.forEach(f => {
    const p = path.join(imagesDir, f.name);
    assert(fs.existsSync(p), f.name + ' exists');
    const buf = fs.readFileSync(p);
    assert(buf.slice(0, 4).toString('hex') === '89504e47', f.name + ' PNG sig');
    assert(buf.readUInt32BE(16) === f.w, f.name + ' width=' + f.w);
    assert(buf.readUInt32BE(20) === f.h, f.name + ' height=' + f.h);
    assert(buf[25] === f.ct, f.name + ' colorType=' + f.ct);
  });
});

// Test 5: Audio file
test(5, 'Audio file', () => {
  const audioPath = path.join(audioDir, 'narration_30s.mp3');
  assert(fs.existsSync(audioPath), 'audio file exists');
  const stat = fs.statSync(audioPath);
  assert(stat.size > 0, 'audio file non-zero size');
  // Duration checked via ffprobe separately
});

// Test 6: Manifest is valid JSON
test(6, 'Manifest valid JSON', () => {
  const manifestPath = path.join(baseDir, 'manifest.json');
  assert(fs.existsSync(manifestPath), 'manifest exists');
  const raw = fs.readFileSync(manifestPath, 'utf8');
  const m = JSON.parse(raw);
  assert(m.version === '3.0', 'version 3.0');
  assert(m.composition.width === 1920, 'width 1920');
  assert(m.composition.height === 1080, 'height 1080');
  assert(m.composition.fps === 30, 'fps 30');
  assert(m.composition.audio.src === './audio/narration_30s.mp3', 'audio src');
  assert(m.scenes.length === 3, '3 scenes');
  assert(m.scenes[0].id === 'forest_above', 'scene 1 id');
  assert(m.scenes[1].id === 'shaft_descent', 'scene 2 id');
  assert(m.scenes[2].id === 'cavern_exploration', 'scene 3 id');
  const keys = Object.keys(m);
  assert(keys.includes('version'), 'has version key');
  assert(keys.includes('composition'), 'has composition key');
  assert(keys.includes('scenes'), 'has scenes key');
});

// Test 7: Scene 1 structure
test(7, 'Scene 1 structure', () => {
  const m = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  const s = m.scenes[0];
  assert(s.id === 'forest_above', 'id');
  assert(s.duration === 12, 'duration');
  assert(s.start_time === 0, 'start_time');
  assert(s.geometry === 'stage', 'geometry');
  assert(s.camera === 'slow_push_forward', 'camera');
  assert(s.camera_params, 'camera_params exists');
  assert(s.camera_params.speed === 0.8, 'speed');
  assert(s.camera_params.easing === 'ease_in_out', 'easing');
  assert(s.camera_params.physics, 'physics exists');
  assert(s.camera_params.physics.profile === 'fpv_cinematic', 'physics profile');
  const planeKeys = Object.keys(s.planes);
  assert(planeKeys.includes('backdrop'), 'has backdrop');
  assert(planeKeys.includes('floor'), 'has floor');
  assert(planeKeys.includes('subject'), 'has subject');
  assert(planeKeys.includes('near_fg'), 'has near_fg');
  assert(s.planes.subject.animation, 'subject animation');
  assert(s.planes.subject.animation.scale, 'subject scale track');
  assert(s.planes.near_fg.animation, 'near_fg animation');
  assert(s.planes.near_fg.animation.position, 'near_fg position track');
  assert(s.transition_out, 'transition_out');
});

// Test 8: Scene 2 structure
test(8, 'Scene 2 structure', () => {
  const m = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  const s = m.scenes[1];
  assert(s.id === 'shaft_descent', 'id');
  assert(s.duration === 8, 'duration');
  assert(s.start_time >= 9, 'start_time >= 9, got ' + s.start_time);
  assert(s.geometry === 'vertical_shaft', 'geometry');
  assert(s.camera === 'vertical_descent' || s.camera === 'spiral_descent', 'camera');
  const planeKeys = Object.keys(s.planes);
  assert(planeKeys.includes('surface'), 'has surface');
  assert(planeKeys.includes('shaft_north'), 'has shaft_north');
  assert(planeKeys.includes('shaft_south'), 'has shaft_south');
  assert(planeKeys.includes('shaft_east'), 'has shaft_east');
  assert(planeKeys.includes('shaft_west'), 'has shaft_west');
  assert(planeKeys.includes('shaft_floor'), 'has shaft_floor');
  assert(planeKeys.includes('embedded_1') || planeKeys.includes('embedded_2'), 'has embedded');
  assert(s.planes.embedded_1.animation, 'embedded_1 animation');
  assert(s.planes.embedded_1.animation.opacity, 'embedded_1 opacity track');
  const opKfs = s.planes.embedded_1.animation.opacity;
  assert(opKfs[0].value === 0, 'embedded_1 starts at 0');
  assert(opKfs[opKfs.length - 1].value === 1, 'embedded_1 ends at 1');
  assert(s.transition_in, 'transition_in');
  assert(s.transition_out, 'transition_out');
});

// Test 9: Scene 3 structure
test(9, 'Scene 3 structure', () => {
  const m = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  const s = m.scenes[2];
  assert(s.id === 'cavern_exploration', 'id');
  assert(s.duration >= 10, 'duration >= 10, got ' + s.duration);
  assert(s.geometry === 'cavern', 'geometry');
  assert(s.camera === 'slow_push_forward', 'camera');
  const planeKeys = Object.keys(s.planes);
  assert(planeKeys.includes('ceiling'), 'has ceiling');
  assert(planeKeys.includes('floor'), 'has floor');
  assert(planeKeys.includes('left_wall'), 'has left_wall');
  assert(planeKeys.includes('right_wall'), 'has right_wall');
  assert(planeKeys.includes('end_wall'), 'has end_wall');
  assert(planeKeys.includes('light_crack'), 'has light_crack');
  assert(s.planes.light_crack.animation, 'light_crack animation');
  assert(s.planes.light_crack.animation.opacity, 'light_crack opacity track');
  assert(planeKeys.includes('subject'), 'has subject');
  assert(s.planes.subject.animation, 'subject animation');
  assert(s.planes.subject.animation.opacity, 'subject opacity track');
  assert(s.transition_in, 'transition_in');
  assert(s.transition_in.type === 'crossfade', 'crossfade in');
  assert(s.camera_params, 'camera_params');
  assert(s.camera_params.physics, 'has physics');
});

// Test 10: Total duration = 30s
test(10, 'Total duration 30s', () => {
  const m = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  let maxEnd = 0;
  m.scenes.forEach(s => {
    const end = s.start_time + s.duration;
    if (end > maxEnd) maxEnd = end;
  });
  assert(maxEnd === 30, 'total duration = 30, got ' + maxEnd);
  assert(maxEnd * 30 === 900, '900 frames at 30fps');
});

// Test 11: Transition overlap timing
test(11, 'Transition overlap timing', () => {
  const m = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  const s1 = m.scenes[0], s2 = m.scenes[1], s3 = m.scenes[2];

  // Scene 1 -> 2: overlap = s1.end - s2.start
  const s1End = s1.start_time + s1.duration; // 12
  const overlap12 = s1End - s2.start_time;   // 12 - 10 = 2
  assert(overlap12 > 0, 'scenes 1-2 overlap');
  assert(s1.transition_out.duration <= overlap12, 's1 transition_out fits in overlap');
  assert(!s2.transition_in || s2.transition_in.duration <= overlap12, 's2 transition_in fits');

  // Scene 2 -> 3: overlap = s2.end - s3.start
  const s2End = s2.start_time + s2.duration; // 18
  const overlap23 = s2End - s3.start_time;   // 18 - 16.5 = 1.5
  assert(overlap23 > 0, 'scenes 2-3 overlap');
  assert(s2.transition_out.duration <= overlap23, 's2 transition_out fits');
  assert(!s3.transition_in || s3.transition_in.duration <= overlap23, 's3 transition_in fits');
});

// Test 12: All image src paths exist on disk
test(12, 'All image paths exist', () => {
  const m = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  const srcs = new Set();
  m.scenes.forEach(scene => {
    Object.values(scene.planes).forEach(plane => {
      srcs.add(plane.src);
    });
  });

  srcs.forEach(src => {
    const resolved = path.join(baseDir, src);
    assert(fs.existsSync(resolved), 'file exists: ' + src);
  });

  // At least 14 unique image files (some may be shared like cave_floor)
  const uniqueImages = new Set();
  srcs.forEach(src => uniqueImages.add(path.basename(src)));
  assert(uniqueImages.size >= 14, 'at least 14 unique images, got ' + uniqueImages.size);
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
