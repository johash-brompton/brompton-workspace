import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBaseline, markAllSeen, nextAction, pruneSeen, relativeAge, sizeBucket, sortCards, unseenActivity } from './public/prs-model.js';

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

const mine = (extra = {}) => ({ isDraft: false, conflicts: false, behind: false, verdicts: [], pendingReviewers: [], checks: { state: 'passing', failing: [] }, reviewDecision: '', ...extra });

test('nextAction follows the agreed precedence on my PRs', () => {
  const everything = mine({ conflicts: true, behind: true, verdicts: [{ login: 'sam', state: 'CHANGES_REQUESTED' }], checks: { state: 'failing', failing: [{}, {}] }, pendingReviewers: ['priya'] });
  assert.equal(nextAction({ ...everything, isDraft: true }).key, 'draft');
  assert.equal(nextAction(everything).key, 'conflicts');
  assert.equal(nextAction({ ...everything, conflicts: false }).label, 'Changes requested by sam');
  assert.equal(nextAction({ ...everything, conflicts: false, verdicts: [] }).label, '2 checks failing');
  assert.equal(nextAction(mine({ behind: true, checks: { state: 'pending', failing: [] } })).key, 'behind');
  assert.equal(nextAction(mine({ checks: { state: 'pending', failing: [] }, pendingReviewers: ['priya'] })).key, 'checks-running');
  assert.equal(nextAction(mine({ pendingReviewers: ['priya', 'sam'] })).label, 'Waiting on priya, sam');
  assert.deepEqual(nextAction(mine({ reviewDecision: 'APPROVED' })), { key: 'ready', tone: 'green', label: 'Ready to merge', group: 'you' });
  assert.equal(nextAction(mine()).key, 'no-reviewers');
});

test('nextAction on review cards tells a re-review from a first request', () => {
  assert.equal(nextAction({ requestedVia: 'you' }, 'review').label, 'Review requested (you directly)');
  assert.equal(nextAction({ requestedVia: 'team web' }, 'review').label, 'Review requested (via team web)');
  assert.equal(nextAction({ myLastReview: { state: 'CHANGES_REQUESTED' } }, 'review').label, 'Re-review requested (you last changes requested)');
});

test('sortCards puts your move first, then waiting, then drafts, oldest first in each group', () => {
  const list = [
    mine({ url: 'draft', isDraft: true, updatedAt: '2026-01-01' }),
    mine({ url: 'wait', pendingReviewers: ['p'], updatedAt: '2026-01-02' }),
    mine({ url: 'conflict-new', conflicts: true, updatedAt: '2026-01-05' }),
    mine({ url: 'conflict-old', conflicts: true, updatedAt: '2026-01-03' }),
  ];
  assert.deepEqual(sortCards(list).map((p) => p.url), ['conflict-old', 'conflict-new', 'wait', 'draft']);
  const reviews = [
    { url: 'first-old', requestedVia: 'you', createdAt: '2026-01-01' },
    { url: 'again', requestedVia: 'you', createdAt: '2026-01-04', myLastReview: { state: 'COMMENTED' } },
  ];
  assert.deepEqual(sortCards(reviews, 'review').map((p) => p.url), ['again', 'first-old']);
});

test('sizeBucket groups lines changed and returns null without a size', () => {
  assert.equal(sizeBucket({ additions: 5, deletions: 4 }), 'XS');
  assert.equal(sizeBucket({ additions: 30, deletions: 19 }), 'S');
  assert.equal(sizeBucket({ additions: 120, deletions: 40 }), 'M');
  assert.equal(sizeBucket({ additions: 900, deletions: 99 }), 'L');
  assert.equal(sizeBucket({ additions: 1000, deletions: 0 }), 'XL');
  assert.equal(sizeBucket(null), null);
});
