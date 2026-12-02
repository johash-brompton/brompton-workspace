import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangePrs, detailAge, moveFor, nudgeText, readiness, todayTitle, weekOf } from './model.ts';

const links = { conversation: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1', files: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1/files', checks: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1/checks' };
const base = (over = {}) => ({
  url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1',
  repo: 'Brompton-Bicycle/brompton-vsf',
  number: 1,
  title: '[BS-1] - example',
  author: 'kamil-brompton',
  isDraft: false,
  conflicts: false,
  behind: false,
  createdAt: '2026-11-29T12:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  verdicts: [],
  pendingReviewers: [],
  checks: { state: 'passing', total: 8, failing: [], pending: 0 },
  links,
  ...over,
});

const NOW = Date.parse('2026-12-01T12:00:00Z');

test('readiness draws checks, reviews and branch the way the rings read them', () => {
  const failing = readiness(base({
    checks: { state: 'failing', total: 14, failing: [{ name: 'Trivy / Scan storefront and middleware' }], pending: 0 },
    verdicts: [{ login: 'kamil-brompton', state: 'APPROVED', url: '' }],
    pendingReviewers: ['asitha-navaratne', 'kanishka-brompton', 'iamyasas'],
  }), { me: 'johash-brompton' });
  assert.equal(failing.checks.tone, 'red');
  assert.equal(failing.checks.value, '1 of 14 failing');
  assert.equal(failing.checks.p, 13 / 14);
  assert.deepEqual(failing.reviews, { tone: 'amber', p: 0.25, value: '1 of 4 approved' });
  assert.deepEqual(failing.branch, { tone: 'green', p: 1, value: 'Up to date' });
  assert.equal(failing.ok, false);

  const running = readiness(base({ checks: { state: 'pending', total: 11, failing: [], pending: 4 } }));
  assert.deepEqual(running.checks, { tone: 'amber', p: 7 / 11, value: '7 of 11 done' });

  const passing = readiness(base({
    reviewDecision: 'APPROVED',
    verdicts: [{ login: 'kanishka-brompton', state: 'APPROVED', url: '' }, { login: 'iamyasas', state: 'APPROVED', url: '' }],
  }));
  assert.deepEqual(passing.checks, { tone: 'green', p: 1, value: '8 of 8 passed' });
  assert.deepEqual(passing.reviews, { tone: 'green', p: 1, value: '2 approved' });
  assert.equal(passing.ok, true);

  assert.deepEqual(readiness(base({ checks: { state: 'none', total: 0, failing: [], pending: 0 }, verdicts: [], pendingReviewers: [] })).checks, { tone: 'grey', p: 0, value: 'None configured' });
  assert.equal(readiness(base({ verdicts: [{ login: 'sam', state: 'CHANGES_REQUESTED', url: '' }] })).reviews.value, 'Changes requested');
  assert.equal(readiness(base({ verdicts: [], pendingReviewers: [] })).reviews.value, 'Nobody asked');
  assert.equal(readiness(base({ conflicts: true })).branch.value, 'Conflicts with base');
  assert.deepEqual(readiness(base({ behind: true })).branch, { tone: 'amber', p: 0.5, value: 'Behind base' });

  const mineOnIt = readiness(base({
    verdicts: [{ login: 'johash-brompton', state: 'APPROVED', url: '' }, { login: 'kamil-brompton', state: 'APPROVED', url: '' }],
    pendingReviewers: ['johash-brompton'],
  }), { me: 'johash-brompton', kind: 'review' });
  assert.equal(mineOnIt.reviews.value, '2 of 2 approved');
});

test('moveFor names the one next step and the button that does it', () => {
  const review = moveFor(base({ requestedVia: 'you', author: 'kamil-brompton' }), 'review', NOW);
  assert.equal(review.verb, "Review Kamil's pull request");
  assert.match(review.why, /Kamil asked you directly/);
  assert.match(review.why, /Nobody has reviewed it yet/);
  assert.equal(review.btn, 'Review on GitHub');
  assert.equal(review.link, 'files');
  assert.equal(review.nudge, false);

  const again = moveFor(base({ author: 'asitha-navaratne', updatedAt: '2026-12-01T11:00:00Z', myLastReview: { state: 'CHANGES_REQUESTED' } }), 'review', NOW);
  assert.equal(again.verb, "Check Asitha's changes");
  assert.match(again.why, /You asked for changes/);
  assert.equal(again.btn, 'See what changed');
  assert.equal(again.link, 'files');

  const failing = moveFor(base({ checks: { state: 'failing', total: 14, failing: [{ name: 'Trivy / Scan' }], pending: 0 } }), 'mine', NOW);
  assert.equal(failing.verb, 'Fix 1 failing check');
  assert.match(failing.why, /Trivy \/ Scan failed/);
  assert.equal(failing.btn, 'Open the failing check');
  assert.equal(failing.link, 'checks');

  assert.equal(moveFor(base({ conflicts: true }), 'mine', NOW).verb, 'Resolve the merge conflicts');
  assert.equal(moveFor(base({ verdicts: [{ login: 'sam', state: 'CHANGES_REQUESTED', url: '' }] }), 'mine', NOW).why, 'Changes requested by sam.');
  assert.equal(moveFor(base({ behind: true }), 'mine', NOW).verb, 'Update the branch');

  const ready = moveFor(base({
    reviewDecision: 'APPROVED',
    verdicts: [{ login: 'kanishka-brompton', state: 'APPROVED', url: '' }, { login: 'iamyasas', state: 'APPROVED', url: '' }],
  }), 'mine', NOW);
  assert.equal(ready.verb, 'Merge it');
  assert.equal(ready.why, 'Kanishka and Iamyasas approved, all 8 checks passed, and the branch is up to date.');
  assert.equal(ready.btn, 'Merge on GitHub');
  assert.equal(ready.link, 'conversation');

  assert.equal(moveFor(base(), 'mine', NOW).verb, 'Ask someone to review');
  const waiting = moveFor(base({ pendingReviewers: ['asitha-navaratne', 'iamyasas'] }), 'mine', NOW);
  assert.equal(waiting.verb, 'Waiting on Asitha and Iamyasas');
  assert.equal(waiting.nudge, true);
  assert.equal(waiting.btn, 'Copy a nudge');
  assert.equal(waiting.link, null);

  const running = moveFor(base({ checks: { state: 'pending', total: 11, failing: [], pending: 4 }, pendingReviewers: ['kamil-brompton'] }), 'mine', NOW);
  assert.equal(running.verb, 'Checks are running');
  assert.match(running.why, /4 of 11 still running/);
  assert.match(running.why, /Kamil can review in the meantime/);
  assert.equal(running.link, 'checks');

  assert.equal(moveFor(base({ isDraft: true }), 'mine', NOW).verb, 'Draft');
  assert.equal(moveFor(base({ state: 'MERGED' }), 'recent', NOW).verb, 'Merged');
});

test('nudgeText and todayTitle stay on this machine: a chat line, and a to-do title that contains the ticket', () => {
  const item = base({
    number: 1840,
    url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1840',
    ticketId: 'BS-1461',
    pendingReviewers: ['asitha-navaratne'],
    repo: 'Brompton-Bicycle/brompton-vsf',
  });
  assert.equal(
    nudgeText(item),
    'Hi Asitha, when you have a moment could you review brompton-vsf #1840 (BS-1461)? Checks pass. https://github.com/Brompton-Bicycle/brompton-vsf/pull/1840',
  );
  const arranged = arrangePrs({ mine: [item] }).yours[0] || arrangePrs({ mine: [{ ...item, pendingReviewers: [] }] }).yours[0];
  const waiting = arrangePrs({ mine: [item] }).waiting[0];
  assert.equal(todayTitle(waiting), 'Follow up vsf #1840 BS-1461');
  assert.match(todayTitle(arranged || waiting), /BS-1461/);
});

test('arrangePrs puts review requests first, oldest first, then my PRs hardest first', () => {
  const review = (url, createdAt, extra = {}) => base({ url, createdAt, author: 'a-b', requestedVia: 'you', ...extra });
  const mine = (url, extra = {}) => base({ url, author: 'me', ...extra });
  const data = {
    needsReview: [
      review('r-new', '2026-12-01T00:00:00Z'),
      review('r-old', '2026-11-01T00:00:00Z', { title: 'keep the basket', ticketId: 'BS-4055' }),
      review('r-again', '2026-10-01T00:00:00Z', { myLastReview: { state: 'CHANGES_REQUESTED' } }),
    ],
    mine: [
      mine('ready', { reviewDecision: 'APPROVED', verdicts: [{ login: 'sam', state: 'APPROVED', url: '' }] }),
      mine('none', {}),
      mine('behind', { behind: true }),
      mine('fail', { checks: { state: 'failing', total: 2, failing: [{ name: 't' }], pending: 0 } }),
      mine('conflict', { conflicts: true }),
      mine('changes', { verdicts: [{ login: 'sam', state: 'CHANGES_REQUESTED', url: '' }] }),
      mine('wait', { pendingReviewers: ['sam'] }),
      mine('draft', { isDraft: true }),
      mine('running', { checks: { state: 'pending', total: 2, failing: [], pending: 1 } }),
    ],
  };
  const arranged = arrangePrs(data);
  assert.deepEqual(arranged.reviews.map((p) => p.url), ['r-old', 'r-new', 'r-again']);
  assert.deepEqual(arranged.yours.map((p) => p.url), ['changes', 'conflict', 'fail', 'behind', 'ready', 'none']);
  assert.deepEqual(arranged.waiting.map((p) => p.url), ['wait', 'running', 'draft']);

  const filtered = arrangePrs(data, { text: 'basket', repo: 'brompton-vsf' });
  assert.deepEqual(filtered.reviews.map((p) => p.url), ['r-old']);
  assert.equal(filtered.counts.move, 1);
  assert.equal(arrangePrs(data, { repo: 'brompton-cornerstone' }).counts.move, 0);
});

test('detailAge keeps the leftover hours under three days, and the week median is the lower middle', () => {
  assert.equal(detailAge('2026-11-29T09:00:00Z', NOW), '2d 3h ago');
  assert.equal(detailAge('2026-11-28T12:00:00Z', NOW), '3d ago');

  const day = 86400000;
  const merged = (n, daysOpen) => base({
    url: `m${n}`,
    number: n,
    state: 'MERGED',
    createdAt: new Date(NOW - daysOpen * day - 3600000).toISOString(),
    mergedAt: new Date(NOW - 3600000).toISOString(),
    kind: 'recent',
  });
  const week = weekOf([
    { ...merged(1, 1), kind: 'recent', action: { key: 'recent', tone: 'violet', label: 'Merged', group: 'done' } },
    { ...merged(2, 3), kind: 'recent', action: { key: 'recent', tone: 'violet', label: 'Merged', group: 'done' } },
    { ...merged(3, 5), kind: 'recent', action: { key: 'recent', tone: 'violet', label: 'Merged', group: 'done' } },
  ], 'me', NOW);
  assert.equal(week.merged, 3);
  assert.equal(week.medianDays, 3);
});
