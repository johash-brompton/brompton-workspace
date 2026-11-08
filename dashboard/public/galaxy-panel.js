// Galaxy side panel: a sticky header card (colour, kind, name, summary, stats, actions) above tabs.
// Rendering is plain HTML strings. wirePanel adds the tab, filter, copy and hover behaviour once per panel.
// Clicks on [data-go], [data-wiki] and [data-tour] are handled by galaxy-view.js.

import {
  LEVEL,
  FILE_KINDS,
  citeLine,
  edgeStaleReason,
  editorUrl,
  fileKindInfo,
  flowText,
  formatCite,
  graphStaleReason,
  groupFilesByKind,
  staleReasons,
  systemOf,
} from './galaxy-model.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const KIND_LABEL = { repo: 'Repository', external: 'External service', client: 'Visitor' };
const PLATFORM_COLOR = '#7d8cff';

// The tab last opened at each level, so moving between two domains keeps you on Files.
const lastTab = new Map();

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

export const pill = (kind, text, title = '') => `<span class="gp-pill ${kind}"${title ? ` title="${esc(title)}"` : ''}>${esc(text)}</span>`;

function edgePill(e) {
  if (e.stale) return pill('warn', 'stale', 'The cited file changed on origin/dev since this was checked');
  if (!e.verified) return pill('unv', 'unverified', 'Not confirmed in code yet');
  if (e.staleness?.status === 'unknown') return pill('unv', 'not checked', e.staleness.reason || '');
  return pill('ok', 'verified');
}

export function reasonBlock(r) {
  const commits = r.commits?.length
    ? `<ul class="gp-commits">${r.commits.map((c) => `<li><code>${esc(c.sha)}</code> ${esc(c.subject)}</li>`).join('')}</ul>`
    : '';
  return `<div class="gp-reason"><div>${esc(r.text)}</div>${commits}<div class="gp-next">Next: ${esc(r.next)}</div></div>`;
}

export const empty = (text) => `<p class="gp-empty">${esc(text)}</p>`;
export const filterBox = (placeholder) =>
  `<input class="gp-filter" type="search" data-filter placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" autocomplete="off" />`;
export const groupHead = (text, count, color) =>
  `<div class="gp-group-head">${color ? `<span class="gp-dot" style="--node:${esc(color)}"></span>` : ''}${esc(text)}<span class="gp-count">${count}</span></div>`;

function fileRow(f, color) {
  return `<button type="button" class="gp-row" data-go="${esc(f.id)}" data-filter-text="${esc(`${f.name} ${f.path}`.toLowerCase())}" title="${esc(f.path)}" style="--node:${esc(color)}">
    <span class="gp-dot"></span><span class="gp-name">${esc(f.name)}</span>${f.changed ? '<span class="gp-warn-dot" title="Changed on origin/dev since the graph was built"></span>' : ''}
    <span class="gp-meta">${f.functions ? `${f.functions} ƒ` : ''}</span></button>`;
}

function fileGroups(model, ids, { filter = true } = {}) {
  const groups = groupFilesByKind(model, ids);
  if (!groups.length) return '';
  const body = groups
    .map((g) => `<div class="gp-group">${groupHead(g.label, g.files.length, g.color)}${g.files.map((f) => fileRow(f, g.color)).join('')}</div>`)
    .join('');
  return (filter && ids.length > 8 ? filterBox('Filter files…') : '') + body + '<p class="gp-empty gp-nomatch" hidden>No files match.</p>';
}

export function connRow(model, e, dir, root) {
  const other = dir === 'out' ? e.to : e.from;
  const n = model.idx.get(other);
  const { arrow, text } = flowText(e.flow, dir);
  const c = e.cite || {};
  const url = editorUrl(root, c.repo, c.path, citeLine(c.lines));
  const r = edgeStaleReason(e);
  const cls = e.stale ? 'stale' : e.verified ? '' : 'unverified';
  return `<details class="gp-conn ${cls}">
    <summary>
      <span class="gp-arrow" title="Which way the data moves">${arrow}</span>
      <span class="gp-conn-main"><a class="gp-link" data-go="${esc(other)}">${esc(n?.name || other)}</a><span class="gp-sub">${esc(e.label)}</span></span>
      ${edgePill(e)}
    </summary>
    <div class="gp-conn-body">
      <div>${esc(text)}</div>
      <div class="gp-cite">${esc(formatCite(c))}</div>
      ${url ? `<div class="gp-actions"><a class="gp-btn" href="${esc(url)}">Open the cited lines</a></div>` : ''}
      ${r ? reasonBlock(r) : ''}
    </div>
  </details>`;
}

function connections(model, out, inc, root, outTitle = 'Talks to', incTitle = 'Called by') {
  if (!out.length && !inc.length) return empty('No cited connections.');
  return (
    (out.length ? `<div class="gp-group">${groupHead(outTitle, out.length)}${out.map((e) => connRow(model, e, 'out', root)).join('')}</div>` : '') +
    (inc.length ? `<div class="gp-group">${groupHead(incTitle, inc.length)}${inc.map((e) => connRow(model, e, 'in', root)).join('')}</div>` : '')
  );
}

export function healthBlock(reasons, freshText) {
  if (!reasons.length) return `<div class="gp-fresh"><span class="gp-pill ok">fresh</span> ${esc(freshText)}</div>`;
  return reasons.map(reasonBlock).join('');
}

export const kv = (rows) =>
  `<dl class="gp-kv">${rows.filter(([, v]) => v).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;

// ---------------------------------------------------------------------------
// Views: each returns { key, head, tabs: [{ key, label, count?, warn?, html }] }
// ---------------------------------------------------------------------------

function homeView(model, colorOf) {
  const { galaxy } = model;
  const edges = galaxy.edges || [];
  const repos = galaxy.systems.filter((s) => s.kind === 'repo');
  const services = galaxy.systems.filter((s) => s.kind !== 'repo');
  const flowsOf = (id) => edges.filter((e) => e.from === id || e.to === id).length;
  const filesOf = (id) => galaxy.domains.filter((d) => d.system === id).reduce((a, d) => a + (d.files || []).length, 0);
  const stale = edges.filter((e) => e.stale).length;
  const unverified = edges.filter((e) => !e.verified).length;
  const graphs = Object.entries(galaxy.graphs || {});
  const graphWarn = graphs.filter(([, g]) => g.stale || g.fetchOld).length;

  const explore =
    `<div class="gp-group">${groupHead('Repositories', repos.length)}${repos
      .map((s) => {
        const ds = galaxy.domains.filter((d) => d.system === s.id).length;
        return `<button type="button" class="gp-card" data-go="${esc(s.id)}" style="--node:${esc(colorOf(s.id))}">
          <span class="gp-swatch"></span>
          <span class="gp-card-main"><b>${esc(s.name)}</b><span class="gp-sub">${plural(ds, 'domain')} · ${plural(filesOf(s.id), 'file')} · ${plural(flowsOf(s.id), 'flow')}</span>
          <span class="gp-card-about">${esc(s.about)}</span></span></button>`;
      })
      .join('')}</div>` +
    `<div class="gp-group">${groupHead('External services and visitor', services.length)}${services
      .map((s) => `<button type="button" class="gp-row" data-go="${esc(s.id)}" style="--node:${esc(colorOf(s.id))}"><span class="gp-dot"></span><span class="gp-name">${esc(s.name)}</span><span class="gp-meta">${plural(flowsOf(s.id), 'flow')}</span></button>`)
      .join('')}</div>`;

  const tours = (galaxy.tours || []).length
    ? galaxy.tours
      .map((t) => `<div class="gp-tour"><div class="gp-tour-head"><b>${esc(t.title)}</b><span class="gp-count">${plural(t.stops.length, 'stop')}</span></div>
          <p>${esc(t.summary)}</p><button type="button" class="gp-btn primary" data-tour="${esc(t.id)}">Start tour ▸</button></div>`)
      .join('')
    : empty('No tours yet. Add one under .wiki/tours/.');

  const health =
    `<div class="gp-tiles">
      <div class="gp-tile ok"><b>${edges.length - unverified}</b><span>verified flows</span></div>
      <div class="gp-tile ${unverified ? 'unv' : ''}"><b>${unverified}</b><span>unverified</span></div>
      <div class="gp-tile ${stale ? 'warn' : ''}"><b>${stale}</b><span>stale cites</span></div>
    </div>
    <div class="gp-group">${groupHead('Built from', graphs.length)}${graphs
      .map(([k, g]) => {
        const r = graphStaleReason(g);
        const fetched = g.fetchedAt ? new Date(g.fetchedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'never';
        return `<div class="gp-graph" style="--node:${esc(colorOf(k))}">
          <div class="gp-graph-head"><span class="gp-dot"></span><b>${esc(k)}</b>${g.stale || g.fetchOld ? pill('warn', g.stale ? 'graph behind' : 'fetch old') : pill('ok', 'current')}</div>
          ${kv([
            ['Files', esc(g.files)],
            ['Graph at', `<code>${esc(String(g.builtAtCommit || '').slice(0, 8))}</code>`],
            ['origin/dev', g.originDev ? `<code>${esc(g.originDev.sha)}</code>` : ''],
            ['Fetched', esc(fetched)],
          ])}${r ? reasonBlock(r) : ''}</div>`;
      })
      .join('')}</div>
    ${(galaxy.warnings || []).length
      ? `<details class="gp-more"><summary>${plural(galaxy.warnings.length, 'build warning')}</summary>${galaxy.warnings
        .map((w) => `<div class="gp-cite warn">${esc(typeof w === 'string' ? w : JSON.stringify(w))}</div>`)
        .join('')}</details>`
      : ''}
    <p class="gp-foot">Generated ${esc(galaxy.generatedAt || '')}</p>`;

  const sample = (html, text) => `<div class="gp-legend-row"><span class="gp-legend-mark">${html}</span><span>${text}</span></div>`;
  const guide =
    `<div class="gp-group">${groupHead('Stars and planets')}
      ${repos.map((s) => sample(`<span class="gp-dot big" style="--node:${esc(colorOf(s.id))}"></span>`, `<b>${esc(s.name)}</b>, one of our repositories.`)).join('')}
      ${sample(`<span class="gp-dot big" style="--node:${esc(colorOf(services.find((s) => s.kind === 'external')?.id))}"></span>`, 'An external service we call or that calls us.')}
      ${sample('<span class="gp-dot" style="--node:#ffe4a8"></span><span class="gp-dot big" style="--node:#ffe4a8"></span>', 'A domain takes a lighter tint of its repository. Bigger means more files.')}
      ${FILE_KINDS.map((k) => sample(`<span class="gp-dot" style="--node:${k.color}"></span>`, `${esc(k.label)} file. Bigger means more functions.`)).join('')}
    </div>
    <div class="gp-group">${groupHead('Lines')}
      ${sample('<span class="gp-line solid"></span>', 'A cited data flow. Sparks and arrowheads travel the way the data moves, which is not always the way the call goes.')}
      ${sample('<span class="gp-line dashed warn"></span>', 'Amber dashes: not confirmed in code yet.')}
      ${sample('<span class="gp-line solid warn"></span>', 'Solid amber: the cited file changed on origin/dev since it was checked.')}
      ${sample('<span class="gp-ring"></span>', 'An amber ring: the map of that system, domain or file may be out of date.')}
    </div>
    <div class="gp-group">${groupHead('Moving around')}
      <p class="gp-p">Drag to orbit, right-drag to pan and scroll to zoom. Click a star to fly in and Esc to step back out. Hover a row in this panel to light it on the map.</p>
    </div>`;

  return {
    key: 'home',
    head: {
      color: PLATFORM_COLOR,
      eyebrow: 'Platform map',
      title: 'Brompton platform',
      about: 'Our three repositories, the external services they talk to, and every cited data flow between them. Click a star to fly in.',
      stats: [plural(repos.length, 'repository', 'repositories'), plural(services.length, 'service'), plural(edges.length, 'flow')],
      warn: stale || graphWarn ? `${stale ? plural(stale, 'stale cite') : ''}${stale && graphWarn ? ' · ' : ''}${graphWarn ? plural(graphWarn, 'graph') + ' out of date' : ''}` : '',
    },
    tabs: [
      { key: 'explore', label: 'Explore', html: explore },
      { key: 'tours', label: 'Tours', count: (galaxy.tours || []).length, html: tours },
      { key: 'health', label: 'Health', warn: Boolean(stale || graphWarn), html: health },
      { key: 'guide', label: 'Guide', html: guide },
    ],
  };
}

function systemView(model, n, colorOf) {
  const { galaxy } = model;
  const root = galaxy.workspaceRoot;
  const edges = galaxy.edges || [];
  const out = edges.filter((e) => e.from === n.id);
  const inc = edges.filter((e) => e.to === n.id);
  const ds = galaxy.domains.filter((d) => d.system === n.id).sort((a, b) => (b.files || []).length - (a.files || []).length);
  const files = ds.reduce((a, d) => a + (d.files || []).length, 0);
  const max = Math.max(1, ...ds.map((d) => (d.files || []).length));
  const reasons = staleReasons(model, n.id);
  const sha = n.repo ? galaxy.verifiedAt?.[n.repo] : null;
  const tabs = [];
  if (ds.length) {
    tabs.push({
      key: 'domains', label: 'Domains', count: ds.length,
      html: (ds.length > 8 ? filterBox('Filter domains…') : '') + ds
        .map((d) => {
          const c = (d.files || []).length;
          return `<button type="button" class="gp-row gp-bar-row" data-go="${esc(d.id)}" data-filter-text="${esc(d.name.toLowerCase())}" style="--node:${esc(colorOf(d.id))};--bar:${((c / max) * 100).toFixed(1)}%">
            <span class="gp-dot"></span><span class="gp-name">${esc(d.name)}</span><span class="gp-meta">${plural(c, 'file')}</span></button>`;
        })
        .join('') + '<p class="gp-empty gp-nomatch" hidden>No domains match.</p>',
    });
  }
  tabs.push({ key: 'connections', label: 'Connections', count: out.length + inc.length, html: connections(model, out, inc, root) });
  tabs.push({
    key: 'details', label: 'Details', warn: reasons.length > 0,
    html: kv([
      ['Kind', esc(KIND_LABEL[n.kind] || n.kind)],
      ['Repository', n.repo ? `<code>${esc(n.repo)}</code>` : ''],
      ['Verified at', sha ? `<code>${esc(sha)}</code>` : ''],
      ['Wiki page', n.wiki ? `<code>${esc(n.wiki)}</code>` : ''],
    ]) + `<div class="gp-group">${groupHead('Health')}${healthBlock(reasons, 'Every connection cite is unchanged on origin/dev.')}</div>`,
  });
  return {
    key: `system:${n.kind === 'repo' ? 'repo' : 'other'}`,
    head: {
      color: colorOf(n.id),
      eyebrow: KIND_LABEL[n.kind] || n.kind,
      title: n.name,
      about: n.about,
      stats: [ds.length ? plural(ds.length, 'domain') : '', files ? plural(files, 'file') : '', plural(out.length + inc.length, 'flow')],
      warn: reasons.length ? `${plural(reasons.length, 'stale cite')}, see Details` : '',
      actions: n.wiki ? `<button type="button" class="gp-btn primary" data-wiki="${esc(n.wiki)}">Open in Wiki</button>` : '',
    },
    tabs,
  };
}

function domainView(model, n, colorOf) {
  const { galaxy, idx } = model;
  const root = galaxy.workspaceRoot;
  const edges = galaxy.edges || [];
  const out = edges.filter((e) => e.fromDomain === n.id);
  const inc = edges.filter((e) => e.toDomain === n.id);
  const ids = n.files || [];
  const fns = ids.reduce((a, id) => a + (idx.get(id)?.functions || []).length, 0);
  const reasons = staleReasons(model, n.id);
  const sys = idx.get(n.system);
  return {
    key: 'domain',
    head: {
      color: colorOf(n.id),
      eyebrow: `Domain · ${sys?.name || n.system}`,
      parent: n.system,
      title: n.name,
      about: n.about,
      stats: [plural(ids.length, 'file'), plural(fns, 'function'), plural(out.length + inc.length, 'flow')],
      warn: reasons.length ? `${plural(reasons.length, 'stale item')}, see Details` : '',
      actions: n.wiki ? `<button type="button" class="gp-btn primary" data-wiki="${esc(n.wiki)}">Open in Wiki</button>` : '',
    },
    tabs: [
      { key: 'files', label: 'Files', count: ids.length, html: fileGroups(model, ids) || empty("No files matched this domain's globs.") },
      { key: 'connections', label: 'Connections', count: out.length + inc.length, html: connections(model, out, inc, root) },
      {
        key: 'details', label: 'Details', warn: reasons.length > 0,
        html: kv([
          ['Repository', esc(sys?.name || n.system)],
          ['Wiki page', n.wiki ? `<code>${esc(n.wiki)}</code>` : ''],
        ]) +
          (n.globs?.length ? `<div class="gp-group">${groupHead('Globs', n.globs.length)}${n.globs.map((g) => `<div class="gp-cite">${esc(g)}</div>`).join('')}</div>` : '') +
          `<div class="gp-group">${groupHead('Health')}${healthBlock(reasons, 'No file or cite in this domain changed since it was mapped.')}</div>`,
      },
    ],
  };
}

function fileView(model, n, colorOf) {
  const { galaxy, idx } = model;
  const root = galaxy.workspaceRoot;
  const edges = galaxy.edges || [];
  const sys = idx.get(systemOf(model, n.id));
  const graph = galaxy.graphs?.[sys?.id];
  const sha = String(graph?.builtAtCommit || '').slice(0, 8);
  const out = edges.filter((e) => e.fromFile === n.id);
  const inc = edges.filter((e) => e.toFile === n.id);
  const reasons = staleReasons(model, n.id);
  const fns = n.functions || [];
  const imports = model.imports.get(n.id) || [];
  const callers = model.callers.get(n.id) || [];
  const kind = fileKindInfo(n.path, n.system);
  const editor = editorUrl(root, sys?.repo, n.path, null);
  const domain = idx.get(n.domain);

  const tabs = [
    {
      key: 'functions', label: 'Functions', count: fns.length,
      html: fns.length
        ? (fns.length > 8 ? filterBox('Filter functions…') : '') + fns
          .map((f) => {
            const url = editorUrl(root, sys?.repo, n.path, f.line);
            const tag = url ? 'a' : 'span';
            return `<${tag} class="gp-row gp-fn"${url ? ` href="${esc(url)}" title="Open at line ${esc(f.line)}"` : ''} data-filter-text="${esc(String(f.name).toLowerCase())}"><code class="gp-name">${esc(f.name)}</code><span class="gp-meta">line ${esc(f.line)}</span></${tag}>`;
          })
          .join('') + '<p class="gp-empty gp-nomatch" hidden>No functions match.</p>'
        : empty('The graph found no functions in this file.'),
    },
    {
      key: 'links', label: 'Links', count: imports.length + callers.length,
      html: imports.length || callers.length
        ? (imports.length ? `<div class="gp-group">${groupHead('Imports', imports.length)}${fileGroups(model, imports, { filter: false })}</div>` : '') +
          (callers.length ? `<div class="gp-group">${groupHead('Used by', callers.length)}${fileGroups(model, callers, { filter: false })}</div>` : '')
        : empty('No import or call links to other files in the graph.'),
    },
  ];
  if (out.length || inc.length) {
    tabs.push({ key: 'connections', label: 'Connections', count: out.length + inc.length, html: connections(model, out, inc, root, 'Leaves the system', 'Called from outside') });
  }
  tabs.push({
    key: 'details', label: 'Details', warn: reasons.length > 0,
    html: kv([
      ['Path', `<code>${esc(n.path)}</code>`],
      ['Repository', esc(sys?.repo || sys?.name || '')],
      ['Domain', domain ? `<a class="gp-link" data-go="${esc(domain.id)}">${esc(domain.name)}</a>` : ''],
      ['Kind', esc(kind.label)],
      ['Graph at', sha ? `<code>${esc(sha)}</code>` : ''],
    ]) + `<div class="gp-group">${groupHead('Health')}${healthBlock(reasons, 'Unchanged on origin/dev since the graph was built.')}</div>`,
  });

  return {
    key: 'file',
    head: {
      color: colorOf(n.id),
      eyebrow: `${kind.label} · ${domain?.name || ''}`,
      parent: n.domain,
      title: n.name,
      path: n.path,
      stats: [plural(fns.length, 'function'), plural(imports.length, 'import'), `used by ${callers.length}`],
      warn: reasons.length ? `${plural(reasons.length, 'stale item')}, see Details` : '',
      actions:
        (editor ? `<a class="gp-btn primary" href="${esc(editor)}">Open in editor</a>` : '') +
        `<button type="button" class="gp-btn" data-copy="${esc(n.path)}">Copy path</button>`,
    },
    tabs,
  };
}

// ---------------------------------------------------------------------------
// Render and wire
// ---------------------------------------------------------------------------

function header(h) {
  const stats = h.stats.filter(Boolean).map((s) => `<span class="gp-stat">${esc(s)}</span>`).join('');
  return `<header class="gp-head" style="--node:${esc(h.color)}">
    <div class="gp-eyebrow"><span class="gp-swatch"></span>${h.parent ? `<a class="gp-link" data-go="${esc(h.parent)}">${esc(h.eyebrow)}</a>` : esc(h.eyebrow)}</div>
    <h2>${esc(h.title)}</h2>
    ${h.path ? `<div class="gp-path" title="${esc(h.path)}">${esc(h.path)}</div>` : ''}
    ${h.about ? `<p class="gp-about">${esc(h.about)}</p>` : ''}
    <div class="gp-stats">${stats}${h.warn ? `<span class="gp-stat warn">${esc(h.warn)}</span>` : ''}</div>
    ${h.actions ? `<div class="gp-actions">${h.actions}</div>` : ''}
  </header>`;
}

/** Renders the panel for a node, or the platform home when `id` is null. */
export function renderPanel(model, id, el, { colorOf }) {
  const n = id ? model.idx.get(id) : null;
  const view = !n
    ? homeView(model, colorOf)
    : n.level === LEVEL.SYSTEM
      ? systemView(model, n, colorOf)
      : n.level === LEVEL.DOMAIN
        ? domainView(model, n, colorOf)
        : fileView(model, n, colorOf);
  renderView(view, el);
}

/** Draws one view ({ key, head, tabs }) into the panel, reopening the tab last used at that level. */
export function renderView(view, el) {
  const want = lastTab.get(view.key);
  const active = view.tabs.some((t) => t.key === want) ? want : view.tabs[0].key;
  const nav = view.tabs
    .map((t) => `<button type="button" role="tab" class="gp-tab-btn${t.key === active ? ' active' : ''}" data-tab="${esc(t.key)}" data-tab-group="${esc(view.key)}" aria-selected="${t.key === active}">${esc(t.label)}${t.count != null ? `<span class="gp-count">${t.count}</span>` : ''}${t.warn ? '<span class="gp-warn-dot"></span>' : ''}</button>`)
    .join('');
  el.classList.add('gp');
  el.innerHTML = `${header(view.head)}<nav class="gp-tabs" role="tablist">${nav}</nav>
    <div class="gp-body">${view.tabs.map((t) => `<section class="gp-tab" role="tabpanel" data-tab-body="${esc(t.key)}"${t.key === active ? '' : ' hidden'}>${t.html}</section>`).join('')}</div>`;
}

function applyFilter(input) {
  const section = input.closest('.gp-tab');
  const q = input.value.trim().toLowerCase();
  let shown = 0;
  for (const row of section.querySelectorAll('[data-filter-text]')) {
    const hit = !q || row.dataset.filterText.includes(q);
    row.hidden = !hit;
    if (hit) shown++;
  }
  for (const g of section.querySelectorAll('.gp-group')) {
    const rows = g.querySelectorAll('[data-filter-text]');
    if (rows.length) g.hidden = ![...rows].some((r) => !r.hidden);
  }
  const none = section.querySelector('.gp-nomatch');
  if (none) none.hidden = shown > 0;
}

/** Tabs, filters, copy buttons and hover-to-light. Call once; it survives re-renders. */
export function wirePanel(el, { onHover }) {
  el.addEventListener('click', (ev) => {
    const tab = ev.target.closest('[data-tab]');
    if (tab) {
      lastTab.set(tab.dataset.tabGroup, tab.dataset.tab);
      for (const b of el.querySelectorAll('[data-tab]')) {
        const on = b === tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      }
      for (const s of el.querySelectorAll('[data-tab-body]')) s.hidden = s.dataset.tabBody !== tab.dataset.tab;
      el.querySelector('.gp-body')?.scrollTo(0, 0);
      return;
    }
    const copy = ev.target.closest('[data-copy]');
    if (copy) {
      navigator.clipboard?.writeText(copy.dataset.copy).then(
        () => {
          const was = copy.textContent;
          copy.textContent = 'Copied';
          setTimeout(() => (copy.textContent = was), 1200);
        },
        () => {}
      );
    }
  });
  el.addEventListener('input', (ev) => {
    if (ev.target.matches('[data-filter]')) applyFilter(ev.target);
  });
  el.addEventListener('mouseover', (ev) => onHover(ev.target.closest('[data-go]')?.dataset.go || null));
  el.addEventListener('mouseleave', () => onHover(null));
}
