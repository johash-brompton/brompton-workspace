import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBaseline, markAllSeen, pruneSeen, relativeAge, unseenActivity } from './public/prs-model.js';

const data = {
  fetchedAt: '2026-11-07T12:00:00Z',
  mine: [
    { url: 'pr/1', activity: [{ at: '2026-11-07T11:00:00Z' }, { at: '2026-11-06T09:00:00Z' }] },
    { url: 'pr/2', activity: [{ at: '2026-11-07T11:30:00Z' }] },
  ],
};

test('a PR seen for the first time starts with nothing new', () => {
  const seen = applyBaseline({}, data);
  assert.equal(seen['pr/1'], data.fetchedAt);
  assert.deepEqual(unseenActivity(data.mine[0], seen), []);
});

test('activity after last seen counts as new, older activity does not', () => {
  const seen = applyBaseline({ 'pr/1': '2026-11-07T00:00:00Z' }, data);
  assert.equal(unseenActivity(data.mine[0], seen).length, 1);
  assert.equal(seen['pr/1'], '2026-11-07T00:00:00Z');
});

test('mark all seen clears every marker and prune drops PRs that left the list', () => {
  const seen = markAllSeen({ 'pr/1': '2026-01-01T00:00:00Z', 'pr/old': 'x' }, data);
  assert.deepEqual(data.mine.map((p) => unseenActivity(p, seen).length), [0, 0]);
  assert.deepEqual(Object.keys(pruneSeen(seen, data)).sort(), ['pr/1', 'pr/2']);
});

test('relativeAge reads in minutes, hours, then days', () => {
  const now = Date.parse('2026-11-07T12:00:00Z');
  assert.equal(relativeAge('2026-11-07T11:55:00Z', now), '5m ago');
  assert.equal(relativeAge('2026-11-07T09:00:00Z', now), '3h ago');
  assert.equal(relativeAge('2026-11-04T12:00:00Z', now), '3d ago');
  assert.equal(relativeAge('bad', now), '');
});
