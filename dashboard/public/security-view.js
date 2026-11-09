// Security tab: the latest company sec-baseline scan of each product repo (GET /api/security).
// Read-only. It never starts a scan: each card offers the /security-scan command to copy, and
// a finding already opened as a SEC ticket links to it in the Tickets view.
// Loads at page start, when the tab opens, and after workspace file changes (debounced), and
// tells app.js the bell-worthy state through a `security-status` event.
// Each fix unit and batch opens the full-screen Fix details dialog (security-fix-dialog.js).

import { RUNS_IN, effortChip, fixDetailModel, openFixDialog } from './security-fix-dialog.js';

const LIST_LIMIT = 25;
const TIER_ORDER = ['P0', 'P1', 'P2', 'P3'];
const STAGE_LABELS = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Ready for tech spec',
  READY_TO_IMPLEMENT: 'Ready to implement',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed (no change)',
};

let data = null;
let loading = false;
let active = false;
let root = null;
let reloadTimer = 0;

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function ageText(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function shortSha(sha) {
  return sha ? String(sha).slice(0, 8) : '';
}

function copyButton(text, label, extra = '') {
  return `<button type="button" class="btn btn-secondary btn-xs ${extra}" data-sec-copy="${esc(text)}" title="Copy ${esc(text)}">${label}</button>`;
}

function versionBanner(v) {
  if (!v) return '';
  if (v.verdict === 'current') return '';
  const what = {
    outdated: `The installed sec-baseline is <strong>outdated</strong>: ${esc(v.differingFiles)} file(s) differ from release ${esc(v.latestTag)}. /security-scan will refuse to scan until it is updated.`,
    missing: 'sec-baseline is <strong>not installed</strong> in <code>~/.claude/skills/sec-baseline</code>.',
    unknown: `Could not check sec-baseline against GitHub${v.releaseError ? ` (${esc(v.releaseError)})` : ''}. Unknown is not current.`,
  }[v.verdict] || esc(v.verdict);
  const cmd = v.updateCommand
    ? `<div class="sec-cmd"><code>${esc(v.updateCommand)}</code>${copyButton(v.updateCommand, 'Copy')}</div>
       <p class="sec-note">Run it in your own terminal: it runs code fetched from GitHub, pinned to the release tag.</p>`
    : '';
  return `<div class="sec-banner ${v.verdict === 'unknown' ? 'sec-banner-soft' : ''}" role="status">${what}${cmd}</div>`;
}

function tierStrip(tiers = {}) {
  return `<div class="sec-tiers">${TIER_ORDER.map(
    (t) => `<span class="sec-tier sec-tier-${t.toLowerCase()}${(tiers[t] || 0) > 0 ? '' : ' sec-tier-zero'}" title="${t}">
      <span class="sec-tier-label">${t}</span><span class="sec-tier-count">${esc(tiers[t] || 0)}</span></span>`
  ).join('')}</div>`;
}

function coverageBlock(coverage = []) {
  const ran = coverage.filter((c) => c.state === 'ran').map((c) => c.scanner);
  const gaps = coverage.filter((c) => c.state !== 'ran' && c.state !== 'not-applicable');
  return `<div class="sec-coverage">
    <div class="sec-coverage-ran"><span class="sec-label">Ran</span> ${ran.length ? ran.map((s) => `<span class="sec-chip">${esc(s)}</span>`).join(' ') : '<span class="sec-muted">none</span>'}</div>
    ${
      gaps.length
        ? `<div class="sec-gaps"><span class="sec-label sec-label-warn">Coverage gaps</span>
            <ul>${gaps.map((g) => `<li><strong>${esc(g.scanner)}</strong> <span class="sec-muted">${esc(g.state)}</span>${g.detail ? `: ${esc(g.detail)}` : ''}</li>`).join('')}</ul>
            <p class="sec-note">No findings from these scanners is not a clean result.</p></div>`
        : ''
    }
  </div>`;
}

function whereText(f) {
  if (f.package) {
    const fix = f.fixed?.length ? ` → ${f.fixed.join(' / ')}` : '';
    return `${f.package}@${f.version || '?'}${fix}`;
  }
  return f.path ? `${f.path}${f.line ? `:${f.line}` : ''}` : '';
}

function ticketCell(f, repo) {
  if (f.ticket) {
    const stage = STAGE_LABELS[f.ticket.stage] || f.ticket.stage || '';
    return `<button type="button" class="sec-ticket" data-open-ticket="${esc(f.ticket.ticketId)}" title="Open ${esc(f.ticket.ticketId)} in the Tickets view">${esc(f.ticket.ticketId)}${stage ? ` · ${esc(stage)}` : ''} →</button>`;
  }
  return `<span class="sec-muted" title="Run /security-scan ${esc(repo)} --index-only to group it into a fix unit">not tracked</span>`;
}

function findingRows(findings, repo) {
  return findings
    .map(
      (f) => `<tr>
        <td><span class="sec-tier-pill sec-tier-${esc(String(f.tier).toLowerCase())}">${esc(f.tier)}</span>${f.exploited ? ' <span class="sec-exploited" title="Listed in CISA KEV">exploited</span>' : ''}</td>
        <td><div class="sec-title">${esc(f.title)}</div><div class="sec-where">${esc(whereText(f))}</div>${
          f.unitKey
            ? `<button type="button" class="sec-link" data-sec-detail="unit" data-repo="${esc(repo)}" data-key="${esc(f.unitKey)}">Fix details</button>`
            : ''
        }</td>
        <td class="sec-muted">${esc(f.level || '')}</td>
        <td>${ticketCell(f, repo)}</td>
      </tr>`
    )
    .join('');
}

function findingsBlock(repo) {
  const all = repo.findings || [];
  if (!all.length) return '<p class="sec-note">No open P0 or P1 findings in this run.</p>';
  const shown = all.slice(0, LIST_LIMIT);
  const untracked = all.filter((f) => !f.ticket).length;
  const more = all.length - shown.length + (repo.findingsTruncated ? 1 : 0);
  return `<details class="sec-findings" ${all.some((f) => f.tier === 'P0') ? 'open' : ''}>
    <summary>Open P0/P1 findings <span class="tab-pill">${esc(all.length)}${repo.findingsTruncated ? '+' : ''}</span>
      ${untracked ? `<span class="tab-pill tab-pill-amber">${esc(untracked)} not tracked</span>` : ''}</summary>
    <table class="sec-table">
      <thead><tr><th>Tier</th><th>Finding</th><th>Verified</th><th>Ticket</th></tr></thead>
      <tbody>${findingRows(shown, repo.name)}</tbody>
    </table>
    ${more > 0 ? `<p class="sec-note">and more in <code>${esc(repo.name)}/${esc(repo.reportPath || '.sec-baseline/')}</code></p>` : ''}
  </details>`;
}

const tierRank = (t) => TIER_ORDER.indexOf(t);

// DevOps chip: the unit's fix changes a file in scripts/devops-ownership.json. Owned means ask
// DevOps first (and the ticket's devops.approvedBy turns it green); shared means tell them.
export function devopsUnitChip(u) {
  const d = u?.devops;
  if (!d) return '';
  const approved = Boolean(u.ticket?.devopsApprovedBy);
  const cls = approved ? 'sec-chip' : d.level === 'owned' ? 'sec-chip sec-chip-devops-owned' : 'sec-chip sec-chip-devops-shared';
  const text = approved ? 'DevOps: approved' : d.level === 'owned' ? 'DevOps: ask first' : 'DevOps: shared';
  const title = [...(d.areas || []), ...(d.paths || []), d.provisional ? '(provisional map, not yet confirmed by DevOps)' : ''].filter(Boolean).join('\n');
  return ` <span class="${cls}" title="${esc(title)}">${text}</span>`;
}

function unitRow(repo, u) {
  const a = u.assessment;
  const sp = a?.agent?.effort?.sp ?? a?.baseline?.effort?.sp;
  const runs = a?.facts?.runsIn ? RUNS_IN[a.facts.runsIn]?.[0] || a.facts.runsIn : '';
  return `<li class="sec-unit">
    <span class="sec-tier-pill sec-tier-${esc(String(u.tier).toLowerCase())}">${esc(u.tier)}</span>
    <span class="sec-unit-title">${esc(u.title)}${runs ? ` <span class="sec-muted">· ${esc(runs)}</span>` : ''}${
      u.ticket ? ` <span class="sec-chip">${esc(u.ticket.ticketId)}</span>` : ''
    }${devopsUnitChip(u)}</span>
    ${effortChip(sp)}
    <button type="button" class="btn btn-secondary btn-xs" data-sec-detail="unit" data-repo="${esc(repo.name)}" data-key="${esc(u.key)}">Fix details</button>
  </li>`;
}

function batchRow(repo, b) {
  const members = b.unitKeys.map((k) => (repo.units || []).find((u) => u.key === k)).filter(Boolean);
  return `<li class="sec-batch">
    <div class="sec-unit">
      <span class="sec-tier-pill sec-tier-${esc(String(b.tier).toLowerCase())}">${esc(b.tier)}</span>
      <span class="sec-unit-title"><span class="sec-batch-tag">Batch of ${esc(members.length)}</span> ${esc(b.title)}</span>
      ${effortChip(b.agent?.effort?.sp ?? b.effort?.sp)}
      <button type="button" class="btn btn-primary btn-xs" data-sec-detail="batch" data-repo="${esc(repo.name)}" data-key="${esc(b.key)}">Fix details</button>
    </div>
    <ul class="sec-unit-list sec-unit-nested">${members.map((u) => unitRow(repo, u)).join('')}</ul>
  </li>`;
}

function unitsBlock(repo) {
  const units = repo.units || [];
  if (!units.length) return '';
  const batches = [...(repo.batches || [])].sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  const inBatch = new Set(batches.flatMap((b) => b.unitKeys));
  const loose = units.filter((u) => !inBatch.has(u.key)).sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  const assessed = units.some((u) => u.assessment);
  const nBatch = batches.length;
  return `<details class="sec-units" open>
    <summary>Fix units <span class="tab-pill">${esc(units.length)}</span>${
      nBatch ? ` <span class="tab-pill">${esc(nBatch)} batch${nBatch === 1 ? '' : 'es'}</span>` : ''
    }</summary>
    ${
      assessed
        ? ''
        : `<p class="sec-note">Effort, blast radius and Jira drafts appear after <code>node scripts/sec-units.mjs ${esc(repo.name)} --write</code>, which /security-scan runs for you.</p>`
    }
    <ul class="sec-unit-list">${batches.map((b) => batchRow(repo, b)).join('')}${loose.map((u) => unitRow(repo, u)).join('')}</ul>
  </details>`;
}

function repoCard(repo) {
  const scanCmd = `/security-scan ${repo.name}`;
  const head = `<div class="sec-card-head">
      <h2 class="sec-repo">${esc(repo.name)}</h2>
      ${repo.present ? copyButton(scanCmd, 'Copy scan command') : ''}
    </div>`;
  if (!repo.present) return `<article class="sec-card">${head}<p class="sec-note">Not cloned next to this workspace.</p></article>`;
  if (!repo.scanned) {
    return `<article class="sec-card">${head}<p class="sec-empty">Never scanned on this machine.</p></article>`;
  }
  if (repo.error) return `<article class="sec-card">${head}<p class="sec-banner sec-banner-soft">${esc(repo.error)}</p></article>`;
  const commit = repo.scannedCommit
    ? `${esc(repo.scannedBranch || 'HEAD')} @ <code>${esc(shortSha(repo.scannedCommit))}</code>${
        repo.behindDev ? ` <span class="sec-flag" title="origin/dev is now ${esc(shortSha(repo.originDev))}">dev has moved on</span>` : ''
      }`
    : '<span class="sec-muted" title="Scanned outside /security-scan, so the commit was not recorded">commit not recorded</span>';
  const tag = repo.secBaselineTag ? ` · sec-baseline ${esc(repo.secBaselineTag)}` : '';
  return `<article class="sec-card">
    ${head}
    <div class="sec-meta">Scanned ${esc(ageText(repo.generatedAt))} · ${commit}${tag}</div>
    ${tierStrip(repo.tiers)}
    ${coverageBlock(repo.coverage)}
    ${unitsBlock(repo)}
    ${findingsBlock(repo)}
    <div class="sec-paths sec-muted">Report <code>${esc(repo.name)}/${esc(repo.reportPath || '')}</code> · fixes <code>${esc(repo.remediationPath || '')}</code></div>
  </article>`;
}

function render() {
  if (!root) return;
  const v = data?.version;
  const status = loading && !data
    ? 'Loading...'
    : data?.error
      ? ''
      : v
        ? `sec-baseline ${esc(v.latestTag || '')}: <strong class="sec-verdict-${esc(v.verdict)}">${esc(v.verdict)}</strong>${v.releaseCheckedAt ? ` · release checked ${esc(ageText(v.releaseCheckedAt))}` : ''}`
        : '';
  root.innerHTML = `
    <div class="sec-shell">
      <div class="sec-toolbar">
        <span class="sec-status">${status}</span>
        <button type="button" class="btn btn-secondary btn-xs" data-sec-action="refresh" ${loading ? 'disabled' : ''}>${loading ? 'Checking...' : 'Re-check sec-baseline'}</button>
      </div>
      ${data?.error ? `<div class="sec-banner">${esc(data.error)}</div>` : ''}
      ${versionBanner(v)}
      <div class="sec-grid">${(data?.repos || []).map(repoCard).join('')}</div>
    </div>`;
}

/** What the bell and the view switcher need, kept small and plain. */
export function securityAlerts(payload) {
  if (!payload || payload.error) return { version: null, newP0: [] };
  return {
    version: payload.version && payload.version.verdict !== 'current' ? payload.version : null,
    newP0: (payload.repos || [])
      .filter((r) => (r.findings || []).some((f) => f.tier === 'P0' && !f.ticket))
      .map((r) => ({ repo: r.name, count: r.findings.filter((f) => f.tier === 'P0' && !f.ticket).length })),
  };
}

function updateBadge() {
  const badge = document.getElementById('navSecurityCount');
  const alerts = securityAlerts(data);
  window.dispatchEvent(new CustomEvent('security-status', { detail: alerts }));
  if (!badge) return;
  const open = (data?.repos || []).reduce((n, r) => n + (r.tiers?.P0 || 0) + (r.tiers?.P1 || 0), 0);
  const flagged = !!alerts.version || alerts.newP0.length > 0 || !!data?.error;
  badge.textContent = data?.error ? '!' : String(open);
  badge.classList.toggle('tab-pill-amber', flagged);
  badge.title = `${open} P0/P1 finding${open === 1 ? '' : 's'} in the latest scans${alerts.version ? `; sec-baseline ${alerts.version.verdict}` : ''}`;
}

async function load({ refresh = false } = {}) {
  if (loading) return;
  loading = true;
  if (active) render();
  try {
    const res = await fetch(`/api/security${refresh ? '?refresh=1' : ''}`);
    const body = await res.json();
    data = res.ok ? body : { ...(data || {}), error: body.error || `HTTP ${res.status}` };
  } catch (err) {
    data = { ...(data || {}), error: `The dashboard could not reach /api/security: ${err.message}` };
  } finally {
    loading = false;
  }
  updateBadge();
  if (active) render();
}

async function copy(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    const before = btn.innerHTML;
    btn.textContent = 'Copied';
    setTimeout(() => {
      btn.innerHTML = before;
    }, 1400);
  } catch {
    btn.textContent = 'Copy failed';
  }
}

function onClick(event) {
  if (event.target.closest('[data-sec-action="refresh"]')) return void load({ refresh: true });
  const copyBtn = event.target.closest('[data-sec-copy]');
  if (copyBtn) return void copy(copyBtn.getAttribute('data-sec-copy'), copyBtn);
  const detail = event.target.closest('[data-sec-detail]');
  if (detail) {
    const repo = (data?.repos || []).find((r) => r.name === detail.dataset.repo);
    return void openFixDialog(fixDetailModel(repo, detail.dataset.secDetail, detail.dataset.key), onClick);
  }
  const ticketId = event.target.closest('[data-open-ticket]')?.getAttribute('data-open-ticket');
  if (ticketId) window.dispatchEvent(new CustomEvent('workspace-open-ticket', { detail: { ticketId } }));
}

function mount() {
  root = document.getElementById('view-security');
  if (!root || root.dataset.mounted === 'true') return;
  root.dataset.mounted = 'true';
  root.addEventListener('click', onClick);
  window.addEventListener('workspace-view', (event) => {
    active = event.detail?.view === 'security';
    if (active) {
      render();
      void load();
    }
  });
  // app.js re-reads tickets after any workspace file change; a new scan index or SEC ticket is one.
  window.addEventListener('workspace-tickets', () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => void load(), 1500);
  });
  void load();
}

// Guarded so node --test can import securityAlerts without a DOM.
if (typeof document !== 'undefined') mount();
