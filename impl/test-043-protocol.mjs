// OBJ-043 Protocol integration tests (40, 41, 43, 58, 60, 76-79)
import { createRequire } from 'module';
import { resolve } from 'path';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');
const { FrameCapture } = require('./dist/engine/frame-capture.js');
const { PNG } = require('pngjs');

// Create a simple test PNG
function createTestPng(r, g, b, w = 64, h = 64) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      png.data[idx] = r;
      png.data[idx+1] = g;
      png.data[idx+2] = b;
      png.data[idx+3] = 255;
    }
  }
  return PNG.sync.write(png);
}

const fixtureDir = resolve('test/fixtures/hud-test');
if (!existsSync(fixtureDir)) mkdirSync(fixtureDir, { recursive: true });
const redPngPath = resolve(fixtureDir, 'red.png');
writeFileSync(redPngPath, createTestPng(255, 0, 0));

const results = [];
async function test(id, name, fn) {
  let bridge;
  try {
    bridge = new PuppeteerBridge({ width: 320, height: 240, gpu: true });
    await bridge.launch();
    const protocol = new PageProtocol(bridge);
    await fn(bridge, protocol);
    results.push({ id, name, pass: true });
  } catch (e) {
    results.push({ id, name, pass: false, error: e.message?.substring(0, 300) });
  } finally {
    try { if (bridge?.isLaunched) await bridge.close(); } catch(e) {}
  }
}

// Test 40: viewport-png captures HUD
await test(40, 'viewport-png captures HUD', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });

  // Add a red mesh to the scene
  await bridge.evaluate(() => {
    const THREE = window.THREE;
    const geo = new THREE.PlaneGeometry(10, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -5;
    window.depthkit.scene.add(mesh);
    window.depthkit.renderFrame();
  });

  // Add HUD with blue bg and green text
  await bridge.evaluate(() => {
    window.depthkit.setupHUD({
      elements: [{ id: 'overlay', content: 'TEST', style: { fontSize: 48, color: '#00ff00', backgroundColor: '#0000ff' } }],
      viewportWidth: 320, viewportHeight: 240
    });
  });

  const capture = new FrameCapture(bridge, { strategy: 'viewport-png' });
  const result = await capture.capture();

  // Verify PNG
  if (result.data[0] !== 0x89 || result.data[1] !== 0x50) throw new Error('Not PNG');

  // Decode and check for blue/green pixels (HUD colors)
  const png = PNG.sync.read(result.data);
  let hasBlue = false, hasGreen = false;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i+2] > 200 && png.data[i] < 50 && png.data[i+1] < 50) hasBlue = true;
    if (png.data[i+1] > 200 && png.data[i] < 50 && png.data[i+2] < 50) hasGreen = true;
  }
  if (!hasBlue && !hasGreen) throw new Error('No HUD colors found in viewport capture');
});

// Test 41: canvas-png does NOT capture HUD
await test(41, 'canvas-png excludes HUD', async (bridge, protocol) => {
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

  // Add large HUD with blue bg
  await bridge.evaluate(() => {
    window.depthkit.setupHUD({
      elements: [{ id: 'overlay', content: 'OVERLAY', anchor: 'center', style: { fontSize: 72, color: '#00ff00', backgroundColor: '#0000ff' } }],
      viewportWidth: 320, viewportHeight: 240
    });
  });

  const capture = new FrameCapture(bridge, { strategy: 'canvas-png' });
  const result = await capture.capture();

  const png = PNG.sync.read(result.data);
  let hasBlue = false, hasGreen = false;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i+2] > 200 && png.data[i] < 50 && png.data[i+1] < 50) hasBlue = true;
    if (png.data[i+1] > 200 && png.data[i] < 50 && png.data[i+2] < 50) hasGreen = true;
  }
  if (hasBlue || hasGreen) throw new Error('HUD colors found in canvas capture — should be canvas-only');
});

// Test 43: HUD integrates with scene lifecycle
await test(43, 'HUD scene lifecycle', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });

  // Setup scene (need a slot setup)
  await bridge.evaluate(async () => {
    // Simple scene - just add a mesh directly
    const THREE = window.THREE;
    const geo = new THREE.PlaneGeometry(5, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    const mesh = new THREE.Mesh(geo, mat);
    window.depthkit.scene.add(mesh);
  });

  // Setup HUD
  await protocol.setupHUD({ elements: [{ id: 'title', content: 'Title' }], viewportWidth: 320, viewportHeight: 240 });

  // Render
  await bridge.evaluate(() => window.depthkit.renderFrame());

  // Teardown HUD
  await protocol.teardownHUD();
  const gone = await bridge.evaluate(() => !document.getElementById('depthkit-hud-container'));
  if (!gone) throw new Error('HUD not torn down');
});

// Test 58: Full render pipeline with HUD
await test(58, 'Full pipeline with HUD', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });

  // Add a colored mesh
  await bridge.evaluate(() => {
    const THREE = window.THREE;
    const geo = new THREE.PlaneGeometry(10, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -5;
    window.depthkit.scene.add(mesh);
  });

  // Setup HUD
  await protocol.setupHUD({
    elements: [{ id: 'title', content: 'Test Video', style: { fontSize: 24, color: '#ffffff' } }],
    viewportWidth: 320, viewportHeight: 240
  });

  const capture = new FrameCapture(bridge, { strategy: 'viewport-png' });

  // Capture 5 frames
  for (let i = 0; i < 5; i++) {
    await bridge.evaluate(() => window.depthkit.renderFrame());
    const result = await capture.capture();
    if (result.data[0] !== 0x89) throw new Error(`Frame ${i} not PNG`);
  }

  const stats = capture.getStats();
  if (stats.captureCount !== 5) throw new Error('Expected 5 captures, got ' + stats.captureCount);

  await protocol.teardownHUD();
  await protocol.dispose();
});

// Test 60: HUD teardown and re-setup across scenes
await test(60, 'HUD across scene transitions', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });

  // Scene A
  await protocol.setupHUD({
    elements: [{ id: 'a', content: 'Scene A Title' }],
    viewportWidth: 320, viewportHeight: 240
  });
  let text = await bridge.evaluate(() => document.querySelector('[data-hud-id="a"]')?.textContent);
  if (text !== 'Scene A Title') throw new Error('Scene A HUD wrong');

  // Transition
  await protocol.teardownHUD();

  // Scene B
  await protocol.setupHUD({
    elements: [{ id: 'b', content: 'Scene B Title' }],
    viewportWidth: 320, viewportHeight: 240
  });
  const aGone = await bridge.evaluate(() => !document.querySelector('[data-hud-id="a"]'));
  if (!aGone) throw new Error('Scene A HUD still present');
  text = await bridge.evaluate(() => document.querySelector('[data-hud-id="b"]')?.textContent);
  if (text !== 'Scene B Title') throw new Error('Scene B HUD wrong');
});

// Test 76: PageProtocol.setupHUD
await test(76, 'Protocol.setupHUD works', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });
  await protocol.setupHUD({ elements: [{ id: 'proto', content: 'Protocol Test' }], viewportWidth: 320, viewportHeight: 240 });
  const exists = await bridge.evaluate(() => !!document.querySelector('[data-hud-id="proto"]'));
  if (!exists) throw new Error('HUD element not created');
});

// Test 77: PageProtocol.teardownHUD
await test(77, 'Protocol.teardownHUD works', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });
  await protocol.setupHUD({ elements: [{ id: 'x', content: 'X' }], viewportWidth: 320, viewportHeight: 240 });
  await protocol.teardownHUD();
  const gone = await bridge.evaluate(() => !document.getElementById('depthkit-hud-container'));
  if (!gone) throw new Error('Container still exists');
});

// Test 78: PageProtocol.updateHUDElement
await test(78, 'Protocol.updateHUDElement works', async (bridge, protocol) => {
  await protocol.initialize({ width: 320, height: 240 });
  await protocol.setupHUD({
    elements: [{ id: 'upd', content: 'Update Me', style: { opacity: 1.0 } }],
    viewportWidth: 320, viewportHeight: 240
  });
  await protocol.updateHUDElement('upd', { opacity: 0.5 });
  const op = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="upd"]')).opacity);
  if (op !== '0.5') throw new Error('Expected 0.5, got ' + op);
});

// Test 79: Protocol.setupHUD when not initialized
await test(79, 'Protocol.setupHUD before init throws', async (bridge, protocol) => {
  // Don't initialize
  let threw = false;
  try {
    await protocol.setupHUD({ elements: [{ id: 'x', content: 'y' }], viewportWidth: 320, viewportHeight: 240 });
  } catch (e) {
    threw = true;
  }
  if (!threw) throw new Error('Should have thrown');
});

// Print results
let passing = 0;
for (const r of results) {
  const status = r.pass ? '✅' : '❌';
  console.log(`${status} Test ${r.id}: ${r.name}${r.pass ? '' : ' - ' + r.error}`);
  if (r.pass) passing++;
}
console.log(`\n${passing}/${results.length} protocol tests passing`);
