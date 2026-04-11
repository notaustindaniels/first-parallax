// Verify test 24 (second part) separately with clean mock state
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const m = require('./dist/cache/validation/index.js');

const angle92 = Math.acos(0.93); // sim ~0.93 > 0.92
const angle85 = Math.acos(0.85); // sim ~0.85 <= 0.92
const vecA = [1, 0, 0, 0, 0, 0, 0, 0];

// 40 of 50 pairs accepted => rate=0.80
const pairs = [];
for (let i = 0; i < 40; i++) {
  pairs.push({ promptA: `aH${i}`, promptB: `bH${i}`, slotType: 'sky' });
}
for (let i = 0; i < 10; i++) {
  pairs.push({ promptA: `aL${i}`, promptB: `bL${i}`, slotType: 'sky' });
}

let ci = 0;
const mockEmbed = {
  embed: async () => {
    const pairIdx = Math.floor(ci / 2);
    const isB = ci % 2 === 1;
    ci++;
    if (isB) {
      if (pairIdx < 40) {
        return [Math.cos(angle92), Math.sin(angle92), 0, 0, 0, 0, 0, 0];
      } else {
        return [Math.cos(angle85), Math.sin(angle85), 0, 0, 0, 0, 0, 0];
      }
    }
    return vecA;
  }
};

const results = await m.runThresholdTuning(pairs, { embeddingService: mockEmbed }, {
  thresholds: [0.92], sampleSize: 50
});

console.log('acceptedCount:', results[0].acceptedCount);
console.log('rejectedCount:', results[0].rejectedCount);
console.log('acceptanceRate:', results[0].acceptanceRate);
console.log('TC-17 FAIL check:', results[0].acceptanceRate < 0.90 ? 'CORRECT (rate < 0.90)' : 'WRONG');
