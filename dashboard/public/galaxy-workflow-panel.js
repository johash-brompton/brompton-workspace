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

function homeView(model, colorOf) {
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
export function renderWorkflowPanel(model, id, el, { colorOf }) {
  const n = id ? model.idx.get(id) : null;
  const view = !n
    ? homeView(model, colorOf)
    : n.level === LEVEL.SYSTEM
      ? starView(model, n, colorOf)
      : n.level === LEVEL.DOMAIN
        ? partView(model, n, colorOf)
        : stepView(model, n, colorOf);
  renderView(view, el);
}
