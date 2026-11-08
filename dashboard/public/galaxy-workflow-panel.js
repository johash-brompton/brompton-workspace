// Side panel for the Workflow galaxy: the same header-and-tabs card as the System map
// (galaxy-panel.js), filled with stages, skills, subagents, steps and the lines between them.
// Clicks on [data-go] and [data-tour] are handled by galaxy-view.js, as on the System map.

import {
  LEVEL,
  WORKFLOW_EDGE_KINDS,
  WORKFLOW_PART_KINDS,
  WORKFLOW_STEP_KINDS,
  citeLine,
  edgeStaleReason,
  editorUrl,
  flowText,
  formatCite,
  groupEdgesByKind,
  workflowStepKind,
} from './galaxy-model.js';
import { empty, filterBox, groupHead, kv, pill, reasonBlock, renderView } from './galaxy-panel.js';
import { COMET_COLORS, aheadOf, cometEvidence, cometStage, groupComets, isBlocked, isClosed, isFinished, phasesLeft } from './galaxy-comets.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WORKFLOW_COLOR = '#c9a8ff';

/** Step text with its `code` spans kept as code, everything else escaped. */
function richText(text) {
  return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}

function lineRow(model, e, dir) {
  const { idx, galaxy } = model;
  const otherDomain = dir === 'out' ? e.toDomain : e.fromDomain;
  const other = otherDomain || (dir === 'out' ? e.to : e.from);
  const n = idx.get(other);
  const step = dir === 'out' ? null : e.fromFile && idx.get(e.fromFile);
  const { arrow, text } = flowText(e.flow, dir);
  const c = e.cite || {};
  const url = editorUrl(galaxy.workspaceRoot, c.repo, c.path, citeLine(c.lines));
  const r = edgeStaleReason(e);
  const source = e.derived ? pill('ok', 'derived', 'Read from the cited line by the build') : pill('unv', 'hand-written', 'From .wiki/workflow.json, found by its text');
  return `<details class="gp-conn ${e.stale ? 'stale' : ''}">
    <summary>
      <span class="gp-arrow" style="color:${esc(e.color)}">${arrow}</span>
      <span class="gp-conn-main"><a class="gp-link" data-go="${esc(other)}">${esc(n?.name || other)}</a><span class="gp-sub">${esc(e.label)}</span></span>
      ${e.stale ? pill('warn', 'stale', 'The cited text is gone') : source}
    </summary>
    <div class="gp-conn-body">
      <div>${esc(text)}</div>
      ${step ? `<div>From <a class="gp-link" data-go="${esc(step.id)}">${esc(step.name)}</a>.</div>` : ''}
      <div class="gp-cite">${esc(formatCite(c))}</div>
      ${url ? `<div class="gp-actions"><a class="gp-btn" href="${esc(url)}">Open the cited line</a></div>` : ''}
      ${r ? reasonBlock(r) : ''}
    </div>
  </details>`;
}

const OUT_TITLE = { handoff: 'Hands on to', delegates: 'Delegates to', writes: 'Writes', reads: 'Reads', uses: 'Runs', runs: 'Starts', blocked: 'Blocks' };
const IN_TITLE = { handoff: 'Picks up from', delegates: 'Called by', writes: 'Written by', reads: 'Read by', uses: 'Run by', runs: 'Started by', blocked: 'Blocked by' };

function lines(model, isOut, isIn) {
  const groups = groupEdgesByKind(model.galaxy.edges || [], isOut, isIn);
  if (!groups.length) return { count: 0, html: empty('No lines start or end here.') };
  let count = 0;
  const html = groups
    .map((g) => {
      count += g.out.length + g.in.length;
      return (g.out.length ? `<div class="gp-group">${groupHead(OUT_TITLE[g.kind], g.out.length, g.color)}${g.out.map((e) => lineRow(model, e, 'out')).join('')}</div>` : '')
        + (g.in.length ? `<div class="gp-group">${groupHead(IN_TITLE[g.kind], g.in.length, g.color)}${g.in.map((e) => lineRow(model, e, 'in')).join('')}</div>` : '');
    })
    .join('');
  return { count, html };
}

function partRow(model, d, colorOf) {
  const steps = (d.files || []).length;
  const meta = [d.tier ? d.tier : '', steps ? plural(steps, d.kind === 'wiki' ? 'page' : d.kind === 'skill' ? 'step' : d.kind === 'agent' ? 'check' : 'section') : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="gp-row" data-go="${esc(d.id)}" data-filter-text="${esc(`${d.name} ${d.about || ''}`.toLowerCase())}" title="${esc(d.about || '')}" style="--node:${esc(colorOf(d.id))}">
    <span class="gp-dot"></span><span class="gp-name">${esc(d.name)}</span><span class="gp-meta">${esc(meta)}</span></button>`;
}

function homeView(model, colorOf, comets) {
  const { galaxy } = model;
  const stages = galaxy.systems.filter((s) => s.kind === 'stage');
  const stations = galaxy.systems.filter((s) => s.kind !== 'stage');
  const partsOf = (id) => galaxy.domains.filter((d) => d.system === id);
  const skills = galaxy.domains.filter((d) => d.kind === 'skill').length;
  const agents = galaxy.domains.filter((d) => d.kind === 'agent').length;
  const edges = galaxy.edges || [];
  const errors = galaxy.errors || [];
  const warnings = galaxy.warnings || [];
  const stale = edges.filter((e) => e.stale).length;

  const lifecycle = stages
    .map((s) => `<div class="gp-group">${groupHead(`${s.order}. ${s.name}`, partsOf(s.id).length, colorOf(s.id))}
      <p class="gp-p"><a class="gp-link" data-go="${esc(s.id)}">${esc(s.about)}</a></p>
      ${partsOf(s.id).map((d) => partRow(model, d, colorOf)).join('')}</div>`)
    .join('');
  const stationList = stations
    .map((s) => `<button type="button" class="gp-card" data-go="${esc(s.id)}" style="--node:${esc(colorOf(s.id))}">
        <span class="gp-swatch"></span>
        <span class="gp-card-main"><b>${esc(s.name)}</b><span class="gp-sub">${plural(partsOf(s.id).length, 'part')} · ${plural(edges.filter((e) => e.from === s.id || e.to === s.id).length, 'line')}</span>
        <span class="gp-card-about">${esc(s.about)}</span></span></button>`)
    .join('');
  const tours = (galaxy.tours || []).length
    ? galaxy.tours
      .map((t) => `<div class="gp-tour"><div class="gp-tour-head"><b>${esc(t.title)}</b><span class="gp-count">${plural(t.stops.length, 'stop')}</span></div>
          <p>${esc(t.summary)}</p><button type="button" class="gp-btn primary" data-tour="${esc(t.id)}">Start tour ▸</button></div>`)
      .join('')
    : empty('No workflow tours yet. Add one under .wiki/tours/workflow/.');

  const rules = galaxy.domains.filter((d) => d.kind === 'rule' && d.budget);
  const derived = edges.filter((e) => e.derived).length;
  const health =
    `<div class="gp-tiles">
      <div class="gp-tile ok"><b>${derived}</b><span>derived lines</span></div>
      <div class="gp-tile ok"><b>${edges.length - derived}</b><span>hand-written</span></div>
      <div class="gp-tile ${stale ? 'warn' : ''}"><b>${stale}</b><span>stale cites</span></div>
    </div>
    ${errors.length ? `<div class="gp-group">${groupHead('Problems', errors.length)}${errors.map((e) => `<div class="gp-reason"><div>${esc(e)}</div></div>`).join('')}
      <p class="gp-p">The map still draws, but <code>npm test</code> fails until these are fixed.</p></div>` : ''}
    ${warnings.length ? `<div class="gp-group">${groupHead('Warnings', warnings.length)}${warnings.map((w) => `<div class="gp-cite warn">${esc(w)}</div>`).join('')}</div>` : ''}
    <div class="gp-group">${groupHead('Rule line budgets', rules.length)}${rules
      .map((d) => `<button type="button" class="gp-row gp-bar-row" data-go="${esc(d.id)}" style="--node:${esc(d.lines > d.budget ? '#ffb347' : colorOf(d.id))};--bar:${Math.min(100, (d.lines / d.budget) * 100).toFixed(1)}%">
          <span class="gp-dot"></span><span class="gp-name">${esc(d.name)}</span><span class="gp-meta">${d.lines}/${d.budget}</span></button>`)
      .join('')}</div>
    <p class="gp-foot">Built live from the working tree at <code>${esc(galaxy.builtAtCommit)}</code>, ${esc(galaxy.generatedAt || '')}</p>`;

  const sample = (html, text) => `<div class="gp-legend-row"><span class="gp-legend-mark">${html}</span><span>${text}</span></div>`;
  const guide =
    `<div class="gp-group">${groupHead('How this map is made')}
      <p class="gp-p">The build reads the workflow's own files every time you open this view: each skill's <code>SKILL.md</code>, each subagent, the ticket templates, the always-on rules and the wiki folders. A subagent named in a checklist step becomes a delegation line, and a step that writes <code>brief.md</code> becomes a line to the brief template. Each line cites the exact line of text it came from.</p>
      <p class="gp-p"><code>.wiki/workflow.json</code> adds what no single line says: which stage a skill belongs to, the hand-offs between skills, and the guardrails. Its cites are found by their text, so when that text moves the line follows, and when it disappears the line turns amber and <code>npm test</code> fails.</p>
    </div>
    <div class="gp-group">${groupHead('Stars, planets and moons')}
      ${sample(`<span class="gp-dot big" style="--node:${esc(colorOf(galaxy.systems[0]?.id))}"></span>`, 'A star is a lifecycle stage (the row through the middle) or a station: you, Jira, the product repos, the wiki, the guardrails, the subagents, the templates, the rules and the dashboard.')}
      ${sample('<span class="gp-dot" style="--node:#c9d6ff"></span>', 'A planet is one part: a skill, a subagent, a template, a hook, a rule or a wiki folder. Bigger means more steps.')}
      ${WORKFLOW_STEP_KINDS.map((k) => sample(`<span class="gp-dot" style="--node:${k.color}"></span>`, `${esc(k.label)}.`)).join('')}
    </div>
    <div class="gp-group">${groupHead('Lines')}
      ${WORKFLOW_EDGE_KINDS.map((k) => sample(`<span class="gp-line solid" style="border-color:${k.color}"></span>`, `${esc(k.label)}.`)).join('')}
      ${sample('<span class="gp-line solid warn"></span>', 'Amber: the cited text is gone, so the line may be out of date.')}
    </div>`;

  return {
    key: 'wf-home',
    head: {
      color: WORKFLOW_COLOR,
      eyebrow: 'Workflow map',
      title: 'Brompton workflow',
      about: 'How a ticket moves through our skills, which subagents they call, what they write, and which guardrails hold. Click a stage to fly in, or start a tour.',
      stats: [plural(stages.length, 'stage'), plural(skills, 'skill'), plural(agents, 'subagent'), plural(edges.length, 'line')],
      warn: errors.length ? plural(errors.length, 'problem') + ', see Health' : stale ? plural(stale, 'stale cite') : '',
    },
    tabs: [
      { key: 'lifecycle', label: 'Lifecycle', count: stages.length, html: lifecycle },
      { key: 'stations', label: 'Stations', count: stations.length, html: stationList },
      { key: 'tours', label: 'Tours', count: (galaxy.tours || []).length, html: tours },
      ...(comets ? [{ key: 'tickets', label: 'Tickets', count: comets.tickets.length, warn: Boolean(comets.error), html: ticketsTab(model, colorOf, comets) }] : []),
      { key: 'health', label: 'Health', warn: Boolean(errors.length || stale), html: health },
      { key: 'guide', label: 'Guide', html: guide },
    ],
  };
}

function starView(model, n, colorOf) {
  const { galaxy } = model;
  const parts = galaxy.domains.filter((d) => d.system === n.id);
  const l = lines(model, (e) => e.from === n.id, (e) => e.to === n.id);
  const stages = galaxy.systems.filter((s) => s.kind === 'stage');
  const tabs = [];
  if (parts.length) {
    tabs.push({
      key: 'parts', label: 'Parts', count: parts.length,
      html: (parts.length > 8 ? filterBox('Filter parts…') : '') + parts.map((d) => partRow(model, d, colorOf)).join('') + '<p class="gp-empty gp-nomatch" hidden>No parts match.</p>',
    });
  }
  tabs.push({ key: 'lines', label: 'Lines', count: l.count, html: l.html });
  return {
    key: `wf-star:${n.kind}`,
    head: {
      color: colorOf(n.id),
      eyebrow: n.kind === 'stage' ? `Stage ${n.order} of ${stages.length}` : 'Station',
      title: n.name,
      about: n.about,
      stats: [parts.length ? plural(parts.length, 'part') : '', plural(l.count, 'line')],
    },
    tabs,
  };
}

function partView(model, n, colorOf) {
  const { galaxy, idx } = model;
  const star = idx.get(n.system);
  const ids = n.files || [];
  const l = lines(model, (e) => e.fromDomain === n.id, (e) => e.toDomain === n.id);
  const editor = n.source ? editorUrl(galaxy.workspaceRoot, 'brompton-workspace', n.source, null) : null;
  const unit = n.kind === 'wiki' ? 'page' : n.kind === 'skill' ? 'step' : n.kind === 'agent' ? 'check' : 'section';
  const stepRows = ids
    .map((id) => {
      const f = idx.get(id);
      const k = workflowStepKind(f.stepKind);
      const out = (galaxy.edges || []).filter((e) => e.fromFile === id).length;
      return `<button type="button" class="gp-row" data-go="${esc(id)}" data-filter-text="${esc(`${f.name} ${f.text || ''}`.toLowerCase())}" title="${esc(k.label)}" style="--node:${esc(k.color)}">
        <span class="gp-dot"></span><span class="gp-name">${esc(f.name)}</span><span class="gp-meta">${out ? plural(out, 'line') : ''}</span></button>`;
    })
    .join('');
  const tabs = [];
  if (ids.length) tabs.push({ key: 'steps', label: `${unit[0].toUpperCase()}${unit.slice(1)}s`, count: ids.length, html: (ids.length > 10 ? filterBox(`Filter ${unit}s…`) : '') + stepRows + `<p class="gp-empty gp-nomatch" hidden>No ${unit}s match.</p>` });
  tabs.push({ key: 'lines', label: 'Lines', count: l.count, html: l.html });
  tabs.push({
    key: 'details', label: 'Details',
    html: kv([
      ['Kind', esc(WORKFLOW_PART_KINDS[n.kind] || n.kind)],
      ['Slash command', n.slash ? `<code>${esc(n.slash)}</code>` : ''],
      ['Model tier', n.tier ? esc(`Tier ${n.tier}`) : ''],
      ['Operating mode', n.runMode ? esc(n.runMode) : ''],
      ['Read-only', n.kind === 'agent' ? (n.readonly ? 'Yes' : 'No, it may write') : ''],
      ['Wired in', n.kind === 'hook' ? esc(n.wiredIn?.length ? n.wiredIn.join(' and ') : 'Not wired in Cursor or Claude Code') : ''],
      ['Source', n.source ? `<code>${esc(n.source)}</code>` : ''],
      ['Lines', n.lines ? esc(n.budget ? `${n.lines} of ${n.budget} allowed` : n.lines) : ''],
    ]) + (n.kind === 'hook' && !n.wiredIn?.length ? `<div class="gp-reason"><div>No hook config names this file, so it may not run.</div><div class="gp-next">Next: check scripts/hooks/hooks.json and .claude/settings.json.</div></div>` : ''),
  });
  const kindLabel = WORKFLOW_PART_KINDS[n.kind] || n.kind;
  return {
    key: `wf-part:${n.kind}`,
    head: {
      color: colorOf(n.id),
      eyebrow: `${kindLabel} · ${star?.name || n.system}`,
      parent: n.system,
      title: n.name,
      path: n.source,
      about: n.about,
      stats: [ids.length ? plural(ids.length, unit) : '', n.tier ? `Tier ${n.tier}` : '', plural(l.count, 'line')],
      warn: n.budget && n.lines > n.budget ? `Over the ${n.budget}-line cap` : '',
      actions:
        (editor ? `<a class="gp-btn primary" href="${esc(editor)}">Open in editor</a>` : '') +
        (n.slash ? `<button type="button" class="gp-btn" data-copy="${esc(n.slash)}">Copy command</button>` : ''),
    },
    tabs,
  };
}

function stepView(model, n, colorOf) {
  const { galaxy, idx } = model;
  const part = idx.get(n.domain);
  const k = workflowStepKind(n.stepKind);
  const l = lines(model, (e) => e.fromFile === n.id, () => false);
  const editor = editorUrl(galaxy.workspaceRoot, 'brompton-workspace', n.path, n.stepKind === 'page' ? null : n.line);
  const siblings = part?.files || [];
  const at = siblings.indexOf(n.id);
  const nav = [
    at > 0 ? `<button type="button" class="gp-btn" data-go="${esc(siblings[at - 1])}">← ${esc(idx.get(siblings[at - 1]).name)}</button>` : '',
    at >= 0 && at < siblings.length - 1 ? `<button type="button" class="gp-btn" data-go="${esc(siblings[at + 1])}">${esc(idx.get(siblings[at + 1]).name)} →</button>` : '',
  ].join('');
  return {
    key: 'wf-step',
    head: {
      color: colorOf(n.id),
      eyebrow: `${k.label} · ${part?.name || ''}`,
      parent: n.domain,
      title: n.name,
      path: n.stepKind === 'page' ? n.path : `${n.path}:${n.line}`,
      stats: [at >= 0 ? `${at + 1} of ${siblings.length}` : '', plural(l.count, 'line')],
      actions: (editor ? `<a class="gp-btn primary" href="${esc(editor)}">Open in editor</a>` : '') + nav,
    },
    tabs: [
      ...(n.text ? [{ key: 'text', label: 'What it says', html: `<p class="gp-p gp-step-text">${richText(n.text)}</p>` }] : []),
      { key: 'lines', label: 'Lines', count: l.count, html: l.html },
    ],
  };
}

/** Renders the workflow panel for a node, or the workflow home when `id` is null. */
export function renderWorkflowPanel(model, id, el, { colorOf, comets = null }) {
  const n = id ? model.idx.get(id) : null;
  const view = !n
    ? homeView(model, colorOf, comets)
    : n.level === LEVEL.SYSTEM
      ? starView(model, n, colorOf)
      : n.level === LEVEL.DOMAIN
        ? partView(model, n, colorOf)
        : stepView(model, n, colorOf);
  renderView(view, el);
}

// ---------------------------------------------------------------------------
// Ticket comets (phase W3)
// ---------------------------------------------------------------------------

function cometRow(t, color, ahead) {
  const marks = [
    isBlocked(t) ? pill('warn', 'PO', 'Waiting on the Product Owner') : '',
    ahead ? pill('unv', 'ahead', 'The folder is ahead of its stage') : '',
    t.jiraStale || t.siblingStale ? pill('warn', 'sync', 'Run /sync-ticket first') : '',
  ].join('');
  return `<button type="button" class="gp-row" data-comet="${esc(t.id)}" data-filter-text="${esc(`${t.id} ${t.title}`.toLowerCase())}" title="${esc(t.title)}" style="--node:${esc(color)}">
    <span class="gp-dot"></span><span class="gp-name">${esc(t.id)}</span><span class="gp-meta gp-comet-title">${esc(t.title)}</span>${marks}</button>`;
}

/** The home panel's Tickets tab: every comet, grouped by the stage it sits at. */
function ticketsTab(model, colorOf, { tickets, writers, stageOrder, error, problems = [] }) {
  if (error) return `<div class="gp-reason"><div>${esc(error)}</div></div>`;
  const skipped = problems.length
    ? `<div class="gp-group">${groupHead('Not on the map', problems.length)}${problems.map((p) => `<div class="gp-cite warn">${esc(p.id)}: ${esc(p.error)}</div>`).join('')}</div>`
    : '';
  if (!tickets.length) return empty('No ticket folders in .scratch/work yet. /refine-story or /triage-bug starts one.') + skipped;
  const { byStage, finished, unplaced } = groupComets(tickets);
  const stages = model.galaxy.systems.filter((s) => s.kind === 'stage');
  let html = (tickets.length > 8 ? filterBox('Filter tickets…') : '')
    + '<p class="gp-p">Each ticket folder is a comet on the map, at the stage its manifest says. Pick one to see what its folder proves and the next command.</p>';
  for (const s of stages) {
    const list = byStage.get(s.id) || [];
    if (!list.length) continue;
    html += `<div class="gp-group">${groupHead(`${s.order}. ${s.name}`, list.length, colorOf(s.id))}${list.map((t) => cometRow(t, colorOf(s.id), aheadOf(t, stageOrder, writers))).join('')}</div>`;
  }
  if (finished.length) html += `<div class="gp-group">${groupHead('Finished or closed', finished.length, COMET_COLORS.finished)}${finished.map((t) => cometRow(t, COMET_COLORS.finished, null)).join('')}</div>`;
  if (unplaced.length) html += `<div class="gp-group">${groupHead('Stage not on the map', unplaced.length)}${unplaced.map((t) => cometRow(t, '#8a92ad', null)).join('')}</div>`;
  return html + skipped + '<p class="gp-empty gp-nomatch" hidden>No tickets match.</p>';
}

/** The card for one picked comet: where it sits, what its folder proves, and the next command. */
export function cometView(model, t, { writers, stageOrder, colorOf }) {
  const { idx } = model;
  const stageId = cometStage(t);
  const stage = stageId ? idx.get(stageId) : null;
  const color = isFinished(t) ? COMET_COLORS.finished : stageId ? colorOf(stageId) : '#8a92ad';
  const evidence = cometEvidence(t, writers);
  const ahead = aheadOf(t, stageOrder, writers);
  const present = evidence.filter((e) => e.present).length;
  const notices = [];
  if (t.jiraStale || t.siblingStale) {
    notices.push(`<div class="gp-reason"><div>${t.jiraStale ? 'Jira has new comments or edits' : 'A sibling story changed a contract this one relies on'} since the last sync, so the next step is a sync.</div></div>`);
  }
  if (isClosed(t)) {
    const c = t.closed || {};
    const who = [c.by, c.on].filter(Boolean).join(', ');
    notices.push(`<div class="gp-reason"><div>Closed in Jira with no change${who ? ` (${esc(who)})` : ''}. ${esc(c.reason || 'No reason recorded in the manifest.')} If the ticket is reopened, run <code>/sync-ticket ${esc(t.id)}</code>.</div></div>`);
  }
  if (isBlocked(t)) {
    const n = t.openPoQuestions;
    notices.push(`<div class="gp-reason"><div>${n ? `${plural(n, 'Product Owner question')} open` : 'Waiting on the Product Owner'}. ${t.workingFallback ? 'A Working Fallback is documented, so work can go on against it.' : 'No Working Fallback is documented yet.'}</div></div>`);
  }
  if (ahead) {
    const what = ahead.keys.map((k) => (k.includes('.') ? `<code>${esc(k)}</code>` : esc(k.toLowerCase()))).join(' and ');
    notices.push(`<div class="gp-reason gp-ahead"><div>The folder already has ${what}, so <b>${esc(idx.get(ahead.stage)?.name || ahead.stage)}</b> looks done, but the manifest still says <code>${esc(t.workflowStage)}</code>. Check whether the stage should move on.</div></div>`);
  }
  const left = new Set(phasesLeft(t));
  const phases = (t.phases || []).length
    ? `<div class="gp-group">${groupHead('Phases', `${t.phases.length - left.size}/${t.phases.length} built`)}${t.phases
      .map((p) => `<div class="gp-evidence${left.has(p) ? '' : ' ok'}"><span class="gp-ev-mark">${left.has(p) ? '·' : '✓'}</span>
        <span class="gp-ev-name">${esc(p.key)}</span><span class="gp-ev-by">${esc(p.status || 'no status')}${p.waitingOn.length ? ` · waiting on ${esc(p.waitingOn.join(', '))}` : ''}</span></div>`)
      .join('')}
      ${left.size ? '<p class="gp-foot">The stage stays where it is until every phase is built, so a handover or review below can belong to an earlier phase.</p>' : ''}</div>`
    : '';
  const next = t.next;
  const nextHtml = next?.command
    ? `<div class="gp-next-cmd"><code>${esc(next.command)}</code><button type="button" class="gp-btn primary" data-copy="${esc(next.command)}">Copy</button></div>
       <p class="gp-p"><b>${esc(next.label)}.</b> ${esc(next.guidance)}</p>
       <p class="gp-foot">The same rule as the ticket card in the Tickets tab.</p>`
    : next ? `<p class="gp-p"><b>${esc(next.label)}.</b> ${esc(next.guidance)}</p>` : empty('No next command.');
  const writerLinks = (e) => {
    if (e.writers.length) {
      return e.writers
        .map((w) => `<a class="gp-link" data-go="${esc(w.step)}" title="${esc(w.label)}">${esc(idx.get(w.skill)?.name || w.skill)} ${esc(idx.get(w.step)?.name || '')}</a>`)
        .join(' or ');
    }
    if (!e.writer) return '';
    // A file no checklist step names with a write verb gets a hint; manifest fields have no file to cite.
    return e.key.includes('.') ? `${esc(e.writer)} <span class="gp-sub" title="No checklist step names this file with a write verb">no cited step</span>` : esc(e.writer);
  };
  const rows = evidence
    .map((e) => `<div class="gp-evidence${e.present ? ' ok' : ''}">
      <span class="gp-ev-mark">${e.present ? '✓' : '·'}</span>
      <span class="gp-ev-name">${e.key === 'review' || e.key === 'stowed' ? esc(e.label) : `<code>${esc(e.label)}</code>`}${e.note ? ` <span class="gp-sub">${esc(e.note)}</span>` : ''}</span>
      <span class="gp-ev-by">${writerLinks(e)}</span></div>`)
    .join('');
  const html = `${notices.join('')}
    <div class="gp-group"><div class="gp-group-head">Next command</div>${nextHtml}</div>
    ${phases}
    <div class="gp-group">${groupHead('What the folder proves', `${present}/${evidence.length}`)}${rows}
      <p class="gp-foot">Read from .scratch/work/${esc(t.id)}/. Each link opens the checklist step whose cited line writes that file. Which steps a run actually finished is not recorded yet; that waits on the Run Ledger (W4), so this lists files, not steps.</p></div>`;
  return {
    key: 'wf-comet',
    head: {
      color,
      eyebrow: `Ticket · ${isClosed(t) ? 'closed' : isFinished(t) ? 'finished' : stage?.name || 'stage not on the map'}`,
      parent: stageId && idx.has(stageId) ? stageId : null,
      title: t.id,
      about: t.title,
      stats: [t.workflowStage || 'no stage', t.ticketType !== 'STORY' ? t.ticketType : '', plural(present, 'artifact')],
      warn: isBlocked(t) ? 'Waiting on PO' : ahead ? 'Ahead of its stage' : t.jiraStale || t.siblingStale ? 'Needs a sync' : '',
      actions: `<button type="button" class="gp-btn" data-comet-clear>← All tickets</button><button type="button" class="gp-btn" data-open-ticket="${esc(t.id)}">Open in Tickets</button>`,
    },
    tabs: [{ key: 'stands', label: 'Where it stands', html }],
  };
}

export function renderCometPanel(model, t, el, opts) {
  renderView(cometView(model, t, opts), el);
}
