// Pure helpers for the PRs tab (prs-view.js). No DOM, so node tests can import them.

/**
 * A PR you raised that this browser has never shown gets "last seen" set to the fetch time,
 * so the first visit does not flag its whole history as new. Returns a new map.
 */
export function applyBaseline(seen, data) {
  const next = { ...(seen || {}) };
  for (const pr of data?.mine || []) {
    if (!next[pr.url]) next[pr.url] = data.fetchedAt;
  }
  return next;
}

/** Other people's reviews and comments on a PR after you last looked at it. */
export function unseenActivity(pr, seen) {
  const since = seen?.[pr.url];
  if (!since) return [];
  return (pr.activity || []).filter((a) => String(a.at) > String(since));
}

/** Marks every PR you raised as seen up to the fetch time. Returns a new map. */
export function markAllSeen(seen, data) {
  const next = { ...(seen || {}) };
  for (const pr of data?.mine || []) next[pr.url] = data.fetchedAt;
  return next;
}

/** Drops entries for PRs no longer open, so localStorage does not grow forever. */
export function pruneSeen(seen, data) {
  const keep = new Set((data?.mine || []).map((p) => p.url));
  return Object.fromEntries(Object.entries(seen || {}).filter(([url]) => keep.has(url)));
}

export function relativeAge(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.round((now - t) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export const VERDICT_LABELS = {
  APPROVED: 'Approved',
  CHANGES_REQUESTED: 'Changes requested',
  COMMENTED: 'Commented',
  DISMISSED: 'Dismissed',
};

export const STAGE_LABELS = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Ready for tech spec',
  READY_TO_IMPLEMENT: 'Ready to implement',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed (no change)',
};

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * The one line a card leads with. `group` decides sorting: 'you' (your move), 'waiting' (on others),
 * or 'draft'. `tone` picks the accent colour: red, amber, green, grey, or draft.
 * My PRs use the agreed precedence: draft, conflicts, changes requested, failing checks, behind base,
 * checks running, waiting on reviewers, ready to merge.
 */
export function nextAction(pr, kind = 'mine') {
  const act = (key, tone, label, group) => ({ key, tone, label, group });
  if (pr.isDraft) return act('draft', 'draft', 'Draft: not asking for review yet', 'draft');
  if (kind === 'review') {
    if (pr.myLastReview) {
      const verdict = (VERDICT_LABELS[pr.myLastReview.state] || pr.myLastReview.state || '').toLowerCase();
      return act('re-review', 'amber', `Re-review requested (you last ${verdict})`, 'you');
    }
    const via = pr.requestedVia && pr.requestedVia !== 'you' ? `via ${pr.requestedVia}` : 'you directly';
    return act('review', 'amber', `Review requested (${via})`, 'you');
  }
  if (pr.conflicts) return act('conflicts', 'red', 'Merge conflicts', 'you');
  const changers = (pr.verdicts || []).filter((v) => v.state === 'CHANGES_REQUESTED').map((v) => v.login);
  if (changers.length || pr.reviewDecision === 'CHANGES_REQUESTED') {
    return act('changes', 'amber', changers.length ? `Changes requested by ${changers.join(', ')}` : 'Changes requested', 'you');
  }
  if (pr.checks?.state === 'failing') return act('checks-failing', 'red', `${plural(pr.checks.failing.length, 'check')} failing`, 'you');
  if (pr.behind) return act('behind', 'amber', 'Behind base branch', 'you');
  if (pr.checks?.state === 'pending') return act('checks-running', 'grey', 'Checks running', 'waiting');
  if (pr.pendingReviewers?.length) return act('waiting', 'grey', `Waiting on ${pr.pendingReviewers.join(', ')}`, 'waiting');
  const approved = pr.reviewDecision === 'APPROVED' || (pr.verdicts || []).some((v) => v.state === 'APPROVED');
  if (approved) return act('ready', 'green', 'Ready to merge', 'you');
  return act('no-reviewers', 'amber', 'No reviewers requested', 'you');
}

const GROUP_RANK = { you: 0, waiting: 1, draft: 2 };

/**
 * Your-move cards first, then waiting, then drafts. Inside a group the PR waiting longest comes first
 * (review requests by when they opened, your PRs by their last update). Re-reviews beat first reviews.
 */
export function sortCards(list, kind = 'mine') {
  const since = (pr) => String(kind === 'review' ? pr.createdAt : pr.updatedAt);
  return [...(list || [])]
    .map((pr) => ({ pr, action: nextAction(pr, kind) }))
    .sort((a, b) =>
      GROUP_RANK[a.action.group] - GROUP_RANK[b.action.group]
      || (kind === 'review' ? (b.action.key === 're-review') - (a.action.key === 're-review') : 0)
      || since(a.pr).localeCompare(since(b.pr)))
    .map(({ pr }) => pr);
}

/** XS/S/M/L/XL from lines added plus removed. Null when the size is unknown. */
export function sizeBucket(size) {
  if (!size || !Number.isFinite(size.additions) || !Number.isFinite(size.deletions)) return null;
  const lines = size.additions + size.deletions;
  if (lines < 10) return 'XS';
  if (lines < 50) return 'S';
  if (lines < 250) return 'M';
  if (lines < 1000) return 'L';
  return 'XL';
}
