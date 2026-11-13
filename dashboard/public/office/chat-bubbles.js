// Brommie approval bubbles (DASH-2 Phase 4, plan decision E3).
//
// One bubble per chat with a parked request, pinned above that chat's Brommie (office-anchors.js), or
// above its tray chip when the Office has no Brommie for it yet. Every request can be answered here,
// and the bubble always shows the exact action: the whole command, the full path, a guard's reason
// word for word. Allow once and Deny only; "Allow for this chat" stays in the panel. A single
// single-choice question is answered here too; anything larger offers Open chat.
//
// Safety: every model- or tool-supplied string reaches the page through textContent. Frame budget:
// the bubbles sit in the chat layer and never touch the canvas; one requestAnimationFrame loop runs
// only while a bubble is shown, and it only moves elements.

import { requestRisk, bubbleQuestion, bubbleRequest, approvalKey, separateBubbles } from './chat-model.js';
import { locate } from './office-anchors.js';

const GAP = 14;

/**
 * `h` builds elements (chat-panels.js), `answer(chatId, requestId, body)` posts a decision,
 * `open(chatId, requestId)` brings the panel forward on that request, `chipFor(chatId)` returns the
 * tray chip element for the fallback anchor, and `root()` the workspace root.
 */
export function createBubbles({ h, host, answer, open, chipFor, root }) {
  const box = h('div', { class: 'chat-bubbles' });
  const shown = new Map(); // chatId -> { el, key, sessionId }
  let raf = 0;

  function bubbleFor(chatId, title, { request: p, waiting }) {
    const el = h('div', { class: 'chat-bubble', role: 'alertdialog', tabindex: '-1', 'data-request': p.requestId });
    const who = h('div', { class: 'chat-bubble-who' },
      h('b', { text: 'Brommie' }), h('span', { text: ` · ${title || 'Chat'}` }),
      waiting > 1 ? h('span', { class: 'chat-bubble-more', text: ` · 1 of ${waiting}` }) : null);
    el.append(who);
    const send = (body) => answer(chatId, p.requestId, body);
    const openBtn = h('button', { type: 'button', class: 'chat-btn', onclick: () => open(chatId, p.requestId) }, 'Open chat ', h('span', { class: 'chat-kbd', text: 'O' }));
    let keys;

    if (p.type === 'question') {
      const q = bubbleQuestion(p.input);
      if (q) {
        el.setAttribute('aria-label', `Question: ${q.question}`);
        const row = h('div', { class: 'chat-bubble-row wrap' });
        q.options.forEach((label, n) => row.append(h('button', {
          type: 'button', class: `chat-btn${n ? '' : ' primary'}`, onclick: () => send({ decision: 'allow', answers: { [q.question]: label } }),
        }, `${label} `, h('span', { class: 'chat-kbd', text: String(n + 1) }))));
        row.append(h('span', { class: 'chat-spacer' }), openBtn);
        el.append(h('div', { class: 'chat-bubble-act', text: q.question }), row);
        keys = (k) => {
          const n = Number(k) - 1;
          if (q.options[n]) { send({ decision: 'allow', answers: { [q.question]: q.options[n] } }); return true; }
          if (k.toLowerCase() === 'o') { open(chatId, p.requestId); return true; }
          return false;
        };
      } else {
        const qs = Array.isArray(p.input?.questions) ? p.input.questions : [];
        el.setAttribute('aria-label', 'Questions for you');
        el.append(
          h('div', { class: 'chat-bubble-act', text: qs.length > 1 ? `Has ${qs.length} questions for you` : 'Has a question for you' }),
          qs[0]?.question ? h('div', { class: 'chat-bubble-why', text: qs[0].question }) : null,
          h('div', { class: 'chat-bubble-row' }, h('span', { class: 'chat-spacer' }), openBtn));
        keys = (k) => (k.toLowerCase() === 'o' ? (open(chatId, p.requestId), true) : false);
      }
    } else {
      const r = p.risk || requestRisk(p.toolName, p.input, { root: root(), blockedPath: p.blockedPath, decisionReason: p.decisionReason });
      el.classList.add(`tier-${r.tier}`);
      el.setAttribute('aria-label', `Approval request: ${r.act}: ${r.target}`);
      const act = h('div', { class: 'chat-bubble-act' });
      if (r.tag) act.append(h('span', { class: `chat-tag ${r.tier}`, text: r.tag }), ' ');
      act.append(r.act);
      el.append(act);
      if (r.target) el.append(h('div', { class: 'chat-bubble-target', text: r.target }));
      if (r.delta) el.append(h('div', { class: 'chat-bubble-delta', text: r.delta.text }));
      if (r.why) el.append(h('div', { class: 'chat-bubble-why', text: r.why }));
      el.append(h('div', { class: 'chat-bubble-row' },
        h('button', { type: 'button', class: 'chat-btn primary', onclick: () => send({ decision: 'allow' }) }, 'Allow once ', h('span', { class: 'chat-kbd', text: 'Y' })),
        h('button', { type: 'button', class: 'chat-btn chat-deny', onclick: () => send({ decision: 'deny' }) }, 'Deny ', h('span', { class: 'chat-kbd', text: 'N' })),
        h('span', { class: 'chat-spacer' }), openBtn));
      keys = (k) => {
        const d = approvalKey(k, 'bubble');
        if (d === 'open') open(chatId, p.requestId);
        else if (d) send({ decision: d });
        return Boolean(d);
      };
    }
    el.addEventListener('keydown', (ev) => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest('input, textarea')) return;
      if (ev.key === 'Escape') { el.blur(); ev.preventDefault(); return; }
      if (ev.key.length === 1 && keys(ev.key)) ev.preventDefault();
    });
    return el;
  }

  /** `list`: [{ chatId, title, sessionId, pending }]. Rebuilds a bubble only when its request changes. */
  function update(list) {
    if (!box.isConnected) host.append(box);
    const seen = new Set();
    for (const item of list) {
      const pick = bubbleRequest(item.pending);
      if (!pick) continue;
      seen.add(item.chatId);
      const key = `${pick.request.requestId}:${pick.waiting}:${item.title}`;
      const cur = shown.get(item.chatId);
      if (cur && cur.key === key) { cur.sessionId = item.sessionId; continue; }
      const hadFocus = cur?.el.contains(document.activeElement);
      const el = bubbleFor(item.chatId, item.title, pick);
      if (cur) cur.el.replaceWith(el); else box.append(el);
      shown.set(item.chatId, { el, key, sessionId: item.sessionId });
      if (hadFocus) el.focus();
    }
    for (const [chatId, cur] of shown) if (!seen.has(chatId)) { cur.el.remove(); shown.delete(chatId); }
    if (shown.size && !raf) raf = requestAnimationFrame(place);
  }

  function place() {
    raf = 0;
    if (!shown.size) return;
    const frame = host.getBoundingClientRect();
    const spots = [];
    for (const [chatId, cur] of shown) {
      let at = locate(cur.sessionId);
      if (!at) {
        const chip = chipFor(chatId);
        const r = chip?.getBoundingClientRect();
        at = r && r.width ? { x: r.left + r.width / 2, y: r.top } : { x: frame.right - 200, y: frame.bottom - 60 };
      }
      const w = cur.el.offsetWidth, hgt = cur.el.offsetHeight;
      const x = Math.min(Math.max(8, at.x - frame.left - w / 2), Math.max(8, frame.width - w - 8));
      let y = at.y - frame.top - hgt - GAP;
      const below = y < 8;
      if (below) y = Math.min(at.y - frame.top + GAP * 2, frame.height - hgt - 8);
      spots.push({ cur, at, below, x, y, w, h: hgt });
    }
    // Brommies standing close together would stack their bubbles on top of each other: move them apart.
    const apart = separateBubbles(spots.map(({ x, y, w, h }) => ({ x, y, w, h })));
    spots.forEach(({ cur, at, below, x, y, w }, i) => {
      const ny = apart[i].y;
      cur.el.classList.toggle('below', below);
      cur.el.classList.toggle('stacked', ny !== y);
      cur.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(ny)}px)`;
      // The arrow points at the Brommie even when the bubble is pushed in from an edge.
      cur.el.style.setProperty('--arrow-x', `${Math.round(Math.min(Math.max(16, at.x - frame.left - x), w - 16))}px`);
    });
    raf = requestAnimationFrame(place);
  }

  /** Bubble elements in the order the bubbles were raised, for Alt+A. */
  const elements = () => [...shown.entries()].map(([chatId, cur]) => ({ chatId, el: cur.el }));

  return { el: box, update, elements };
}
