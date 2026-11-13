// Agent Office board data (DASH-1). Pure, shared by the server and the browser: shapes the ticket
// manifests, wiki health, Layer 3 rules and security runs into what the room boards draw. The server
// serves it as GET /api/office; the Office view refetches it on `workspace-updated` and repaints only the
// boards whose slice changed (`changedSlices`).

const RULE_EXT = /\.mdc$/;

export function buildOfficeData({ overview = {}, security = {} } = {}) {
  const tickets = (overview.tickets || [])
    .map((t) => t?.manifest)
    .filter(Boolean)
    .map((m) => ({
      id: m.ticketId,
      title: String(m.title || '').slice(0, 64),
      stage: m.workflowStage || 'UNKNOWN',
      po: Number(m.openPoQuestionsCount) || 0,
      stale: Boolean(m.jiraSync?.stale || m.siblingSync?.stale),
      devops: Boolean(m.devops?.owned) && !m.devops?.approvedBy,
      sp: m.devStoryPoints?.total ?? (typeof m.devStoryPoints === 'number' ? m.devStoryPoints : null),
      updated: m.lastUpdated || '',
    }))
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated)));

  const pages = (overview.wiki?.files || []).filter((f) => f.category !== 'raw' && !String(f.wikiRelPath || '').startsWith('log/'));
  const byStatus = {};
  let unverified = 0;
  for (const p of pages) {
    const s = p.status || 'none';
    byStatus[s] = (byStatus[s] || 0) + 1;
    unverified += Number(p.openClaims) || 0;
  }
  const log = overview.wiki?.logEntries || [];
  const recent = log.slice(-5).reverse().map((e) => `[${e.date}] ${e.operation} | ${e.title}`);
  const evolve = log.filter((e) => e.operation === 'evolve').slice(-4).reverse().map((e) => e.title);

  const rules = (overview.layer3?.rules || [])
    .filter((r) => RULE_EXT.test(r.name || ''))
    .map((r) => ({ name: r.name.replace(RULE_EXT, ''), lines: Number(r.lineCount) || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const sec = (security.repos || []).map((r) => ({
    repo: r.name,
    tiers: r.tiers || {},
    units: (r.units || []).length,
    scannedAt: r.generatedAt || '',
  }));

  return {
    generatedAt: overview.serverTime || new Date().toISOString(),
    tickets,
    wiki: { pages: pages.length, byStatus, unverified, recent },
    evolve,
    rules,
    security: sec,
  };
}

export const ticketsInStage = (data, stage) => data.tickets.filter((t) => t.stage === stage);

/** The parts of the board data that boards depend on. A board names one or more of these. */
export const SLICES = ['tickets', 'wiki', 'evolve', 'rules', 'security'];

/** The slices that differ between two board data snapshots. A missing `prev` means everything changed. */
export function changedSlices(prev, next) {
  if (!prev) return [...SLICES];
  return SLICES.filter((k) => JSON.stringify(prev[k] ?? null) !== JSON.stringify(next?.[k] ?? null));
}
