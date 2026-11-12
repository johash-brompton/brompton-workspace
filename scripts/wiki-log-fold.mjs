#!/usr/bin/env node
// Folds old .wiki/LOG.md entries into monthly archives so the live log stays short.
//
// An entry is a `## [YYYY-MM-DD] <operation> | <summary>` heading plus everything up to the next
// such heading (its trailing `---` separator included). Every entry dated before the cutoff moves,
// byte for byte, into .wiki/log/YYYY-MM.md. LOG.md keeps one summary line per archived month in an
// `## Archived months` block just above the first live entry. That block has no `[date]` heading,
// so the dashboard log parser and scripts/daily-update-gather.mjs never read it as an entry.
//
// Dry run by default. Running it twice changes nothing: an entry already in its archive is not
// added again, and the summary block is rebuilt from the archive files each time.
//
// Usage:
//   node scripts/wiki-log-fold.mjs                      dry run, cutoff = first day of last month
//   node scripts/wiki-log-fold.mjs --before 2026-11-01  dry run with an explicit cutoff
//   node scripts/wiki-log-fold.mjs --apply              write the archives and LOG.md

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(__dirname, '..');
const HEADING = /^## \[(\d{4}-\d{2}-\d{2})\] ([\w-]+) \| (.*)$/gm;
const BLOCK_TITLE = '## Archived months';
const TICKET = /\b(?:BS|SEC)-[A-Z0-9]+(?:-[0-9]+)*\b/g;

/** First day of the month before `today`, as YYYY-MM-DD. */
export function defaultCutoff(today = new Date()) {
  const d = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

/**
 * Splits a log into { head, entries }. head is everything before the first entry heading;
 * each entry is { date, op, title, text } where text is the exact slice of the file.
 */
export function splitLog(text) {
  const matches = [...text.matchAll(HEADING)];
  if (!matches.length) return { head: text, entries: [] };
  const head = text.slice(0, matches[0].index);
  const entries = matches.map((m, i) => ({
    date: m[1],
    op: m[2],
    title: m[3],
    text: text.slice(m.index, i + 1 < matches.length ? matches[i + 1].index : text.length),
  }));
  return { head, entries };
}

/** Removes an existing `## Archived months` block from the head of LOG.md. */
export function stripBlock(head) {
  const i = head.indexOf(`\n${BLOCK_TITLE}\n`);
  return i < 0 ? head : head.slice(0, i + 1);
}

// An entry compares equal with or without its closing `---` separator.
const bare = (t) => t.replace(/\s+$/, '').replace(/\n---$/, '').replace(/\s+$/, '');
const sameEntry = (a, b) => bare(a) === bare(b);
// The separator that closes an entry in the live log; an archive's last entry may lack one.
const withSeparator = (t) => (/\n---\s*$/.test(t) ? t.replace(/\s*$/, '\n\n') : `${t.replace(/\s*$/, '')}\n\n---\n\n`);

export function archiveHeader(month) {
  return `# Wiki log archive: ${month}\n\n> Entries folded out of [LOG.md](../LOG.md) by \`scripts/wiki-log-fold.mjs\`. Each entry is unchanged from the live log.\n\n---\n\n`;
}

/** One summary line for an archived month. */
export function summaryLine(month, entries) {
  const dates = entries.map((e) => e.date).sort();
  const ops = {};
  for (const e of entries) ops[e.op] = (ops[e.op] || 0) + 1;
  const opText = Object.entries(ops)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([op, n]) => `${n} ${op}`)
    .join(', ');
  const tickets = [...new Set(entries.flatMap((e) => e.title.match(TICKET) || []))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const shown = tickets.slice(0, 15).join(', ');
  const more = tickets.length > 15 ? ` and ${tickets.length - 15} more` : '';
  const n = entries.length;
  return `- [${month}](log/${month}.md): ${n} ${n === 1 ? 'entry' : 'entries'}, ${dates[0]} to ${dates[dates.length - 1]} (${opText}).${tickets.length ? ` Tickets: ${shown}${more}.` : ''}`;
}

export function summaryBlock(archives) {
  const months = Object.keys(archives).sort();
  if (!months.length) return '';
  return [
    BLOCK_TITLE,
    '',
    'Older entries live in monthly archives under `.wiki/log/`, written by `node scripts/wiki-log-fold.mjs --apply`. Open the archive before relying on an old entry.',
    '',
    ...months.map((m) => summaryLine(m, archives[m])),
    '',
    '---',
    '',
    '',
  ].join('\n');
}

/**
 * Plans a fold without touching disk. logText is LOG.md, archiveTexts maps YYYY-MM to the
 * current archive text (missing months are new). Returns the new texts and what moved.
 */
export function planFold(logText, archiveTexts, cutoff) {
  const { head, entries } = splitLog(logText);
  const keep = [];
  const moved = {};
  for (const e of entries) {
    if (e.date < cutoff) (moved[e.date.slice(0, 7)] ||= []).push(e);
    else keep.push(e);
  }

  const archives = {};
  const newArchiveTexts = {};
  const months = new Set([...Object.keys(archiveTexts), ...Object.keys(moved)]);
  for (const month of [...months].sort()) {
    let text = archiveTexts[month] ?? archiveHeader(month);
    const existing = splitLog(text).entries;
    for (const e of moved[month] || []) {
      if (existing.some((x) => sameEntry(x.text, e.text))) continue;
      if (existing.length) {
        const parts = splitLog(text);
        const last = parts.entries[parts.entries.length - 1];
        text = text.slice(0, text.length - last.text.length) + withSeparator(last.text);
      }
      text += e.text;
      existing.push(e);
    }
    if (text !== (archiveTexts[month] ?? null)) newArchiveTexts[month] = text;
    archives[month] = splitLog(text).entries;
  }

  const newLog = stripBlock(head) + summaryBlock(archives) + keep.map((e) => e.text).join('');
  const movedCount = Object.values(moved).reduce((n, list) => n + list.length, 0);
  return { newLog, newArchiveTexts, moved, movedCount, kept: keep.length, changed: newLog !== logText || Object.keys(newArchiveTexts).length > 0 };
}

export function fold({ wikiDir = path.join(WORKSPACE, '.wiki'), cutoff = defaultCutoff(), apply = false } = {}) {
  const logPath = path.join(wikiDir, 'LOG.md');
  const logDir = path.join(wikiDir, 'log');
  const logText = fs.readFileSync(logPath, 'utf8');
  const archiveTexts = {};
  if (fs.existsSync(logDir)) {
    for (const name of fs.readdirSync(logDir)) {
      const m = /^(\d{4}-\d{2})\.md$/.exec(name);
      if (m) archiveTexts[m[1]] = fs.readFileSync(path.join(logDir, name), 'utf8');
    }
  }
  const plan = planFold(logText, archiveTexts, cutoff);
  if (apply && plan.changed) {
    fs.mkdirSync(logDir, { recursive: true });
    for (const [month, text] of Object.entries(plan.newArchiveTexts)) fs.writeFileSync(path.join(logDir, `${month}.md`), text);
    if (plan.newLog !== logText) fs.writeFileSync(logPath, plan.newLog);
  }
  return { ...plan, cutoff, applied: apply && plan.changed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--before');
  const cutoff = at >= 0 ? args[at + 1] : defaultCutoff();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoff || '')) {
    console.error('--before needs a YYYY-MM-DD date.');
    process.exit(2);
  }
  const r = fold({ cutoff, apply: args.includes('--apply') });
  const months = Object.entries(r.moved).map(([m, list]) => `${m} (${list.length})`).join(', ');
  console.log(`Cutoff ${r.cutoff}: ${r.movedCount} entr${r.movedCount === 1 ? 'y' : 'ies'} older than the cutoff${months ? ` in ${months}` : ''}, ${r.kept} stay in LOG.md.`);
  if (!r.changed) console.log('Nothing to fold.');
  else if (r.applied) console.log(`Wrote ${Object.keys(r.newArchiveTexts).map((m) => `.wiki/log/${m}.md`).join(', ') || 'no archive'} and .wiki/LOG.md.`);
  else console.log('Dry run: nothing written. Re-run with --apply to fold.');
}
