import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');

async function main() {
  console.log('Creating bridge...');
  const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
  console.log('Launching...');
  try {
    await bridge.launch();
    console.log('Launched OK');
    const result = await bridge.evaluate(() => window.depthkit.isInitialized());
    console.log('isInitialized (before init):', result);
    await bridge.close();
    console.log('Closed OK');
  } catch (e) {
    console.error('Error:', e.message);
    try { await bridge.close(); } catch(_) {}
  }
}
main();
