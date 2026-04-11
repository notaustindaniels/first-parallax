// Quick fix verification for tests 51 and 53
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const FIXTURES = '/private/tmp/claude/depthkit-test-fixtures';
const PAGE_DIR = path.resolve(__dirname, '../dist/page');
const PAGE_URL = `file://${path.join(PAGE_DIR, 'index.html')}`;

let browser, page;

async function freshPage() {
  if (page) await page.close().catch(() => {});
  page = await browser.newPage();
  await page.setViewport({ width: 320, height: 240, deviceScaleFactor: 1 });
  await page.goto(PAGE_URL, { waitUntil: 'load' });
}

async function initDepthkit() {
  await page.evaluate((c) => window.depthkit.init(c), { width: 320, height: 240 });
}

async function run() {
  browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files', '--disable-dev-shm-usage']
  });

  const red100 = path.join(FIXTURES, 'red_100x100.png');
  const blue100 = path.join(FIXTURES, 'blue_100x100.png');
  const green100 = path.join(FIXTURES, 'green_100x100.png');
  const dim150 = path.join(FIXTURES, 'dim150x90.png');
  const redPath = path.join(FIXTURES, 'red_100x75.png');

  // Test 51: check child count BEFORE teardown
  console.log('Test 51 fix: checking child count before teardown');
  await freshPage();
  await initDepthkit();
  const r51 = await page.evaluate(async (rp, bp, gp, d, t) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't51', slots: {
        floor: { position: [0,-2,-15], rotation: [-Math.PI/2,0,0], size: [8,40], textureSrc: rp },
        ceiling: { position: [0,2,-15], rotation: [Math.PI/2,0,0], size: [8,40], textureSrc: bp },
        left_wall: { position: [-4,0,-15], rotation: [0,Math.PI/2,0], size: [40,4], textureSrc: gp },
        right_wall: { position: [4,0,-15], rotation: [0,-Math.PI/2,0], size: [40,4], textureSrc: d },
        end_wall: { position: [0,0,-35], rotation: [0,0,0], size: [8,4], textureSrc: t }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't51');
    const count = g.children.length;  // capture BEFORE teardown
    return { success: r.success, count };
  }, red100, blue100, green100, dim150, redPath);
  console.log('  count:', r51.count, 'success:', r51.success);

  // Test 53: NaN serialization
  console.log('Test 53: NaN via page.evaluate');
  await freshPage();
  await initDepthkit();
  const r53 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't53', slots: { s: { position: [NaN, 0, -5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't53');
    const posX = g.children[0].position.x;
    return { success: r.success, posX, isNaN: Number.isNaN(posX), posXStr: String(posX) };
  }, redPath);
  console.log('  result:', JSON.stringify(r53));

  await browser.close();
}

run().catch(err => { console.error(err); process.exit(1); });
