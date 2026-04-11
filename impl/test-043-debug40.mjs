import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');
const { FrameCapture } = require('./dist/engine/frame-capture.js');
const { PNG } = require('pngjs');

(async () => {
  const bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
  await bridge.launch();
  const protocol = new PageProtocol(bridge);
  await protocol.initialize({ width: 320, height: 240 });

  // Add a red mesh
  await bridge.evaluate(() => {
    const THREE = window.THREE;
    const geo = new THREE.PlaneGeometry(10, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -5;
    window.depthkit.scene.add(mesh);
    window.depthkit.renderFrame();
  });

  // Large blue background HUD covering most of the viewport
  await bridge.evaluate(() => {
    window.depthkit.setupHUD({
      elements: [{
        id: 'overlay',
        content: 'TEST OVERLAY',
        anchor: 'center',
        style: { fontSize: 48, color: '#00ff00', backgroundColor: '#0000ff', padding: '50px' }
      }],
      viewportWidth: 320, viewportHeight: 240
    });
  });

  // Render the frame again with HUD overlay
  await bridge.evaluate(() => window.depthkit.renderFrame());

  const capture = new FrameCapture(bridge, { strategy: 'viewport-png' });
  const result = await capture.capture();

  writeFileSync('/tmp/claude/test40-capture.png', result.data);
  console.log('Saved capture to /tmp/claude/test40-capture.png');

  const png = PNG.sync.read(result.data);
  console.log('Image size:', png.width, 'x', png.height);

  // Scan for colors
  const colorCounts = { red: 0, green: 0, blue: 0, black: 0, other: 0 };
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i], g = png.data[i+1], b = png.data[i+2];
    if (r > 200 && g < 50 && b < 50) colorCounts.red++;
    else if (g > 200 && r < 50 && b < 50) colorCounts.green++;
    else if (b > 200 && r < 50 && g < 50) colorCounts.blue++;
    else if (r < 30 && g < 30 && b < 30) colorCounts.black++;
    else colorCounts.other++;
  }
  console.log('Color counts:', colorCounts);

  await bridge.close();
})().catch(e => { console.error(e); process.exit(1); });
