import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');

(async () => {
  const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
  await bridge.launch();
  console.log('Bridge launched');

  await bridge.evaluate((cfg) => {
    window.depthkit.init(cfg);
  }, { width: 320, height: 240 });
  console.log('Initialized');

  const text = await bridge.evaluate(() => {
    window.depthkit.setupHUD({ elements: [{ id: 'test', content: 'Hello HUD' }], viewportWidth: 320, viewportHeight: 240 });
    const el = document.querySelector('[data-hud-id="test"]');
    return el ? el.textContent : null;
  });
  console.log('HUD text:', text);

  const info = await bridge.evaluate(() => {
    const c = document.getElementById('depthkit-hud-container');
    return { exists: !!c, children: c ? c.children.length : 0 };
  });
  console.log('Container:', JSON.stringify(info));

  await bridge.close();
  console.log('Done');
})().catch(e => { console.error(e.message); process.exit(1); });
