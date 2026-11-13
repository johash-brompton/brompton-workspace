import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OFFICE_RENDER, FRAME_BUDGET_MS, PANEL_FADE, percentile, tuneLightsChunk } from './public/office/office-quality.js';
import STOCK from '../node_modules/three/src/renderers/shaders/ShaderChunk/lights_fragment_begin.glsl.js';

test('the Office has one look: 1x pixels, a 1024 PCF sun map, and no Brommie sun shadows', () => {
  assert.deepEqual(Object.keys(OFFICE_RENDER).sort(), ['botShadows', 'pixelRatio', 'shadowBias', 'shadowRadius', 'shadowSize']);
  assert.equal(OFFICE_RENDER.pixelRatio, 1);
  assert.equal(OFFICE_RENDER.shadowSize, 1024);
  assert.equal(OFFICE_RENDER.botShadows, false);
  assert.ok(Object.isFrozen(OFFICE_RENDER), 'nothing switches the settings at run time');
});

test('the frame budget is one refresh of a 120 Hz display', () => {
  assert.ok(Math.abs(FRAME_BUDGET_MS - 8.33) < 0.01);
});

test('percentile picks the right rank and copes with an empty window', () => {
  assert.equal(percentile([], 0.95), 0);
  const v = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentile(v, 0.95), 96);
  assert.equal(percentile(v, 0.5), 51);
  assert.equal(percentile([3], 0.95), 3);
});

const RECT = 'RE_Direct_RectArea( rectAreaLight,';
const pointBlock = (src) => src.slice(src.indexOf('#if ( NUM_POINT_LIGHTS > 0 )'), src.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'));
const rectBlock = (src) => { const i = src.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'); return i < 0 ? '' : src.slice(i, src.indexOf('#endif', i) + 6); };

test('light culling recognises three r186 and fades each room panel out between 8 and 11 m', () => {
  const lit = tuneLightsChunk(STOCK);
  assert.ok(lit, 'the installed three lights chunk is recognised');
  assert.deepEqual({ ...PANEL_FADE }, { from: 8, to: 11 });
  const rect = rectBlock(lit);
  assert.match(rect, /smoothstep\( 8\.00, 11\.00, distance\( geometryPosition, rectAreaLight\.position \) \)/);
  assert.match(rect, /if \( panelFade > 0\.0 \)/, 'panels past the fade are skipped, not just dimmed');
  assert.equal(rect.split(RECT).length - 1, 1);
  assert.ok(rect.includes('#pragma unroll_loop_start') && rect.includes('#pragma unroll_loop_end'), 'the loop stays unrollable');
});

test('point lights are skipped only where three already makes them black; nothing else changes', () => {
  const lit = tuneLightsChunk(STOCK);
  assert.match(pointBlock(lit), /if \( directLight\.visible \) RE_Direct\( directLight,/);
  // Outside the point and rect blocks the chunk is byte-for-byte three's own (spot, directional, hemisphere, env).
  const rest = (src) => src.replace(pointBlock(src), '').replace(rectBlock(src), '');
  assert.equal(rest(lit), rest(STOCK));
});

test('glass leaves the room panels out entirely, keeping the rest of the lighting', () => {
  const glass = tuneLightsChunk(STOCK, { panels: false });
  assert.ok(glass);
  assert.ok(!glass.includes(RECT));
  assert.ok(!glass.includes('NUM_RECT_AREA_LIGHTS'));
  assert.equal(pointBlock(glass), pointBlock(tuneLightsChunk(STOCK)));
});

test('an unrecognised chunk (a three upgrade) or a bad fade keeps three stock lighting', () => {
  assert.equal(tuneLightsChunk(STOCK.replace(RECT, 'RE_Direct_RectAreaX( rectAreaLight,')), null);
  assert.equal(tuneLightsChunk(STOCK.replace('#if ( NUM_POINT_LIGHTS > 0 )', '#if ( NUM_POINTS > 0 )')), null);
  assert.equal(tuneLightsChunk(STOCK, { fadeFrom: 9, fadeTo: 9 }), null);
  assert.equal(tuneLightsChunk(undefined), null);
});
