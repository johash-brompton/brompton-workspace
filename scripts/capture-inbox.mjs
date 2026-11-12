#!/usr/bin/env node
// Copies new files from the Obsidian vault's Inbox/ folder into .wiki/raw/ for /capture.
//
// Each new file becomes .wiki/raw/YYYY-MM-DD-<slug>-<sha8>.<ext>, a byte-for-byte copy
// created with an exclusive flag, so an existing raw file is never overwritten. Provenance
// (original name, inbox path, captured date, sha256, size, source modified time) goes into
// the append-only ledger .wiki/raw/_captured.json. The copy keeps the source bytes, so
// anyone can re-hash a raw file and compare it with the ledger.
//
// A file is skipped when its sha256 is already in the ledger or already matches a file in
// .wiki/raw/, when its type is not on the allowlist, when it is larger than --max-mb, or when
// a text file holds something that looks like a secret (raw files are committed and can
// never be edited, so a leaked token could not be taken back out).
//
// The script reads the inbox and never deletes, moves, or edits anything there.
// --dry-run prints the same plan and writes nothing.
//
// Usage: node scripts/capture-inbox.mjs [--vault DIR] [--inbox Inbox] [--date YYYY-MM-DD]
//          [--raw DIR] [--max-mb 25] [--dry-run] [--out FILE]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { findVault, WORKSPACE, ymd } from './daily-update-gather.mjs';

export const LEDGER = '_captured.json';
export const ALLOWED_EXT = new Set([
  'md', 'markdown', 'txt', 'pdf', 'docx', 'pptx', 'xlsx', 'csv', 'json', 'html', 'htm',
  'eml', 'vtt', 'srt', 'png', 'jpg', 'jpeg', 'gif', 'webp',
]);
const TEXT_EXT = new Set(['md', 'markdown', 'txt', 'csv', 'json', 'html', 'htm', 'eml', 'vtt', 'srt']);
const SECRET_PATTERNS = [
  ['AWS access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Slack token', /\bxox[abprs]-[0-9A-Za-z-]{10,}/],
  ['GitHub token', /\b(ghp|gho|ghs|ghu|github_pat)_[0-9A-Za-z_]{20,}/],
  ['Atlassian API token', /\bATATT[0-9A-Za-z_\-=]{20,}/],
  ['bearer token', /\bBearer\s+[A-Za-z0-9\-._~+/]{30,}=*/],
];

export function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/** A short, filesystem-safe slug from the original file name (without extension). */
export function slugOf(name) {
  const base = path.basename(name, path.extname(name));
  const slug = base
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 50).replace(/-+$/g, '');
  return slug || 'note';
}

export function extOf(name) {
  return path.extname(name).slice(1).toLowerCase();
}

export function rawNameFor(original, date, hash) {
  const ext = extOf(original);
  return `${date}-${slugOf(original)}-${hash.slice(0, 8)}${ext ? `.${ext}` : ''}`;
}

/** The first secret-looking pattern in a text buffer, or null. */
export function secretIn(buf) {
  const text = buf.toString('utf8');
  for (const [label, re] of SECRET_PATTERNS) if (re.test(text)) return label;
  return null;
}

/** Every file under dir, skipping dot entries (.obsidian, .DS_Store, .trash). Paths are relative with forward slashes. */
export function listInbox(dir, rel = '') {
  let entries = [];
  try { entries = fs.readdirSync(path.join(dir, rel), { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name.startsWith('.')) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...listInbox(dir, r));
    else if (e.isFile()) out.push(r);
  }
  return out;
}

export function readLedger(rawDir) {
  const p = path.join(rawDir, LEDGER);
  if (!fs.existsSync(p)) return { schema: 1, entries: [] };
  const text = fs.readFileSync(p, 'utf8').replace(/^﻿/, '');
  const data = JSON.parse(text);
  if (!Array.isArray(data.entries)) throw new Error(`${p} has no entries array`);
  return data;
}

/** sha256 of every file already in .wiki/raw (except the ledger), so a lost ledger row still prevents a duplicate. */
export function hashesInRaw(rawDir) {
  const out = new Map();
  let names = [];
  try { names = fs.readdirSync(rawDir); } catch { return out; }
  for (const n of names) {
    if (n === LEDGER) continue;
    const p = path.join(rawDir, n);
    try { if (fs.statSync(p).isFile()) out.set(sha256(fs.readFileSync(p)), n); } catch { /* unreadable */ }
  }
  return out;
}

/**
 * Plans and (unless dryRun) performs the capture. Returns
 * { vault, inbox, rawDir, dryRun, captured: [...], skipped: [...], gaps: [...] }.
 */
export function capture(opts = {}) {
  const gaps = [];
  const date = opts.date || ymd(new Date());
  const rawDir = path.resolve(opts.raw || path.join(opts.workspace || WORKSPACE, '.wiki', 'raw'));
  const vault = opts.vault || findVault(opts.home);
  const inboxName = opts.inbox || 'Inbox';
  const maxBytes = Math.round((opts.maxMb ?? 25) * 1024 * 1024);
  const result = { date, vault, inbox: vault ? path.join(vault, inboxName) : null, rawDir, ledger: path.join(rawDir, LEDGER), dryRun: Boolean(opts.dryRun), captured: [], skipped: [], gaps };
  if (!vault) { gaps.push('No Obsidian vault found. Set DAILY_UPDATE_VAULT or pass --vault.'); return result; }
  if (!fs.existsSync(result.inbox)) { gaps.push(`No ${inboxName}/ folder in the vault. Create it and drop files there.`); return result; }

  const ledger = readLedger(rawDir);
  const known = new Map(ledger.entries.map((e) => [e.sha256, e.file]));
  for (const [h, n] of hashesInRaw(rawDir)) if (!known.has(h)) known.set(h, n);

  const fresh = [];
  for (const rel of listInbox(result.inbox)) {
    const src = path.join(result.inbox, rel);
    const ext = extOf(rel);
    const stat = fs.statSync(src);
    if (!ALLOWED_EXT.has(ext)) { result.skipped.push({ inboxPath: rel, reason: `unsupported type .${ext || '(none)'}` }); continue; }
    if (stat.size > maxBytes) { result.skipped.push({ inboxPath: rel, reason: `larger than ${opts.maxMb ?? 25} MB` }); continue; }
    if (stat.size === 0) { result.skipped.push({ inboxPath: rel, reason: 'empty file' }); continue; }
    const buf = fs.readFileSync(src);
    const hash = sha256(buf);
    if (known.has(hash)) { result.skipped.push({ inboxPath: rel, reason: 'already captured', rawFile: known.get(hash) }); continue; }
    const secret = TEXT_EXT.has(ext) ? secretIn(buf) : null;
    if (secret) { result.skipped.push({ inboxPath: rel, reason: `looks like it holds a ${secret}; redact it in the vault and drop it again` }); continue; }
    const file = rawNameFor(path.basename(rel), date, hash);
    if (fs.existsSync(path.join(rawDir, file))) { result.skipped.push({ inboxPath: rel, reason: `name ${file} is taken by a different file; not overwritten` }); continue; }
    const entry = { file, original: path.basename(rel), inboxPath: `${inboxName}/${rel}`, captured: date, capturedAt: new Date().toISOString(), sha256: hash, bytes: stat.size, sourceModified: stat.mtime.toISOString() };
    known.set(hash, file);
    fresh.push({ entry, buf });
    result.captured.push({ ...entry, rawPath: path.join(rawDir, file) });
  }

  if (!opts.dryRun && fresh.length) {
    fs.mkdirSync(rawDir, { recursive: true });
    const written = [];
    try {
      for (const { entry, buf } of fresh) {
        fs.writeFileSync(path.join(rawDir, entry.file), buf, { flag: 'wx' });
        written.push(entry);
      }
    } finally {
      // Record whatever was copied, even if a later copy failed, so no raw file lacks provenance.
      if (written.length) {
        const next = { schema: 1, about: 'Provenance for files /capture copied from the Obsidian Inbox. Append-only: written by scripts/capture-inbox.mjs, never edited by hand.', entries: [...ledger.entries, ...written] };
        fs.writeFileSync(result.ledger, `${JSON.stringify(next, null, 2)}\n`);
      }
    }
  }
  return result;
}

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--vault') a.vault = argv[++i];
    else if (k === '--inbox') a.inbox = argv[++i];
    else if (k === '--date') a.date = argv[++i];
    else if (k === '--raw') a.raw = argv[++i];
    else if (k === '--max-mb') a.maxMb = Number(argv[++i]);
    else if (k === '--out') a.out = argv[++i];
    else if (k === '--dry-run') a.dryRun = true;
  }
  return a;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('Usage: node scripts/capture-inbox.mjs [--vault DIR] [--inbox Inbox] [--date YYYY-MM-DD] [--max-mb 25] [--dry-run] [--out FILE]\nCopies new vault Inbox files into .wiki/raw/ (create-only) and records them in .wiki/raw/_captured.json. Never changes the inbox.');
    process.exit(0);
  }
  const a = parseArgs(process.argv.slice(2));
  if (a.date && !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) { console.error('--date must be YYYY-MM-DD'); process.exit(2); }
  const result = capture(a);
  const json = JSON.stringify(result, null, 2);
  if (a.out) {
    fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true });
    fs.writeFileSync(a.out, json);
  } else console.log(json);
  console.error(`${result.dryRun ? '[dry run] would capture' : 'captured'} ${result.captured.length}, skipped ${result.skipped.length}${result.gaps.length ? `, gaps: ${result.gaps.join(' ')}` : ''}`);
}
