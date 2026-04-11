import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PNG } = require('pngjs');

(async () => {
  const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
  await bridge.launch();
  await bridge.evaluate((cfg) => window.depthkit.init(cfg), { width: 320, height: 240 });

  // Add a red mesh and render
  await bridge.evaluate(() => {
    const THREE = window.THREE;
    const geo = new THREE.PlaneGeometry(10, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -5;
    window.depthkit.scene.add(mesh);
    window.depthkit.renderFrame();
  });

  // Add a HUD that's just a big blue div
  await bridge.evaluate(() => {
    window.depthkit.setupHUD({
      elements: [{
        id: 'overlay',
        content: 'BLUE',
        anchor: 'center',
        style: { fontSize: 48, color: '#00ff00', backgroundColor: '#0000ff', padding: '50px' }
      }],
      viewportWidth: 320, viewportHeight: 240
    });
  });

  // Check DOM state
  const domInfo = await bridge.evaluate(() => {
    const container = document.getElementById('depthkit-hud-container');
    const el = document.querySelector('[data-hud-id="overlay"]');
    const canvas = document.getElementById('depthkit-canvas');
    return {
      containerExists: !!container,
      containerStyle: container ? {
        position: container.style.position,
        top: container.style.top,
        left: container.style.left,
        width: container.style.width,
        height: container.style.height,
        zIndex: container.style.zIndex,
      } : null,
      containerRect: container ? container.getBoundingClientRect() : null,
      elRect: el ? el.getBoundingClientRect() : null,
      canvasRect: canvas ? canvas.getBoundingClientRect() : null,
      bodyChildren: document.body.children.length,
      bodyHTML: document.body.innerHTML.substring(0, 500),
    };
  });
  console.log('DOM info:', JSON.stringify(domInfo, null, 2));

  // Take a regular page screenshot
  const page = bridge.page;
  const buf = await page.screenshot({ type: 'png' });
  writeFileSync('/tmp/claude/test40-screenshot.png', buf);
  console.log('Saved page screenshot');

  // Take CDP screenshot
  const cdp = await page.createCDPSession();
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
  const cdpBuf = Buffer.from(data, 'base64');
  writeFileSync('/tmp/claude/test40-cdp.png', cdpBuf);
  console.log('Saved CDP screenshot');

  // Analyze CDP screenshot
  const png = PNG.sync.read(cdpBuf);
  let hasBlue = false;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i+2] > 200 && png.data[i] < 50 && png.data[i+1] < 50) {
      hasBlue = true;
      break;
    }
  }
  console.log('CDP has blue:', hasBlue);

  // Analyze page screenshot
  const png2 = PNG.sync.read(buf);
  let hasBlue2 = false;
  for (let i = 0; i < png2.data.length; i += 4) {
    if (png2.data[i+2] > 200 && png2.data[i] < 50 && png2.data[i+1] < 50) {
      hasBlue2 = true;
      break;
    }
  }
  console.log('page.screenshot has blue:', hasBlue2);

  await bridge.close();
})().catch(e => { console.error(e); process.exit(1); });
