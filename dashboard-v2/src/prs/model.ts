// Pure helpers for the PRs view, ported from dashboard/public/prs-model.js.

export interface Check { name: string; url?: string }
export interface Verdict { login: string; state: string; url: string }
export interface Activity { kind: string; state?: string; author: string; at: string; url: string; excerpt?: string; path?: string }
export interface Pr {
  url: string; repo: string; number: number; title: string; author?: string; state?: string;
  isDraft?: boolean; conflicts?: boolean; behind?: boolean; reviewDecision?: string;
  createdAt?: string; updatedAt?: string; mergedAt?: string; closedAt?: string;
  ticketId?: string; localTicket?: { id: string; stage?: string } | null;
  size?: { additions: number; deletions: number; files: number } | null;
  checks?: { state: string; failing: Check[]; pending?: number } | null;
  verdicts?: Verdict[]; pendingReviewers?: string[];
  myLastReview?: { state?: string } | null; requestedVia?: string;
  activity?: Activity[];
  links: { conversation: string; files: string; checks: string };
}
export interface PrsData {
  login?: string; owner?: string; fetchedAt?: string;
  needsReview?: Pr[]; mine?: Pr[]; recent?: Pr[];
  error?: { message: string };
  errors?: { pr: string; message: string }[];
}
export type Seen = Record<string, string>;
export type Tone = 'red' | 'amber' | 'green' | 'grey' | 'draft';
export interface Action { key: string; tone: Tone; label: string; group: 'you' | 'waiting' | 'draft' }

export function applyBaseline(seen: Seen, data: PrsData): Seen {
  const next = { ...seen };
  for (const pr of data.mine || []) if (!next[pr.url] && data.fetchedAt) next[pr.url] = data.fetchedAt;
  return next;
}
export function unseenActivity(pr: Pr, seen: Seen): Activity[] {
  const since = seen[pr.url];
  if (!since) return [];
  return (pr.activity || []).filter((a) => String(a.at) > String(since));
}
export function markAllSeen(seen: Seen, data: PrsData | null): Seen {
  const next = { ...seen };
  for (const pr of data?.mine || []) if (data?.fetchedAt) next[pr.url] = data.fetchedAt;
  return next;
}
export function pruneSeen(seen: Seen, data: PrsData): Seen {
  const keep = new Set((data.mine || []).map((p) => p.url));
  return Object.fromEntries(Object.entries(seen).filter(([u]) => keep.has(u)));
}
export function relativeAge(iso?: string, now = Date.now()): string {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.round((now - t) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export const VERDICT_LABELS: Record<string, string> = {
  APPROVED: 'Approved', CHANGES_REQUESTED: 'Changes requested', COMMENTED: 'Commented', DISMISSED: 'Dismissed',
};
export const STAGE_LABELS: Record<string, string> = {
  REFINING: 'Refining', BLOCKED_ON_PO: 'Blocked on PO', READY_FOR_TECH_SPEC: 'Ready for tech spec',
  READY_TO_IMPLEMENT: 'Ready to implement', IN_REVIEW: 'In review', DONE: 'Done', CLOSED: 'Closed (no change)',
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function nextAction(pr: Pr, kind: 'review' | 'mine' = 'mine'): Action {
  const act = (key: string, tone: Tone, label: string, group: Action['group']): Action => ({ key, tone, label, group });
  if (pr.isDraft) return act('draft', 'draft', 'Draft: not asking for review yet', 'draft');
  if (kind === 'review') {
    if (pr.myLastReview) {
      const verdict = (VERDICT_LABELS[pr.myLastReview.state || ''] || pr.myLastReview.state || '').toLowerCase();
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
export function sortCards(list: Pr[] | undefined, kind: 'review' | 'mine' = 'mine'): Pr[] {
  const since = (pr: Pr) => String((kind === 'review' ? pr.createdAt : pr.updatedAt) || '');
  return [...(list || [])]
    .map((pr) => ({ pr, action: nextAction(pr, kind) }))
    .sort((a, b) =>
      GROUP_RANK[a.action.group] - GROUP_RANK[b.action.group]
      || (kind === 'review' ? Number(b.action.key === 're-review') - Number(a.action.key === 're-review') : 0)
      || since(a.pr).localeCompare(since(b.pr)))
    .map(({ pr }) => pr);
}

export function sizeBucket(size?: Pr['size']): string | null {
  if (!size || !Number.isFinite(size.additions) || !Number.isFinite(size.deletions)) return null;
  const lines = size.additions + size.deletions;
  if (lines < 10) return 'XS';
  if (lines < 50) return 'S';
  if (lines < 250) return 'M';
  if (lines < 1000) return 'L';
  return 'XL';
}
