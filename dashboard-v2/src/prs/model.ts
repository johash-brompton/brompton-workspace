// Pure helpers for the PRs view, ported from dashboard/public/prs-model.js.

export interface Check { name: string; url?: string }
export interface Verdict { login: string; state: string; url: string }
export interface Activity { kind: string; state?: string; author: string; at: string; url: string; excerpt?: string; path?: string }
export interface Pr {
  url: string; repo: string; number: number; title: string; author?: string; state?: string;
  isDraft?: boolean; conflicts?: boolean; behind?: boolean; reviewDecision?: string;
  createdAt?: string; updatedAt?: string; mergedAt?: string; closedAt?: string;
  ticketId?: string; localTicket?: { id: string; stage?: string; title?: string; shipped?: boolean } | null;
  size?: { additions: number; deletions: number; files: number } | null;
  checks?: { state: string; total?: number; failing: Check[]; pending?: number } | null;
  verdicts?: Verdict[]; pendingReviewers?: string[];
  myLastReview?: { state?: string } | null; requestedVia?: string;
  activity?: Activity[];
  links: { conversation: string; files: string; checks: string };
}
export interface PrsData {
  login?: string; owner?: string; fetchedAt?: string;
  needsReview?: Pr[]; mine?: Pr[]; recent?: Pr[];
  error?: { message: string; kind?: string };
  errors?: { pr: string; message: string }[];
}
export type Seen = Record<string, string>;
export type Tone = 'red' | 'amber' | 'green' | 'grey' | 'draft' | 'violet';
export interface Action { key: string; tone: Tone; label: string; group: 'you' | 'waiting' | 'draft' | 'done' }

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

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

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

const GROUP_RANK: Record<Action['group'], number> = { you: 0, waiting: 1, draft: 2, done: 3 };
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

export const BUCKET_WORD: Record<string, string> = { XS: 'tiny', S: 'small', M: 'medium', L: 'large', XL: 'very large' };

/** Chip copy from the approved Pull requests mockup. Shorter than the Tickets stepper labels. */
export const STAGE_CHIP: Record<string, { label: string; color: string }> = {
  REFINING: { label: 'Refining', color: 'var(--violet)' },
  BLOCKED_ON_PO: { label: 'Blocked on PO', color: 'var(--red)' },
  READY_FOR_TECH_SPEC: { label: 'Tech spec', color: 'var(--blue)' },
  READY_TO_IMPLEMENT: { label: 'Ready to build', color: 'var(--green)' },
  IN_REVIEW: { label: 'In review', color: 'var(--amber)' },
  DONE: { label: 'Done', color: 'var(--grey)' },
  CLOSED: { label: 'Closed (no change)', color: 'var(--grey)' },
};

export const REPO_CHIPS = [
  { id: 'brompton-vsf', label: 'vsf' },
  { id: 'brompton-cornerstone', label: 'cornerstone' },
  { id: 'brompton-integrations', label: 'integrations' },
  { id: 'brompton-workspace', label: 'workspace' },
] as const;

export type PrKind = 'review' | 'mine' | 'recent';
export interface Annotated extends Pr {
  kind: PrKind;
  action: Action;
}
export interface Move {
  verb: string;
  why: string;
  btn: string;
  link: 'files' | 'checks' | 'conversation' | null;
  nudge: boolean;
}
export interface Ring { tone: 'red' | 'amber' | 'green' | 'grey'; p: number; value: string }
export interface Readiness { checks: Ring; reviews: Ring; branch: Ring; ok: boolean }

export function repoSlug(pr: Pick<Pr, 'repo'>): string {
  return (pr.repo || '').split('/')[1] || pr.repo || '';
}
export function repoShort(pr: Pick<Pr, 'repo'>): string {
  return repoSlug(pr).replace(/^brompton-/, '');
}
export function displayName(login?: string): string {
  const head = String(login || '').split('-')[0];
  return head ? head.charAt(0).toUpperCase() + head.slice(1) : '';
}
export function stripTitle(title?: string): string {
  return String(title || '').replace(/^\[BS-\d+\]\s*-\s*/, '');
}
export function hue(login: string): string {
  const hues = ['var(--accent-text)', 'var(--violet)', 'var(--blue)', 'var(--green)', 'var(--amber)'];
  const n = [...String(login || '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return hues[n % hues.length];
}
export function initials(login: string): string {
  return String(login || '').split('-')[0].slice(0, 2).toUpperCase();
}

/** Age with the leftover hours kept for the first two days, as the mockup's sentences use it. */
export function detailAge(iso?: string, now = Date.now()): string {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.round((now - t) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(mins / 1440);
  const remHours = Math.round((mins - days * 1440) / 60);
  if (remHours && days < 3) return `${days}d ${remHours}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}
export const shortAge = (iso?: string, now = Date.now()) => detailAge(iso, now).replace(/ ago$/, '');

export function toneColor(tone: string): string {
  if (tone === 'red') return 'var(--red)';
  if (tone === 'amber') return 'var(--amber)';
  if (tone === 'green') return 'var(--green)';
  if (tone === 'violet') return 'var(--violet)';
  if (tone === 'blue') return 'var(--blue)';
  return 'var(--muted)';
}
export function calloutColor(tone: string): string {
  if (tone === 'grey' || tone === 'draft') return 'var(--accent)';
  return toneColor(tone);
}

const DAY_MS = 86400000;

/**
 * The three things GitHub needs before it merges. `me` and `kind` only change the review ring
 * on a request aimed at you, where your own earlier verdict is not someone you are waiting on.
 */
export function readiness(pr: Pr, opts: { me?: string; kind?: PrKind } = {}): Readiness {
  const me = opts.me || '';
  const kind = opts.kind || 'mine';
  const c = pr.checks || { state: 'none', total: 0, failing: [], pending: 0 };
  const total = Number.isFinite(c.total) ? Number(c.total) : 0;
  const failing = c.failing?.length || 0;
  const pendingN = c.pending || 0;
  const passed = total - failing - pendingN;
  const checks: Ring = !pr.checks || c.state === 'none'
    ? { tone: 'grey', p: 0, value: 'None configured' }
    : c.state === 'failing'
      ? { tone: 'red', p: total ? passed / total : 0, value: `${failing} of ${total} failing` }
      : c.state === 'pending'
        ? { tone: 'amber', p: total ? passed / total : 0, value: `${passed} of ${total} done` }
        : { tone: 'green', p: 1, value: `${total} of ${total} passed` };
  const verdicts = pr.verdicts || [];
  const pending = pr.pendingReviewers || [];
  const asked = verdicts.filter((v) => v.login !== me || kind !== 'review').length + pending.length;
  const approvals = verdicts.filter((v) => v.state === 'APPROVED').length;
  const changes = verdicts.some((v) => v.state === 'CHANGES_REQUESTED');
  const reviews: Ring = pr.state === 'MERGED'
    ? { tone: 'green', p: 1, value: `${approvals} approved` }
    : changes
      ? { tone: 'red', p: asked ? approvals / asked : 0, value: 'Changes requested' }
      : (pr.reviewDecision === 'APPROVED' || (approvals > 0 && pending.length === 0))
        ? { tone: 'green', p: 1, value: `${approvals} approved` }
        : asked
          ? { tone: 'amber', p: approvals / asked, value: `${approvals} of ${asked} approved` }
          : { tone: 'grey', p: 0, value: 'Nobody asked' };
  const branch: Ring = pr.conflicts
    ? { tone: 'red', p: 1, value: 'Conflicts with base' }
    : pr.behind
      ? { tone: 'amber', p: 0.5, value: 'Behind base' }
      : { tone: 'green', p: 1, value: 'Up to date' };
  return { checks, reviews, branch, ok: [checks, reviews, branch].every((ring) => ring.tone === 'green') };
}

/** The verb, the reason, and the one button. Buttons open GitHub, except Copy a nudge. */
export function moveFor(pr: Pr, kind: PrKind = 'mine', now = Date.now()): Move {
  if (kind === 'recent' || pr.state === 'MERGED' || pr.state === 'CLOSED') {
    return { verb: pr.state === 'MERGED' ? 'Merged' : 'Closed', why: '', btn: 'Open on GitHub', link: 'conversation', nudge: false };
  }
  const action = nextAction(pr, kind === 'review' ? 'review' : 'mine');
  const who = displayName(pr.author);
  const pending = pr.pendingReviewers || [];
  const names = (logins: string[]) => logins.map((login) => displayName(login)).join(' and ');
  switch (action.key) {
    case 'review':
      return {
        verb: `Review ${who}'s pull request`,
        why: `${who} asked ${pr.requestedVia === 'you' ? 'you directly' : pr.requestedVia} ${detailAge(pr.createdAt, now)}. Nobody has reviewed it yet.`,
        btn: 'Review on GitHub',
        link: 'files',
        nudge: false,
      };
    case 're-review':
      return {
        verb: `Check ${who}'s changes`,
        why: `You asked for changes. ${who} pushed a fix and asked again ${detailAge(pr.updatedAt, now)}.`,
        btn: 'See what changed',
        link: 'files',
        nudge: false,
      };
    case 'checks-failing':
      return {
        verb: `Fix ${plural(pr.checks?.failing?.length || 0, 'failing check')}`,
        why: `${(pr.checks?.failing || []).map((f) => f.name).join(', ')} failed. Reviews can carry on, but GitHub will not merge until it passes.`,
        btn: 'Open the failing check',
        link: 'checks',
        nudge: false,
      };
    case 'conflicts':
      return {
        verb: 'Resolve the merge conflicts',
        why: 'The base branch changed the same lines. Merge or rebase locally, then push.',
        btn: 'Open on GitHub',
        link: 'conversation',
        nudge: false,
      };
    case 'changes':
      return { verb: 'Answer the requested changes', why: `${action.label}.`, btn: 'Open the conversation', link: 'conversation', nudge: false };
    case 'behind':
      return {
        verb: 'Update the branch',
        why: 'The base branch moved on. GitHub needs the branch brought up to date before it merges.',
        btn: 'Open on GitHub',
        link: 'conversation',
        nudge: false,
      };
    case 'ready':
      return {
        verb: 'Merge it',
        why: `${names((pr.verdicts || []).filter((v) => v.state === 'APPROVED').map((v) => v.login))} approved, all ${pr.checks?.total ?? 0} checks passed, and the branch is up to date.`,
        btn: 'Merge on GitHub',
        link: 'conversation',
        nudge: false,
      };
    case 'no-reviewers':
      return {
        verb: 'Ask someone to review',
        why: 'Nobody has been asked yet, so nobody will look at it.',
        btn: 'Add reviewers on GitHub',
        link: 'conversation',
        nudge: false,
      };
    case 'waiting':
      return {
        verb: `Waiting on ${names(pending)}`,
        why: `Asked ${detailAge(pr.createdAt, now)}. Checks pass, so a review is the only thing left.`,
        btn: 'Copy a nudge',
        link: null,
        nudge: true,
      };
    case 'checks-running':
      return {
        verb: 'Checks are running',
        why: `${pr.checks?.pending ?? 0} of ${pr.checks?.total ?? 0} still running.${pending.length ? ` ${names(pending)} can review in the meantime.` : ''}`,
        btn: 'Watch the checks',
        link: 'checks',
        nudge: false,
      };
    case 'draft':
      return {
        verb: 'Draft',
        why: 'Not asking for review yet. Mark it ready on GitHub when it is.',
        btn: 'Open on GitHub',
        link: 'conversation',
        nudge: false,
      };
    default:
      return { verb: pr.state === 'MERGED' ? 'Merged' : 'Closed', why: '', btn: 'Open on GitHub', link: 'conversation', nudge: false };
  }
}

export function moveHref(pr: Pr, move: Move): string {
  if (move.link === 'files') return pr.links.files;
  if (move.link === 'checks') return pr.links.checks;
  return pr.links.conversation;
}

/** A one-line chat message. Nothing is posted to GitHub. */
export function nudgeText(pr: Pr): string {
  const who = displayName((pr.pendingReviewers || [])[0] || '');
  const ticket = pr.ticketId ? ` (${pr.ticketId})` : '';
  return `Hi ${who}, when you have a moment could you review ${repoSlug(pr)} #${pr.number}${ticket}? Checks pass. ${pr.url}`;
}

export function stowCommand(ticketId: string): string {
  return `/stow-knowledge ${ticketId}`;
}

export function needsStow(pr: Pr): boolean {
  return pr.state === 'MERGED' && !!pr.ticketId && !pr.localTicket?.shipped;
}

const MOVE_RANK: Record<string, number> = {
  review: 0, 're-review': 1, changes: 2, conflicts: 3, 'checks-failing': 4, behind: 5, ready: 6, 'no-reviewers': 7,
};

function annotate(pr: Pr, kind: 'review' | 'mine'): Annotated {
  return { ...pr, kind, action: nextAction(pr, kind) };
}

function matches(pr: Pr, text: string, repo: string): boolean {
  if (repo && repoSlug(pr) !== repo) return false;
  const q = text.trim().toLowerCase();
  if (!q) return true;
  return [pr.title, pr.ticketId, repoSlug(pr), pr.author, ...(pr.pendingReviewers || [])].join(' ').toLowerCase().includes(q);
}

export interface Arranged {
  reviews: Annotated[];
  yours: Annotated[];
  waiting: Annotated[];
  recent: Annotated[];
  /** Unfiltered, so the week strip does not shrink when the list is filtered. */
  all: Annotated[];
  counts: { move: number; waiting: number; shipped: number };
}

/** Your move: review requests (first requests, then re-reviews, oldest first), then your PRs, hardest first. */
export function arrangePrs(data: PrsData | null | undefined, opts: { text?: string; repo?: string } = {}): Arranged {
  const text = opts.text || '';
  const repo = opts.repo || '';
  const review = (data?.needsReview || []).map((pr) => annotate(pr, 'review'));
  const mine = (data?.mine || []).map((pr) => annotate(pr, 'mine'));
  const recent: Annotated[] = (data?.recent || []).map((pr) => ({
    ...pr,
    kind: 'recent',
    action: {
      key: 'recent',
      tone: pr.state === 'MERGED' ? 'violet' : 'grey',
      label: pr.state === 'MERGED' ? 'Merged' : 'Closed',
      group: 'done',
    },
  }));
  const byRank = (a: Annotated, b: Annotated) => (MOVE_RANK[a.action.key] ?? 9) - (MOVE_RANK[b.action.key] ?? 9);
  const reviews = review.filter((pr) => matches(pr, text, repo)).sort((a, b) => byRank(a, b) || String(a.createdAt).localeCompare(String(b.createdAt)));
  const yours = mine.filter((pr) => pr.action.group === 'you' && matches(pr, text, repo)).sort(byRank);
  const waiting = mine.filter((pr) => pr.action.group !== 'you' && matches(pr, text, repo)).sort((a, b) =>
    Number(a.action.group === 'draft') - Number(b.action.group === 'draft') || String(a.createdAt).localeCompare(String(b.createdAt)));
  const shipped = recent.filter((pr) => matches(pr, text, repo));
  return {
    reviews,
    yours,
    waiting,
    recent: shipped,
    all: [...review, ...mine, ...recent],
    counts: { move: reviews.length + yours.length, waiting: waiting.length, shipped: shipped.length },
  };
}

const SIGNED_OUT = new Set(['gh-auth', 'gh-missing']);

/** Sidebar count. Null while loading and while gh is missing or signed out, so a 0 is not "all clear". */
export function yourMoveCount(data: PrsData | null | undefined): number | null {
  if (!data) return null;
  if (SIGNED_OUT.has(data.error?.kind || '')) return null;
  return arrangePrs(data).counts.move;
}

export function todayTitle(pr: Annotated): string {
  const verb = pr.kind === 'review' ? 'Review' : pr.action.key === 'checks-failing' ? 'Fix checks on' : pr.action.key === 'ready' ? 'Merge' : 'Follow up';
  return `${verb} ${repoShort(pr)} #${pr.number}${pr.ticketId ? ` ${pr.ticketId}` : ''}`;
}

export function rowActionText(pr: Annotated, now = Date.now()): { text: string; tone: string } {
  if (pr.kind === 'recent') {
    const merged = pr.state === 'MERGED';
    return { text: `${merged ? 'Merged' : 'Closed'} ${detailAge(merged ? pr.mergedAt : pr.closedAt, now)}`, tone: merged ? 'violet' : 'grey' };
  }
  if (pr.action.key === 'review') {
    const via = pr.requestedVia && pr.requestedVia !== 'you' ? ` via ${pr.requestedVia}` : '';
    return { text: `Review requested${via}`, tone: pr.action.tone };
  }
  if (pr.action.key === 're-review') return { text: 'Re-review: you asked for changes', tone: pr.action.tone };
  return { text: pr.action.label, tone: pr.action.tone };
}

export interface WeekDay { label: string; today: boolean; marks: Array<'merged' | 'opened' | 'closed' | 'rv'> }
export interface WeekSummary { days: WeekDay[]; merged: number; medianDays: number | null }

/** Seven local days ending today. Median is the lower middle of days-open for PRs merged in the last 7 days. */
export function weekOf(prs: Array<Pr & { kind?: string }>, me = '', now = Date.now()): WeekSummary {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const slots: { d: Date; marks: WeekDay['marks'] }[] = [];
  for (let i = 6; i >= 0; i -= 1) slots.push({ d: new Date(start.getTime() - i * DAY_MS), marks: [] });
  const dayOf = (iso?: string) => {
    const t = Date.parse(iso || '');
    if (!Number.isFinite(t)) return undefined;
    const x = new Date(t);
    x.setHours(0, 0, 0, 0);
    return slots.find((slot) => slot.d.getTime() === x.getTime());
  };
  for (const pr of prs) {
    if (pr.kind !== 'review' && pr.createdAt) dayOf(pr.createdAt)?.marks.push('opened');
    if (pr.mergedAt) dayOf(pr.mergedAt)?.marks.push('merged');
    if (pr.closedAt && pr.state === 'CLOSED') dayOf(pr.closedAt)?.marks.push('closed');
    for (const item of pr.activity || []) {
      if (item.author === me && item.kind === 'review') dayOf(item.at)?.marks.push('rv');
    }
  }
  const order = { merged: 0, rv: 1, opened: 2, closed: 3 };
  for (const slot of slots) slot.marks.sort((a, b) => order[a] - order[b]);
  const merged = prs.filter((pr) => pr.mergedAt && now - Date.parse(pr.mergedAt) < 7 * DAY_MS);
  const spans = merged
    .map((pr) => (Date.parse(pr.mergedAt || '') - Date.parse(pr.createdAt || '')) / DAY_MS)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    merged: merged.length,
    medianDays: spans.length ? spans[Math.floor((spans.length - 1) / 2)] : null,
    days: slots.map((slot, i) => ({
      today: i === 6,
      marks: slot.marks,
      label: i === 6 ? 'Today' : `${names[slot.d.getDay()]} ${slot.d.getDate()}`,
    })),
  };
}

export function shippedGroups(prs: Annotated[], now = Date.now()): { label: string; items: Annotated[] }[] {
  const groups: { label: string; items: Annotated[] }[] = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  for (const pr of prs) {
    const t = new Date(pr.mergedAt || pr.closedAt || '');
    if (Number.isNaN(t.getTime())) continue;
    t.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - t.getTime()) / DAY_MS);
    const label = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(pr);
    else groups.push({ label, items: [pr] });
  }
  return groups;
}

export function activityVerb(item: { kind: string; state?: string }): string {
  if (item.kind === 'review') return (VERDICT_LABELS[item.state || ''] || 'Reviewed').toLowerCase();
  if (item.kind === 'line-comment') return 'commented on a line';
  return 'commented';
}
