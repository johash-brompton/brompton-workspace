// PRs tab data: pull requests waiting on your review and the ones you raised, read from GitHub
// through the local `gh` CLI. Every call goes through isReadOnlyGhArgs(), so this module can only
// search, view, and GET. Approving, commenting, and merging stay on github.com.

import { execFile } from 'node:child_process';

export const GITHUB_OWNER = 'Brompton-Bicycle';
export const CACHE_TTL_MS = 60 * 1000;
export const RECENT_CLOSED_DAYS = 7;
const CONCURRENCY = 4;
const SEARCH_LIMIT = '50';

const SEARCH_JSON = 'number,title,url,repository,updatedAt';
const VIEW_JSON = [
  'number', 'title', 'url', 'state', 'isDraft', 'author', 'createdAt', 'updatedAt', 'mergedAt', 'closedAt',
  'reviewDecision', 'reviewRequests', 'latestReviews', 'statusCheckRollup', 'mergeable', 'mergeStateStatus',
  'additions', 'deletions', 'changedFiles',
].join(',');

const SEARCH_FLAGS = new Set(['--review-requested', '--author', '--owner', '--state', '--closed', '--limit', '--json']);
const REPO_RE = /^[\w.-]+\/[\w.-]+$/;
const API_RE = /^repos\/[\w.-]+\/[\w.-]+\/(pulls|issues)\/\d+\/(reviews|comments)\?per_page=100$/;

/** True only for the gh calls this module makes: `search prs`, `pr view`, and `api` GETs. */
export function isReadOnlyGhArgs(args) {
  if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) return false;
  const [cmd, sub, ...rest] = args;
  if (cmd === 'search' && sub === 'prs') {
    return rest.every((a) => SEARCH_FLAGS.has(a.split('=')[0]));
  }
  if (cmd === 'pr' && sub === 'view') {
    const [num, repoFlag, repo, jsonFlag, fields, ...extra] = rest;
    return /^\d+$/.test(num || '') && repoFlag === '--repo' && REPO_RE.test(repo || '') && jsonFlag === '--json' && !!fields && extra.length === 0;
  }
  if (cmd === 'api') {
    return args.length === 2 && (sub === 'user' || API_RE.test(sub || ''));
  }
  return false;
}

/** Runs gh with an argument array (no shell). Rejects anything isReadOnlyGhArgs refuses. */
export function runGh(args) {
  if (!isReadOnlyGhArgs(args)) return Promise.reject(new Error(`Refused gh call: gh ${args.join(' ')}`));
  return new Promise((resolve, reject) => {
    execFile('gh', args, { timeout: 30000, maxBuffer: 8 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = String(stderr || '');
        return reject(err);
      }
      resolve(String(stdout || ''));
    });
  });
}

/** Turns a gh failure into a message the tab can show, with the command that fixes it. */
export function describeGhError(err) {
  const text = `${err?.message || ''} ${err?.stderr || ''}`;
  if (err?.code === 'ENOENT') {
    return { kind: 'gh-missing', message: 'The GitHub CLI (gh) is not installed or not on PATH. Install it, then run `gh auth login`.' };
  }
  if (/gh auth login|not logged in|authentication|HTTP 401/i.test(text)) {
    return { kind: 'gh-auth', message: 'The GitHub CLI is not signed in. Run `gh auth login` in a terminal, then press Refresh.' };
  }
  return { kind: 'gh-error', message: (err?.stderr || err?.message || 'gh failed').trim().split('\n')[0] };
}

export function summariseChecks(rollup = []) {
  const items = (rollup || []).map((c) => {
    if (c.__typename === 'StatusContext') {
      const s = String(c.state || '').toUpperCase();
      const result = s === 'SUCCESS' ? 'pass' : s === 'PENDING' || s === 'EXPECTED' ? 'pending' : 'fail';
      return { name: c.context || 'status', url: c.targetUrl || '', result };
    }
    const status = String(c.status || '').toUpperCase();
    const conclusion = String(c.conclusion || '').toUpperCase();
    let result = 'pending';
    if (status === 'COMPLETED') {
      result = ['SUCCESS', 'NEUTRAL', 'SKIPPED'].includes(conclusion) ? 'pass' : 'fail';
    }
    const name = c.workflowName && c.name && c.workflowName !== c.name ? `${c.workflowName} / ${c.name}` : c.name || c.workflowName || 'check';
    return { name, url: c.detailsUrl || '', result };
  });
  const failing = items.filter((i) => i.result === 'fail');
  const pending = items.filter((i) => i.result === 'pending');
  const state = items.length === 0 ? 'none' : failing.length ? 'failing' : pending.length ? 'pending' : 'passing';
  return { state, total: items.length, failing, pending: pending.length };
}

function repoOf(url) {
  const m = String(url || '').match(/github\.com\/([^/]+\/[^/]+)\/pull\/\d+/);
  return m ? m[1] : '';
}

function ticketIdOf(title) {
  const m = String(title || '').match(/\bBS-\d+\b/i);
  return m ? m[0].toUpperCase() : null;
}

function baseItem(view) {
  return {
    repo: repoOf(view.url),
    number: view.number,
    title: view.title,
    url: view.url,
    ticketId: ticketIdOf(view.title),
    author: view.author?.login || '',
    isDraft: !!view.isDraft,
    createdAt: view.createdAt,
    updatedAt: view.updatedAt,
    size: Number.isFinite(view.additions) ? { additions: view.additions, deletions: view.deletions || 0, files: view.changedFiles || 0 } : null,
    links: { conversation: view.url, files: `${view.url}/files`, checks: `${view.url}/checks` },
  };
}

/** Logins still asked, including a team asked as a whole. Same shape on your PRs and on review requests. */
function pendingReviewersOf(requests = []) {
  return (requests || []).map((r) => r.login || (r.name || r.slug ? `team ${r.name || r.slug}` : '')).filter(Boolean);
}

/** Latest review per person already returned by `gh pr view`, excluding you and drafts. No extra gh call. */
function verdictsFromLatestReviews(reviews = [], me = '') {
  const mine = String(me || '').toLowerCase();
  const out = [];
  for (const review of reviews || []) {
    const login = review?.author?.login || '';
    if (!login || !review.state || review.state === 'PENDING') continue;
    if (login.toLowerCase() === mine) continue;
    out.push({ login, state: review.state, url: review.url || '' });
  }
  return out;
}

/** A PR someone asked you to review. `requestedVia` says whether you or one of your teams was asked. */
export function buildReviewItem(view, me) {
  const requests = view.reviewRequests || [];
  const direct = requests.some((r) => r.login && r.login.toLowerCase() === String(me).toLowerCase());
  const team = requests.find((r) => r.__typename === 'Team' || (!r.login && (r.name || r.slug)));
  const mine = (view.latestReviews || []).find((r) => r.author?.login?.toLowerCase() === String(me).toLowerCase());
  return {
    ...baseItem(view),
    requestedVia: direct ? 'you' : team ? `team ${team.name || team.slug}` : 'you',
    myLastReview: mine ? { state: mine.state, submittedAt: mine.submittedAt } : null,
    checks: summariseChecks(view.statusCheckRollup),
    verdicts: verdictsFromLatestReviews(view.latestReviews, me),
    pendingReviewers: pendingReviewersOf(requests),
    conflicts: view.mergeable === 'CONFLICTING',
    behind: view.mergeStateStatus === 'BEHIND',
  };
}

const VERDICT_STATES = new Set(['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED']);

/** One verdict per reviewer: their latest approval, change request, or dismissal, else their latest comment review. */
export function latestVerdicts(reviews = [], me = '') {
  const byUser = new Map();
  const sorted = [...reviews].filter((r) => r.state && r.state !== 'PENDING').sort((a, b) => String(a.submitted_at).localeCompare(String(b.submitted_at)));
  for (const r of sorted) {
    const login = r.user?.login || '';
    if (!login || login.toLowerCase() === me.toLowerCase()) continue;
    const prev = byUser.get(login);
    if (VERDICT_STATES.has(r.state) || !prev || !VERDICT_STATES.has(prev.state)) {
      byUser.set(login, { login, state: r.state, url: r.html_url, submittedAt: r.submitted_at });
    }
  }
  return [...byUser.values()];
}

/** Everything other people did on your PR, newest first, each with a link to the exact spot. */
export function buildActivity({ reviews = [], issueComments = [], reviewComments = [] }, me = '') {
  const notMe = (login) => login && login.toLowerCase() !== me.toLowerCase();
  const out = [];
  for (const r of reviews) {
    if (r.state === 'PENDING' || !notMe(r.user?.login)) continue;
    out.push({ kind: 'review', author: r.user.login, at: r.submitted_at, url: r.html_url, state: r.state, excerpt: excerpt(r.body) });
  }
  for (const c of issueComments) {
    if (!notMe(c.user?.login)) continue;
    out.push({ kind: 'comment', author: c.user.login, at: c.created_at, url: c.html_url, excerpt: excerpt(c.body) });
  }
  for (const c of reviewComments) {
    if (!notMe(c.user?.login)) continue;
    out.push({ kind: 'line-comment', author: c.user.login, at: c.created_at, url: c.html_url, path: c.path || '', excerpt: excerpt(c.body) });
  }
  return out.filter((e) => e.at).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

function excerpt(body) {
  const text = String(body || '').replace(/\s+/g, ' ').trim();
  return text.length > 140 ? `${text.slice(0, 137)}...` : text;
}

/** A PR you raised: verdicts, who is still asked, checks, conflicts, and other people's activity. */
export function buildMyItem(view, extras, me) {
  const pendingReviewers = pendingReviewersOf(view.reviewRequests);
  return {
    ...baseItem(view),
    state: view.state,
    mergedAt: view.mergedAt || null,
    closedAt: view.closedAt || null,
    reviewDecision: view.reviewDecision || '',
    verdicts: extras ? latestVerdicts(extras.reviews || [], me) : verdictsFromLatestReviews(view.latestReviews, me),
    pendingReviewers,
    checks: summariseChecks(view.statusCheckRollup),
    conflicts: view.mergeable === 'CONFLICTING',
    behind: view.mergeStateStatus === 'BEHIND',
    activity: extras ? buildActivity(extras, me) : [],
  };
}

async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}

function isoDaysAgo(now, days) {
  return new Date(now - days * 86400000).toISOString().slice(0, 10);
}

/**
 * Builds the whole PRs tab payload. `run(args)` returns gh stdout; tests pass a fake.
 * A failure on one PR is listed in `errors` and the rest still load.
 */
export async function loadPrDashboard({ run = runGh, now = Date.now(), owner = GITHUB_OWNER } = {}) {
  const json = async (args) => JSON.parse((await run(args)) || 'null');
  let me;
  try {
    me = (await json(['api', 'user']))?.login;
  } catch (err) {
    return { fetchedAt: new Date(now).toISOString(), error: describeGhError(err), needsReview: [], mine: [], recent: [], errors: [] };
  }
  const search = (filters) => json(['search', 'prs', ...filters, `--owner=${owner}`, `--limit=${SEARCH_LIMIT}`, `--json=${SEARCH_JSON}`]);
  const errors = [];
  const safe = async (label, fn) => {
    try {
      return await fn();
    } catch (err) {
      errors.push({ pr: label, message: describeGhError(err).message });
      return null;
    }
  };

  let reviewHits, openHits, closedHits;
  try {
    [reviewHits, openHits, closedHits] = await Promise.all([
      search(['--review-requested=@me', '--state=open']),
      search(['--author=@me', '--state=open']),
      search(['--author=@me', '--state=closed', `--closed=>=${isoDaysAgo(now, RECENT_CLOSED_DAYS)}`]),
    ]);
  } catch (err) {
    return { fetchedAt: new Date(now).toISOString(), login: me, error: describeGhError(err), needsReview: [], mine: [], recent: [], errors };
  }

  const view = (hit) => json(['pr', 'view', String(hit.number), '--repo', hit.repository.nameWithOwner, '--json', VIEW_JSON]);
  const api = (hit, kind, what) => json(['api', `repos/${hit.repository.nameWithOwner}/${kind}/${hit.number}/${what}?per_page=100`]);
  const label = (hit) => `${hit.repository?.nameWithOwner}#${hit.number}`;

  const needsReview = (await mapLimit(reviewHits || [], CONCURRENCY, (hit) => safe(label(hit), async () => buildReviewItem(await view(hit), me)))).filter(Boolean);

  const mine = (await mapLimit(openHits || [], CONCURRENCY, (hit) => safe(label(hit), async () => {
    const [v, reviews, issueComments, reviewComments] = await Promise.all([
      view(hit), api(hit, 'pulls', 'reviews'), api(hit, 'issues', 'comments'), api(hit, 'pulls', 'comments'),
    ]);
    return buildMyItem(v, { reviews, issueComments, reviewComments }, me);
  }))).filter(Boolean);

  const recent = (await mapLimit(closedHits || [], CONCURRENCY, (hit) => safe(label(hit), async () => buildMyItem(await view(hit), null, me)))).filter(Boolean);

  const byUpdated = (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt));
  return {
    fetchedAt: new Date(now).toISOString(),
    login: me,
    owner,
    needsReview: needsReview.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))),
    mine: mine.sort(byUpdated),
    recent: recent.sort((a, b) => String(b.closedAt || b.mergedAt).localeCompare(String(a.closedAt || a.mergedAt))),
    errors,
  };
}

/** Caches the payload for CACHE_TTL_MS and shares one in-flight load between callers. */
export function createPrService({ load = loadPrDashboard, ttlMs = CACHE_TTL_MS, clock = Date.now } = {}) {
  let cached = null;
  let cachedAt = 0;
  let inflight = null;
  return {
    async get({ force = false } = {}) {
      if (!force && cached && clock() - cachedAt < ttlMs) return cached;
      if (!inflight) {
        inflight = load()
          .then((data) => {
            cached = data;
            cachedAt = clock();
            return data;
          })
          .finally(() => {
            inflight = null;
          });
      }
      return inflight;
    },
  };
}
