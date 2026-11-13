import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regionAt, ticketChip, createDisplays } from './public/office/office-displays.js';
import { linkTitle } from './public/office/office-controls.js';

// A canvas 2D context that accepts every call and measures text by length, enough to run the painters.
const fakeContext = () => new Proxy({ measureText: (t) => ({ width: String(t).length * 10 }) }, {
  get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), // gradients come back usable
  set: () => true,
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: fakeContext }) };
const THREE = { CanvasTexture: class { constructor(image) { this.image = image; } dispose() {} }, SRGBColorSpace: 'srgb' };

test('the last region drawn wins where regions overlap; outside every region there is none', () => {
  const regions = [{ x: 0, y: 0, w: 100, h: 100, link: { view: 'tickets' } }, { x: 10, y: 10, w: 20, h: 20, link: { ticket: 'BS-1' } }];
  assert.deepEqual(regionAt(regions, 15, 15), { ticket: 'BS-1' });
  assert.deepEqual(regionAt(regions, 50, 50), { view: 'tickets' });
  assert.equal(regionAt(regions, 150, 50), null);
});

test('a ticket chip registers itself as a link to its ticket', () => {
  const hits = [];
  ticketChip(fakeContext(), 5, 6, 70, 20, { id: 'BS-3800', title: 'Store finder' }, { hit: (...a) => hits.push(a) });
  assert.deepEqual(hits, [[5, 6, 70, 20, { ticket: 'BS-3800' }]]);
});

test('linkAt maps texture coordinates to canvas pixels (v grows upward) and falls back to the board link', () => {
  const displays = createDisplays(THREE);
  // A 2 × 1 m board at 100 px/m: one chip in the top-left quarter.
  const tex = displays.display(2, 1, 100, (g, w, h, hit) => hit(0, 0, w / 2, h / 2, { ticket: 'BS-7' }), ['tickets'], { view: 'tickets' });
  assert.deepEqual(displays.linkAt(tex, 0.1, 0.9), { ticket: 'BS-7' }, 'top-left is the chip');
  assert.deepEqual(displays.linkAt(tex, 0.1, 0.1), { view: 'tickets' }, 'bottom-left is the board itself');
  assert.equal(displays.linkAt({}, 0.5, 0.5), null, 'an unknown texture has no link');
});

test('redrawSlices repaints only the boards that read a changed slice, and repainting resets their regions', () => {
  const displays = createDisplays(THREE);
  const painted = { a: 0, b: 0, c: 0 };
  let chips = 1;
  const a = displays.display(1, 1, 10, (g, w, h, hit) => { painted.a++; for (let i = 0; i < chips; i++) hit(i, 0, 1, 1, { ticket: `BS-${i}` }); }, ['tickets']);
  displays.display(1, 1, 10, () => { painted.b++; }, ['wiki']);
  displays.display(1, 1, 10, () => { painted.c++; }); // a static board reads no slice
  assert.deepEqual(painted, { a: 1, b: 1, c: 1 });
  chips = 0;
  assert.equal(displays.redrawSlices(['tickets']), 1);
  assert.deepEqual(painted, { a: 2, b: 1, c: 1 });
  assert.equal(displays.linkAt(a, 0.05, 0.95), null, 'the old chip region is gone');
  assert.equal(displays.redrawSlices([]), 0);
  displays.redrawAll();
  assert.deepEqual(painted, { a: 3, b: 2, c: 2 });
});

test('board link tooltips name what opens', () => {
  assert.equal(linkTitle({ ticket: 'BS-3800' }), 'Open BS-3800');
  assert.equal(linkTitle({ wiki: '.wiki/INDEX.md' }), 'Open INDEX.md in the Knowledge base');
  assert.equal(linkTitle({ view: 'security' }), 'Open the Security view');
});
