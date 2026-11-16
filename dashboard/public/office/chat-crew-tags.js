// Office name tags for a chat's subagents (DASH-3 Phase 5, mockup v3 case F).
//
// Beside a chat's Brommie, each helper of that chat gets a small name tag (its type) joined by the dock's
// bridge shape to a caption with its live line. A finished helper shows a tick for a few seconds, then its
// tag leaves. Clicking a tag opens the chat's panel with that helper's panel grown beside it.
//
// Smoothness (smoothness-over-detail): DOM overlays positioned with transforms once a frame, only while a tag
// shows. No new 3D geometry. Tags appear only when the Office can place the chat's Brommie (office-anchors.js).

import { locate } from './office-anchors.js';

export const TAG_LINGER_MS = 4000;

/**
 * Which tags to show now: working and waiting helpers, and finished ones for TAG_LINGER_MS after they were
 * first seen finished. A helper already finished when first seen (a page reload) shows no tick. `seen` maps
 * "chatId/helperId" to 'live' or the time it was first seen finished, and is updated.
 */
export function visibleTags(list, seen, now = Date.now()) {
  const out = [];
  const keep = new Set();
  for (const chat of list || []) {
    const helpers = [];
    for (const k of chat.helpers || []) {
      const key = `${chat.chatId}/${k.id}`;
      keep.add(key);
      if (k.state === 'working' || k.state === 'waiting') { seen.set(key, 'live'); helpers.push(k); continue; }
      const was = seen.get(key);
      if (was === 'live') seen.set(key, now);
      else if (was == null) seen.set(key, -Infinity);
      if (now - seen.get(key) < TAG_LINGER_MS) helpers.push({ ...k, lingering: true });
    }
    if (helpers.length) out.push({ ...chat, helpers });
  }
  for (const key of [...seen.keys()]) if (!keep.has(key)) seen.delete(key);
  return out;
}

const BRIDGE = '<svg viewBox="0 0 12 22" aria-hidden="true"><path fill="currentColor" d="M0,4 Q0,8 4,8 L8,8 Q12,8 12,4 L12,18 Q12,14 8,14 L4,14 Q0,14 0,18 Z"/></svg>';

export function createCrewTags({ h, host, open }) {
  const box = h('div', { class: 'chat-crew-tags', 'aria-label': 'Subagents in the Office' });
  const shown = new Map(); // chatId/helperId -> { el, key, sessionIds, row }
  const seen = new Map();
  let list = [];
  let raf = 0;
  let timer = 0;

  function tagFor(chat, k) {
    const el = h('button', { type: 'button', class: `chat-crew-tag ${k.state}` });
    el.innerHTML = `<span class="nm"></span>${BRIDGE}<span class="cap"></span>`;
    el.onclick = () => open(chat.chatId, k.id);
    return el;
  }

  function fill(el, k) {
    el.className = `chat-crew-tag ${k.state}`;
    el.querySelector('.nm').textContent = k.state === 'done' ? `✓ ${k.label}` : k.label;
    el.querySelector('.cap').textContent = k.now;
    el.title = `${k.label}${k.task ? `: ${k.task}` : ''}\n${k.now}\n${k.steps} step${k.steps === 1 ? '' : 's'}. Click to open its panel.`;
    el.setAttribute('aria-label', `${k.label} subagent, ${k.state === 'waiting' ? 'waiting for you' : k.state}: ${k.now}. Open its panel.`);
  }

  function render() {
    timer = 0;
    const tags = visibleTags(list, seen);
    const live = new Set();
    for (const chat of tags) {
      chat.helpers.forEach((k, row) => {
        const id = `${chat.chatId}/${k.id}`;
        live.add(id);
        let cur = shown.get(id);
        if (!cur) { cur = { el: tagFor(chat, k), key: '' }; box.append(cur.el); shown.set(id, cur); }
        cur.sessionIds = chat.sessionIds;
        cur.row = row;
        const key = `${k.state}|${k.label}|${k.now}|${k.steps}`;
        if (cur.key !== key) { cur.key = key; fill(cur.el, k); }
      });
    }
    for (const [id, cur] of shown) if (!live.has(id)) { cur.el.remove(); shown.delete(id); }
    if (shown.size && !raf) raf = requestAnimationFrame(place);
    // A finished tag leaves on its own, even when nothing else changes.
    if (tags.some((c) => c.helpers.some((k) => k.lingering)) && !timer) timer = setTimeout(render, 1000);
  }

  function place() {
    raf = 0;
    if (!shown.size) return;
    const frame = host.getBoundingClientRect();
    for (const cur of shown.values()) {
      let at = null;
      for (const sid of [...(cur.sessionIds || [])].reverse()) { at = locate(sid); if (at) break; }
      cur.el.classList.toggle('hidden', !at);
      if (!at) continue;
      // To the right of the Brommie's head, one row per helper.
      const x = Math.round(at.x - frame.left + 26);
      const y = Math.round(at.y - frame.top + 4 + cur.row * 26);
      cur.el.style.transform = `translate(${x}px, ${y}px)`;
    }
    raf = requestAnimationFrame(place);
  }

  /** `next`: [{ chatId, sessionIds, helpers: crewList() rows }]. */
  function update(next) {
    if (!box.isConnected) host.append(box);
    list = next;
    render();
  }

  return { el: box, update };
}
