// DASH-5 Phase 6 step 1 (DASH-1 Phase 9, decisions D9 and D13): the Office palette is calm and neutral,
// Brompton Blue is the only identity accent, red, amber and green only mean state, and every board stays readable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ROLES, OFFICE_ACCENT, officeRole } from './public/office/office-layout.js';
import { PAL } from './public/office/office-scene.js';
import { UI, INK, PAPER_INK, SCREEN_BG } from './public/office/office-displays.js';

const officeDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public', 'office');
const read = (name) => fs.readFileSync(path.join(officeDir, name), 'utf8');

const rgb = (n) => (typeof n === 'number' ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [1, 3, 5].map((i) => parseInt(n.slice(i, i + 2), 16)));
const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (c) => { const [r, g, b] = rgb(c); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Surfaces that make up the architectural base. Wood, leather, glass and the window light keep their own
// material colour, so they are not in this list.
const BASE = ['slab', 'slabSide', 'floor', 'rug', 'corridor', 'wall', 'wallTop', 'metal', 'furniture', 'furniture2', 'fabric', 'screen', 'paper', 'anodised', 'rubber', 'bg'];

test('the base surfaces are warm greys in both themes: red at least green at least blue, and low chroma', () => {
  for (const theme of ['dark', 'light']) {
    for (const key of BASE) {
      const [r, g, b] = rgb(PAL[theme][key]);
      assert.ok(r >= g && g >= b, `${theme}.${key} is not a warm grey (${r},${g},${b})`);
      assert.ok(r - b <= 24, `${theme}.${key} is too saturated (${r - b})`);
    }
  }
});

test('Brompton Blue is the one accent: a Brommie wears it whatever its role and keeps only the role prop', () => {
  for (const [key, role] of Object.entries(ROLES)) {
    const worn = officeRole(key);
    assert.equal(worn.accent, OFFICE_ACCENT, key);
    assert.equal(worn.prop, role.prop, key);
  }
  assert.deepEqual(officeRole('nobody'), officeRole('liaison'));
  assert.ok(!Object.values(ROLES).some((r) => r.accent === OFFICE_ACCENT), 'the dashboard pods keep distinct role colours');
});

test('no Office scene file reads a role colour: rooms, boards, doors, holograms and Brommies take no hue from a role', () => {
  for (const file of ['office-scene.js', 'office-rooms.js', 'office-hologram.js', 'office-controls.js', 'office-view.js']) {
    const lines = read(file).split('\n');
    lines.forEach((line, i) => {
      if (/^\s*\/\//.test(line)) return;
      assert.ok(!/ROLES[^;\n]*\.accent/.test(line), `${file}:${i + 1} reads a role accent: ${line.trim()}`);
    });
  }
});

test('board text clears WCAG AA on the dark screen and the paper board', () => {
  for (const bg of SCREEN_BG) {
    for (const [name, ink] of Object.entries(INK)) assert.ok(contrast(ink, bg) >= 4.5, `INK.${name} on ${bg}: ${contrast(ink, bg).toFixed(2)}`);
    for (const state of [UI.green, UI.amber, UI.red, UI.blue]) assert.ok(contrast(state, bg) >= 4.5, `${state} on ${bg}`);
    assert.ok(contrast(OFFICE_ACCENT, bg) >= 3, `the accent bar on ${bg} (graphic, 3:1)`);
  }
  for (const [name, ink] of Object.entries(PAPER_INK)) assert.ok(contrast(ink, '#f7f8fa') >= 4.5, `PAPER_INK.${name}: ${contrast(ink, '#f7f8fa').toFixed(2)}`);
});
