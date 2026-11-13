import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLO, stepHolo, holoEnvelope, holoFlicker, holoScale } from './public/office/office-hologram.js';

test('the hologram opens toward 1 and closes toward 0 without overshooting', () => {
  let t = 0;
  const seen = [];
  for (let i = 0; i < 120; i++) { t = stepHolo(t, 1, 1 / 120); seen.push(t); }
  assert.ok(seen.every((v, i) => v >= (seen[i - 1] ?? 0) && v <= 1), 'opening is monotonic and stays in range');
  assert.equal(t, 1, 'fully open within a second');
  for (let i = 0; i < 120; i++) t = stepHolo(t, 0, 1 / 120);
  assert.equal(t, 0, 'fully folded within a second');
});

test('opening takes the same time at 60 Hz and 120 Hz', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 15; i++) a = stepHolo(a, 1, 1 / 60);
  for (let i = 0; i < 30; i++) b = stepHolo(b, 1, 1 / 120);
  assert.ok(Math.abs(a - b) < 1e-9);
});

test('closing is quicker than opening', () => {
  assert.ok(1 - stepHolo(1, 0, 0.05) > stepHolo(0, 1, 0.05));
});

test('reduced motion snaps open and shut, with no flicker', () => {
  assert.equal(stepHolo(0, 1, 0.001, true), 1);
  assert.equal(stepHolo(1, 0, 0.001, true), 0);
  assert.equal(holoFlicker(0.2, 1, 1.234, true), 1);
});

test('folded is hidden; open is a full-size panel at its top height', () => {
  assert.equal(holoEnvelope(0).visible, false);
  const open = holoEnvelope(1);
  assert.deepEqual([open.visible, open.scaleX, open.scaleY, open.y, open.opacity], [true, 1, 1, HOLO.highY, 1]);
});

test('the panel opens as a line first, then grows tall while it rises', () => {
  const early = holoEnvelope(0.3);
  assert.ok(early.scaleX > 0.5 && early.scaleY < 0.1, 'wide before tall');
  let prev = holoEnvelope(0);
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const e = holoEnvelope(t);
    assert.ok(e.y >= prev.y && e.scaleX >= prev.scaleX && e.scaleY >= prev.scaleY, `grows at t=${t.toFixed(2)}`);
    prev = e;
  }
});

test('the flicker is subtle while opening, steadier once open, and never brightens past full', () => {
  for (let time = 0; time < 2; time += 0.013) {
    const opening = holoFlicker(0.4, 1, time), held = holoFlicker(1, 1, time);
    assert.ok(opening <= 1 && opening >= 0.6, 'dims by at most 40%');
    assert.ok(held <= 1 && held >= 0.9);
  }
});

test('the panel keeps a readable size: biggest at the overview, smaller close up, never upside down', () => {
  assert.equal(holoScale(1), 2.2);
  assert.ok(holoScale(2) < holoScale(1) && holoScale(2) > holoScale(1) / 2, 'shrinks slower than the zoom grows');
  assert.equal(holoScale(10), 0.9);
  assert.equal(holoScale(0.5), 2.2);
  assert.equal(holoScale(NaN), 2.2);
});
