const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, 'images');
const audioDir = path.join(__dirname, 'audio');

console.log('=== Verifying PNG files ===');
const pngs = fs.readdirSync(imagesDir).filter(f => f.endsWith('.png'));
pngs.forEach(f => {
  const buf = fs.readFileSync(path.join(imagesDir, f));
  const sig = buf.slice(0, 4).toString('hex');
  const colorType = buf[25];
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  console.log(f + ': sig=' + sig + ' colorType=' + colorType + ' ' + w + 'x' + h);
});

console.log('\nTotal PNGs: ' + pngs.length);

console.log('\n=== Checking audio dir ===');
const audioFiles = fs.readdirSync(audioDir);
console.log('Audio files: ' + audioFiles.join(', '));

console.log('\n=== Directory structure ===');
console.log('base exists: ' + fs.existsSync(__dirname));
console.log('images exists: ' + fs.existsSync(imagesDir));
console.log('audio exists: ' + fs.existsSync(audioDir));
