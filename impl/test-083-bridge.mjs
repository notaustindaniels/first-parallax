// Test basic PuppeteerBridge launch
import { PuppeteerBridge } from './dist/engine/puppeteer-bridge.js';

console.log('Testing PuppeteerBridge launch...');
const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true, headless: true });
try {
  await bridge.launch();
  console.log('Launch succeeded');
  await bridge.close();
  console.log('Close succeeded');
} catch(e) {
  console.error('Launch failed:', e.message);
}
