import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActivity,
  buildMyItem,
  buildReviewItem,
  createPrService,
  describeGhError,
  isReadOnlyGhArgs,
  latestVerdicts,
  loadPrDashboard,
  runGh,
  summariseChecks,
} from './github-prs.mjs';

test('isReadOnlyGhArgs allows only the search, view, and GET calls the tab makes', () => {
  assert.equal(isReadOnlyGhArgs(['search', 'prs', '--review-requested=@me', '--state=open', '--owner=Brompton-Bicycle', '--limit=50', '--json=number']), true);
  assert.equal(isReadOnlyGhArgs(['pr', 'view', '12', '--repo', 'Brompton-Bicycle/brompton-vsf', '--json', 'number']), true);
  assert.equal(isReadOnlyGhArgs(['api', 'user']), true);
  assert.equal(isReadOnlyGhArgs(['api', 'repos/Brompton-Bicycle/brompton-vsf/pulls/12/reviews?per_page=100']), true);

  assert.equal(isReadOnlyGhArgs(['pr', 'review', '12', '--approve']), false);
  assert.equal(isReadOnlyGhArgs(['pr', 'merge', '12']), false);
  assert.equal(isReadOnlyGhArgs(['pr', 'comment', '12', '--body', 'x']), false);
  assert.equal(isReadOnlyGhArgs(['pr', 'view', '12', '--repo', 'a/b', '--json', 'number', '--web']), false);
  assert.equal(isReadOnlyGhArgs(['api', '-X', 'POST', 'repos/a/b/pulls/1/reviews']), false);
  assert.equal(isReadOnlyGhArgs(['api', 'repos/a/b/pulls/1/reviews?per_page=100', '-f', 'event=APPROVE']), false);
  assert.equal(isReadOnlyGhArgs(['api', 'graphql']), false);
  assert.equal(isReadOnlyGhArgs(['search', 'prs', '--web']), false);
});

test('runGh refuses a write before spawning anything', async () => {
  await assert.rejects(runGh(['pr', 'merge', '1']), /Refused gh call/);
});

test('describeGhError points at the fix for a missing or signed-out gh', () => {
  assert.equal(describeGhError({ code: 'ENOENT' }).kind, 'gh-missing');
  assert.equal(describeGhError({ message: 'x', stderr: 'To get started with GitHub CLI, please run:  gh auth login' }).kind, 'gh-auth');
  assert.equal(describeGhError({ message: 'boom', stderr: 'HTTP 502\nmore' }).message, 'HTTP 502');
});

test('summariseChecks reports failing before pending before passing', () => {
  const fail = { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'FAILURE', name: 'Scan', workflowName: 'Trivy', detailsUrl: 'u1' };
  const pass = { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SUCCESS', name: 'test', workflowName: 'Jest' };
  const running = { __typename: 'CheckRun', status: 'IN_PROGRESS', name: 'test' };
  const ctx = { __typename: 'StatusContext', state: 'SUCCESS', context: 'ci/legacy' };
  assert.deepEqual(summariseChecks([fail, pass, running]).failing, [{ name: 'Trivy / Scan', url: 'u1', result: 'fail' }]);
  assert.equal(summariseChecks([fail, pass]).state, 'failing');
  assert.equal(summariseChecks([pass, running]).state, 'pending');
  assert.equal(summariseChecks([pass, ctx]).state, 'passing');
  assert.equal(summariseChecks([]).state, 'none');
});

const view = (over = {}) => ({
  number: 7,
  title: '[BS-3813] - Add analytics',
  url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/7',
  state: 'OPEN',
  isDraft: false,
  author: { login: 'someone' },
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-02T00:00:00Z',
  reviewRequests: [],
  latestReviews: [],
  statusCheckRollup: [],
  mergeable: 'MERGEABLE',
  mergeStateStatus: 'CLEAN',
  ...over,
});

test('buildReviewItem says whether you or a team was asked and links each section', () => {
  const direct = buildReviewItem(view({ reviewRequests: [{ __typename: 'User', login: 'Me' }] }), 'me');
  assert.equal(direct.requestedVia, 'you');
  assert.equal(direct.ticketId, 'BS-3813');
  assert.equal(direct.repo, 'Brompton-Bicycle/brompton-vsf');
  assert.equal(direct.links.files, 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/7/files');
  assert.equal(direct.links.checks, 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/7/checks');
  assert.equal(direct.size, null);
  const sized = buildReviewItem(view({ additions: 120, deletions: 40, changedFiles: 6 }), 'me');
  assert.deepEqual(sized.size, { additions: 120, deletions: 40, files: 6 });

  const viaTeam = buildReviewItem(view({ reviewRequests: [{ __typename: 'Team', name: 'web-devs' }], latestReviews: [{ author: { login: 'me' }, state: 'COMMENTED', submittedAt: 't' }] }), 'me');
  assert.equal(viaTeam.requestedVia, 'team web-devs');
  assert.deepEqual(viaTeam.myLastReview, { state: 'COMMENTED', submittedAt: 't' });
});

test('buildReviewItem adds other people\'s verdicts, who is still asked, conflicts and a branch behind base', () => {
  const item = buildReviewItem(view({
    mergeable: 'CONFLICTING',
    mergeStateStatus: 'BEHIND',
    reviewRequests: [{ login: 'me' }, { login: 'sindu' }, { __typename: 'Team', name: 'qa' }],
    latestReviews: [
      { author: { login: 'me' }, state: 'COMMENTED', submittedAt: 't1', url: 'mine' },
      { author: { login: 'kamil' }, state: 'APPROVED', submittedAt: 't2', url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/7#pullrequestreview-1' },
      { author: { login: 'asitha' }, state: 'CHANGES_REQUESTED', submittedAt: 't3' },
      { author: { login: 'draft' }, state: 'PENDING', submittedAt: null },
    ],
  }), 'me');
  assert.equal(item.conflicts, true);
  assert.equal(item.behind, true);
  assert.deepEqual(item.pendingReviewers, ['me', 'sindu', 'team qa']);
  assert.deepEqual(item.verdicts, [
    { login: 'kamil', state: 'APPROVED', url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/7#pullrequestreview-1' },
    { login: 'asitha', state: 'CHANGES_REQUESTED', url: '' },
  ]);

  const clean = buildReviewItem(view({ mergeable: 'MERGEABLE', mergeStateStatus: 'CLEAN' }), 'me');
  assert.equal(clean.conflicts, false);
  assert.equal(clean.behind, false);
  assert.deepEqual(clean.verdicts, []);
  assert.deepEqual(clean.pendingReviewers, []);

  const unknown = buildReviewItem(view({ mergeable: 'UNKNOWN', mergeStateStatus: 'DIRTY' }), 'me');
  assert.equal(unknown.conflicts, false);
  assert.equal(unknown.behind, false);
});

test('latestVerdicts keeps an approval over a later comment and drops your own reviews', () => {
  const reviews = [
    { user: { login: 'kamil' }, state: 'APPROVED', submitted_at: '2026-11-01', html_url: 'r1' },
    { user: { login: 'kamil' }, state: 'COMMENTED', submitted_at: '2026-11-02', html_url: 'r2' },
    { user: { login: 'asitha' }, state: 'COMMENTED', submitted_at: '2026-11-01', html_url: 'r3' },
    { user: { login: 'asitha' }, state: 'CHANGES_REQUESTED', submitted_at: '2026-11-03', html_url: 'r4' },
    { user: { login: 'me' }, state: 'COMMENTED', submitted_at: '2026-11-03', html_url: 'r5' },
    { user: { login: 'draft' }, state: 'PENDING', submitted_at: null, html_url: 'r6' },
  ];
  assert.deepEqual(latestVerdicts(reviews, 'me'), [
    { login: 'kamil', state: 'APPROVED', url: 'r1', submittedAt: '2026-11-01' },
    { login: 'asitha', state: 'CHANGES_REQUESTED', url: 'r4', submittedAt: '2026-11-03' },
  ]);
});

test('buildActivity lists other people\'s reviews and comments newest first with links', () => {
  const activity = buildActivity({
    reviews: [{ user: { login: 'kamil' }, state: 'APPROVED', submitted_at: '2026-11-02T10:00:00Z', html_url: 'rev', body: 'ok' }],
    issueComments: [
      { user: { login: 'me' }, created_at: '2026-11-03T00:00:00Z', html_url: 'mine', body: 'thanks' },
      { user: { login: 'qa' }, created_at: '2026-11-01T00:00:00Z', html_url: 'c1', body: 'tested' },
    ],
    reviewComments: [{ user: { login: 'kamil' }, created_at: '2026-11-02T11:00:00Z', html_url: 'lc', path: 'a.ts', body: 'nit' }],
  }, 'me');
  assert.deepEqual(activity.map((a) => [a.kind, a.url]), [['line-comment', 'lc'], ['review', 'rev'], ['comment', 'c1']]);
});

test('buildMyItem reads latestReviews when the reviews API was not called', () => {
  const item = buildMyItem(view({
    state: 'MERGED',
    latestReviews: [
      { author: { login: 'me' }, state: 'COMMENTED', url: 'mine' },
      { author: { login: 'kamil' }, state: 'APPROVED', url: 'k' },
    ],
  }), null, 'me');
  assert.deepEqual(item.verdicts, [{ login: 'kamil', state: 'APPROVED', url: 'k' }]);
  assert.equal(item.activity.length, 0);
});

test('buildMyItem flags conflicts, a branch behind its base, and who is still asked', () => {
  const item = buildMyItem(view({ mergeable: 'CONFLICTING', mergeStateStatus: 'BEHIND', reviewRequests: [{ login: 'sindu' }, { __typename: 'Team', name: 'qa' }] }), { reviews: [], issueComments: [], reviewComments: [] }, 'me');
  assert.equal(item.conflicts, true);
  assert.equal(item.behind, true);
  assert.deepEqual(item.pendingReviewers, ['sindu', 'team qa']);
});

function fakeGh(responses) {
  const calls = [];
  const run = async (args) => {
    calls.push(args);
    assert.equal(isReadOnlyGhArgs(args), true, `unexpected gh call: ${args.join(' ')}`);
    for (const [match, value] of responses) {
      if (match(args)) {
        if (value instanceof Error) throw value;
        return JSON.stringify(value);
      }
    }
    throw new Error(`no fake for gh ${args.join(' ')}`);
  };
  return { run, calls };
}

const hit = (n, repo = 'Brompton-Bicycle/brompton-vsf') => ({ number: n, repository: { nameWithOwner: repo } });

test('loadPrDashboard builds all three lists from read-only calls scoped to the org', async () => {
  const { run, calls } = fakeGh([
    [(a) => a[0] === 'api' && a[1] === 'user', { login: 'me' }],
    [(a) => a.includes('--review-requested=@me'), [hit(1)]],
    [(a) => a.includes('--author=@me') && a.includes('--state=open'), [hit(2)]],
    [(a) => a.includes('--author=@me') && a.includes('--state=closed'), [hit(3)]],
    [(a) => a[0] === 'pr' && a[2] === '1', view({ number: 1, url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1', reviewRequests: [{ login: 'me' }] })],
    [(a) => a[0] === 'pr' && a[2] === '2', view({ number: 2, url: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/2', author: { login: 'me' } })],
    [(a) => a[0] === 'pr' && a[2] === '3', view({ number: 3, state: 'MERGED', mergedAt: '2026-11-05T00:00:00Z', closedAt: '2026-11-05T00:00:00Z' })],
    [(a) => a[0] === 'api' && a[1].includes('/pulls/2/reviews'), [{ user: { login: 'kamil' }, state: 'APPROVED', submitted_at: '2026-11-06', html_url: 'r' }]],
    [(a) => a[0] === 'api' && a[1].includes('/2/comments'), []],
  ]);
  const data = await loadPrDashboard({ run, now: Date.parse('2026-11-07T12:00:00Z') });
  assert.equal(data.login, 'me');
  assert.deepEqual(data.needsReview.map((p) => p.number), [1]);
  assert.deepEqual(data.mine.map((p) => p.number), [2]);
  assert.equal(data.mine[0].verdicts[0].state, 'APPROVED');
  assert.deepEqual(data.recent.map((p) => [p.number, p.state]), [[3, 'MERGED']]);
  assert.deepEqual(data.errors, []);
  const searches = calls.filter((a) => a[0] === 'search');
  assert.ok(searches.every((a) => a.includes('--owner=Brompton-Bicycle')));
  assert.ok(searches.some((a) => a.includes('--closed=>=2026-10-31')));
});

test('loadPrDashboard reports a signed-out gh instead of throwing', async () => {
  const err = Object.assign(new Error('exit 4'), { stderr: 'please run: gh auth login' });
  const { run } = fakeGh([[() => true, err]]);
  const data = await loadPrDashboard({ run });
  assert.equal(data.error.kind, 'gh-auth');
  assert.deepEqual(data.needsReview, []);
});

test('loadPrDashboard keeps the other PRs when one view fails', async () => {
  const { run } = fakeGh([
    [(a) => a[0] === 'api' && a[1] === 'user', { login: 'me' }],
    [(a) => a.includes('--review-requested=@me'), [hit(1), hit(4)]],
    [(a) => a[0] === 'search', []],
    [(a) => a[0] === 'pr' && a[2] === '1', new Error('HTTP 404')],
    [(a) => a[0] === 'pr' && a[2] === '4', view({ number: 4 })],
  ]);
  const data = await loadPrDashboard({ run });
  assert.deepEqual(data.needsReview.map((p) => p.number), [4]);
  assert.equal(data.errors[0].pr, 'Brompton-Bicycle/brompton-vsf#1');
});

test('createPrService caches for the TTL, shares one load, and reloads on force', async () => {
  let loads = 0;
  let t = 0;
  const service = createPrService({ load: async () => ({ n: ++loads }), ttlMs: 1000, clock: () => t });
  const [a, b] = await Promise.all([service.get(), service.get()]);
  assert.equal(a.n, 1);
  assert.equal(b.n, 1);
  t = 500;
  assert.equal((await service.get()).n, 1);
  assert.equal((await service.get({ force: true })).n, 2);
  t = 2000;
  assert.equal((await service.get()).n, 3);
});
