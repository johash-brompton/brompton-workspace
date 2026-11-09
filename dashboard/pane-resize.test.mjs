import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MIN_DOCUMENT_WIDTH,
  PANE_LIMITS,
  clampPaneWidth,
  parseStoredWidths,
} from './public/pane-resize.js';

test('clampPaneWidth keeps each pane inside its limits', () => {
  assert.equal(clampPaneWidth('list', 100), PANE_LIMITS.list.min);
  assert.equal(clampPaneWidth('list', 5000), PANE_LIMITS.list.max);
  assert.equal(clampPaneWidth('rail', 100), PANE_LIMITS.rail.min);
  assert.equal(clampPaneWidth('rail', 333.6), 334);
});

test('clampPaneWidth leaves the document pane its minimum width', () => {
  const gridWidth = 1200;
  const otherWidth = 300;
  const px = clampPaneWidth('list', 540, { gridWidth, otherWidth });
  assert.equal(px, gridWidth - otherWidth - MIN_DOCUMENT_WIDTH);
});

test('clampPaneWidth never goes below the pane minimum on a cramped grid', () => {
  assert.equal(clampPaneWidth('list', 400, { gridWidth: 600, otherWidth: 300 }), PANE_LIMITS.list.min);
});

test('parseStoredWidths keeps valid widths and drops the rest', () => {
  assert.deepEqual(parseStoredWidths('{"list":320,"rail":9999}'), { list: 320 });
  assert.deepEqual(parseStoredWidths('{"list":"wide","rail":260.4}'), { rail: 260 });
  assert.deepEqual(parseStoredWidths('not json'), {});
  assert.deepEqual(parseStoredWidths(null), {});
});
