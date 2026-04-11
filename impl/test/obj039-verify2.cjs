// OBJ-039 verification test script - Part 2 (tests not covered in part 1)
const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

const FIXTURES = '/private/tmp/claude/depthkit-test-fixtures';
const PAGE_DIR = path.resolve(__dirname, '../dist/page');
const PAGE_URL = `file://${path.join(PAGE_DIR, 'index.html')}`;

let browser, page;
let passed = 0, failed = 0, total = 0;

function assert(cond, msg) {
  total++;
  if (cond) { passed++; console.log(`  PASS: ${msg}`); }
  else { failed++; console.log(`  FAIL: ${msg}`); }
}

async function freshPage() {
  if (page) await page.close().catch(() => {});
  page = await browser.newPage();
  await page.setViewport({ width: 320, height: 240, deviceScaleFactor: 1 });
  await page.goto(PAGE_URL, { waitUntil: 'load' });
}

async function initDepthkit(w, h, extra) {
  const config = Object.assign({ width: w || 320, height: h || 240 }, extra || {});
  await page.evaluate((c) => window.depthkit.init(c), config);
}

const redPath = path.join(FIXTURES, 'red_100x75.png');
const red100 = path.join(FIXTURES, 'red_100x100.png');
const blue100 = path.join(FIXTURES, 'blue_100x100.png');
const green100 = path.join(FIXTURES, 'green_100x100.png');
const blue80 = path.join(FIXTURES, 'blue_80x60.png');
const green120 = path.join(FIXTURES, 'green_120x90.png');
const dim150 = path.join(FIXTURES, 'dim150x90.png');
const transpPath = path.join(FIXTURES, 'transparent_100x100.png');
const dataUri = fs.readFileSync(path.join(FIXTURES, 'tiny_data_uri.txt'), 'utf8');
const corruptPath = path.join(FIXTURES, 'corrupt.png');

async function run() {
  browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files', '--disable-dev-shm-usage']
  });

  // ── Test 15: POSIX absolute path ──
  console.log('Test 15: POSIX absolute path');
  await freshPage();
  await initDepthkit();
  const r15 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't15', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    return { status: r.slots.s.status };
  }, redPath);
  assert(r15.status === 'loaded', 'absolute POSIX path loads');

  // ── Test 16: file:// URL ──
  console.log('Test 16: file:// URL');
  await freshPage();
  await initDepthkit();
  const r16 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't16', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    return { status: r.slots.s.status };
  }, 'file://' + redPath);
  assert(r16.status === 'loaded', 'file:// URL loads');

  // ── Test 18: http/https not rejected ──
  console.log('Test 18: http/https not rejected');
  await freshPage();
  await initDepthkit();
  const r18 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 't18', slots: {
        a: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: 'http://example.com/img.png' },
        b: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: 'https://example.com/img.png' }
      }
    });
    return {
      aStatus: r.slots.a.status, aErr: r.slots.a.error || '',
      bStatus: r.slots.b.status, bErr: r.slots.b.error || ''
    };
  });
  assert(!r18.aErr.includes('Unsupported texture source format'), 'http not format-rejected');
  assert(!r18.bErr.includes('Unsupported texture source format'), 'https not format-rejected');

  // ── Test 21: dispose with magenta fallback ──
  console.log('Test 21: dispose with magenta fallback');
  await freshPage();
  await initDepthkit();
  const r21 = await page.evaluate(async (rp) => {
    await window.depthkit.setupScene({
      sceneId: 't21', slots: {
        valid: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        fail: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: '/nonexistent.png' }
      }
    });
    const r = window.depthkit.teardownScene('t21');
    return { meshes: r.meshesRemoved, textures: r.texturesDisposed, threw: false };
  }, redPath);
  assert(r21.threw === false, 'no throw');
  assert(r21.meshes === 2, 'meshesRemoved 2');
  assert(r21.textures === 1, 'texturesDisposed 1 (only valid)');

  // ── Test 25: after dispose, group removed from scene ──
  console.log('Test 25: group removed after dispose');
  await freshPage();
  await initDepthkit();
  const r25 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't25', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    const before = window.depthkit.scene.children.filter(c => c.name === 't25').length;
    window.depthkit.teardownScene('t25');
    const after = window.depthkit.scene.children.filter(c => c.name === 't25').length;
    return { before, after };
  }, redPath);
  assert(r25.before === 1, 'group existed');
  assert(r25.after === 0, 'group removed');

  // ── Test 29: magenta color on failed texture ──
  console.log('Test 29: magenta color');
  await freshPage();
  await initDepthkit();
  const r29 = await page.evaluate(async () => {
    await window.depthkit.setupScene({
      sceneId: 't29', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: '/nope.png' } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't29');
    return { color: g.children[0].material.color.getHex() };
  });
  assert(r29.color === 0xff00ff, 'magenta 0xff00ff');

  // ── Test 31: renderOrder defaults to 0 ──
  console.log('Test 31: renderOrder defaults 0');
  await freshPage();
  await initDepthkit();
  const r31 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't31', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't31');
    return { ro: g.children[0].renderOrder };
  }, redPath);
  assert(r31.ro === 0, 'renderOrder 0');

  // ── Test 32: renderOrder applied ──
  console.log('Test 32: renderOrder applied');
  await freshPage();
  await initDepthkit();
  const r32 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't32', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p, renderOrder: 7 } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't32');
    return { ro: g.children[0].renderOrder };
  }, redPath);
  assert(r32.ro === 7, 'renderOrder 7');

  // ── Test 33: large renderOrder ──
  console.log('Test 33: large renderOrder');
  await freshPage();
  await initDepthkit();
  const r33 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't33', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p, renderOrder: 999999 } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't33');
    return { ro: g.children[0].renderOrder };
  }, redPath);
  assert(r33.ro === 999999, 'renderOrder 999999');

  // ── Test 34: 3 distinct textures load in parallel ──
  console.log('Test 34: 3 parallel textures');
  await freshPage();
  await initDepthkit();
  const r34 = await page.evaluate(async (rp, bp, gp) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't34', slots: {
        a: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        b: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: bp },
        c: { position: [0,0,-15], rotation: [0,0,0], size: [4,4], textureSrc: gp }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't34');
    const names = g.children.map(c => c.name).sort();
    return {
      success: r.success,
      aS: r.slots.a.status, aW: r.slots.a.naturalWidth, aH: r.slots.a.naturalHeight,
      bS: r.slots.b.status, bW: r.slots.b.naturalWidth, bH: r.slots.b.naturalHeight,
      cS: r.slots.c.status, cW: r.slots.c.naturalWidth, cH: r.slots.c.naturalHeight,
      count: g.children.length, names
    };
  }, red100, blue80, green120);
  assert(r34.success === true, 'success');
  assert(r34.aS === 'loaded' && r34.aW === 100 && r34.aH === 100, 'a loaded 100x100');
  assert(r34.bS === 'loaded' && r34.bW === 80 && r34.bH === 60, 'b loaded 80x60');
  assert(r34.cS === 'loaded' && r34.cW === 120 && r34.cH === 90, 'c loaded 120x90');
  assert(r34.count === 3, '3 meshes');
  assert(JSON.stringify(r34.names) === '["a","b","c"]', 'names match');

  // ── Test 35: all textures fail ──
  console.log('Test 35: all textures fail');
  await freshPage();
  await initDepthkit();
  const r35 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 't35', slots: {
        a: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: '/a.png' },
        b: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: '/b.png' },
        c: { position: [0,0,-15], rotation: [0,0,0], size: [4,4], textureSrc: '/c.png' }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't35');
    const colors = g.children.map(c => c.material.color.getHex());
    return {
      success: r.success,
      aE: r.slots.a.status, bE: r.slots.b.status, cE: r.slots.c.status,
      aErr: (r.slots.a.error || '').length > 0,
      count: g.children.length, colors
    };
  });
  assert(r35.success === false, 'success false');
  assert(r35.aE === 'error' && r35.bE === 'error' && r35.cE === 'error', 'all error');
  assert(r35.aErr, 'has error message');
  assert(r35.count === 3, '3 meshes still');
  assert(r35.colors.every(c => c === 0xff00ff), 'all magenta');

  // ── Test 36: Windows path rejected ──
  console.log('Test 36: Windows path rejected');
  await freshPage();
  await initDepthkit();
  const r36 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 't36', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: 'C:\\images\\foo.png' } }
    });
    return { status: r.slots.s.status, error: r.slots.s.error };
  });
  assert(r36.status === 'error', 'error status');
  assert(r36.error && r36.error.includes('Unsupported texture source format'), 'correct error msg');

  // ── Test 38: corrupt file ──
  console.log('Test 38: corrupt file');
  await freshPage();
  await initDepthkit();
  const r38 = await page.evaluate(async (cp) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't38', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: cp } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't38');
    return { status: r.slots.s.status, err: (r.slots.s.error || '').length > 0, color: g.children[0].material.color.getHex() };
  }, corruptPath);
  assert(r38.status === 'error', 'error status');
  assert(r38.err, 'has error');
  assert(r38.color === 0xff00ff, 'magenta fallback');

  // ── Test 39: invalid data URI ──
  console.log('Test 39: invalid data URI');
  await freshPage();
  await initDepthkit();
  const r39 = await page.evaluate(async () => {
    const r = await window.depthkit.setupScene({
      sceneId: 't39', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: 'data:image/png;base64,NOT_VALID_BASE64!!!' } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't39');
    return { status: r.slots.s.status, hasColor: g.children[0].material.color.getHex() === 0xff00ff };
  });
  assert(r39.status === 'error', 'error on invalid b64');
  assert(r39.hasColor, 'magenta fallback');

  // ── Test 40: valid data URI ──
  console.log('Test 40: valid data URI');
  await freshPage();
  await initDepthkit();
  const r40 = await page.evaluate(async (uri) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't40', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: uri } }
    });
    return { status: r.slots.s.status, w: r.slots.s.naturalWidth, h: r.slots.s.naturalHeight };
  }, dataUri);
  assert(r40.status === 'loaded', 'loaded');
  assert(r40.w === 2 && r40.h === 2, '2x2');

  // ── Test 41: size [0,0] ──
  console.log('Test 41: size [0,0]');
  await freshPage();
  await initDepthkit();
  const r41 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't41', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [0,0], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't41');
    const params = g.children[0].geometry.parameters;
    return { success: r.success, w: params.width, h: params.height };
  }, redPath);
  assert(r41.success === true, 'success');
  assert(r41.w === 0 && r41.h === 0, 'size 0,0');

  // ── Test 42: dispose returns correct counts ──
  console.log('Test 42: dispose on group');
  await freshPage();
  await initDepthkit();
  const r42 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't42', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    const r = window.depthkit.teardownScene('t42');
    return { m: r.meshesRemoved, t: r.texturesDisposed, threw: false };
  }, redPath);
  assert(r42.threw === false, 'no throw');
  assert(r42.m > 0, 'meshesRemoved > 0');
  assert(r42.t > 0, 'texturesDisposed > 0');

  // ── Test 44: dimension fallback chain ──
  console.log('Test 44: dimension fallback');
  await freshPage();
  await initDepthkit();
  const r44 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't44', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    return { w: r.slots.s.naturalWidth, h: r.slots.s.naturalHeight };
  }, dim150);
  assert(r44.w === 150, 'naturalWidth 150');
  assert(r44.h === 90, 'naturalHeight 90');

  // ── Test 45: different cameras produce different frames ──
  console.log('Test 45: different cameras');
  await freshPage();
  await initDepthkit();
  const r45 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't45', slots: { s: { position: [0,0,-10], rotation: [0,0,0], size: [10,10], textureSrc: p } }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't45', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const fA = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't45', opacity: 1.0, camera: { position: [3,1,2], lookAt: [0,0,-10], fov: 50 } }] });
    const fB = document.getElementById('depthkit-canvas').toDataURL();
    return { differ: fA !== fB };
  }, red100);
  assert(r45.differ, 'different cameras produce different frames');

  // ── Test 47: mapping result ──
  console.log('Test 47: result mapping');
  await freshPage();
  await initDepthkit();
  const r47 = await page.evaluate(async (rp) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't47', slots: {
        valid: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        invalid: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: '/nope.png' }
      }
    });
    return {
      sceneId: r.sceneId,
      keys: Object.keys(r.slots).sort(),
      validStatus: r.slots.valid.status, validW: r.slots.valid.naturalWidth,
      invalidStatus: r.slots.invalid.status, invalidErr: (r.slots.invalid.error || '').length > 0,
      success: r.success
    };
  }, redPath);
  assert(r47.sceneId === 't47', 'sceneId matches');
  assert(JSON.stringify(r47.keys) === '["invalid","valid"]', 'slot keys match');
  assert(r47.validStatus === 'loaded' && r47.validW > 0, 'valid slot loaded');
  assert(r47.invalidStatus === 'error' && r47.invalidErr, 'invalid slot error');
  assert(r47.success === false, 'success false');

  // ── Test 51: tunnel 5 slots ──
  console.log('Test 51: tunnel 5 slots');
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
    // Render
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't51', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,-30], fov: 50 } }] });
    const f1 = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't51', opacity: 1.0, camera: { position: [0,0,-5], lookAt: [0,0,-30], fov: 50 } }] });
    const f2 = document.getElementById('depthkit-canvas').toDataURL();
    const td = window.depthkit.teardownScene('t51');
    return {
      success: r.success, count: g.children.length,
      allLoaded: Object.values(r.slots).every(s => s.status === 'loaded'),
      f1Len: f1.length, differ: f1 !== f2,
      meshes: td.meshesRemoved, textures: td.texturesDisposed
    };
  }, red100, blue100, green100, dim150, redPath);
  assert(r51.success === true, 'all loaded');
  assert(r51.count === 5, '5 meshes');
  assert(r51.allLoaded, 'all slots loaded');
  assert(r51.f1Len > 200, 'non-black frame');
  assert(r51.differ, 'camera push changes frame');
  assert(r51.meshes === 5, 'meshesRemoved 5');
  assert(r51.textures === 5, 'texturesDisposed 5');

  // ── Test 52: stage 3 slots ──
  console.log('Test 52: stage 3 slots');
  await freshPage();
  await initDepthkit();
  const r52 = await page.evaluate(async (rp, bp, gp) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't52', slots: {
        backdrop: { position: [0,0,-30], rotation: [0,0,0], size: [50,28], textureSrc: rp },
        floor: { position: [0,-3,-15], rotation: [-Math.PI/2,0,0], size: [50,30], textureSrc: bp },
        subject: { position: [0,0,-5], rotation: [0,0,0], size: [4,6], textureSrc: gp, transparent: true }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't52');
    const subj = g.children.find(c => c.name === 'subject');
    const back = g.children.find(c => c.name === 'backdrop');
    const fl = g.children.find(c => c.name === 'floor');
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't52', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const frame = document.getElementById('depthkit-canvas').toDataURL();
    return {
      allLoaded: Object.values(r.slots).every(s => s.status === 'loaded'),
      subjTransp: subj.material.transparent, subjAlpha: subj.material.alphaTest,
      backTransp: back.material.transparent, floorTransp: fl.material.transparent,
      frameLen: frame.length
    };
  }, red100, blue100, transpPath);
  assert(r52.allLoaded, 'all loaded');
  assert(r52.subjTransp === true && r52.subjAlpha === 0.01, 'subject transparent');
  assert(r52.backTransp === false && r52.floorTransp === false, 'others opaque');
  assert(r52.frameLen > 200, 'non-black');

  // ── Test 53: NaN position ──
  console.log('Test 53: NaN position');
  await freshPage();
  await initDepthkit();
  const r53 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't53', slots: { s: { position: [NaN, 0, -5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't53');
    return { success: r.success, posX: g.children[0].position.x };
  }, redPath);
  assert(r53.success === true, 'no throw');
  assert(isNaN(r53.posX), 'position.x is NaN');

  // ── Test 54: same renderOrder ──
  console.log('Test 54: same renderOrder');
  await freshPage();
  await initDepthkit();
  const r54 = await page.evaluate(async (rp, bp) => {
    const r = await window.depthkit.setupScene({
      sceneId: 't54', slots: {
        a: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp, renderOrder: 3 },
        b: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: bp, renderOrder: 3 }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't54');
    return {
      success: r.success,
      aRO: g.children.find(c => c.name === 'a').renderOrder,
      bRO: g.children.find(c => c.name === 'b').renderOrder
    };
  }, red100, blue100);
  assert(r54.success === true, 'success');
  assert(r54.aRO === 3 && r54.bRO === 3, 'both renderOrder 3');

  // ── Test 55: negative size ──
  console.log('Test 55: negative size');
  await freshPage();
  await initDepthkit();
  const r55 = await page.evaluate(async (p) => {
    try {
      const r = await window.depthkit.setupScene({
        sceneId: 't55', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [-5,-3], textureSrc: p } }
      });
      const g = window.depthkit.scene.children.find(c => c.name === 't55');
      return { threw: false, exists: g.children.length > 0 };
    } catch(e) {
      return { threw: true };
    }
  }, redPath);
  assert(r55.threw === false, 'no throw');
  assert(r55.exists, 'mesh exists');

  // ── Test 58: fog applied during rendering ──
  console.log('Test 58: fog rendering');
  await freshPage();
  await initDepthkit(320, 240, { clearColor: '#000000' });
  const r58 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'fog1', fog: { color: '#000000', near: 5, far: 30 },
      slots: { s: { position: [0,0,-25], rotation: [0,0,0], size: [10,10], textureSrc: p } }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'fog1', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const fFog = document.getElementById('depthkit-canvas').toDataURL();
    window.depthkit.teardownScene('fog1');
    await window.depthkit.setupScene({
      sceneId: 'nofog', fog: null,
      slots: { s: { position: [0,0,-25], rotation: [0,0,0], size: [10,10], textureSrc: p } }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'nofog', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const fNoFog = document.getElementById('depthkit-canvas').toDataURL();
    return { differ: fFog !== fNoFog };
  }, path.join(FIXTURES, 'bright_green_100x100.png'));
  assert(r58.differ, 'fog vs no-fog differs');

  // ── Test 59: fogImmune rendering ──
  console.log('Test 59: fogImmune');
  await freshPage();
  await initDepthkit();
  const r59 = await page.evaluate(async (rp, bp) => {
    await window.depthkit.setupScene({
      sceneId: 't59', fog: { color: '#000000', near: 1, far: 10 },
      slots: {
        immune: { position: [0,1,-20], rotation: [0,0,0], size: [4,4], textureSrc: rp, fogImmune: true },
        normal: { position: [0,-1,-20], rotation: [0,0,0], size: [4,4], textureSrc: bp, fogImmune: false }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't59');
    const im = g.children.find(c => c.name === 'immune');
    const nm = g.children.find(c => c.name === 'normal');
    return { immFog: im.material.fog, normFog: nm.material.fog };
  }, red100, blue100);
  assert(r59.immFog === false, 'immune fog false');
  assert(r59.normFog === true, 'normal fog true');

  // ── Test 60: E2E full cycle ──
  console.log('Test 60: E2E full cycle');
  await freshPage();
  await initDepthkit(320, 240, { clearColor: '#000000' });
  const r60 = await page.evaluate(async (p) => {
    const r = await window.depthkit.setupScene({
      sceneId: 'e2e_test',
      slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [10,10], textureSrc: p } }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'e2e_test', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const frame = document.getElementById('depthkit-canvas').toDataURL();
    const td = window.depthkit.teardownScene('e2e_test');
    const ids = window.depthkit.getActiveSceneIds();
    return {
      success: r.success, status: r.slots.s.status,
      frameLen: frame.length,
      m: td.meshesRemoved, t: td.texturesDisposed,
      idsLen: ids.length
    };
  }, path.join(FIXTURES, 'bright_green_100x100.png'));
  assert(r60.success === true, 'success');
  assert(r60.status === 'loaded', 'loaded');
  assert(r60.frameLen > 200, 'non-black frame');
  assert(r60.m === 1, 'meshesRemoved 1');
  assert(r60.t === 1, 'texturesDisposed 1');
  assert(r60.idsLen === 0, 'no active scenes');

  // ── Test 61: two coexisting scenes ──
  console.log('Test 61: two coexisting scenes');
  await freshPage();
  await initDepthkit();
  const r61 = await page.evaluate(async (rp, bp) => {
    await window.depthkit.setupScene({
      sceneId: 'scene_a', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [10,10], textureSrc: rp } }
    });
    await window.depthkit.setupScene({
      sceneId: 'scene_b', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [10,10], textureSrc: bp } }
    });
    const ids = window.depthkit.getActiveSceneIds();
    await window.depthkit.renderComposite({ passes: [
      { sceneId: 'scene_a', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } },
      { sceneId: 'scene_b', opacity: 0.5, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }
    ] });
    const frame = document.getElementById('depthkit-canvas').toDataURL();
    window.depthkit.teardownScene('scene_a');
    window.depthkit.teardownScene('scene_b');
    return { ids, frameLen: frame.length };
  }, red100, blue100);
  assert(JSON.stringify(r61.ids) === '["scene_a","scene_b"]', 'two active scenes');
  assert(r61.frameLen > 200, 'multi-pass frame rendered');

  // ── Test 62: map null for fallback ──
  console.log('Test 62: map null for fallback');
  await freshPage();
  await initDepthkit();
  const r62 = await page.evaluate(async (rp) => {
    await window.depthkit.setupScene({
      sceneId: 't62', slots: {
        valid: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        fail: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: '/nope.png' }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't62');
    const v = g.children.find(c => c.name === 'valid');
    const f = g.children.find(c => c.name === 'fail');
    return { validMap: v.material.map !== null, failMap: f.material.map === null };
  }, red100);
  assert(r62.validMap, 'valid map non-null');
  assert(r62.failMap, 'fail map null');

  // ── Test 63: all FrontSide ──
  console.log('Test 63: all FrontSide');
  await freshPage();
  await initDepthkit();
  const r63 = await page.evaluate(async (rp, tp) => {
    await window.depthkit.setupScene({
      sceneId: 't63', slots: {
        opaque: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        transp: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: tp, transparent: true },
        foggy: { position: [0,0,-15], rotation: [0,0,0], size: [4,4], textureSrc: rp, fogImmune: true }
      }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 't63');
    return { sides: g.children.map(c => c.material.side) };
  }, red100, transpPath);
  assert(r63.sides.every(s => s === 0), 'all FrontSide');

  // ── Test 64: scene ID reuse ──
  console.log('Test 64: scene ID reuse');
  await freshPage();
  await initDepthkit();
  const r64 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 'reusable', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    window.depthkit.teardownScene('reusable');
    const r = await window.depthkit.setupScene({
      sceneId: 'reusable', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    const g = window.depthkit.scene.children.find(c => c.name === 'reusable');
    return { success: r.success, exists: !!g, count: g.children.length };
  }, redPath);
  assert(r64.success === true, 'reuse success');
  assert(r64.exists && r64.count === 1, 'new group exists');

  // ── Test 65: tunnel perspective ──
  console.log('Test 65: tunnel perspective');
  await freshPage();
  page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });
  await initDepthkit(640, 480);
  const r65 = await page.evaluate(async (rp, bp, gp, dp) => {
    await window.depthkit.setupScene({
      sceneId: 't65', slots: {
        floor: { position: [0,-2,-15], rotation: [-Math.PI/2,0,0], size: [8,40], textureSrc: rp },
        left: { position: [-4,0,-15], rotation: [0,Math.PI/2,0], size: [40,4], textureSrc: bp },
        right: { position: [4,0,-15], rotation: [0,-Math.PI/2,0], size: [40,4], textureSrc: gp },
        end: { position: [0,0,-35], rotation: [0,0,0], size: [8,4], textureSrc: dp }
      }
    });
    const cam = (z) => ({ position: [0,0,z], lookAt: [0,0,-30], fov: 50 });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't65', opacity: 1.0, camera: cam(5) }] });
    const f1 = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't65', opacity: 1.0, camera: cam(-10) }] });
    const f2 = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't65', opacity: 1.0, camera: cam(-20) }] });
    const f3 = document.getElementById('depthkit-canvas').toDataURL();
    return { d12: f1 !== f2, d13: f1 !== f3, d23: f2 !== f3, f1L: f1.length };
  }, red100, blue100, green100, dim150);
  assert(r65.d12 && r65.d13 && r65.d23, 'all 3 frames distinct');
  assert(r65.f1L > 200, 'not all-black');

  // ── Test 66: plane rotations ──
  console.log('Test 66: plane rotations');
  await freshPage();
  page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });
  await initDepthkit(640, 480);
  const r66 = await page.evaluate(async (rp, bp, gp) => {
    await window.depthkit.setupScene({
      sceneId: 't66', slots: {
        floor: { position: [0,-2,-10], rotation: [-Math.PI/2,0,0], size: [8,20], textureSrc: rp },
        left: { position: [-4,0,-10], rotation: [0,Math.PI/2,0], size: [20,4], textureSrc: bp },
        right: { position: [4,0,-10], rotation: [0,-Math.PI/2,0], size: [20,4], textureSrc: gp }
      }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't66', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,-15], fov: 60 } }] });
    const frame = document.getElementById('depthkit-canvas').toDataURL();
    return { len: frame.length };
  }, red100, blue100, green100);
  assert(r66.len > 200, 'visible planes');

  // ── Test 68: null fog ──
  console.log('Test 68: null fog');
  await freshPage();
  await initDepthkit();
  const r68 = await page.evaluate(async (p) => {
    await window.depthkit.setupScene({
      sceneId: 't68a', fog: null,
      slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't68a', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const fog1 = window.depthkit.scene.fog;
    window.depthkit.teardownScene('t68a');
    await window.depthkit.setupScene({
      sceneId: 't68b',
      slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: p } }
    });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 't68b', opacity: 1.0, camera: { position: [0,0,5], lookAt: [0,0,0], fov: 50 } }] });
    const fog2 = window.depthkit.scene.fog;
    return { fog1: fog1, fog2: fog2 };
  }, redPath);
  assert(r68.fog1 === null, 'fog null with fog:null');
  assert(r68.fog2 === null, 'fog null with fog omitted');

  // ── Test 74: opacity restored after multi-pass ──
  console.log('Test 74: opacity restored');
  await freshPage();
  await initDepthkit();
  const r74 = await page.evaluate(async (rp, bp) => {
    await window.depthkit.setupScene({
      sceneId: 'sa', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [10,10], textureSrc: rp } }
    });
    await window.depthkit.setupScene({
      sceneId: 'sb', slots: { s: { position: [0,0,-5], rotation: [0,0,0], size: [10,10], textureSrc: bp } }
    });
    const cam = { position: [0,0,5], lookAt: [0,0,0], fov: 50 };
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'sa', opacity: 1.0, camera: cam }] });
    const before = document.getElementById('depthkit-canvas').toDataURL();
    await window.depthkit.renderComposite({ passes: [
      { sceneId: 'sa', opacity: 1.0, camera: cam },
      { sceneId: 'sb', opacity: 0.5, camera: cam }
    ] });
    await window.depthkit.renderComposite({ passes: [{ sceneId: 'sa', opacity: 1.0, camera: cam }] });
    const after = document.getElementById('depthkit-canvas').toDataURL();
    return { match: before === after };
  }, red100, blue100);
  assert(r74.match, 'frames match after multi-pass');

  // ── Test 75: 3 slots disposal counts ──
  console.log('Test 75: 3-slot disposal');
  await freshPage();
  await initDepthkit();
  const r75 = await page.evaluate(async (rp, bp, gp) => {
    await window.depthkit.setupScene({
      sceneId: 't75', slots: {
        a: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        b: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: bp },
        c: { position: [0,0,-15], rotation: [0,0,0], size: [4,4], textureSrc: gp }
      }
    });
    const r = window.depthkit.teardownScene('t75');
    return { m: r.meshesRemoved, t: r.texturesDisposed };
  }, red100, blue100, green100);
  assert(r75.m === 3, 'meshesRemoved 3');
  assert(r75.t === 3, 'texturesDisposed 3');

  // ── Test 76: mixed valid/fallback disposal ──
  console.log('Test 76: mixed disposal');
  await freshPage();
  await initDepthkit();
  const r76 = await page.evaluate(async (rp) => {
    await window.depthkit.setupScene({
      sceneId: 't76', slots: {
        valid: { position: [0,0,-5], rotation: [0,0,0], size: [4,4], textureSrc: rp },
        fail1: { position: [0,0,-10], rotation: [0,0,0], size: [4,4], textureSrc: '/x.png' },
        fail2: { position: [0,0,-15], rotation: [0,0,0], size: [4,4], textureSrc: '/y.png' }
      }
    });
    const r = window.depthkit.teardownScene('t76');
    return { m: r.meshesRemoved, t: r.texturesDisposed };
  }, red100);
  assert(r76.m === 3, 'meshesRemoved 3');
  assert(r76.t === 1, 'texturesDisposed 1');

  // Summary
  console.log('');
  console.log(`Results: ${passed}/${total} passed, ${failed} failed`);
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Fatal:', err);
  if (browser) browser.close();
  process.exit(1);
});
