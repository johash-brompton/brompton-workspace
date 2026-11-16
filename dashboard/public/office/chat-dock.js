// The subagent dock beside a chat panel (DASH-3 Phase 5, mockup v3 approved 2026-11-16).
//
// Each subagent of a chat is a glass tab joined to the panel's edge by a short filled bridge (the developer's
// ref-connector-style.png). Clicking a tab grows it, animated, into that helper's own panel: its prompt, every
// step, the files it touched, its report and its approval asks. Nothing about a helper's work appears in the
// main panel. One helper is open at a time; the tab header, ✕ or Esc folds it back.
//
// The geometry is pure and exported for tests. createDock() needs a DOM and takes the panel's own renderers
// (tool cards, approval cards, markdown), so a helper's steps look exactly like the lead's.

import { dockRows, helperSteps, helperPending, shortDuration } from './chat-model.js';

export const DOCK = Object.freeze({ bridge: 16, neckY: 22, neck: 12, closedW: 252, openW: 400, openH: 520, rowH: 44, foldH: 28, top: 56, gap: 8 });

/**
 * One outline for a row: a rounded box W wide and H high plus the bridge (DOCK.bridge wide) on the panel's
 * side, its neck centred on the header line, with concave fillets. The same commands at every size, so a CSS
 * transition interpolates it. `flip` puts the bridge on the left (the dock sits right of the panel).
 */
export function rowShape(W, H, { flip = false, r = 11, f = 5 } = {}) {
  const B = DOCK.bridge, a = DOCK.neckY - DOCK.neck / 2, b = DOCK.neckY + DOCK.neck / 2, X = W + B;
  const x = (v) => (flip ? X - v : v);
  const pts = [
    ['M', r, 0], ['L', W - r, 0], ['Q', W, 0, W, r], ['L', W, a - f], ['Q', W, a, W + f, a], ['L', X - f, a], ['Q', X, a, X, a - f],
    ['L', X, b + f], ['Q', X, b, X - f, b], ['L', W + f, b], ['Q', W, b, W, b + f], ['L', W, H - r], ['Q', W, H, W - r, H],
    ['L', r, H], ['Q', 0, H, 0, H - r], ['L', 0, r], ['Q', 0, 0, r, 0],
  ];
  return `${pts.map(([c, ...n]) => c + n.map((v, i) => (i % 2 ? v : x(v))).join(',')).join(' ')} Z`;
}

/**
 * Where the dock goes for a panel rect: on the panel's left, or its right when the left has no room for a
 * closed tab. `openW` and `openH` are what an open helper panel may take without leaving the screen.
 */
export function dockPlace(rect, viewport) {
  const B = DOCK.bridge, room = (w) => w - B - DOCK.gap;
  const left = room(rect.x), right = room(viewport.w - rect.x - rect.w);
  const flip = left < DOCK.closedW && right > left;
  const top = rect.y + DOCK.top;
  return {
    flip,
    top,
    // The dock's edge sits 1 px over the panel's border, so the bridge covers it and the two read as one.
    edge: flip ? rect.x + rect.w - 1 : viewport.w - rect.x - 1,
    openW: Math.max(DOCK.closedW, Math.min(DOCK.openW, flip ? right : left)),
    openH: Math.max(DOCK.rowH * 3, Math.min(DOCK.openH, viewport.h - top - 16)),
    maxH: Math.max(DOCK.rowH, viewport.h - top - 16),
  };
}

const STATE_WORDS = { working: 'working', waiting: 'waiting for you', done: 'done', error: 'error', stopped: 'stopped' };

export function createDock({ h, stepNode, stepSig, askNode, markdown, shortPath = (p) => p, onOpen = () => {} }) {
  const el = h('div', { class: 'chat-dock hidden', role: 'group', 'aria-label': 'Subagents of this chat' });
  const rows = new Map(); // helper id -> { el, tab, sig, body }
  let open = null;
  let all = false;
  let keepDone = false;
  let last = null; // the latest transcript
  let place = { flip: false, top: 0, edge: 0, openW: DOCK.openW, openH: DOCK.openH, maxH: 600 };
  let folds = { more: null, done: null };

  el.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !open) return;
    ev.stopPropagation();
    const id = open;
    setOpen(null);
    rows.get(id)?.tab.focus();
  });

  function size(row, W, H) {
    row.style.width = `${W + DOCK.bridge}px`;
    row.style.height = `${H}px`;
    row.style.clipPath = `path('${rowShape(W, H, { flip: place.flip })}')`;
  }

  function sizeAll() {
    for (const [id, r] of rows) size(r.el, id === open ? place.openW : DOCK.closedW, id === open ? place.openH : DOCK.rowH);
    for (const f of Object.values(folds)) if (f) size(f, DOCK.closedW, DOCK.foldH);
  }

  function tabContent(tab, k) {
    tab.className = `chat-dock-tab ${k.state}`;
    tab.setAttribute('aria-label', `${k.label}${k.background ? ' (background)' : ''}: ${k.task || 'subagent'}, ${STATE_WORDS[k.state] || k.state}. ${k.now}`);
    tab.title = k.now;
    tab.replaceChildren(
      h('span', { class: 'dot', 'aria-hidden': 'true' }),
      h('span', { class: 'ty' }, k.label, k.background ? h('span', { class: 'bg', text: 'bg' }) : null),
      h('span', { class: 'task', text: k.task || k.type || '' }),
      h('span', { class: 'meta', text: `${k.steps} · ${shortDuration(k.durationMs)}` }),
      h('span', { class: 'now', text: k.now }),
      h('span', { class: 'x', 'aria-hidden': 'true', text: '✕' }));
  }

  /** The helper's own panel: prompt, steps, files, report, asks. Steps are patched in place, as in the main transcript. */
  function makeBody() {
    const prompt = h('p');
    const promptBox = h('details', { class: 'chat-sub-prompt' }, h('summary', { text: 'Prompt from the main session' }), prompt);
    const steps = h('div', { class: 'chat-sub-steps', style: 'display:flex;flex-direction:column;gap:6px' });
    const files = h('div', { class: 'chat-sub-files' });
    const report = h('div', { class: 'chat-sub-report live' });
    const scroll = h('div', { class: 'chat-sub-scroll', tabindex: '0', role: 'region', 'aria-label': 'What this subagent did' },
      promptBox, h('div', { class: 'chat-sub-sec', text: 'Steps' }), steps,
      h('div', { class: 'chat-sub-sec', text: 'Files touched' }), files,
      h('div', { class: 'chat-sub-sec', text: 'Report' }), report);
    const pending = h('div', { class: 'chat-pending' });
    const el = h('div', { class: 'chat-dock-body' }, scroll, pending);
    let nodes = [];
    let keys = { prompt: null, files: null, report: null, pending: null };
    function render(t, id) {
      const k = t.crew[id];
      if (!k) return;
      const nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 60;
      if (keys.prompt !== k.prompt) { keys.prompt = k.prompt; prompt.textContent = k.prompt || 'The prompt arrives with the first task event.'; }
      const { steps: list, files: touched } = helperSteps(t, id);
      for (let i = 0; i < list.length; i += 1) {
        const sig = stepSig(list[i]);
        if (nodes[i]?.sig === sig) continue;
        const node = stepNode(list[i]);
        if (nodes[i]) nodes[i].el.replaceWith(node); else steps.append(node);
        nodes[i] = { sig, el: node };
      }
      while (nodes.length > list.length) nodes.pop().el.remove();
      if (!list.length && !steps.childElementCount) steps.append(h('div', { class: 'chat-note muted', text: 'No steps yet.' }));
      else steps.querySelector(':scope > .chat-note')?.remove();
      const fk = touched.map((f) => f.how + f.path).join('|');
      if (keys.files !== fk) {
        keys.files = fk;
        files.replaceChildren(...(touched.length ? touched.map((f) => h('code', { class: f.how, title: `${f.how === 'write' ? 'Written' : 'Read'}: ${f.path}`, text: shortPath(f.path) })) : [h('code', { text: 'none yet' })]));
      }
      const rk = `${k.status}|${k.report.length}|${k.error}`;
      if (keys.report !== rk) {
        keys.report = rk;
        report.className = `chat-sub-report${k.status === 'working' ? ' live' : k.status === 'error' ? ' error' : ''}`;
        if (k.status === 'working') report.textContent = 'Still working. The report appears here when it lands.';
        else if (k.status === 'error') report.textContent = k.error || 'Stopped with an error.';
        else if (k.report) report.innerHTML = markdown(k.report.slice(0, 20000));
        else report.textContent = k.status === 'stopped' ? 'Stopped before it reported.' : 'Finished without a report.';
      }
      const asks = helperPending(t, id);
      const pk = asks.map((p) => p.requestId).join(',');
      if (keys.pending !== pk) {
        const focused = pending.contains(document.activeElement) ? document.activeElement.closest('.chat-ask')?.dataset.request : null;
        keys.pending = pk;
        pending.replaceChildren(...asks.map(askNode));
        const again = focused && pending.querySelector(`.chat-ask[data-request="${CSS.escape(focused)}"]`);
        if (again) again.focus();
      }
      if (nearBottom) scroll.scrollTop = scroll.scrollHeight;
    }
    return { el, render };
  }

  function setOpen(id) {
    if (open === id) return;
    const was = open;
    open = id;
    for (const [rid, r] of rows) {
      const on = rid === open;
      r.el.classList.toggle('open', on);
      r.tab.setAttribute('aria-expanded', String(on));
      if (on && !r.body) { r.body = makeBody(); r.el.append(r.body.el); if (last) r.body.render(last, rid); }
    }
    sizeAll();
    if (last) update(last, null);
    if (was && !open) onOpen(null);
    if (open) onOpen(open);
  }

  function foldRow(kind, text, onclick) {
    const row = folds[kind] || h('div', { class: 'chat-dock-row fold' }, h('button', { type: 'button', class: 'chat-dock-tab' }));
    const tab = row.firstChild;
    tab.className = `chat-dock-tab${kind === 'done' ? ' done' : ''}`;
    tab.replaceChildren(h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', { text }));
    tab.onclick = onclick;
    folds[kind] = row;
    return row;
  }

  /** Redraws the tabs from the transcript; `placement` (from dockPlace) when the panel moved or resized. */
  function update(t, placement) {
    last = t;
    if (placement) {
      const flipChanged = placement.flip !== place.flip;
      place = placement;
      el.classList.toggle('flip', place.flip);
      Object.assign(el.style, place.flip ? { left: `${place.edge}px`, right: '' } : { right: `${place.edge}px`, left: '' });
      el.style.top = `${place.top}px`;
      el.style.maxHeight = `${place.maxH}px`;
      if (flipChanged) sizeAll();
    }
    if (open && !t.crew[open]) open = null;
    const { rows: list, more, done } = dockRows(t, { all, open, keepDone });
    el.classList.toggle('hidden', !t.crewOrder.length);
    const order = [];
    for (const k of list) {
      let r = rows.get(k.id);
      if (!r) {
        const tab = h('button', { type: 'button', class: 'chat-dock-tab', 'aria-expanded': 'false' });
        tab.onclick = () => setOpen(open === k.id ? null : k.id);
        const row = h('div', { class: 'chat-dock-row', 'data-helper': k.id }, tab);
        r = { el: row, tab, sig: '', body: null };
        rows.set(k.id, r);
        size(row, DOCK.closedW, DOCK.rowH);
      }
      const sig = [k.state, k.now, k.steps, shortDuration(k.durationMs), k.task, k.label, k.background].join('|');
      if (r.sig !== sig) { r.sig = sig; tabContent(r.tab, k); }
      if (r.body) r.body.render(t, k.id);
      order.push(r.el);
    }
    for (const [id, r] of rows) if (!list.some((k) => k.id === id)) { r.el.remove(); rows.delete(id); }
    folds.more = more ? foldRow('more', `+${more} more`, () => { all = true; update(last, null); }) : null;
    folds.done = done ? foldRow('done', `${done} done`, () => { keepDone = true; update(last, null); }) : null;
    if (folds.more) { order.push(folds.more); size(folds.more, DOCK.closedW, DOCK.foldH); }
    if (folds.done) { order.push(folds.done); size(folds.done, DOCK.closedW, DOCK.foldH); }
    // Re-append only when the order changed, so an open row's animation is never restarted.
    if (order.some((node, i) => el.children[i] !== node) || el.children.length !== order.length) el.replaceChildren(...order);
  }

  return {
    el,
    update,
    open: (id) => setOpen(id),
    close: () => setOpen(null),
    openId: () => open,
    /** The ask card for a request, if this dock shows it. */
    askCard: (requestId) => el.querySelector(`.chat-ask[data-request="${CSS.escape(requestId)}"]`),
  };
}
