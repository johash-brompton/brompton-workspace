// Knowledge panels in the Office (DASH-5 Phase 4, D8).
//
// A chat's `show_panel` tool saves Markdown, a Mermaid diagram or code, and the Office opens it as a floating panel.
// Everything shown is text: Markdown goes through chat-markdown.js (which escapes the model's text first), code goes
// in with textContent, and a Mermaid diagram is drawn from a pinned, vendored copy of Mermaid into an SVG that is
// shown as an <img>, so no script and no HTML from the diagram can run. The saved panel is on the server, so the
// layout kept here is only which panels were open and where.

export const KNOWLEDGE_KEY = 'office-knowledge-layout';
export const MERMAID_SRC = '/vendor/mermaid-11.4.1.min.js';
const CLOSED_LIMIT = 100;
const DEFAULT_SIZE = Object.freeze({ w: 500, h: 400 });

/** The saved layout, or an empty one when it is missing or not ours. */
export function parseKnowledgeLayout(raw) {
  try {
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!v || v.v !== 1 || typeof v.open !== 'object' || !Array.isArray(v.closed)) return { v: 1, open: {}, closed: [] };
    const open = {};
    for (const [id, r] of Object.entries(v.open || {})) if ([r?.x, r?.y, r?.w, r?.h].every(Number.isFinite)) open[id] = { x: r.x, y: r.y, w: r.w, h: r.h };
    return { v: 1, open, closed: v.closed.map(String).slice(-CLOSED_LIMIT) };
  } catch {
    return { v: 1, open: {}, closed: [] };
  }
}

/** Whether a panel that has just appeared (live, or replayed after a reload) should open, and where it was. */
export function openDecision(layout, id, index = 0, viewport = { w: 1280, h: 800 }) {
  if (layout.closed.includes(id)) return { open: false };
  const rect = layout.open[id] || { x: 24 + (index % 6) * 28, y: 70 + (index % 6) * 28, ...DEFAULT_SIZE };
  return { open: true, rect: clampKnowledgeRect(rect, viewport) };
}

export function clampKnowledgeRect(rect, viewport) {
  const w = Math.max(320, Math.min(rect.w, viewport.w - 16));
  const h = Math.max(200, Math.min(rect.h, viewport.h - 16));
  return { x: Math.max(0, Math.min(rect.x, viewport.w - 80)), y: Math.max(0, Math.min(rect.y, viewport.h - 44)), w, h };
}

export const withClosed = (layout, id) => ({ v: 1, open: Object.fromEntries(Object.entries(layout.open).filter(([k]) => k !== id)), closed: [...layout.closed.filter((x) => x !== id), id].slice(-CLOSED_LIMIT) });
export const withOpen = (layout, id, rect) => ({ v: 1, open: { ...layout.open, [id]: { x: rect.x, y: rect.y, w: rect.w, h: rect.h } }, closed: layout.closed.filter((x) => x !== id) });

/** An SVG as an image source. An <img> never runs script or loads outside files, whatever the SVG holds. */
export const svgDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svg))}`;

let mermaidReady = null;
function loadMermaid() {
  if (mermaidReady) return mermaidReady;
  mermaidReady = new Promise((resolve, reject) => {
    if (globalThis.mermaid) return resolve(globalThis.mermaid);
    const s = document.createElement('script');
    s.src = MERMAID_SRC;
    s.async = true;
    s.onload = () => (globalThis.mermaid ? resolve(globalThis.mermaid) : reject(new Error('Mermaid did not load.')));
    s.onerror = () => reject(new Error('Mermaid could not be loaded.'));
    document.head.append(s);
  }).then((m) => {
    // strict: labels are escaped. htmlLabels off: labels are SVG text, not HTML inside the SVG.
    m.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, flowchart: { htmlLabels: false }, theme: document.documentElement.dataset.theme === 'light' ? 'default' : 'dark' });
    return m;
  }).catch((err) => { mermaidReady = null; throw err; });
  return mermaidReady;
}

let renderSeq = 0;
/** Draws one Mermaid source into `host`. A source that does not parse shows its text and the error, never a blank panel. */
export async function drawMermaid(h, host, source, title) {
  try {
    const m = await loadMermaid();
    const { svg } = await m.render(`kp-mermaid-${++renderSeq}`, source);
    // Mermaid's output is HTML-flavoured (a label's <br>), which an <img> rejects as XML. Parse it as an inert HTML
    // document, take the <svg>, and write it back out as XML.
    const el = new DOMParser().parseFromString(svg, 'text/html').body.querySelector('svg');
    if (!el) throw new Error('Mermaid drew nothing.');
    el.querySelectorAll('script').forEach((n) => n.remove());
    host.replaceChildren(h('img', { class: 'kp-diagram', alt: title || 'Diagram', src: svgDataUrl(new XMLSerializer().serializeToString(el)) }));
  } catch (err) {
    host.replaceChildren(h('div', { class: 'chat-note error', role: 'alert', text: `The diagram could not be drawn: ${String(err?.message || err).split('\n')[0]}` }), h('pre', { class: 'kp-code' }, h('code', { text: source })));
  }
}

/**
 * The floating panels. `h` builds elements, `host` is the chat layer, `markdown(text)` returns safe HTML,
 * `fetchPanel(id)` loads a saved panel, `store` reads and writes the layout string (try/catch inside).
 */
export function createKnowledgePanels({ h, host, markdown, fetchPanel, store, viewport = () => ({ w: innerWidth, h: innerHeight }) }) {
  let layout = parseKnowledgeLayout(store.read());
  const seen = new Set();
  const wins = new Map(); // id -> { el, rect }
  let z = 40;

  const save = () => store.write(JSON.stringify(layout));

  function body(panel) {
    const box = h('div', { class: 'kp-body' });
    if (panel.kind === 'mermaid') {
      box.append(h('div', { class: 'chat-note muted', text: 'Drawing the diagram…' }));
      drawMermaid(h, box, panel.content, panel.title);
    } else if (panel.kind === 'markdown') box.innerHTML = markdown(panel.content);
    else box.append(h('pre', { class: 'kp-code' }, h('code', { text: panel.content })));
    return box;
  }

  function build(panel, rect) {
    const el = h('section', { class: `kp-win kp-${panel.kind}`, role: 'dialog', 'aria-modal': 'false', 'aria-label': panel.title, 'data-panel': panel.id });
    const head = h('header', { class: 'kp-head' },
      h('span', { class: 'kp-title', text: panel.title }),
      h('span', { class: 'chat-chip kp-kind', text: panel.kind === 'code' && panel.language ? `code · ${panel.language}` : panel.kind }),
      h('span', { class: 'chat-spacer' }),
      h('button', { type: 'button', class: 'chat-pill kp-copy', title: 'Copy the source text', onclick: () => { try { navigator.clipboard.writeText(panel.content); } catch { /* no clipboard */ } } }, 'Copy source'),
      h('button', { type: 'button', class: 'chat-pill kp-close', title: 'Close this panel (it stays in History)', 'aria-label': `Close ${panel.title}`, onclick: () => close(panel.id) }, '✕'));
    el.append(head, body(panel));
    const place = (r) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    place(rect);
    el.style.zIndex = String(++z);
    el.addEventListener('pointerdown', () => { el.style.zIndex = String(++z); });
    // Drag by the header; the corner resizes through CSS, and the new size is read when the pointer is released.
    head.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button')) return;
      const start = { x: ev.clientX, y: ev.clientY, left: el.offsetLeft, top: el.offsetTop };
      const move = (e) => place({ ...currentRect(el), x: start.left + e.clientX - start.x, y: start.top + e.clientY - start.y });
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); remember(panel.id, el); };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
    el.addEventListener('pointerup', () => remember(panel.id, el));
    host.append(el);
    wins.set(panel.id, { el });
  }

  const currentRect = (el) => clampKnowledgeRect({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }, viewport());
  function remember(id, el) {
    layout = withOpen(layout, id, currentRect(el));
    save();
  }

  function close(id) {
    wins.get(id)?.el.remove();
    wins.delete(id);
    layout = withClosed(layout, id);
    save();
  }

  /** A panel the chat just opened, or one a reload replays: it opens unless the developer closed it. */
  function offer(panel) {
    if (!panel?.id || seen.has(panel.id)) return;
    seen.add(panel.id);
    const d = openDecision(layout, panel.id, wins.size, viewport());
    if (!d.open) return;
    build(panel, d.rect);
    layout = withOpen(layout, panel.id, d.rect);
    save();
  }

  /** A saved panel from History: always opens, and brings itself to the front. */
  async function openById(id) {
    const existing = wins.get(id);
    if (existing) { existing.el.style.zIndex = String(++z); return; }
    const { panel } = await fetchPanel(id);
    seen.add(panel.id);
    const rect = openDecision({ ...layout, closed: [] }, panel.id, wins.size, viewport()).rect;
    build(panel, rect);
    layout = withOpen(layout, panel.id, rect);
    save();
  }

  /** After a reload: the panels that were open come back from the server, even when their chat is long gone. */
  async function restore() {
    for (const id of Object.keys(layout.open)) {
      if (wins.has(id) || seen.has(id)) continue;
      try {
        const { panel } = await fetchPanel(id);
        seen.add(panel.id);
        build(panel, clampKnowledgeRect(layout.open[id], viewport()));
      } catch {
        layout = withClosed(layout, id); // the file is gone: forget it
        save();
      }
    }
  }

  return { offer, openById, restore, close, count: () => wins.size, has: (id) => wins.has(id) };
}
