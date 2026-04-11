import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');

const W = 800, H = 600;

async function run() {
  const bridge = new PuppeteerBridge({ width: W, height: H, gpu: true });
  await bridge.launch();
  await bridge.evaluate((cfg) => window.depthkit.init(cfg), { width: W, height: H });

  // Test 22: top-left + positive offset
  await bridge.evaluate((w, h) => {
    window.depthkit.setupHUD({ elements: [{ id: 'offset', content: 'Offset', anchor: 'top-left', offsetX: 50, offsetY: 30 }], viewportWidth: w, viewportHeight: h });
  }, W, H);
  let rect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="offset"]').getBoundingClientRect();
    return { left: r.left, top: r.top };
  });
  console.log('Test 22 - top-left offset:', rect);
  console.log('  left ~50?', Math.abs(rect.left - 50) < 20 ? 'PASS' : 'FAIL');
  console.log('  top ~30?', Math.abs(rect.top - 30) < 20 ? 'PASS' : 'FAIL');

  // Test 52: bottom-right + negative offsets
  // First get reference position
  await bridge.evaluate((w, h) => {
    window.depthkit.setupHUD({ elements: [{ id: 'ref', content: 'Ref', anchor: 'bottom-right' }], viewportWidth: w, viewportHeight: h });
  }, W, H);
  const refRect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="ref"]').getBoundingClientRect();
    return { right: r.right, bottom: r.bottom, left: r.left, top: r.top };
  });
  console.log('Ref bottom-right:', refRect);

  await bridge.evaluate((w, h) => {
    window.depthkit.setupHUD({ elements: [{ id: 'neg', content: 'Negative', anchor: 'bottom-right', offsetX: -100, offsetY: -50 }], viewportWidth: w, viewportHeight: h });
  }, W, H);
  const negRect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="neg"]').getBoundingClientRect();
    return { right: r.right, bottom: r.bottom, left: r.left, top: r.top };
  });
  console.log('Neg bottom-right(-100,-50):', negRect);
  console.log('  Shifted left?', negRect.right < refRect.right - 50 ? 'PASS' : 'FAIL (' + negRect.right + ' vs ' + refRect.right + ')');
  console.log('  Shifted up?', negRect.bottom < refRect.bottom - 20 ? 'PASS' : 'FAIL');

  await bridge.close();
}

run().catch(e => { console.error(e); process.exit(1); });
