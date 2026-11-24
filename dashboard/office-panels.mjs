// Knowledge panels (DASH-5 Phase 4, D8): what the in-process `show_panel` tool saves and the Office shows.
//
// A panel is text only: Markdown, a Mermaid diagram or code. Nothing here runs HTML or script. Each one is a JSON
// file under `.scratch/office-panels/` (git-ignored), so History can reopen it after a reload or a restart.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const PANEL_KINDS = Object.freeze(['markdown', 'mermaid', 'code']);
export const PANEL_LIMIT = 200_000; // characters of content
export const TITLE_LIMIT = 120;
const ID = /^p-\d{13}-[a-f0-9]{6}$/;
const LANGUAGE = /^[A-Za-z0-9+#._-]{1,30}$/;

export const SHOW_PANEL_TOOL = 'mcp__office__show_panel';
export const SHOW_PANEL_HELP = `Opens a floating panel beside the chat to show the developer something as text: kind "markdown" (an explanation), "mermaid" (a diagram written in Mermaid syntax) or "code" (a snippet; give its language). Use it when a diagram or a longer explanation reads better in its own panel than in the chat. The content is shown as plain text, never as HTML or script. Up to ${PANEL_LIMIT / 1000} KB.`;

/** Checks the tool's input. Returns { panel } or { error } (the error is for the model, so it can fix the call). */
export function checkPanel(input) {
  const i = input && typeof input === 'object' ? input : {};
  const title = typeof i.title === 'string' ? i.title.trim() : '';
  if (!title) return { error: 'A panel needs a title.' };
  if (title.length > TITLE_LIMIT) return { error: `The title is over ${TITLE_LIMIT} characters.` };
  if (!PANEL_KINDS.includes(i.kind)) return { error: `The kind must be one of ${PANEL_KINDS.join(', ')}.` };
  if (typeof i.content !== 'string' || !i.content.trim()) return { error: 'A panel needs content.' };
  if (i.content.length > PANEL_LIMIT) return { error: `The content is over ${PANEL_LIMIT} characters.` };
  const language = i.kind === 'code' && typeof i.language === 'string' && LANGUAGE.test(i.language) ? i.language : '';
  return { panel: { title, kind: i.kind, content: i.content, language } };
}

export const isPanelId = (id) => ID.test(String(id || ''));

/** The folder store. `dir` is created on the first save; a read of a missing or damaged file gives null. */
export function createPanelStore({ dir, now = () => Date.now(), rand = () => crypto.randomBytes(3).toString('hex') } = {}) {
  const fileOf = (id) => path.join(dir, `${id}.json`);
  return {
    save({ chatId = null, sessionId = null, panel }) {
      const id = `p-${String(now()).padStart(13, '0').slice(-13)}-${rand()}`;
      const rec = { id, chatId, sessionId, createdAt: new Date(now()).toISOString(), ...panel };
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fileOf(id), `${JSON.stringify(rec)}\n`, { flag: 'wx' });
      return rec;
    },
    get(id) {
      if (!isPanelId(id)) return null;
      try {
        const rec = JSON.parse(fs.readFileSync(fileOf(id), 'utf8'));
        const checked = checkPanel(rec);
        return checked.panel && rec.id === id ? { id, chatId: rec.chatId || null, sessionId: rec.sessionId || null, createdAt: rec.createdAt || null, ...checked.panel } : null;
      } catch {
        return null;
      }
    },
    /** Newest first, without content. */
    list({ limit = 50 } = {}) {
      let names = [];
      try { names = fs.readdirSync(dir).filter((n) => ID.test(n.replace(/\.json$/, '')) && n.endsWith('.json')); } catch { return []; }
      return names.sort().reverse().slice(0, limit).map((n) => {
        const rec = this.get(n.slice(0, -5));
        return rec ? { id: rec.id, title: rec.title, kind: rec.kind, sessionId: rec.sessionId, chatId: rec.chatId, createdAt: rec.createdAt } : null;
      }).filter(Boolean);
    },
  };
}
