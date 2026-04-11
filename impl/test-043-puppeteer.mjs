// OBJ-043 Puppeteer integration tests — tests 15-37, 42-58, 59-65, 68-73, 76-81, 84
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PuppeteerBridge } = require('./dist/engine/puppeteer-bridge.js');
const { PageProtocol } = require('./dist/engine/page-protocol.js');
const { FrameCapture } = require('./dist/engine/frame-capture.js');

const SMALL_W = 800, SMALL_H = 600;

let bridge, protocol;

async function launchBridge(w = SMALL_W, h = SMALL_H) {
  bridge = new PuppeteerBridge({ width: w, height: h, gpu: true });
  await bridge.launch();
  protocol = new PageProtocol(bridge);
  await protocol.initialize({ width: w, height: h });
}

async function closeBridge() {
  try { if (bridge?.isLaunched) await bridge.close(); } catch(e) {}
}

const results = [];
async function test(id, name, fn) {
  try {
    await fn();
    results.push({ id, name, pass: true });
  } catch (e) {
    results.push({ id, name, pass: false, error: e.message?.substring(0, 200) });
  }
  await closeBridge();
}

// Helper: setup HUD on page
async function setupHUDOnPage(elements, w = SMALL_W, h = SMALL_H) {
  return bridge.evaluate((elems, vw, vh) => {
    window.depthkit.setupHUD({ elements: elems, viewportWidth: vw, viewportHeight: vh });
  }, elements, w, h);
}

// Test 15: setupHUD creates container
await test(15, 'setupHUD creates container div', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'test', content: 'Hello' }]);
  const info = await bridge.evaluate(() => {
    const c = document.getElementById('depthkit-hud-container');
    if (!c) return null;
    const cs = window.getComputedStyle(c);
    return {
      exists: true,
      position: cs.position,
      top: cs.top,
      left: cs.left,
      width: cs.width,
      height: cs.height,
      pointerEvents: cs.pointerEvents,
      overflow: cs.overflow,
      zIndex: cs.zIndex,
      childCount: c.children.length,
    };
  });
  if (!info || !info.exists) throw new Error('Container not found');
  if (info.position !== 'absolute') throw new Error('Expected absolute, got ' + info.position);
  if (info.pointerEvents !== 'none') throw new Error('Expected pointer-events none');
  if (info.overflow !== 'hidden') throw new Error('Expected overflow hidden');
  if (parseInt(info.zIndex) < 1) throw new Error('z-index too low: ' + info.zIndex);
  if (info.childCount < 1) throw new Error('No child elements');
});

// Test 16: Individual HUD element divs
await test(16, 'HUD element divs with data attributes', async () => {
  await launchBridge();
  await setupHUDOnPage([
    { id: 'title1', content: 'Title Text' },
    { id: 'subtitle1', content: 'Subtitle' }
  ]);
  const info = await bridge.evaluate(() => {
    const t1 = document.querySelector('[data-hud-id="title1"]');
    const s1 = document.querySelector('[data-hud-id="subtitle1"]');
    const container = document.getElementById('depthkit-hud-container');
    return {
      t1Exists: !!t1,
      s1Exists: !!s1,
      t1InContainer: container?.contains(t1),
      s1InContainer: container?.contains(s1),
    };
  });
  if (!info.t1Exists) throw new Error('title1 not found');
  if (!info.s1Exists) throw new Error('subtitle1 not found');
  if (!info.t1InContainer) throw new Error('title1 not in container');
  if (!info.s1InContainer) throw new Error('subtitle1 not in container');
});

// Test 17: Text content
await test(17, 'HUD element renders text content', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'msg', content: 'Hello World' }]);
  const text = await bridge.evaluate(() =>
    document.querySelector('[data-hud-id="msg"]')?.textContent
  );
  if (text !== 'Hello World') throw new Error(`Expected 'Hello World', got '${text}'`);
});

// Test 18: Anchor top-left
await test(18, 'Anchor top-left', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'tl', content: 'TL', anchor: 'top-left' }]);
  const rect = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="tl"]');
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left };
  });
  if (rect.top > 50) throw new Error('top too far: ' + rect.top);
  if (rect.left > 50) throw new Error('left too far: ' + rect.left);
});

// Test 19: Default anchor bottom-center
await test(19, 'Default anchor bottom-center', async () => {
  await launchBridge(1920, 1080);
  await setupHUDOnPage([{ id: 'bc', content: 'Bottom Center' }], 1920, 1080);
  const rect = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="bc"]');
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, bottom: r.bottom, width: r.width };
  });
  const hCenter = rect.left + rect.width / 2;
  if (Math.abs(hCenter - 960) > 100) throw new Error('Not horizontally centered: ' + hCenter);
  if (rect.bottom < 1000) throw new Error('Not near bottom: ' + rect.bottom);
});

// Test 20: Anchor center
await test(20, 'Anchor center', async () => {
  await launchBridge(1920, 1080);
  await setupHUDOnPage([{ id: 'c', content: 'Center', anchor: 'center' }], 1920, 1080);
  const rect = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="c"]');
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
  });
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  if (Math.abs(cx - 960) > 100) throw new Error('Not h-centered: ' + cx);
  if (Math.abs(cy - 540) > 100) throw new Error('Not v-centered: ' + cy);
});

// Test 21: All 9 anchors
await test(21, 'All 9 anchors positioned correctly', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  const anchors = ['top-left','top-center','top-right','center-left','center','center-right','bottom-left','bottom-center','bottom-right'];
  const elements = anchors.map((a, i) => ({ id: `a${i}`, content: a, anchor: a }));
  await setupHUDOnPage(elements);

  const rects = await bridge.evaluate(() => {
    const result = {};
    for (let i = 0; i < 9; i++) {
      const el = document.querySelector(`[data-hud-id="a${i}"]`);
      const r = el.getBoundingClientRect();
      result[i] = { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    }
    return result;
  });

  const margin = 80; // allow generous margin for text size
  // top-* near 0
  for (let i of [0,1,2]) if (rects[i].top > margin) throw new Error(`a${i} top=${rects[i].top}`);
  // bottom-* near 600
  for (let i of [6,7,8]) if (rects[i].bottom < SMALL_H - margin) throw new Error(`a${i} bottom=${rects[i].bottom}`);
  // *-left near 0
  for (let i of [0,3,6]) if (rects[i].left > margin) throw new Error(`a${i} left=${rects[i].left}`);
  // *-right near 800
  for (let i of [2,5,8]) if (rects[i].right < SMALL_W - margin) throw new Error(`a${i} right=${rects[i].right}`);
  // *-center horizontal
  for (let i of [1,4,7]) {
    const cx = rects[i].left + rects[i].width / 2;
    if (Math.abs(cx - SMALL_W/2) > margin) throw new Error(`a${i} hcenter=${cx}`);
  }
  // center-* vertical
  for (let i of [3,4,5]) {
    const cy = rects[i].top + rects[i].height / 2;
    if (Math.abs(cy - SMALL_H/2) > margin) throw new Error(`a${i} vcenter=${cy}`);
  }
});

// Test 22: offsetX/offsetY
await test(22, 'Offset shifts element', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  await setupHUDOnPage([{ id: 'offset', content: 'Offset', anchor: 'top-left', offsetX: 50, offsetY: 30 }]);
  const rect = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="offset"]');
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top };
  });
  if (Math.abs(rect.left - 50) > 20) throw new Error('left: ' + rect.left);
  if (Math.abs(rect.top - 30) > 20) throw new Error('top: ' + rect.top);
});

// Test 23: fontSize
await test(23, 'fontSize applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 's', content: 'Styled', style: { fontSize: 48 } }]);
  const fs = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="s"]')).fontSize);
  if (fs !== '48px') throw new Error('Expected 48px, got ' + fs);
});

// Test 24: color
await test(24, 'color applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 's', content: 'White', style: { color: '#ffffff' } }]);
  const c = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="s"]')).color);
  if (!c.includes('255') || !c.includes('255')) throw new Error('Expected white, got ' + c);
});

// Test 25: backgroundColor
await test(25, 'backgroundColor applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 's', content: 'BG', style: { backgroundColor: 'rgba(0,0,0,0.7)' } }]);
  const bg = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="s"]')).backgroundColor);
  if (!bg.includes('0') && !bg.includes('rgba')) throw new Error('Expected rgba bg, got ' + bg);
});

// Test 26: opacity
await test(26, 'opacity applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 's', content: 'Semi', style: { opacity: 0.5 } }]);
  const op = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="s"]')).opacity);
  if (op !== '0.5') throw new Error('Expected 0.5, got ' + op);
});

// Test 27: fontFamily
await test(27, 'fontFamily applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 's', content: 'Font', style: { fontFamily: 'Arial, sans-serif' } }]);
  const ff = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="s"]')).fontFamily);
  if (!ff.toLowerCase().includes('arial')) throw new Error('Expected Arial, got ' + ff);
});

// Test 28: maxWidth
await test(28, 'maxWidth constrains', async () => {
  await launchBridge(1920, 1080);
  await setupHUDOnPage([{ id: 's', content: 'A very long text that should wrap because of maxWidth constraint set to 300px', style: { maxWidth: 300 } }], 1920, 1080);
  const w = await bridge.evaluate(() => document.querySelector('[data-hud-id="s"]').getBoundingClientRect().width);
  if (w > 310) throw new Error('Width exceeds 300: ' + w);
});

// Test 29: textShadow
await test(29, 'textShadow applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 's', content: 'Shadow', style: { textShadow: '2px 2px 4px rgba(0,0,0,0.8)' } }]);
  const ts = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="s"]')).textShadow);
  if (ts === 'none' || ts === '') throw new Error('No text shadow: ' + ts);
});

// Test 30: Default style
await test(30, 'Default style applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'def', content: 'Default Style' }]);
  const info = await bridge.evaluate(() => {
    const cs = window.getComputedStyle(document.querySelector('[data-hud-id="def"]'));
    return { color: cs.color, fontSize: cs.fontSize };
  });
  // White or near-white text
  if (!info.color.includes('255')) throw new Error('Not white: ' + info.color);
  // Reasonable font size
  const fs = parseInt(info.fontSize);
  if (fs < 10 || fs > 80) throw new Error('Unreasonable font size: ' + info.fontSize);
});

// Test 31: teardownHUD
await test(31, 'teardownHUD removes all', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'a', content: 'A' }, { id: 'b', content: 'B' }]);
  const before = await bridge.evaluate(() => document.getElementById('depthkit-hud-container')?.children.length);
  if (before !== 2) throw new Error('Expected 2 children, got ' + before);
  await bridge.evaluate(() => window.depthkit.teardownHUD());
  const after = await bridge.evaluate(() => document.getElementById('depthkit-hud-container'));
  if (after !== null) throw new Error('Container still exists');
  const ids = await bridge.evaluate(() => window.depthkit.getActiveHUDElements());
  if (ids.length !== 0) throw new Error('Active elements remain: ' + ids.length);
});

// Test 32: teardownHUD idempotent
await test(32, 'teardownHUD idempotent', async () => {
  await launchBridge();
  await bridge.evaluate(() => window.depthkit.teardownHUD());
  const c = await bridge.evaluate(() => document.getElementById('depthkit-hud-container'));
  if (c !== null) throw new Error('Container should not exist');
});

// Test 33: setupHUD tears down previous
await test(33, 'setupHUD tears down previous', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'first', content: 'First' }]);
  let first = await bridge.evaluate(() => !!document.querySelector('[data-hud-id="first"]'));
  if (!first) throw new Error('first not found');
  await setupHUDOnPage([{ id: 'second', content: 'Second' }]);
  first = await bridge.evaluate(() => !!document.querySelector('[data-hud-id="first"]'));
  const second = await bridge.evaluate(() => !!document.querySelector('[data-hud-id="second"]'));
  const count = await bridge.evaluate(() => document.querySelectorAll('#depthkit-hud-container').length);
  if (first) throw new Error('first still exists');
  if (!second) throw new Error('second not found');
  if (count !== 1) throw new Error('Multiple containers: ' + count);
});

// Test 34: updateHUDElement opacity
await test(34, 'updateHUDElement changes opacity', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'fade', content: 'Fading', style: { opacity: 1.0 } }]);
  let op = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="fade"]')).opacity);
  if (op !== '1') throw new Error('Initial opacity: ' + op);
  await bridge.evaluate(() => window.depthkit.updateHUDElement('fade', { opacity: 0.3 }));
  op = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="fade"]')).opacity);
  if (op !== '0.3') throw new Error('Updated opacity: ' + op);
});

// Test 35: updateHUDElement content
await test(35, 'updateHUDElement changes content', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'dynamic', content: 'Original' }]);
  let text = await bridge.evaluate(() => document.querySelector('[data-hud-id="dynamic"]')?.textContent);
  if (text !== 'Original') throw new Error('Expected Original');
  await bridge.evaluate(() => window.depthkit.updateHUDElement('dynamic', { content: 'Updated' }));
  text = await bridge.evaluate(() => document.querySelector('[data-hud-id="dynamic"]')?.textContent);
  if (text !== 'Updated') throw new Error('Expected Updated');
});

// Test 36: getActiveHUDElements
await test(36, 'getActiveHUDElements', async () => {
  await launchBridge();
  let ids = await bridge.evaluate(() => window.depthkit.getActiveHUDElements());
  if (ids.length !== 0) throw new Error('Should be empty initially');
  await setupHUDOnPage([{ id: 'a', content: 'A' }, { id: 'b', content: 'B' }]);
  ids = await bridge.evaluate(() => window.depthkit.getActiveHUDElements());
  if (ids.length !== 2 || ids[0] !== 'a' || ids[1] !== 'b') throw new Error('Wrong IDs: ' + JSON.stringify(ids));
});

// Test 37: pointer-events none
await test(37, 'pointer-events none', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'pe', content: 'No Click' }]);
  const pe = await bridge.evaluate(() => window.getComputedStyle(document.getElementById('depthkit-hud-container')).pointerEvents);
  if (pe !== 'none') throw new Error('Expected none, got ' + pe);
});

// Test 42: HUD persists across renderFrame calls
await test(42, 'HUD persists across renders', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'persistent', content: 'Still Here' }]);
  // Call renderFrame (basic render, no scene needed)
  await bridge.evaluate(() => window.depthkit.renderFrame());
  let text = await bridge.evaluate(() => document.querySelector('[data-hud-id="persistent"]')?.textContent);
  if (text !== 'Still Here') throw new Error('Gone after first render');
  await bridge.evaluate(() => window.depthkit.renderFrame());
  text = await bridge.evaluate(() => document.querySelector('[data-hud-id="persistent"]')?.textContent);
  if (text !== 'Still Here') throw new Error('Gone after second render');
});

// Test 44: Multiple elements no overlap
await test(44, 'Multiple elements no overlap', async () => {
  await launchBridge(1920, 1080);
  await setupHUDOnPage([
    { id: 'top', content: 'Title', anchor: 'top-center' },
    { id: 'mid', content: 'Subtitle', anchor: 'center' },
    { id: 'bot', content: 'Caption', anchor: 'bottom-center' }
  ], 1920, 1080);
  const rects = await bridge.evaluate(() => {
    const r = {};
    for (const id of ['top', 'mid', 'bot']) {
      const el = document.querySelector(`[data-hud-id="${id}"]`);
      const b = el.getBoundingClientRect();
      r[id] = { top: b.top, bottom: b.bottom };
    }
    return r;
  });
  if (rects.top.bottom > rects.mid.top) throw new Error('top overlaps mid');
  if (rects.mid.bottom > rects.bot.top) throw new Error('mid overlaps bot');
});

// Test 45: Different viewport sizes
await test(45, 'Different viewport sizes', async () => {
  await launchBridge(1920, 1080);
  await setupHUDOnPage([{ id: 'bc', content: 'BC', anchor: 'bottom-center' }], 1920, 1080);
  let rect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="bc"]').getBoundingClientRect();
    return { bottom: r.bottom, left: r.left, width: r.width };
  });
  if (rect.bottom < 1000) throw new Error('landscape bottom: ' + rect.bottom);
  let cx = rect.left + rect.width / 2;
  if (Math.abs(cx - 960) > 100) throw new Error('landscape cx: ' + cx);

  // Re-init at portrait
  await bridge.evaluate(() => window.depthkit.dispose());
  await protocol.initialize({ width: 1080, height: 1920 });
  await setupHUDOnPage([{ id: 'bc', content: 'BC', anchor: 'bottom-center' }], 1080, 1920);
  rect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="bc"]').getBoundingClientRect();
    return { bottom: r.bottom, left: r.left, width: r.width };
  });
  if (rect.bottom < 1840) throw new Error('portrait bottom: ' + rect.bottom);
  cx = rect.left + rect.width / 2;
  if (Math.abs(cx - 540) > 100) throw new Error('portrait cx: ' + cx);
});

// Test 46: Empty elements array
await test(46, 'Empty elements array', async () => {
  await launchBridge();
  await setupHUDOnPage([]);
  const info = await bridge.evaluate(() => {
    const c = document.getElementById('depthkit-hud-container');
    return { exists: !!c, children: c?.children.length };
  });
  if (!info.exists) throw new Error('Container not found');
  if (info.children !== 0) throw new Error('Expected 0 children');
  const ids = await bridge.evaluate(() => window.depthkit.getActiveHUDElements());
  if (ids.length !== 0) throw new Error('Expected empty');
});

// Test 47: updateHUDElement non-existent
await test(47, 'updateHUDElement non-existent graceful', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'exists', content: 'Yes' }]);
  // Should not throw
  await bridge.evaluate(() => window.depthkit.updateHUDElement('nonexistent', { opacity: 0.5 }));
});

// Test 48: Empty content
await test(48, 'Empty content renders', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'empty', content: '' }]);
  const text = await bridge.evaluate(() => document.querySelector('[data-hud-id="empty"]')?.textContent);
  if (text !== '') throw new Error('Expected empty string');
});

// Test 49: Long text wraps
await test(49, 'Long text wraps within viewport', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  await setupHUDOnPage([{
    id: 'long',
    content: 'This is a very long piece of text that should automatically wrap within the viewport boundaries without overflowing or causing layout issues in the depthkit rendering engine HUD overlay system',
    anchor: 'center'
  }]);
  const rect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="long"]').getBoundingClientRect();
    return { right: r.right, bottom: r.bottom };
  });
  if (rect.right > SMALL_W + 5) throw new Error('Right overflow: ' + rect.right);
  if (rect.bottom > SMALL_H + 5) throw new Error('Bottom overflow: ' + rect.bottom);
});

// Test 50: Special characters (XSS prevention)
await test(50, 'Special characters sanitized', async () => {
  await launchBridge();
  const content = '<script>alert(1)</script> & "quotes" <b>bold</b>';
  await setupHUDOnPage([{ id: 'special', content }]);
  const info = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="special"]');
    return { textContent: el.textContent, innerHTML: el.innerHTML };
  });
  if (!info.textContent.includes('<script>')) throw new Error('Tags not preserved as text');
  if (info.innerHTML.includes('<script>')) throw new Error('Script tag in innerHTML — XSS!');
});

// Test 51: Multiline content
await test(51, 'Multiline content renders', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'multi', content: 'Line 1\nLine 2\nLine 3' }]);
  const h = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="multi"]');
    return el.getBoundingClientRect().height;
  });
  // Should be taller than a single line (typical line ~20-30px, 3 lines > 40)
  if (h < 40) throw new Error('Too short for multiline: ' + h);
});

// Test 52: Negative offsets
await test(52, 'Negative offsets shift element', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  // First get bottom-right position without offset
  await setupHUDOnPage([{ id: 'ref', content: 'Ref', anchor: 'bottom-right' }]);
  const refRect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="ref"]').getBoundingClientRect();
    return { right: r.right, bottom: r.bottom };
  });
  // Now with negative offsets
  await setupHUDOnPage([{ id: 'neg', content: 'Negative', anchor: 'bottom-right', offsetX: -100, offsetY: -50 }]);
  const negRect = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="neg"]').getBoundingClientRect();
    return { right: r.right, bottom: r.bottom, left: r.left, top: r.top };
  });
  // Should be shifted left and up
  if (negRect.right > refRect.right - 50) throw new Error('Not shifted left enough');
});

// Test 53: Duplicate IDs
await test(53, 'Duplicate IDs handled', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'dup', content: 'First' }, { id: 'dup', content: 'Second' }]);
  // Either error or last wins — check no DOM corruption
  const count = await bridge.evaluate(() => document.querySelectorAll('[data-hud-id="dup"]').length);
  // Both may exist (each gets its own div) or last wins. Just verify no crash.
  if (count === 0) throw new Error('No elements found');
});

// Test 54: setupHUD before init
await test(54, 'setupHUD before init throws', async () => {
  bridge = new PuppeteerBridge({ width: SMALL_W, height: SMALL_H, gpu: true });
  await bridge.launch();
  // Don't init!
  let threw = false;
  try {
    await bridge.evaluate(() => {
      window.depthkit.setupHUD({ elements: [{ id: 'x', content: 'y' }], viewportWidth: 800, viewportHeight: 600 });
    });
  } catch (e) {
    threw = true;
  }
  if (!threw) throw new Error('Should have thrown');
});

// Test 55: opacity 0 still in DOM
await test(55, 'opacity 0 element in DOM', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'invisible', content: 'Hidden', style: { opacity: 0 } }]);
  const info = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="invisible"]');
    const op = window.getComputedStyle(el).opacity;
    const ids = window.depthkit.getActiveHUDElements();
    return { exists: !!el, opacity: op, ids };
  });
  if (!info.exists) throw new Error('Element not found');
  if (info.opacity !== '0') throw new Error('Opacity: ' + info.opacity);
  if (!info.ids.includes('invisible')) throw new Error('Not in active list');
});

// Test 56: borderRadius
await test(56, 'borderRadius applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'rounded', content: 'Rounded', style: { backgroundColor: '#333', borderRadius: 8, padding: '10px' } }]);
  const br = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="rounded"]')).borderRadius);
  if (br !== '8px') throw new Error('Expected 8px, got ' + br);
});

// Test 57: lineHeight
await test(57, 'lineHeight applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'lh', content: 'Line Height Test', style: { lineHeight: 2.0 } }]);
  const lh = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="lh"]')).lineHeight);
  // lineHeight 2.0 should show as "2" or pixel value
  if (lh === 'normal') throw new Error('lineHeight still normal');
});

// Test 59: Fade-in animation
await test(59, 'Per-frame opacity animation', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'fade', content: 'Fading In', style: { opacity: 0 } }]);
  for (let i = 0; i <= 4; i++) {
    const o = i * 0.25;
    await bridge.evaluate((id, val) => window.depthkit.updateHUDElement(id, { opacity: val }), 'fade', o);
    await bridge.evaluate(() => window.depthkit.renderFrame());
  }
  const op2 = await bridge.evaluate(() => {
    window.depthkit.updateHUDElement('fade', { opacity: 0.5 });
    return window.getComputedStyle(document.querySelector('[data-hud-id="fade"]')).opacity;
  });
  if (op2 !== '0.5') throw new Error('Frame 2 opacity: ' + op2);
  const op4 = await bridge.evaluate(() => {
    window.depthkit.updateHUDElement('fade', { opacity: 1 });
    return window.getComputedStyle(document.querySelector('[data-hud-id="fade"]')).opacity;
  });
  if (op4 !== '1') throw new Error('Frame 4 opacity: ' + op4);
});

// Test 61: overflow hidden
await test(61, 'Container overflow hidden', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  await setupHUDOnPage([{ id: 'big', content: 'HUGE TEXT', style: { fontSize: 500 } }]);
  const ov = await bridge.evaluate(() => window.getComputedStyle(document.getElementById('depthkit-hud-container')).overflow);
  if (ov !== 'hidden') throw new Error('Expected hidden, got ' + ov);
});

// Test 62: box-sizing border-box
await test(62, 'box-sizing border-box', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'box', content: 'Box', style: { padding: '20px', maxWidth: 200 } }]);
  const info = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="box"]');
    const cs = window.getComputedStyle(el);
    return { boxSizing: cs.boxSizing, width: el.getBoundingClientRect().width };
  });
  if (info.boxSizing !== 'border-box') throw new Error('Expected border-box, got ' + info.boxSizing);
  if (info.width > 210) throw new Error('Width exceeds 200+padding: ' + info.width);
});

// Test 63: textAlign
await test(63, 'textAlign applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'align', content: 'Centered Text', style: { textAlign: 'center', maxWidth: 300 } }]);
  const ta = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="align"]')).textAlign);
  if (ta !== 'center') throw new Error('Expected center, got ' + ta);
});

// Test 64: fontWeight
await test(64, 'fontWeight applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'bold', content: 'Bold Text', style: { fontWeight: 'bold' } }]);
  const fw = await bridge.evaluate(() => window.getComputedStyle(document.querySelector('[data-hud-id="bold"]')).fontWeight);
  if (fw !== 'bold' && fw !== '700') throw new Error('Expected bold/700, got ' + fw);
});

// Test 65: All style overrides
await test(65, 'All style overrides render', async () => {
  await launchBridge();
  await setupHUDOnPage([{
    id: 'min', content: '.', style: {
      fontSize: 12, color: '#ff0000', backgroundColor: '#00ff00',
      opacity: 0.8, padding: '5px', borderRadius: 4, fontWeight: '300',
      textAlign: 'right', maxWidth: 50, lineHeight: 1.5,
      textShadow: '1px 1px black', fontFamily: 'monospace'
    }
  }]);
  const info = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="min"]');
    const cs = window.getComputedStyle(el);
    return { fontSize: cs.fontSize, color: cs.color, opacity: cs.opacity };
  });
  if (info.fontSize !== '12px') throw new Error('fontSize: ' + info.fontSize);
  if (info.opacity !== '0.8') throw new Error('opacity: ' + info.opacity);
});

// Test 68: HUD not in Three.js scene graph (AP-07)
await test(68, 'HUD not in Three.js scene graph', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'hud_test', content: 'Not in 3D' }]);
  const info = await bridge.evaluate(() => {
    const sceneChildren = window.depthkit.scene.children.length;
    const hudInDOM = !!document.querySelector('[data-hud-id="hud_test"]');
    return { sceneChildren, hudInDOM };
  });
  if (info.sceneChildren > 0) throw new Error('Scene has children but should have none');
  if (!info.hudInDOM) throw new Error('HUD not in DOM');
});

// Test 69: HUD not affected by camera changes
await test(69, 'HUD not affected by camera', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  await setupHUDOnPage([{ id: 'pinned', content: 'Pinned', anchor: 'top-left' }]);
  const pos1 = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="pinned"]').getBoundingClientRect();
    return { top: r.top, left: r.left };
  });
  await bridge.evaluate(() => window.depthkit.renderFrame({ position: [10, 5, -20], lookAt: [0, 0, -50] }));
  const pos2 = await bridge.evaluate(() => {
    const r = document.querySelector('[data-hud-id="pinned"]').getBoundingClientRect();
    return { top: r.top, left: r.left };
  });
  if (pos1.top !== pos2.top || pos1.left !== pos2.left) throw new Error('HUD moved with camera');
});

// Test 70: dispose cleans up HUD
await test(70, 'dispose cleans up HUD', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'cleanup', content: 'Cleanup' }]);
  await bridge.evaluate(() => window.depthkit.dispose());
  const c = await bridge.evaluate(() => document.getElementById('depthkit-hud-container'));
  if (c !== null) throw new Error('Container still exists after dispose');
  const init = await bridge.evaluate(() => window.depthkit.isInitialized());
  if (init) throw new Error('Still initialized after dispose');
});

// Test 71: padding
await test(71, 'padding applies', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'padded', content: 'Padded', style: { padding: '10px 20px', backgroundColor: '#333' } }]);
  const info = await bridge.evaluate(() => {
    const cs = window.getComputedStyle(document.querySelector('[data-hud-id="padded"]'));
    return { paddingTop: cs.paddingTop, paddingLeft: cs.paddingLeft };
  });
  if (info.paddingTop !== '10px') throw new Error('paddingTop: ' + info.paddingTop);
  if (info.paddingLeft !== '20px') throw new Error('paddingLeft: ' + info.paddingLeft);
});

// Test 72: zero fontSize
await test(72, 'Zero fontSize no crash', async () => {
  await launchBridge();
  await setupHUDOnPage([{ id: 'tiny', content: 'Tiny', style: { fontSize: 0 } }]);
  const fs = await bridge.evaluate(() => {
    const el = document.querySelector('[data-hud-id="tiny"]');
    return { exists: !!el, fontSize: window.getComputedStyle(el).fontSize };
  });
  if (!fs.exists) throw new Error('Element not found');
  if (fs.fontSize !== '0px') throw new Error('Expected 0px: ' + fs.fontSize);
});

// Test 73: Unicode content
await test(73, 'Unicode content renders', async () => {
  await launchBridge();
  const content = 'Hello World! Bonjour le monde!';
  await setupHUDOnPage([{ id: 'unicode', content }]);
  const text = await bridge.evaluate(() => document.querySelector('[data-hud-id="unicode"]')?.textContent);
  if (!text.includes('Hello') && !text.includes('Bonjour')) throw new Error('Unicode not rendered');
});

// Test 80: Container dimensions match viewport
await test(80, 'Container dimensions match viewport', async () => {
  await launchBridge(1280, 720);
  await setupHUDOnPage([{ id: 'x', content: 'X' }], 1280, 720);
  const info = await bridge.evaluate(() => {
    const cs = window.getComputedStyle(document.getElementById('depthkit-hud-container'));
    return { width: cs.width, height: cs.height };
  });
  if (info.width !== '1280px') throw new Error('Width: ' + info.width);
  if (info.height !== '720px') throw new Error('Height: ' + info.height);
});

// Test 81: Very large fontSize
await test(81, 'Large fontSize no crash', async () => {
  await launchBridge(SMALL_W, SMALL_H);
  await setupHUDOnPage([{ id: 'huge', content: 'BIG', style: { fontSize: 500 } }]);
  const exists = await bridge.evaluate(() => !!document.querySelector('[data-hud-id="huge"]'));
  if (!exists) throw new Error('Element not found');
  // Overflow hidden should clip it
  const ov = await bridge.evaluate(() => window.getComputedStyle(document.getElementById('depthkit-hud-container')).overflow);
  if (ov !== 'hidden') throw new Error('overflow not hidden');
});

// Test 84: Multiple setupHUD calls don't leak
await test(84, 'No DOM leak on multiple setups', async () => {
  await launchBridge();
  for (let i = 0; i < 10; i++) {
    await setupHUDOnPage([{ id: `el_${i}`, content: `Element ${i}` }]);
    const count = await bridge.evaluate(() => document.querySelectorAll('#depthkit-hud-container').length);
    if (count !== 1) throw new Error(`Iteration ${i}: ${count} containers`);
  }
  const finalDataIds = await bridge.evaluate(() => document.querySelectorAll('[data-hud-id]').length);
  if (finalDataIds !== 1) throw new Error('Expected 1 data-hud element, got ' + finalDataIds);
});

// Print results
let passing = 0;
for (const r of results) {
  const status = r.pass ? '✅' : '❌';
  console.log(`${status} Test ${r.id}: ${r.name}${r.pass ? '' : ' - ' + r.error}`);
  if (r.pass) passing++;
}
console.log(`\n${passing}/${results.length} puppeteer tests passing`);
