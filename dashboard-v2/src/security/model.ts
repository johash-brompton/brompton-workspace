// Types and pure helpers for the Security view (ported from security-view.js / security-fix-dialog.js).

export const TIER_ORDER = ['P0', 'P1', 'P2', 'P3'] as const;

export const STAGE_LABELS: Record<string, string> = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Ready for tech spec',
  READY_TO_IMPLEMENT: 'Ready to implement',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed (no change)',
};

export const RUNS_IN: Record<string, [string, string]> = {
  runtime: ['App runtime', 'Runs in the live storefront or service, so customers can reach it.'],
  infrastructure: ['Infrastructure / deploy', 'Changes how the app is built into an image or deployed.'],
  build: ['Build toolchain', 'Runs while the app is built. Customers do not run it unless it is bundled into browser code.'],
  'dev-tooling': ['Local dev tooling', 'Runs only on developer machines and dev servers.'],
  test: ['Tests only', 'Runs only in the test suites.'],
  ci: ['CI only', 'Runs only in the CI pipeline.'],
};

export const SCOPE_TEXT: Record<string, string> = {
  files: 'Files that import the owning package. This is the upper bound of what the change can touch.',
  'whole-build': 'The whole build is affected, not individual source files, so the check is one full build.',
  tooling: 'No app source file imports it. The check is the tool or pipeline that uses it.',
  indirect: "No app source file imports the owning package directly, so the effect is indirect. Check the owner's release notes.",
};

export const MECHANISM_LABEL: Record<string, string> = {
  refresh: 'Lockfile refresh',
  pin: 'Override pin',
  major: 'Major upgrade',
  'direct-minor': 'package.json bump',
  'direct-major': 'package.json major bump',
  replace: 'Replace or remove',
  code: 'Code change',
  config: 'Config change',
  secret: 'Rotate secret',
  runtime: 'Runtime upgrade',
};

export interface Effort { sp?: number | string; reason?: string }
export interface Jira { summary: string; description?: string; labels?: string[] }
export interface TicketRef { ticketId: string; stage?: string; devopsApprovedBy?: string }
export interface Owner { runsIn?: string; chain: string[] }
export interface Facts {
  runsIn?: string; note?: string; scope?: string; mechanism?: string; package?: string; current?: string; target?: string;
  path?: string; owners?: Owner[]; lockfile?: string; affectedFiles?: string[]; affectedFilesTruncated?: boolean;
  advisories?: string[]; exploited?: boolean;
}
export interface Assessment {
  facts?: Facts;
  baseline?: { fix?: string; effort?: Effort; jira?: Jira };
  agent?: { fix?: string; effort?: Effort; jira?: Jira };
}
export interface Devops { level?: string; areas?: string[]; paths?: string[]; provisional?: boolean }
export interface Unit {
  key: string; tier: string; title: string; findingIds?: string[]; batch?: string; ticket?: TicketRef | null;
  assessment?: Assessment; devops?: Devops;
}
export interface Batch {
  key: string; tier: string; title: string; unitKeys: string[]; effort?: Effort; runsIn?: string; via?: string; lockfile?: string;
  jira?: Jira; agent?: { fix?: string; effort?: Effort; jira?: Jira };
}
export interface Finding {
  tier: string; title: string; package?: string; version?: string; fixed?: string[]; path?: string; line?: number | string;
  exploited?: boolean; level?: string; unitKey?: string; ticket?: TicketRef | null;
}
export interface Coverage { scanner: string; state: string; detail?: string }
export interface Repo {
  name: string; present?: boolean; scanned?: boolean; error?: string; repoPath?: string; run?: string; generatedAt?: string;
  scannedBranch?: string; scannedCommit?: string; behindDev?: boolean; originDev?: string; secBaselineTag?: string;
  tiers?: Record<string, number>; coverage?: Coverage[]; units?: Unit[]; batches?: Batch[]; findings?: Finding[];
  findingsTruncated?: boolean; reportPath?: string; remediationPath?: string;
}
export interface VersionInfo {
  verdict: string; latestTag?: string; differingFiles?: number; releaseError?: string; updateCommand?: string; releaseCheckedAt?: string;
}
export interface SecurityPayload { error?: string; version?: VersionInfo; repos?: Repo[] }

export interface FixModel {
  kind: 'unit' | 'batch'; key: string; repo: string; repoPath: string | null; run: string | null; tier: string; title: string;
  fix: string; fixBy: 'agent' | 'baseline'; effort: Effort | null; effortBy: 'agent' | 'baseline'; baselineEffort: Effort | null;
  runsIn: string | null; note: string | null; scope: string | null; mechanism: string | null;
  pkg: { name: string; current?: string; target?: string } | null; path: string | null; owners: Owner[]; via: string | null;
  lockfile: string | null; files: string[]; filesTruncated: boolean; advisories: string[]; findings: number; exploited: boolean;
  members: Unit[]; batch: { key: string; title: string; effort: Effort | null } | null; siblings: Unit[];
  ticket: TicketRef | null; jira: Jira | null; jiraBy: 'agent' | 'baseline';
}

export const tierRank = (t: string) => TIER_ORDER.indexOf(t as (typeof TIER_ORDER)[number]);

export function ageText(iso?: string) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

export const shortSha = (sha?: string) => (sha ? String(sha).slice(0, 8) : '');

export function whereText(f: Finding) {
  if (f.package) return `${f.package}@${f.version || '?'}${f.fixed?.length ? ` → ${f.fixed.join(' / ')}` : ''}`;
  return f.path ? `${f.path}${f.line ? `:${f.line}` : ''}` : '';
}

function proposedFixFromDraft(description = '') {
  const after = String(description).split('## Proposed fix')[1];
  return after ? after.split('\n## ')[0].trim() : '';
}

export function fixDetailModel(repo: Repo | undefined, kind: string, key: string): FixModel | null {
  if (!repo) return null;
  const units = repo.units || [];
  const base = { repo: repo.name, repoPath: repo.repoPath || null, run: repo.run || null };
  if (kind === 'batch') {
    const b = (repo.batches || []).find((x) => x.key === key);
    if (!b) return null;
    const members = (b.unitKeys || []).map((k) => units.find((u) => u.key === k)).filter((u): u is Unit => Boolean(u));
    const files = [...new Set(members.flatMap((m) => m.assessment?.facts?.affectedFiles || []))].sort();
    return {
      ...base, kind: 'batch', key, tier: b.tier, title: b.title,
      fix: b.agent?.fix || proposedFixFromDraft(b.jira?.description), fixBy: b.agent?.fix ? 'agent' : 'baseline',
      effort: b.agent?.effort || b.effort || null, effortBy: b.agent?.effort ? 'agent' : 'baseline',
      baselineEffort: b.agent?.effort ? b.effort || null : null,
      runsIn: b.runsIn || null, note: members.map((m) => m.assessment?.facts?.note).find(Boolean) || null,
      scope: files.length ? 'files' : b.runsIn === 'build' ? 'whole-build' : 'tooling',
      mechanism: null, pkg: null, path: null, owners: [], via: b.via || null, lockfile: b.lockfile || null, files,
      filesTruncated: members.some((m) => m.assessment?.facts?.affectedFilesTruncated),
      advisories: [...new Set(members.flatMap((m) => m.assessment?.facts?.advisories || []))],
      findings: members.reduce((n, m) => n + (m.findingIds?.length || 0), 0),
      exploited: members.some((m) => m.assessment?.facts?.exploited),
      members, batch: null, siblings: [], ticket: members.map((m) => m.ticket).find(Boolean) || null,
      jira: b.agent?.jira || b.jira || null, jiraBy: b.agent?.jira ? 'agent' : 'baseline',
    };
  }
  const u = units.find((x) => x.key === key);
  if (!u) return null;
  const a = u.assessment || {};
  const f = a.facts || {};
  const batch = u.batch ? (repo.batches || []).find((b) => b.key === u.batch) : null;
  return {
    ...base, kind: 'unit', key, tier: u.tier, title: u.title,
    fix: a.agent?.fix || a.baseline?.fix || '', fixBy: a.agent?.fix ? 'agent' : 'baseline',
    effort: a.agent?.effort || a.baseline?.effort || null, effortBy: a.agent?.effort ? 'agent' : 'baseline',
    baselineEffort: a.agent?.effort ? a.baseline?.effort || null : null,
    runsIn: f.runsIn || null, note: f.note || null, scope: f.scope || null, mechanism: f.mechanism || null,
    pkg: f.package ? { name: f.package, current: f.current, target: f.target } : null,
    path: f.path || null, owners: f.owners || [], via: null, lockfile: f.lockfile || null,
    files: f.affectedFiles || [], filesTruncated: Boolean(f.affectedFilesTruncated),
    advisories: f.advisories || [], findings: u.findingIds?.length || 0, exploited: Boolean(f.exploited),
    members: [],
    batch: batch ? { key: batch.key, title: batch.title, effort: batch.agent?.effort || batch.effort || null } : null,
    siblings: batch
      ? batch.unitKeys.filter((k) => k !== key).map((k) => units.find((x) => x.key === k)).filter((x): x is Unit => Boolean(x))
      : [],
    ticket: u.ticket || null, jira: a.agent?.jira || a.baseline?.jira || null, jiraBy: a.agent?.jira ? 'agent' : 'baseline',
  };
}

export function areasOf(files: string[] = []) {
  const areas = new Map<string, string[]>();
  for (const f of files) {
    const parts = String(f).split('/');
    const area = parts.length > 2 ? parts.slice(0, 2).join('/') : parts.length === 2 ? parts[0] : '(repo root)';
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area)!.push(f);
  }
  return [...areas.entries()]
    .map(([area, list]) => ({ area, files: list }))
    .sort((a, b) => b.files.length - a.files.length || a.area.localeCompare(b.area));
}

export function jiraMarkdown(jira: Jira | null) {
  if (!jira) return '';
  const labels = jira.labels?.length ? `\n\n**Labels:** ${jira.labels.join(', ')}` : '';
  return `# ${jira.summary}\n\n${jira.description || ''}${labels}`;
}
