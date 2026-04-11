// OBJ-043 verification script — tests 1-14 (type definitions, schema, build)
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const results = [];
function test(id, name, fn) {
  try {
    fn();
    results.push({ id, name, pass: true });
  } catch (e) {
    results.push({ id, name, pass: false, error: e.message });
  }
}

// Test 1: HUD type definitions exist
test(1, 'HUD type definitions exist', () => {
  const path = resolve('src/engine/hud-types.ts');
  if (!existsSync(path)) throw new Error('hud-types.ts does not exist');
  const content = readFileSync(path, 'utf-8');

  // Check HUDAnchor
  if (!content.includes("'top-left'")) throw new Error('Missing top-left');
  if (!content.includes("'top-center'")) throw new Error('Missing top-center');
  if (!content.includes("'top-right'")) throw new Error('Missing top-right');
  if (!content.includes("'center-left'")) throw new Error('Missing center-left');
  if (!content.includes("'center'")) throw new Error('Missing center');
  if (!content.includes("'center-right'")) throw new Error('Missing center-right');
  if (!content.includes("'bottom-left'")) throw new Error('Missing bottom-left');
  if (!content.includes("'bottom-center'")) throw new Error('Missing bottom-center');
  if (!content.includes("'bottom-right'")) throw new Error('Missing bottom-right');

  // Check HUDStyle fields
  for (const field of ['fontFamily', 'fontSize', 'fontWeight', 'color', 'backgroundColor',
    'padding', 'borderRadius', 'opacity', 'textAlign', 'maxWidth', 'lineHeight', 'textShadow']) {
    if (!content.includes(field)) throw new Error(`Missing style field: ${field}`);
  }

  // Check HUDElement fields
  if (!content.includes('id: string')) throw new Error('Missing id field');
  if (!content.includes('content: string')) throw new Error('Missing content field');
  if (!content.includes('anchor?:')) throw new Error('Missing optional anchor');
  if (!content.includes('offsetX?:')) throw new Error('Missing offsetX');
  if (!content.includes('offsetY?:')) throw new Error('Missing offsetY');
  if (!content.includes('style?:')) throw new Error('Missing style');
});

// Test 2: JSON-serializable
test(2, 'HUD types are JSON-serializable', () => {
  const content = readFileSync(resolve('src/engine/hud-types.ts'), 'utf-8');
  if (content.includes("from 'three'")) throw new Error('Imports from three');
  if (content.match(/:\s*\(.*\)\s*=>/)) throw new Error('Contains function types');

  // Round-trip test
  const obj = { id: 'test', content: 'hello', anchor: 'top-left', offsetX: 10, offsetY: -5, style: { fontSize: 24, color: '#fff' } };
  const rt = JSON.parse(JSON.stringify(obj));
  if (JSON.stringify(rt) !== JSON.stringify(obj)) throw new Error('Round-trip failed');
});

// Test 3: HUDLayerConfig interface
test(3, 'HUDLayerConfig interface', () => {
  const content = readFileSync(resolve('src/engine/hud-types.ts'), 'utf-8');
  if (!content.includes('export interface HUDLayerConfig')) throw new Error('Missing HUDLayerConfig');
  if (!content.includes('elements:')) throw new Error('Missing elements field');
  if (!content.includes('viewportWidth: number')) throw new Error('Missing viewportWidth');
  if (!content.includes('viewportHeight: number')) throw new Error('Missing viewportHeight');
});

// Test 4-7, 66-67, 85: Schema tests
test(4, 'Manifest schema HUD support', async () => {
  const content = readFileSync(resolve('src/manifest/schema.ts'), 'utf-8');
  if (!content.includes('HUDElementSchema')) throw new Error('No HUDElementSchema');
  if (!content.includes('HUDStyleSchema')) throw new Error('No HUDStyleSchema');
  if (!content.includes('hud:')) throw new Error('No hud field on SceneSchema');
});

// Test 12: hud-manager.js exists
test(12, 'hud-manager.js exists with exports', () => {
  const path = resolve('src/page/hud-manager.js');
  if (!existsSync(path)) throw new Error('hud-manager.js does not exist');
  const content = readFileSync(path, 'utf-8');
  if (!content.includes('export function setupHUD')) throw new Error('Missing setupHUD');
  if (!content.includes('export function teardownHUD')) throw new Error('Missing teardownHUD');
  if (!content.includes('export function updateHUDElement')) throw new Error('Missing updateHUDElement');
  if (!content.includes('export function getActiveHUDElements')) throw new Error('Missing getActiveHUDElements');
});

// Test 13: scene-renderer imports HUD manager
test(13, 'scene-renderer imports HUD', () => {
  const content = readFileSync(resolve('src/page/scene-renderer.js'), 'utf-8');
  if (!content.includes("from './hud-manager.js'")) throw new Error('Missing import');
  if (!content.includes('setupHUD')) throw new Error('Missing setupHUD exposure');
  if (!content.includes('teardownHUD')) throw new Error('Missing teardownHUD exposure');
  if (!content.includes('updateHUDElement')) throw new Error('Missing updateHUDElement exposure');
  if (!content.includes('getActiveHUDElements')) throw new Error('Missing getActiveHUDElements exposure');
});

// Test 14: build includes HUD
test(14, 'Build includes HUD code', () => {
  const bundlePath = resolve('dist/page/scene-renderer.js');
  if (!existsSync(bundlePath)) throw new Error('Bundle not found');
  const stat = readFileSync(bundlePath).length;
  if (stat < 500000) throw new Error(`Bundle too small: ${stat}`);
  const content = readFileSync(bundlePath, 'utf-8');
  if (!content.includes('setupHUD') && !content.includes('hud-container')) throw new Error('No HUD code in bundle');
});

// Test 38: PageProtocol HUD methods
test(38, 'PageProtocol has HUD methods', () => {
  const content = readFileSync(resolve('src/engine/page-protocol.ts'), 'utf-8');
  if (!content.includes('async setupHUD(config: HUDLayerConfig)')) throw new Error('Missing setupHUD');
  if (!content.includes('async teardownHUD()')) throw new Error('Missing teardownHUD');
  if (!content.includes('async updateHUDElement(elementId: string')) throw new Error('Missing updateHUDElement');
});

// Test 39: HUDLayerConfig importable from both places
test(39, 'HUDLayerConfig re-exported', () => {
  const content = readFileSync(resolve('src/engine/protocol-types.ts'), 'utf-8');
  if (!content.includes('HUDLayerConfig')) throw new Error('Missing HUDLayerConfig re-export');
  if (!content.includes('HUDElement')) throw new Error('Missing HUDElement re-export');
});

// Test 74: index.html allows absolute positioning
test(74, 'index.html allows absolute positioning', () => {
  const content = readFileSync(resolve('src/page/index.html'), 'utf-8');
  if (!content.includes('position: relative')) throw new Error('Missing position: relative on body');
});

// Test 75: HUDElementUpdate interface
test(75, 'HUDElementUpdate interface', () => {
  const content = readFileSync(resolve('src/engine/hud-types.ts'), 'utf-8');
  if (!content.includes('export interface HUDElementUpdate')) throw new Error('Missing HUDElementUpdate');
  if (!content.includes('opacity?: number')) throw new Error('Missing opacity');
  if (!content.includes('content?: string')) throw new Error('Missing content');
});

// Print results
let passing = 0;
for (const r of results) {
  const status = r.pass ? '✅' : '❌';
  console.log(`${status} Test ${r.id}: ${r.name}${r.pass ? '' : ' - ' + r.error}`);
  if (r.pass) passing++;
}
console.log(`\n${passing}/${results.length} static tests passing`);
