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
