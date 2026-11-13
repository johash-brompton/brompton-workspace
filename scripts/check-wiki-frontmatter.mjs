#!/usr/bin/env node
// Checks the YAML properties at the top of every Layer 2 wiki page, and lists the
// claims a page marks as unverified or contradicted.
//
// Scope: every .wiki/**/*.md except raw/ (Layer 1), INDEX.md, LOG.md, the log/ archives,
// and the Obsidian settings folder .obsidian/.
//
// Required properties on hand-written pages (block lists, as Obsidian writes them, or flow lists [a, b]):
//   category:        architecture | invariant | domain | decision (must match the folder)
//   repos:           non-empty list of brompton-vsf | brompton-cornerstone | brompton-integrations | workspace | external
//   verifiedCommit:  list of "<repo>@<sha>", one per product repo in repos (empty when repos has none)
//   verifiedOn:      YYYY-MM-DD, the last day the page was checked against the live code
//   status:          current | drifted | provisional
//   tickets:         list of ticket wikilinks, "[[BS-3800]]" (may be empty)
// Optional: aliases (list of strings), systems and decisions (lists of wikilinks, written by
// scripts/wiki-concepts.mjs). Other keys print a warning, so Obsidian's own keys still pass.
//
// Generated notes (scripts/wiki-concepts.mjs) live in systems/ (category: system) and tickets/
// (category: ticket) and have their own required keys (REQUIRED_BY_CATEGORY). They need no
// INDEX.md row each; INDEX.md names each folder once, as `systems/` and `tickets/`.
//
// Links: every [[wikilink]] in a property or a body must resolve to a note in the vault, two notes
// may not share a file name (a [[name]] link would be ambiguous), and a Markdown link may not point
// at a folder, a file outside the vault, or a file Obsidian does not open as a note (systems.json),
// because Obsidian draws each of those as an empty phantom note and creates it on click.
//
// Claim states: a callout line `> [!unverified] <reason> (YYYY-MM-DD)` or
// `> [!contradicted] <reason> (YYYY-MM-DD)` marks one claim. The date is required.
//
// Also fails on a page with no INDEX.md row and on a relative Markdown link whose target is missing
// (raw/ and the log/ archives are not link-checked: neither may be rewritten).
//
// Usage:
//   node scripts/check-wiki-frontmatter.mjs            errors fail (exit 1), claims and warnings print
//   node scripts/check-wiki-frontmatter.mjs --claims   print only the marked claims
//   node scripts/check-wiki-frontmatter.mjs --json     machine-readable result

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(__dirname, '..');

export const CATEGORY_BY_FOLDER = {
  architecture: 'architecture',
  invariants: 'invariant',
  domain: 'domain',
  decisions: 'decision',
  systems: 'system',
  tickets: 'ticket',
};
export const GENERATED_FOLDERS = ['systems', 'tickets'];
export const PRODUCT_REPOS = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'];
export const REPOS = [...PRODUCT_REPOS, 'workspace', 'external'];
export const STATUSES = ['current', 'drifted', 'provisional'];
export const REQUIRED = ['category', 'repos', 'verifiedCommit', 'verifiedOn', 'status', 'tickets'];
const OPTIONAL = ['aliases', 'systems', 'decisions'];
export const REQUIRED_BY_CATEGORY = {
  system: ['category', 'kind', 'repos', 'verifiedCommit', 'verifiedOn', 'status'],
  ticket: ['category', 'stage', 'status', 'tickets'],
};
const OPTIONAL_BY_CATEGORY = {
  system: ['aliases'],
  ticket: ['title', 'jira', 'repos', 'providers', 'consumers', 'decisions', 'aliases'],
};
const STATUSES_BY_CATEGORY = {
  system: ['current', 'archived'],
  ticket: ['current', 'reference', 'archived'],
};
const SYSTEM_KINDS = ['client', 'repo', 'external'];
const LIST_KEYS = new Set(['repos', 'verifiedCommit', 'tickets', 'aliases', 'systems', 'decisions', 'providers', 'consumers']);
/** Properties whose values are wikilinks; each one must resolve to a note. */
export const LINK_KEYS = ['tickets', 'systems', 'decisions', 'providers', 'consumers'];
const WIKILINK_RE = /^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/;
const TICKET_ID_RE = /^[A-Z][A-Z0-9]*-[A-Z0-9][A-Z0-9-]*$/;
// File types Obsidian opens itself; a Markdown link to anything else becomes a phantom note.
const NOTE_EXTENSIONS = new Set(['.md', '.base', '.canvas', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.pdf']);
const CLAIM_RE = /^>\s*\[!(unverified|contradicted)\][+-]?\s*(.*)$/i;

function unquote(s) {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
}

/**
 * Parses the small YAML subset the wiki uses: `key: scalar`, `key: [a, b]`, `key: []`,
 * and `key:` followed by `  - item` lines. Returns { data, body, errors }; data is null when
 * the page has no frontmatter block.
 */
export function parseFrontmatter(text) {
  const src = String(text).replace(/^﻿/, '');
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(src);
  if (!m) return { data: null, body: src, errors: [] };
  const data = {};
  const errors = [];
  let listKey = null;
  for (const raw of m[1].split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const item = /^\s+-\s*(.*)$/.exec(raw);
    if (item) {
      if (!listKey) errors.push(`list item outside a list: "${raw.trim()}"`);
      else data[listKey].push(unquote(item[1]));
      continue;
    }
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(raw);
    if (!kv) {
      errors.push(`cannot read line "${raw.trim()}"`);
      listKey = null;
      continue;
    }
    const [, key, value] = kv;
    listKey = null;
    if (value === '') {
      data[key] = [];
      listKey = key;
    } else if (/^\[.*\]$/.test(value.trim())) {
      const inner = value.trim().slice(1, -1).trim();
      data[key] = inner ? inner.split(',').map(unquote).filter(Boolean) : [];
    } else {
      data[key] = unquote(value);
    }
  }
  return { data, body: src.slice(m[0].length), errors };
}

/** Lists `> [!unverified]` and `> [!contradicted]` callouts with their line numbers. */
export function listClaims(text) {
  const out = [];
  String(text).split(/\r?\n/).forEach((line, i) => {
    const m = CLAIM_RE.exec(line);
    if (!m) return;
    const title = m[2].trim();
    const date = /\((\d{4}-\d{2}-\d{2})\)\s*$/.exec(title);
    out.push({ state: m[1].toLowerCase(), line: i + 1, reason: date ? title.slice(0, date.index).trim() : title, date: date ? date[1] : null });
  });
  return out;
}

function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Validates one page. rel is the path inside .wiki/ with forward slashes. */
export function validatePage(rel, text) {
  const errors = [];
  const warnings = [];
  const { data, errors: parseErrors } = parseFrontmatter(text);
  if (!data) return { errors: ['has no frontmatter block (--- at line 1)'], warnings, data: null };
  errors.push(...parseErrors);

  const folder = rel.split('/')[0];
  const expected = CATEGORY_BY_FOLDER[folder];
  const generated = REQUIRED_BY_CATEGORY[expected] ? expected : null;
  const required = generated ? REQUIRED_BY_CATEGORY[generated] : REQUIRED;
  const optional = generated ? OPTIONAL_BY_CATEGORY[generated] : OPTIONAL;
  const statuses = generated ? STATUSES_BY_CATEGORY[generated] : STATUSES;

  for (const key of required) if (!(key in data)) errors.push(`missing property "${key}"`);
  for (const key of Object.keys(data)) {
    if (!required.includes(key) && !optional.includes(key)) warnings.push(`unknown property "${key}"`);
    if (LIST_KEYS.has(key) && !Array.isArray(data[key])) errors.push(`"${key}" must be a list`);
    if (!LIST_KEYS.has(key) && Array.isArray(data[key]) && (required.includes(key) || optional.includes(key))) errors.push(`"${key}" must be a single value`);
  }

  if ('category' in data && !Array.isArray(data.category)) {
    if (!Object.values(CATEGORY_BY_FOLDER).includes(data.category)) errors.push(`category "${data.category}" is not one of ${Object.values(CATEGORY_BY_FOLDER).join(', ')}`);
    else if (expected && data.category !== expected) errors.push(`category "${data.category}" does not match folder ${folder}/ (expected "${expected}")`);
  }
  if ('status' in data && !Array.isArray(data.status) && !statuses.includes(data.status)) errors.push(`status "${data.status}" is not one of ${statuses.join(', ')}`);
  if (generated === 'system' && 'kind' in data && !SYSTEM_KINDS.includes(data.kind)) errors.push(`kind "${data.kind}" is not one of ${SYSTEM_KINDS.join(', ')}`);
  if ('verifiedOn' in data && !Array.isArray(data.verifiedOn) && !isRealDate(data.verifiedOn)) errors.push(`verifiedOn "${data.verifiedOn}" is not a YYYY-MM-DD date`);

  const repos = Array.isArray(data.repos) ? data.repos : [];
  if (Array.isArray(data.repos)) {
    if (!repos.length) errors.push('repos is empty');
    for (const r of repos) if (!REPOS.includes(r)) errors.push(`repo "${r}" is not one of ${REPOS.join(', ')}`);
  }
  if (Array.isArray(data.verifiedCommit)) {
    const seen = new Set();
    for (const v of data.verifiedCommit) {
      const m = /^([a-z-]+)@([0-9a-f]{7,40})$/.exec(v);
      if (!m) { errors.push(`verifiedCommit "${v}" is not <repo>@<sha>`); continue; }
      if (!PRODUCT_REPOS.includes(m[1])) errors.push(`verifiedCommit repo "${m[1]}" is not a product repository`);
      else if (!repos.includes(m[1])) errors.push(`verifiedCommit names ${m[1]}, which is not in repos`);
      if (seen.has(m[1])) errors.push(`verifiedCommit lists ${m[1]} twice`);
      seen.add(m[1]);
    }
    for (const r of repos) if (PRODUCT_REPOS.includes(r) && !seen.has(r)) errors.push(`verifiedCommit has no entry for ${r}`);
  }
  for (const key of LINK_KEYS) {
    if (!Array.isArray(data[key])) continue;
    for (const v of data[key]) {
      const m = WIKILINK_RE.exec(v);
      if (!m) {
        errors.push(`${key} value "${v}" is not a wikilink such as "[[${key === 'systems' ? 'Randem Retail' : 'BS-3800'}]]"; run npm run wiki:concepts`);
        continue;
      }
      if (['tickets', 'providers', 'consumers'].includes(key) && !TICKET_ID_RE.test(m[1])) errors.push(`${key} value "${v}" does not name a ticket id`);
    }
  }

  for (const c of listClaims(text)) {
    if (!c.date) errors.push(`line ${c.line}: [!${c.state}] callout needs a date at the end of its first line, as (YYYY-MM-DD)`);
    if (!c.reason) errors.push(`line ${c.line}: [!${c.state}] callout needs a reason`);
  }
  return { errors, warnings, data };
}

function walk(dir, root, allFiles = false) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.obsidian') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full, root, allFiles));
    else if (e.isFile() && (allFiles || e.name.endsWith('.md'))) out.push(path.relative(root, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

/** True for the pages this check covers. */
export function inScope(rel) {
  if (rel === 'INDEX.md' || rel === 'LOG.md') return false;
  const top = rel.split('/')[0];
  return !['raw', 'log', '.obsidian'].includes(top) && rel.includes('/');
}

function stripCode(text) {
  return String(text).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
}

/**
 * Relative Markdown links in text whose target does not exist, or that Obsidian would draw as a
 * phantom note: a folder, a file outside the vault, or a file type it does not open. Code is skipped.
 * Returns the href for a missing target, and "<href> (<reason>)" for a phantom (only with wikiDir).
 */
export function brokenLinks(file, text, wikiDir = null) {
  const out = [];
  for (const m of stripCode(text).matchAll(/\]\(([^)\s]+)\)/g)) {
    const href = m[1];
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) continue;
    let target;
    try { target = decodeURI(href.split('#')[0]); } catch { target = href.split('#')[0]; }
    if (!target) continue;
    const full = path.resolve(path.dirname(file), target);
    if (!fs.existsSync(full)) { out.push(href); continue; }
    if (!wikiDir) continue;
    const inside = path.relative(wikiDir, full);
    if (inside.startsWith('..') || path.isAbsolute(inside)) out.push(`${href} (outside the vault; write the path as inline code)`);
    else if (fs.statSync(full).isDirectory()) out.push(`${href} (a folder; write it as inline code)`);
    else if (!NOTE_EXTENSIONS.has(path.extname(full).toLowerCase())) out.push(`${href} (Obsidian does not open ${path.extname(full) || 'this kind of'} file as a note; write it as inline code)`);
  }
  return out;
}

/** [[wikilink]] targets written in text, outside code. */
export function bodyWikilinks(text) {
  return [...stripCode(text).matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)].map((m) => m[1].trim());
}

/** Lower-case names a [[link]] can use: each file's vault path and file name, with .md dropped. */
function noteNames(wikiDir) {
  const names = new Set();
  for (const rel of walk(wikiDir, wikiDir, true)) {
    const noExt = rel.endsWith('.md') ? rel.slice(0, -3) : rel;
    names.add(noExt.toLowerCase());
    names.add(path.posix.basename(noExt).toLowerCase());
  }
  return names;
}

/** Checks every in-scope page under wikiDir. */
export function checkWiki(wikiDir = path.join(WORKSPACE, '.wiki')) {
  const errors = [];
  const warnings = [];
  const claims = [];
  const pages = [];
  const indexPath = path.join(wikiDir, 'INDEX.md');
  const index = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
  const names = noteNames(wikiDir);
  const resolves = (target) => names.has(target.toLowerCase().replace(/\.md$/, ''));
  const files = walk(wikiDir, wikiDir);
  // Two notes with one file name make [[name]] ambiguous (raw/ and the log/ archives cannot be renamed, so they are skipped).
  const seen = new Map();
  for (const rel of files) {
    if (/^(raw|log)\//.test(rel)) continue;
    const base = path.posix.basename(rel, '.md').toLowerCase();
    if (seen.has(base)) errors.push({ page: rel, message: `has the same file name as ${seen.get(base)}, so a [[link]] to it is ambiguous` });
    else seen.set(base, rel);
  }
  const generatedFolders = new Set();
  for (const rel of files) {
    const file = path.join(wikiDir, rel);
    const text = fs.readFileSync(file, 'utf8');
    // Log archives keep entry text byte for byte, so a link written relative to LOG.md is not rewritten there.
    if (!/^(raw|log)\//.test(rel)) {
      for (const href of brokenLinks(file, text, wikiDir)) errors.push({ page: rel, message: `${href.includes(' (') ? 'phantom' : 'broken'} link ${href}` });
      for (const target of bodyWikilinks(parseFrontmatter(text).body)) {
        if (!resolves(target)) errors.push({ page: rel, message: `wikilink [[${target}]] does not resolve to a note` });
      }
    }
    if (!inScope(rel)) continue;
    const r = validatePage(rel, text);
    for (const message of r.errors) errors.push({ page: rel, message });
    for (const message of r.warnings) warnings.push({ page: rel, message });
    for (const key of LINK_KEYS) {
      for (const v of Array.isArray(r.data?.[key]) ? r.data[key] : []) {
        const m = WIKILINK_RE.exec(v);
        if (m && !resolves(m[1].trim())) errors.push({ page: rel, message: `${key} link ${v} does not resolve to a note; run npm run wiki:concepts` });
      }
    }
    const top = rel.split('/')[0];
    if (GENERATED_FOLDERS.includes(top)) generatedFolders.add(top);
    else if (index && !index.includes(`](${rel})`)) errors.push({ page: rel, message: 'has no row in INDEX.md' });
    for (const c of listClaims(text)) claims.push({ page: rel, ...c });
    pages.push({ page: rel, ...(r.data || {}) });
  }
  for (const folder of [...generatedFolders].sort()) {
    if (index && !index.includes(`\`${folder}/\``)) errors.push({ page: `${folder}/`, message: `INDEX.md needs one row that names the folder as \`${folder}/\`` });
  }
  return { errors, warnings, claims, pages };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const result = checkWiki();
  if (args.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const claimLines = result.claims.map((c) => `  [${c.state.toUpperCase()}] ${c.page}:${c.line} ${c.reason}${c.date ? ` (${c.date})` : ''}`);
    if (args.includes('--claims')) {
      console.log(claimLines.length ? claimLines.join('\n') : 'No claims are marked unverified or contradicted.');
    } else {
      for (const e of result.errors) console.error(`  [ERROR] ${e.page}: ${e.message}`);
      for (const w of result.warnings) console.log(`  [WARN] ${w.page}: ${w.message}`);
      if (claimLines.length) console.log(claimLines.join('\n'));
      const drifted = result.pages.filter((p) => p.status === 'drifted').map((p) => p.page);
      console.log(
        `${result.pages.length} wiki page(s) checked, ${result.errors.length} error(s), ${result.claims.length} marked claim(s)` +
          (drifted.length ? `, drifted: ${drifted.join(', ')}` : '') + '.'
      );
    }
  }
  process.exitCode = result.errors.length ? 1 : 0;
}
