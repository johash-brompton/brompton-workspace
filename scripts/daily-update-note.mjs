#!/usr/bin/env node
// Creates or merges the day's stand-up note for /daily-update without rewriting the
// developer's own lines.
//
// Every bullet the skill writes ends with an Obsidian block id (" ^t-bs-1461"). A hidden
// footer comment records each id with a hash of the text the skill last wrote:
//   %% daily-update: t-bs-1461=3f2a91c0 q-sec-1-bundle=9b1e44d2 %%
// On a re-run, for each incoming item:
//   - id not in the note and never written before  -> add it to its section
//   - id in the note, text unchanged since we wrote -> replace it with the new text
//   - id in the note, text edited by the developer  -> leave it alone
//   - id written before but deleted by the developer -> do not bring it back
// Items listed in "resolved" get "(resolved HH:MM)" appended, or their checkbox ticked.
// Lines without a known id are never touched.
//
// Before writing, bare ticket ids in item text become Obsidian links ([[BS-1461]]), and each
// run refreshes a hub note per mentioned ticket (see "ticket links and hub notes" below).
//
// Usage: node scripts/daily-update-note.mjs --note FILE --items FILE [--now HH:MM] [--dry-run]
//          [--tickets-dir DIR] [--workspace DIR] [--no-hubs]
// --tickets-dir defaults to <folder above the note's folder>/Tickets (DAILY_UPDATE_TICKETS_FOLDER
// renames it), so Stand-ups/ and Tickets/ sit side by side in the vault.
// items.json: { "date": "YYYY-MM-DD", "yesterdayLabel": "Thu 12 Nov",
//   "sections": { "yesterday": [{ "id": "y-bs-1461", "text": "..." }], "today": [], "blockers": [], "questions": [] },
//   "resolved": ["b-bs-1461-po"] }
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WORKSPACE, ticketPrefixes, ticketRegex } from './daily-update-gather.mjs';

export const SECTIONS = ['yesterday', 'today', 'blockers', 'questions'];
const HEADINGS = { yesterday: 'Yesterday', today: 'Today', blockers: 'Blockers', questions: 'Questions' };
const FOOTER_RE = /^%% daily-update:(.*)%%\s*$/;
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

export function hash(text) {
  return crypto.createHash('sha1').update(text.trim()).digest('hex').slice(0, 8);
}
function headingFor(key, label) {
  return key === 'yesterday' && label ? `## Yesterday (${label})` : `## ${HEADINGS[key]}`;
}
function sectionOf(line) {
  const m = /^##\s+(\w+)/.exec(line);
  if (!m) return null;
  const k = m[1].toLowerCase();
  return SECTIONS.includes(k) ? k : 'other';
}
export function bullet(key, item) {
  const box = key === 'questions' ? '- [ ] ' : '- ';
  return `${box}${item.text.trim()} ^${item.id}`;
}
/** The text the skill owns on a line: everything after the list marker and before " ^id". */
function ownedText(line, id) {
  return line.replace(/^\s*- (\[[ xX]\] )?/, '').replace(new RegExp(`\\s+\\^${id}\\s*$`), '').replace(/ \(resolved \d{2}:\d{2}\)$/, '');
}

export function validateItems(items) {
  const errors = [];
  const seen = new Set();
  for (const key of SECTIONS) {
    for (const it of items.sections?.[key] || []) {
      if (!it || !ID_RE.test(it.id || '')) errors.push(`${key}: bad id ${JSON.stringify(it?.id)} (lowercase letters, digits, dashes)`);
      else if (seen.has(it.id)) errors.push(`duplicate id ${it.id}`);
      else seen.add(it.id);
      if (!it?.text || /\n/.test(it.text)) errors.push(`${key}/${it?.id}: text must be one non-empty line`);
    }
  }
  return errors;
}

export function renderNew(items, now, stamp = `${items.date}T${now}`) {
  const lines = ['---', `date: ${items.date}`, 'tags: [standup]', `updated: ${stamp}`, '---', '',
    `# Stand-up ${items.date}`, ''];
  const footer = {};
  for (const key of SECTIONS) {
    lines.push(headingFor(key, items.yesterdayLabel));
    const list = items.sections?.[key] || [];
    if (!list.length) lines.push(key === 'blockers' ? '- None' : key === 'questions' ? '- None' : '- Nothing recorded');
    for (const it of list) { lines.push(bullet(key, it)); footer[it.id] = hash(it.text); }
    lines.push('');
  }
  lines.push(renderFooter(footer));
  return { text: `${lines.join('\n')}\n`, added: Object.keys(footer), updated: [], kept: [], skipped: [], resolved: [] };
}
function renderFooter(map) {
  return `%% daily-update: ${Object.entries(map).map(([k, v]) => `${k}=${v}`).join(' ')} %%`;
}
function parseFooter(lines) {
  const map = {};
  let idx = -1;
  lines.forEach((l, i) => {
    const m = FOOTER_RE.exec(l);
    if (m) { idx = i; for (const pair of m[1].trim().split(/\s+/).filter(Boolean)) { const [k, v] = pair.split('='); map[k] = v; } }
  });
  return { map, idx };
}

export function mergeNote(existing, items, now, stamp = `${items.date}T${now}`) {
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  let lines = existing.replace(/\r\n/g, '\n').replace(/\n+$/, '').split('\n');
  const { map: footer, idx: footerIdx } = parseFooter(lines);
  if (footerIdx >= 0) lines.splice(footerIdx, 1);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  const result = { added: [], updated: [], kept: [], skipped: [], resolved: [] };

  const findId = (id) => lines.findIndex((l) => new RegExp(`\\s\\^${id}\\s*$`).test(l));
  const sectionEnd = (key) => {
    const start = lines.findIndex((l) => sectionOf(l) === key);
    if (start < 0) return -1;
    let end = start + 1;
    while (end < lines.length && !/^#{1,2}\s/.test(lines[end])) end++;
    while (end > start + 1 && lines[end - 1].trim() === '') end--;
    return end;
  };
  const ensureSection = (key) => {
    if (sectionEnd(key) >= 0) return;
    // Insert before the next canonical section that exists, else at the end.
    const later = SECTIONS.slice(SECTIONS.indexOf(key) + 1);
    let at = lines.length;
    for (const k of later) { const i = lines.findIndex((l) => sectionOf(l) === k); if (i >= 0) { at = i; break; } }
    const block = [headingFor(key, items.yesterdayLabel), ''];
    if (at === lines.length) { if (lines.length && lines[lines.length - 1] !== '') lines.push(''); lines.push(...block); } else lines.splice(at, 0, ...block);
  };

  for (const key of SECTIONS) {
    for (const it of items.sections?.[key] || []) {
      const i = findId(it.id);
      if (i >= 0) {
        const current = ownedText(lines[i], it.id);
        if (footer[it.id] && hash(current) === footer[it.id]) {
          if (hash(it.text) !== footer[it.id]) {
            const tick = /^\s*- \[[xX]\] /.test(lines[i]);
            lines[i] = bullet(key, it).replace('- [ ] ', tick ? '- [x] ' : '- [ ] ');
            footer[it.id] = hash(it.text);
            result.updated.push(it.id);
          } else result.kept.push(it.id);
        } else result.kept.push(it.id); // edited by the developer, or added by hand with our id
        continue;
      }
      if (footer[it.id]) { result.skipped.push(it.id); continue; } // developer deleted it
      ensureSection(key);
      const end = sectionEnd(key);
      // Drop a placeholder line the skill wrote into an empty section.
      const start = lines.findIndex((l) => sectionOf(l) === key);
      for (let j = start + 1; j < end; j++) {
        if (/^- (None|Nothing recorded)$/.test(lines[j])) { lines.splice(j, 1); break; }
      }
      const e2 = sectionEnd(key);
      lines.splice(e2, 0, bullet(key, it));
      footer[it.id] = hash(it.text);
      result.added.push(it.id);
    }
  }

  for (const id of items.resolved || []) {
    const i = findId(id);
    if (i < 0) continue;
    if (/^\s*- \[ \] /.test(lines[i])) lines[i] = lines[i].replace('- [ ] ', '- [x] ');
    else if (!/\(resolved \d{2}:\d{2}\)\s+\^/.test(lines[i])) lines[i] = lines[i].replace(new RegExp(`\\s+\\^${id}\\s*$`), ` (resolved ${now}) ^${id}`);
    else continue;
    result.resolved.push(id);
  }

  // Keep the yesterday heading's label in step, and stamp the update time.
  const yi = lines.findIndex((l) => sectionOf(l) === 'yesterday');
  if (yi >= 0 && items.yesterdayLabel && /^## Yesterday( \(.*\))?\s*$/.test(lines[yi])) lines[yi] = headingFor('yesterday', items.yesterdayLabel);
  const ui = lines.findIndex((l) => /^updated: /.test(l));
  if (lines[0] === '---' && ui > 0) lines[ui] = `updated: ${stamp}`;

  // Normalise: one blank line before each ## heading.
  const out = [];
  for (const l of lines) {
    if (/^## /.test(l) && out.length && out[out.length - 1] !== '') out.push('');
    out.push(l);
  }
  out.push('', renderFooter(footer));
  return { text: `${out.join(eol)}${eol}`, ...result };
}

// ---------- ticket links and hub notes ----------
// Every ticket the stand-up note mentions gets a hub note at Tickets/<ID>.md beside the
// stand-up folder, so Obsidian backlinks list every stand-up that named it. The hub has
// three parts with different owners:
//   - frontmatter keys in HUB_KEYS: rebuilt from the manifest on every run; other keys stay
//   - the block between "%% ticket-hub start <hash> %%" and "%% ticket-hub end %%": rebuilt
//     only while it still hashes to what the script last wrote (the stand-up merge rule);
//     an edited block is kept, a deleted block stays deleted
//   - everything else, including "## My notes": written once at creation, never touched again
export const JIRA_BASE = 'https://brompton.atlassian.net/browse/';
// The workspace wiki is a second Obsidian vault, registered under its folder name ".wiki".
export const WIKI_VAULT = '.wiki';
export function wikiNoteUrl(id) {
  return `obsidian://open?vault=${encodeURIComponent(WIKI_VAULT)}&file=${encodeURIComponent(`tickets/${id}`)}`;
}
const HUB_KEYS = ['ticket', 'title', 'stage', 'jira', 'openPoQuestions', 'devops', 'updated'];
const HUB_START_RE = /^%% ticket-hub start ([0-9a-f]{8})\b.*%%\s*$/;
const HUB_END = '%% ticket-hub end %%';

/** Wraps bare ticket ids in [[ ]] so Obsidian links them; ids already inside a link or code stay as they are. */
export function linkTickets(text, re) {
  const id = new RegExp(re.source, 'g');
  return text.split(/(\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\)|`[^`]*`)/).map((part, i) => (i % 2 ? part : part.replace(id, '[[$&]]'))).join('');
}
export function linkItems(items, re) {
  const sections = {};
  for (const key of SECTIONS) sections[key] = (items.sections?.[key] || []).map((it) => ({ ...it, text: linkTickets(it.text, re) }));
  return { ...items, sections };
}
/** Ticket ids mentioned in the note body; the footer of block ids and code spans are skipped. */
export function ticketsIn(noteText, re) {
  const body = noteText.split(/\r?\n/).filter((l) => !FOOTER_RE.test(l)).join('\n').replace(/`[^`\n]*`/g, '');
  return [...new Set(body.match(new RegExp(re.source, 'g')) || [])].sort();
}

function yamlValue(v) {
  const s = String(v);
  return /^[\w./:@+-]+$/.test(s) ? s : JSON.stringify(s);
}
export function devopsState(m) {
  const d = m?.devops;
  if (!d || !d.owned) return 'none';
  if (d.approvedBy) return `approved by ${d.approvedBy}`;
  return d.owned === 'shared' ? 'shared paths, ask DevOps first' : 'owned paths, awaiting DevOps sign-off';
}

/** Facts for one hub, from the ticket's manifest when the workspace has a folder for it. */
export function hubFacts(id, workspace) {
  const dir = path.join(workspace, '.scratch', 'work', id);
  let m = null;
  try { m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8').replace(/^﻿/, '')); } catch { /* no folder yet */ }
  return { id, dir, manifest: m };
}

export function hubFrontmatter({ id, manifest: m }, stamp) {
  const fm = { ticket: id, title: m?.title || '', stage: m?.workflowStage || 'untracked' };
  if (/^BS-\d+$/.test(id)) fm.jira = `${JIRA_BASE}${id}`;
  fm.openPoQuestions = m?.openPoQuestionsCount ?? 0;
  fm.devops = devopsState(m);
  fm.updated = stamp;
  return fm;
}

export function hubBlock({ id, dir, manifest: m }) {
  const link = (label, p) => `[${label}](${pathToFileURL(p).href})`;
  const lines = ['## Status'];
  if (!m) {
    lines.push('- This ticket has no workspace folder yet, so there is nothing to summarise.');
  } else {
    lines.push(`- Stage: \`${m.workflowStage || 'unknown'}\``);
    const r = m.requirementsSummary;
    if (r && r.total != null) lines.push(`- Requirements: ${r.green ?? 0} GREEN and ${r.red ?? 0} RED of ${r.total}`);
    const open = m.openPoQuestionsCount ?? 0;
    lines.push(`- Open PO questions: ${open}${open && m.workingFallbackAvailable ? ', with a working fallback' : ''}`);
    lines.push(`- DevOps: ${devopsState(m)}`);
    if (m.shippedTo) lines.push(`- Shipped to: ${m.shippedTo}`);
    if (m.closed) lines.push(`- Closed in Jira on ${m.closed.on || 'an unknown date'}${m.closed.by ? ` by ${m.closed.by}` : ''}${m.closed.reason ? `: ${m.closed.reason}` : ''}`);
    if (m.lastUpdated) lines.push(`- Workspace last updated: ${m.lastUpdated}`);
  }
  if (/^BS-\d+$/.test(id)) lines.push(`- Jira: [${id}](${JIRA_BASE}${id})`);
  if (m) {
    const docs = [link('ticket folder', dir)];
    for (const [label, file] of [['brief', 'brief.md'], ['PO questions', 'po-questions.md'], ['tech analysis', 'jira-tech-analysis.md']]) {
      if (fs.existsSync(path.join(dir, file))) docs.push(link(label, path.join(dir, file)));
    }
    lines.push(`- Workspace: ${docs.join(', ')}`);
    // npm run wiki:concepts writes .wiki/tickets/<ID>.md for every ticket folder; this opens it in the wiki vault.
    lines.push(`- Wiki: [${id} in the wiki vault](${wikiNoteUrl(id)})`);
  }
  return lines;
}
function blockLines(block) {
  return [`%% ticket-hub start ${hash(block.join('\n'))}: rebuilt by /daily-update, write under My notes instead %%`, ...block, HUB_END];
}

export function renderHub(facts, stamp) {
  const fm = hubFrontmatter(facts, stamp);
  const title = fm.title ? `# ${facts.id}: ${fm.title}` : `# ${facts.id}`;
  return [
    '---', ...Object.entries(fm).map(([k, v]) => `${k}: ${yamlValue(v)}`), 'tags: [ticket]', '---', '',
    title, '', ...blockLines(hubBlock(facts)), '', '## My notes', '', '',
  ].join('\n');
}

/** Returns { text, status } where status is created | updated | unchanged | kept (block edited) | skipped (block deleted). */
export function mergeHub(existing, facts, stamp) {
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  const lines = existing.replace(/\r\n/g, '\n').split('\n');
  let status = 'unchanged';

  // Generated block: replace it only while it still matches what the script wrote.
  const s = lines.findIndex((l) => HUB_START_RE.test(l));
  const e = s >= 0 ? lines.indexOf(HUB_END, s + 1) : -1;
  if (s < 0 || e < 0) status = 'skipped';
  else {
    const current = lines.slice(s + 1, e);
    const stored = HUB_START_RE.exec(lines[s])[1];
    if (hash(current.join('\n')) !== stored) status = 'kept';
    else {
      const block = hubBlock(facts);
      if (block.join('\n') !== current.join('\n')) { lines.splice(s, e - s + 1, ...blockLines(block)); status = 'updated'; }
    }
  }

  // Frontmatter: rewrite the keys the script owns, keep every other key.
  const fm = hubFrontmatter(facts, stamp);
  if (lines[0] === '---') {
    let close = lines.indexOf('---', 1);
    if (close > 0) {
      let changed = false;
      for (const key of HUB_KEYS) {
        if (key === 'updated' || !(key in fm)) continue;
        const want = `${key}: ${yamlValue(fm[key])}`;
        const at = lines.findIndex((l, i) => i > 0 && i < close && l.startsWith(`${key}:`));
        if (at < 0) { lines.splice(close, 0, want); close++; changed = true; } else if (lines[at] !== want) { lines[at] = want; changed = true; }
      }
      if (changed && status === 'unchanged') status = 'updated';
      if (changed || status === 'updated') {
        const at = lines.findIndex((l, i) => i > 0 && i < close && l.startsWith('updated:'));
        if (at < 0) lines.splice(close, 0, `updated: ${stamp}`); else lines[at] = `updated: ${stamp}`;
      }
    }
  }
  const text = lines.join(eol);
  return { text, status, changed: text !== existing };
}

/** Creates or refreshes the hub note for every ticket the stand-up mentions. */
export function writeHubs(noteText, { ticketsDir, workspace, stamp, re, dry = false }) {
  const out = { created: [], updated: [], unchanged: [], kept: [], skipped: [] };
  for (const id of ticketsIn(noteText, re)) {
    const file = path.join(ticketsDir, `${id}.md`);
    const facts = hubFacts(id, workspace);
    let res;
    if (fs.existsSync(file)) res = mergeHub(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''), facts, stamp);
    else res = { text: renderHub(facts, stamp), status: 'created', changed: true };
    out[res.status].push(id);
    if (!dry && res.changed) {
      fs.mkdirSync(ticketsDir, { recursive: true });
      fs.writeFileSync(file, res.text, 'utf8');
    }
  }
  return out;
}

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--note') a.note = argv[++i];
    else if (argv[i] === '--items') a.items = argv[++i];
    else if (argv[i] === '--now') a.now = argv[++i];
    else if (argv[i] === '--dry-run') a.dry = true;
    else if (argv[i] === '--tickets-dir') a.ticketsDir = argv[++i];
    else if (argv[i] === '--workspace') a.workspace = argv[++i];
    else if (argv[i] === '--no-hubs') a.noHubs = true;
  }
  return a;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  const usage = 'Usage: node scripts/daily-update-note.mjs --note FILE --items FILE [--now HH:MM] [--dry-run] [--tickets-dir DIR] [--workspace DIR] [--no-hubs]';
  if (process.argv.includes('--help') || process.argv.includes('-h')) { console.log(usage); process.exit(0); }
  if (!a.note || !a.items) { console.error(usage); process.exit(2); }
  const workspace = a.workspace || WORKSPACE;
  const re = ticketRegex(ticketPrefixes(path.join(workspace, '.scratch', 'work')));
  const items = linkItems(JSON.parse(fs.readFileSync(a.items, 'utf8').replace(/^﻿/, '')), re);
  const errors = validateItems(items);
  if (!items.date || !/^\d{4}-\d{2}-\d{2}$/.test(items.date)) errors.push('items.date must be YYYY-MM-DD');
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const now = a.now || `${p(d.getHours())}:${p(d.getMinutes())}`;
  // The stamp is when the note was really written, so a backfilled note shows today's date here.
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${now}`;
  const exists = fs.existsSync(a.note);
  const res = exists ? mergeNote(fs.readFileSync(a.note, 'utf8').replace(/^﻿/, ''), items, now, stamp) : renderNew(items, now, stamp);
  if (a.dry) process.stdout.write(res.text);
  else { fs.mkdirSync(path.dirname(a.note), { recursive: true }); fs.writeFileSync(a.note, res.text, 'utf8'); }
  const ticketsDir = a.ticketsDir || path.join(path.dirname(path.dirname(path.resolve(a.note))), process.env.DAILY_UPDATE_TICKETS_FOLDER || 'Tickets');
  const hubs = a.noHubs ? null : writeHubs(res.text, { ticketsDir, workspace, stamp, re, dry: a.dry });
  const { text, ...summary } = res;
  console.error(JSON.stringify({ note: a.note, created: !exists, ...summary, ...(hubs ? { ticketsDir, hubs } : {}) }));
}
