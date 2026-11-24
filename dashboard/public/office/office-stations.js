// Agent Office station reactions and Security Lab case files (DASH-5 Phase 6 step 3, D14, D15, D17).
// Pure data and maths: no Three.js, no DOM, so node tests can import it. office-view.js turns the reactions into
// glow patches and draft outlines, and office-rooms.js paints the case files from `caseFileView`.

/** A scan older than this many days is stale: its case file is dimmed. There is no older rule in the code. */
export const STALE_DAYS = 14;
export const TIERS = ['P0', 'P1', 'P2', 'P3'];
/** At most one glow and one draft outline per Brommie, and the Office casts at most 8 leads and 8 helpers. */
export const POOL_SIZE = 8;
const DAY_MS = 86400000;

/** `fresh` (scanned within the stale limit), `stale` (older) or `missing` (never scanned, or an unreadable date). */
export function caseFileState(sec, now = Date.now(), staleDays = STALE_DAYS) {
  const at = Date.parse(sec?.scannedAt || '');
  if (!Number.isFinite(at)) return 'missing';
  return (now - at) / DAY_MS > staleDays ? 'stale' : 'fresh';
}

/**
 * What one repository's case file shows: a stacked severity bar from P0 to P3, the fix-unit count and the scan age.
 * Stale and missing files are dimmed, a missing file is dashed, and P0 is the only red (D14).
 */
export function caseFileView(sec, now = Date.now(), staleDays = STALE_DAYS) {
  const tiers = sec?.tiers || {};
  const counts = TIERS.map((tier) => ({ tier, count: Math.max(0, Number(tiers[tier]) || 0) }));
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const state = caseFileState(sec, now, staleDays);
  const days = state === 'missing' ? null : Math.max(0, Math.floor((now - Date.parse(sec.scannedAt)) / DAY_MS));
  const when = state === 'missing' ? 'never scanned' : days === 0 ? 'scanned today' : `scanned ${days} day${days === 1 ? '' : 's'} ago${state === 'stale' ? ' (stale)' : ''}`;
  return {
    repo: String(sec?.repo || '').replace(/^brompton-/, ''),
    state,
    dim: state !== 'fresh',
    dashed: state === 'missing',
    when,
    total,
    p0: counts[0].count,
    units: Number(sec?.units) || 0,
    segments: counts.filter((c) => c.count > 0).map((c) => ({ ...c, frac: c.count / total, red: c.tier === 'P0' })),
  };
}

const isScan = (agent) => /security-scan/.test(String(agent?.slashCommand || ''));

/** The repository a scan step names in its label or file path, or '' when it names none. */
export function securityRepoFor(agent, repoNames = []) {
  const text = `${agent?.actionLabel || ''} ${agent?.filePath || ''}`;
  return repoNames.find((name) => name && text.includes(name)) || '';
}

/**
 * What the room shows for one cast entry (office-agents.js castAgents), or null when nothing reacts.
 * A Read, a search or a run makes its station glow, a write shows a draft outline, rest and waiting show nothing.
 * A board that lists tickets also picks out the chat's own ticket; a scan in the Security Lab opens the case file
 * of the repository its step names.
 */
export function reactionFor(entry, repoNames = []) {
  const pose = entry?.pose;
  if (!pose || pose.officePose === 'rest') return null;
  const agent = entry.agent || {};
  return {
    id: entry.id,
    room: pose.room,
    station: pose.at,
    kind: pose.officePose === 'write' ? 'draft' : 'glow',
    ticket: pose.at === 'board' ? String(agent.ticketId || '') : '',
    repo: pose.room === 'security' && isScan(agent) ? securityRepoFor(agent, repoNames) : '',
  };
}

/** Every reaction for the Brommies standing at their station (the view decides which those are), up to the pool size. */
export function reactionsFor(entries, repoNames = []) {
  return (entries || []).map((e) => reactionFor(e, repoNames)).filter(Boolean).slice(0, POOL_SIZE);
}

/** The tickets and repositories the boards pick out, sorted so two equal focuses compare equal. */
export function focusFor(reactions) {
  const uniq = (list) => [...new Set(list.filter(Boolean))].sort();
  return { tickets: uniq(reactions.map((r) => r.ticket)), repos: uniq(reactions.map((r) => r.repo)) };
}

export const sameFocus = (a, b) => JSON.stringify(a) === JSON.stringify(b);
