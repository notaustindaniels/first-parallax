import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');

const w = 200, h = 200;
let bridge, protocol;

async function getPixelStats() {
  return await bridge.evaluate(async () => {
    const canvas = document.getElementById('depthkit-canvas');
    const dataUrl = canvas.toDataURL('image/png');
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = dataUrl; });
    const offscreen = document.createElement('canvas');
    offscreen.width = img.width;
    offscreen.height = img.height;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, img.width, img.height);
    const pixels = imageData.data;
    let totalR = 0, totalG = 0, totalB = 0, maxR = 0, maxG = 0, maxB = 0;
    const count = img.width * img.height;
    for (let i = 0; i < count; i++) {
      totalR += pixels[i*4]; totalG += pixels[i*4+1]; totalB += pixels[i*4+2];
      maxR = Math.max(maxR, pixels[i*4]); maxG = Math.max(maxG, pixels[i*4+1]); maxB = Math.max(maxB, pixels[i*4+2]);
    }
    return { avgR: totalR/count, avgG: totalG/count, avgB: totalB/count, maxR, maxG, maxB };
  });
}

try {
  bridge = new PuppeteerBridge({ width: w, height: h, gpu: true });
  await bridge.launch();
  protocol = new PageProtocol(bridge);
  await protocol.initialize({ width: w, height: h });

  // Test: basic unlit scene - does it render at all?
  console.log('=== Debug: Basic unlit scene ===');
  await bridge.evaluate(async (args) => {
    await window.depthkit.setupScene({
      sceneId: 'debug1',
      slots: {
        plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0] },
      },
    });
  }, ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAAGmAfYBfqoLAAAAAElFTkSuQmCC']);

  // Use renderComposite
  await bridge.evaluate(() => {
    window.depthkit.renderComposite({
      passes: [{ sceneId: 'debug1', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
    });
  });
  let stats = await getPixelStats();
  console.log('renderComposite stats:', stats);

  // Use renderFrame directly
  await bridge.evaluate(() => {
    const entry = window.depthkit.scene.children.find(c => c.name === 'debug1');
    if (entry) entry.visible = true;
    window.depthkit.renderFrame({ position: [0,0,5], lookAt: [0,0,0], fov: 50 });
  });
  stats = await getPixelStats();
  console.log('renderFrame stats:', stats);

  // Check scene state
  const info = await bridge.evaluate(() => {
    const children = [];
    window.depthkit.scene.traverse((c) => {
      children.push({
        name: c.name,
        type: c.type,
        visible: c.visible,
        pos: c.position ? [c.position.x, c.position.y, c.position.z] : null,
      });
    });
    return { children, fog: window.depthkit.scene.fog ? 'yes' : 'no' };
  });
  console.log('Scene children:', JSON.stringify(info.children, null, 2));
  console.log('Fog:', info.fog);

  await bridge.evaluate(() => window.depthkit.teardownScene('debug1'));

  // Test: renderComposite with a plane at z=0 (closer to center)
  console.log('\n=== Debug: Plane at z=0 ===');
  await bridge.evaluate(async (args) => {
    await window.depthkit.setupScene({
      sceneId: 'debug2',
      slots: {
        plane: { position: [0,0,0], rotation: [0,0,0], size: [20,20], textureSrc: args[0] },
      },
    });
  }, ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAAGmAfYBfqoLAAAAAElFTkSuQmCC']);

  await bridge.evaluate(() => {
    window.depthkit.renderComposite({
      passes: [{ sceneId: 'debug2', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }]
    });
  });
  stats = await getPixelStats();
  console.log('Plane at z=0 stats:', stats);

  await bridge.evaluate(() => window.depthkit.teardownScene('debug2'));
  await bridge.close();

} catch(e) {
  console.error('Error:', e);
  try { await bridge.close(); } catch(e2) {}
}
