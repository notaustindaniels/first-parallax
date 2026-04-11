import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');

const w = 200, h = 200;
let bridge;

async function getPixelStats() {
  return await bridge.evaluate(async () => {
    const canvas = document.getElementById('depthkit-canvas');
    const dataUrl = canvas.toDataURL('image/png');
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = dataUrl; });
    const offscreen = document.createElement('canvas');
    offscreen.width = img.width; offscreen.height = img.height;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, img.width, img.height);
    const pixels = imageData.data;
    let totalR = 0, maxR = 0, maxG = 0, maxB = 0;
    const count = img.width * img.height;
    for (let i = 0; i < count; i++) {
      totalR += pixels[i*4]; maxR = Math.max(maxR, pixels[i*4]);
      maxG = Math.max(maxG, pixels[i*4+1]); maxB = Math.max(maxB, pixels[i*4+2]);
    }
    return { avgR: totalR/count, maxR, maxG, maxB };
  });
}

try {
  bridge = new PuppeteerBridge({ width: w, height: h, gpu: true });
  await bridge.launch();

  const protocol = new PageProtocol(bridge);
  await protocol.initialize({ width: w, height: h });

  // Check the texture load result
  const result = await bridge.evaluate(async (args) => {
    const res = await window.depthkit.setupScene({
      sceneId: 's1',
      slots: {
        plane: { position: [0,0,-3], rotation: [0,0,0], size: [10,10], textureSrc: args[0] },
      },
    });
    return res;
  }, ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAAGmAfYBfqoLAAAAAElFTkSuQmCC']);
  console.log('Setup result:', JSON.stringify(result));

  // Check mesh material
  const meshInfo = await bridge.evaluate(() => {
    const entry = window.depthkit.scene.children.find(c => c.name === 's1');
    let info = {};
    entry.traverse(c => {
      if (c.isMesh) {
        info = {
          matType: c.material.type,
          hasMap: !!c.material.map,
          color: c.material.color ? c.material.color.getHexString() : 'none',
          opacity: c.material.opacity,
          transparent: c.material.transparent,
        };
      }
    });
    return info;
  });
  console.log('Mesh info:', meshInfo);

  // Render with plain renderFrame
  await bridge.evaluate(() => {
    const entry = window.depthkit.scene.children.find(c => c.name === 's1');
    if (entry) entry.visible = true;
    window.depthkit.scene.fog = null;
    window.depthkit.renderFrame({ position: [0,0,5], lookAt: [0,0,0], fov: 50 });
  });
  let stats = await getPixelStats();
  console.log('After renderFrame:', stats);

  // Try creating a simple colored mesh directly
  await bridge.evaluate(() => {
    const geo = new THREE.PlaneGeometry(10, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, 0);
    mesh.name = 'red_test';
    window.depthkit.scene.add(mesh);
    window.depthkit.renderFrame({ position: [0,0,5], lookAt: [0,0,0], fov: 50 });
  });
  stats = await getPixelStats();
  console.log('Red plane (no texture):', stats);

  await bridge.close();
} catch(e) {
  console.error('Error:', e);
  try { await bridge.close(); } catch(e2) {}
}
