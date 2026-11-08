// Full-screen "Fix details" dialog for the Security view (security-view.js).
//
// For one fix unit, or a batch of units that one change closes, it shows the suggested fix, a rough
// effort in story points, where the code runs, how the package gets into the repo, the affected files
// grouped into areas, what the fix closes, and a Jira draft to copy. Jira stays read-only: the
// developer pastes the draft.
//
// The facts come from scripts/sec-units.mjs at scan time (`assessment.facts` and `.baseline`). When the
// agent wrote its own fix paragraph, effort or Jira draft for the same scan (`assessment.agent`), that
// wording is shown instead, and each section says which source it came from.

import { copyJiraTechnicalAnalysis, markdownToJiraHtml } from './jira-clipboard.js';

export const RUNS_IN = {
  runtime: ['App runtime', 'Runs in the live storefront or service, so customers can reach it.'],
  infrastructure: ['Infrastructure / deploy', 'Changes how the app is built into an image or deployed.'],
  build: ['Build toolchain', 'Runs while the app is built. Customers do not run it unless it is bundled into browser code.'],
  'dev-tooling': ['Local dev tooling', 'Runs only on developer machines and dev servers.'],
  test: ['Tests only', 'Runs only in the test suites.'],
  ci: ['CI only', 'Runs only in the CI pipeline.'],
};

const SCOPE_TEXT = {
  files: 'Files that import the owning package. This is the upper bound of what the change can touch.',
  'whole-build': 'The whole build is affected, not individual source files, so the check is one full build.',
  tooling: 'No app source file imports it. The check is the tool or pipeline that uses it.',
  indirect: "No app source file imports the owning package directly, so the effect is indirect. Check the owner's release notes.",
};

export const MECHANISM_LABEL = {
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

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function effortChip(sp) {
  return sp === undefined || sp === null ? '' : `<span class="sec-sp" title="Rough effort in story points">${esc(sp)} SP</span>`;
}

function tierPill(tier) {
  return `<span class="sec-tier-pill sec-tier-${esc(String(tier).toLowerCase())}">${esc(tier)}</span>`;
}

function copyButton(text, label) {
  return `<button type="button" class="btn btn-secondary btn-xs" data-sec-copy="${esc(text)}" title="Copy ${esc(text)}">${label}</button>`;
}

function detailButton(repo, kind, key, label, cls = 'sec-link') {
  return `<button type="button" class="${cls}" data-sec-detail="${esc(kind)}" data-repo="${esc(repo)}" data-key="${esc(key)}">${esc(label)}</button>`;
}

function proposedFixFromDraft(description = '') {
  const after = String(description).split('## Proposed fix')[1];
  return after ? after.split('\n## ')[0].trim() : '';
}

/**
 * Everything the dialog shows for one unit or batch, with the agent's wording preferred over the
 * scan-time baseline. Pure, so node --test can check it.
 */
export function fixDetailModel(repo, kind, key) {
  if (!repo) return null;
  const units = repo.units || [];
  const base = { repo: repo.name, repoPath: repo.repoPath || null, run: repo.run || null };
  if (kind === 'batch') {
    const b = (repo.batches || []).find((x) => x.key === key);
    if (!b) return null;
    const members = (b.unitKeys || []).map((k) => units.find((u) => u.key === k)).filter(Boolean);
    const files = [...new Set(members.flatMap((m) => m.assessment?.facts?.affectedFiles || []))].sort();
    const jira = b.agent?.jira || b.jira || null;
    return {
      ...base,
      kind,
      key,
      tier: b.tier,
      title: b.title,
      fix: b.agent?.fix || proposedFixFromDraft(b.jira?.description),
      fixBy: b.agent?.fix ? 'agent' : 'baseline',
      effort: b.agent?.effort || b.effort || null,
      effortBy: b.agent?.effort ? 'agent' : 'baseline',
      baselineEffort: b.agent?.effort ? b.effort || null : null,
      runsIn: b.runsIn || null,
      note: members.map((m) => m.assessment?.facts?.note).find(Boolean) || null,
      scope: files.length ? 'files' : b.runsIn === 'build' ? 'whole-build' : 'tooling',
      mechanism: null,
      pkg: null,
      path: null,
      owners: [],
      via: b.via || null,
      lockfile: b.lockfile || null,
      files,
      filesTruncated: members.some((m) => m.assessment?.facts?.affectedFilesTruncated),
      advisories: [...new Set(members.flatMap((m) => m.assessment?.facts?.advisories || []))],
      findings: members.reduce((n, m) => n + (m.findingIds?.length || 0), 0),
      exploited: members.some((m) => m.assessment?.facts?.exploited),
      members,
      batch: null,
      siblings: [],
      ticket: members.map((m) => m.ticket).find(Boolean) || null,
      jira,
      jiraBy: b.agent?.jira ? 'agent' : 'baseline',
    };
  }
  const u = units.find((x) => x.key === key);
  if (!u) return null;
  const a = u.assessment || {};
  const f = a.facts || {};
  const batch = u.batch ? (repo.batches || []).find((b) => b.key === u.batch) : null;
  return {
    ...base,
    kind: 'unit',
    key,
    tier: u.tier,
    title: u.title,
    fix: a.agent?.fix || a.baseline?.fix || '',
    fixBy: a.agent?.fix ? 'agent' : 'baseline',
    effort: a.agent?.effort || a.baseline?.effort || null,
    effortBy: a.agent?.effort ? 'agent' : 'baseline',
    baselineEffort: a.agent?.effort ? a.baseline?.effort || null : null,
    runsIn: f.runsIn || null,
    note: f.note || null,
    scope: f.scope || null,
    mechanism: f.mechanism || null,
    pkg: f.package ? { name: f.package, current: f.current, target: f.target } : null,
    path: f.path || null,
    owners: f.owners || [],
    via: null,
    lockfile: f.lockfile || null,
    files: f.affectedFiles || [],
    filesTruncated: Boolean(f.affectedFilesTruncated),
    advisories: f.advisories || [],
    findings: u.findingIds?.length || 0,
    exploited: Boolean(f.exploited),
    members: [],
    batch: batch ? { key: batch.key, title: batch.title, effort: batch.agent?.effort || batch.effort || null } : null,
    siblings: batch ? batch.unitKeys.filter((k) => k !== key).map((k) => units.find((x) => x.key === k)).filter(Boolean) : [],
    ticket: u.ticket || null,
    jira: a.agent?.jira || a.baseline?.jira || null,
    jiraBy: a.agent?.jira ? 'agent' : 'baseline',
  };
}

/** Group file paths into areas (the first two folders) so a long list reads as a few places. */
export function areasOf(files = []) {
  const areas = new Map();
  for (const f of files) {
    const parts = String(f).split('/');
    const area = parts.length > 2 ? parts.slice(0, 2).join('/') : parts.length === 2 ? parts[0] : '(repo root)';
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area).push(f);
  }
  return [...areas.entries()]
    .map(([area, list]) => ({ area, files: list }))
    .sort((a, b) => b.files.length - a.files.length || a.area.localeCompare(b.area));
}

/** The markdown that "Copy Jira ticket" puts on the clipboard: summary heading, body, labels. */
export function jiraMarkdown(jira) {
  if (!jira) return '';
  const labels = jira.labels?.length ? `\n\n**Labels:** ${jira.labels.join(', ')}` : '';
  return `# ${jira.summary}\n\n${jira.description || ''}${labels}`;
}

function sourceTag(by) {
  return by === 'agent'
    ? '<span class="sec-src sec-src-agent" title="Written by the agent for this scan">agent</span>'
    : '<span class="sec-src" title="Generated from scan facts by scripts/sec-units.mjs">from scan facts</span>';
}

function osvLink(id) {
  return `<a href="https://osv.dev/vulnerability/${encodeURIComponent(id)}" target="_blank" rel="noopener noreferrer">${esc(id)}</a>`;
}

function fileLink(m, file) {
  if (!m.repoPath) return `<code>${esc(file)}</code>`;
  const href = `vscode://file/${encodeURI(`${m.repoPath}/${file}`)}`;
  return `<a href="${esc(href)}" title="Open in editor"><code>${esc(file)}</code></a>`;
}

function chainsBlock(m) {
  if (m.owners.length) {
    return `<h4>How it gets into the repo</h4><ul class="sec-chains">${m.owners
      .map(
        (o) => `<li><span class="sec-chip sec-chip-plain">${esc(RUNS_IN[o.runsIn]?.[0] || o.runsIn || '')}</span> ${o.chain
          .map((n, i) => (i === o.chain.length - 1 ? `<strong>${esc(n)}</strong>` : esc(n)))
          .join(' <span class="sec-muted">→</span> ')}</li>`
      )
      .join('')}</ul>`;
  }
  return m.pkg ? '<p class="sec-note">The lockfile chain was not found, so the owning package is unknown.</p>' : '';
}

function areasBlock(m) {
  const areas = areasOf(m.files);
  if (!areas.length) return '<p class="sec-note">No app source file to list.</p>';
  return `<div class="sec-areas">${areas
    .map(
      (a) => `<details class="sec-area"><summary><code>${esc(a.area)}</code> <span class="tab-pill">${esc(a.files.length)}</span></summary>
        <ul>${a.files.map((f) => `<li>${fileLink(m, f)}</li>`).join('')}</ul></details>`
    )
    .join('')}</div>${m.filesTruncated ? '<p class="sec-note">Showing the first 40 files.</p>' : ''}`;
}

function membersBlock(m) {
  if (!m.members.length) return '';
  const rows = m.members
    .map((u) => {
      const f = u.assessment?.facts || {};
      return `<tr><td>${tierPill(u.tier)}</td>
        <td>${detailButton(m.repo, 'unit', u.key, f.package || u.title)}
          <div class="sec-where">${esc(f.current || '')}${f.target ? ` → ${esc(f.target)}` : ''} · ${esc(MECHANISM_LABEL[f.mechanism] || f.mechanism || '')}</div></td>
        <td>${esc(RUNS_IN[f.runsIn]?.[0] || f.runsIn || '')}</td>
        <td>${effortChip(u.assessment?.baseline?.effort?.sp)}</td></tr>`;
    })
    .join('');
  return `<section class="sec-dsec"><h3>Fixes in this batch</h3>
    <table class="sec-table sec-members"><thead><tr><th>Tier</th><th>Package</th><th>Where it runs</th><th>Alone</th></tr></thead>
    <tbody>${rows}</tbody></table></section>`;
}

function batchCallout(m) {
  if (!m.batch) return '';
  const n = m.siblings.length;
  return `<section class="sec-dsec sec-batch-callout"><h3>Ships with ${esc(n)} other fix${n === 1 ? '' : 'es'}</h3>
    <p>${esc(m.batch.title)}. Doing them together is ${esc(m.batch.effort?.sp)} SP in one change.</p>
    <ul class="sec-sibs">${m.siblings.map((u) => `<li>${detailButton(m.repo, 'unit', u.key, u.title)}</li>`).join('')}</ul>
    ${detailButton(m.repo, 'batch', m.batch.key, 'Open the batch', 'btn btn-secondary btn-xs')}</section>`;
}

function nextStepBlock(m) {
  if (m.ticket) {
    return `<p class="sec-note">Already tracked as a local SEC ticket.</p>
      <button type="button" class="btn btn-secondary btn-xs" data-open-ticket="${esc(m.ticket.ticketId)}">Open ${esc(m.ticket.ticketId)}</button>`;
  }
  const keys = m.kind === 'batch' ? m.members.map((u) => u.key).join(', ') : m.key;
  const cmd = `/security-scan ${m.repo} --index-only`;
  return `<p class="sec-note">To work on it in this workspace, run the command and pick <code>${esc(keys)}</code>. It opens a local SEC ticket for <code>/triage-bug --advisory</code>.</p>
    <div class="sec-cmd"><code>${esc(cmd)}</code>${copyButton(cmd, 'Copy')}</div>`;
}

function jiraBlock(m) {
  if (!m.jira) return '';
  return `<section class="sec-dsec"><h3>Jira ticket draft ${sourceTag(m.jiraBy)}</h3>
    <div class="sec-jira-summary"><span class="sec-label">Summary</span> <span>${esc(m.jira.summary)}</span> ${copyButton(m.jira.summary, 'Copy summary')}</div>
    <div class="sec-jira-preview">${markdownToJiraHtml(`${m.jira.description || ''}${m.jira.labels?.length ? `\n\n**Labels:** ${m.jira.labels.join(', ')}` : ''}`)}</div>
    <p class="sec-note">Jira stays read-only from this workspace. Copy the draft and create the ticket yourself.</p></section>`;
}

export function dialogHtml(m) {
  const runs = RUNS_IN[m.runsIn] || [m.runsIn || 'Not known yet', ''];
  const where = m.lockfile ? ` · <code>${esc(m.lockfile)}</code>` : m.path ? ` · <code>${esc(m.path)}</code>` : '';
  const pkg = m.pkg
    ? `<p class="sec-pkg"><code>${esc(m.pkg.name)}</code> ${esc(m.pkg.current || '?')} → <strong>${esc(m.pkg.target || 'no fixed version')}</strong>${
        m.mechanism ? ` <span class="sec-chip sec-chip-plain">${esc(MECHANISM_LABEL[m.mechanism] || m.mechanism)}</span>` : ''
      }</p>`
    : '';
  return `
    <header class="sec-dhead">
      <div class="sec-dtitle">
        ${tierPill(m.tier)}
        ${m.kind === 'batch' ? `<span class="sec-batch-tag">Batch of ${esc(m.members.length)}</span>` : ''}
        <h2 id="secFixTitle">${esc(m.title)}</h2>
      </div>
      <div class="sec-dactions">
        ${m.jira ? '<button type="button" class="btn btn-primary btn-sm" data-sec-action="copy-jira">Copy Jira ticket</button>' : ''}
        <button type="button" class="btn btn-secondary btn-sm" data-sec-action="close">Close</button>
      </div>
      <div class="sec-meta">${esc(m.repo)} · run ${esc(m.run || '')}${where}</div>
    </header>
    <div class="sec-dgrid">
      <div class="sec-dmain">
        <section class="sec-dsec"><h3>Suggested fix ${sourceTag(m.fixBy)}</h3>
          ${pkg}
          <div class="sec-fix-text">${markdownToJiraHtml(m.fix || 'No suggested fix yet.')}</div></section>
        ${membersBlock(m)}
        ${batchCallout(m)}
        <section class="sec-dsec"><h3>Blast radius</h3>
          <p><strong>${esc(runs[0])}.</strong> ${esc(runs[1])}</p>
          ${m.note ? `<p class="sec-note sec-note-warn">${esc(m.note)}</p>` : ''}
          ${m.via ? `<p>Every fix in this batch reaches the project through <code>${esc(m.via)}</code>.</p>` : ''}
          ${chainsBlock(m)}
        </section>
        <section class="sec-dsec"><h3>Affected areas <span class="tab-pill">${esc(m.files.length)}</span></h3>
          <p class="sec-note">${esc(SCOPE_TEXT[m.scope] || '')}</p>
          ${areasBlock(m)}</section>
        ${jiraBlock(m)}
      </div>
      <aside class="sec-dside">
        <section class="sec-dsec"><h3>Rough effort ${m.effort ? sourceTag(m.effortBy) : ''}</h3>
          <div class="sec-sp-big">${m.effort ? `${esc(m.effort.sp)} SP` : '–'}</div>
          <p class="sec-note">${esc(m.effort?.reason || 'Not estimated yet: run node scripts/sec-units.mjs for this repo.')}</p>
          ${m.baselineEffort ? `<p class="sec-note">Scan-facts baseline: ${esc(m.baselineEffort.sp)} SP.</p>` : ''}
        </section>
        <section class="sec-dsec"><h3>What it closes</h3>
          <p>${esc(m.findings)} finding${m.findings === 1 ? '' : 's'}${m.exploited ? ' · <span class="sec-exploited">exploited (CISA KEV)</span>' : ''}</p>
          ${m.advisories.length ? `<ul class="sec-advisories">${m.advisories.slice(0, 12).map((id) => `<li>${osvLink(id)}</li>`).join('')}</ul>` : ''}
        </section>
        <section class="sec-dsec"><h3>Next step</h3>${nextStepBlock(m)}</section>
      </aside>
    </div>`;
}

let dialog = null;
let current = null;

async function copyJira(btn) {
  if (!current?.jira) return;
  const before = btn.textContent;
  try {
    const kind = await copyJiraTechnicalAnalysis(jiraMarkdown(current.jira), {
      clipboard: navigator.clipboard,
      ClipboardItem: window.ClipboardItem,
      // A modal dialog makes the rest of the page inert, so the fallback textarea lives inside it.
      writePlain: async (plain) => {
        const ta = document.createElement('textarea');
        ta.value = plain;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        dialog.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (!ok) throw new Error('copy refused');
      },
    });
    btn.textContent = kind === 'rich' ? 'Copied for Jira' : 'Copied as text';
  } catch {
    btn.textContent = 'Copy failed';
  }
  setTimeout(() => {
    btn.textContent = before;
  }, 1600);
}

/**
 * Opens (or re-fills) the dialog. `onClick` handles the view's shared actions inside it: copy
 * buttons, `data-open-ticket`, and `data-sec-detail` links to another unit or batch.
 */
export function openFixDialog(model, onClick) {
  if (!model || typeof document === 'undefined') return;
  current = model;
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'sec-fix-dialog';
    dialog.setAttribute('aria-labelledby', 'secFixTitle');
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.closest('[data-sec-action="close"]')) return void dialog.close();
      const jiraBtn = event.target.closest('[data-sec-action="copy-jira"]');
      if (jiraBtn) return void copyJira(jiraBtn);
      if (event.target.closest('[data-open-ticket]')) dialog.close();
      dialog.onSecClick?.(event);
    });
    dialog.addEventListener('close', () => {
      current = null;
    });
    document.body.appendChild(dialog);
  }
  dialog.onSecClick = onClick;
  dialog.innerHTML = dialogHtml(model);
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.sec-dgrid')?.scrollTo?.(0, 0);
  dialog.querySelector('[data-sec-action="close"]')?.focus();
}
