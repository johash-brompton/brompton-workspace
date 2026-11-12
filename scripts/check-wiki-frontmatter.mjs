#!/usr/bin/env node
// Checks the YAML properties at the top of every Layer 2 wiki page, and lists the
// claims a page marks as unverified or contradicted.
//
// Scope: every .wiki/**/*.md except raw/ (Layer 1), INDEX.md, LOG.md, the log/ archives,
// and the Obsidian settings folder .obsidian/.
//
// Required properties (block lists, as Obsidian writes them, or flow lists [a, b]):
//   category:        architecture | invariant | domain | decision (must match the folder)
//   repos:           non-empty list of brompton-vsf | brompton-cornerstone | brompton-integrations | workspace | external
//   verifiedCommit:  list of "<repo>@<sha>", one per product repo in repos (empty when repos has none)
//   verifiedOn:      YYYY-MM-DD, the last day the page was checked against the live code
//   status:          current | drifted | provisional
//   tickets:         list of BS-<n> or SEC-<id> (may be empty)
// Optional: aliases (list of strings). Other keys print a warning, so Obsidian's own keys still pass.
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
};
export const PRODUCT_REPOS = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'];
export const REPOS = [...PRODUCT_REPOS, 'workspace', 'external'];
export const STATUSES = ['current', 'drifted', 'provisional'];
export const REQUIRED = ['category', 'repos', 'verifiedCommit', 'verifiedOn', 'status', 'tickets'];
const OPTIONAL = ['aliases'];
const LIST_KEYS = new Set(['repos', 'verifiedCommit', 'tickets', 'aliases']);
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

  for (const key of REQUIRED) if (!(key in data)) errors.push(`missing property "${key}"`);
  for (const key of Object.keys(data)) {
    if (!REQUIRED.includes(key) && !OPTIONAL.includes(key)) warnings.push(`unknown property "${key}"`);
    if (LIST_KEYS.has(key) && !Array.isArray(data[key])) errors.push(`"${key}" must be a list`);
    if (!LIST_KEYS.has(key) && Array.isArray(data[key]) && (REQUIRED.includes(key) || OPTIONAL.includes(key))) errors.push(`"${key}" must be a single value`);
  }

  const folder = rel.split('/')[0];
  const expected = CATEGORY_BY_FOLDER[folder];
  if ('category' in data && !Array.isArray(data.category)) {
    if (!Object.values(CATEGORY_BY_FOLDER).includes(data.category)) errors.push(`category "${data.category}" is not one of ${Object.values(CATEGORY_BY_FOLDER).join(', ')}`);
    else if (expected && data.category !== expected) errors.push(`category "${data.category}" does not match folder ${folder}/ (expected "${expected}")`);
  }
  if ('status' in data && !Array.isArray(data.status) && !STATUSES.includes(data.status)) errors.push(`status "${data.status}" is not one of ${STATUSES.join(', ')}`);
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
  if (Array.isArray(data.tickets)) {
    for (const t of data.tickets) if (!/^(BS|SEC)-[A-Z0-9-]+$/.test(t)) errors.push(`ticket "${t}" is not BS-<n> or SEC-<id>`);
  }

  for (const c of listClaims(text)) {
    if (!c.date) errors.push(`line ${c.line}: [!${c.state}] callout needs a date at the end of its first line, as (YYYY-MM-DD)`);
    if (!c.reason) errors.push(`line ${c.line}: [!${c.state}] callout needs a reason`);
  }
  return { errors, warnings, data };
}

function walk(dir, root) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full, root));
    else if (e.isFile() && e.name.endsWith('.md')) out.push(path.relative(root, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

/** True for the pages this check covers. */
export function inScope(rel) {
  if (rel === 'INDEX.md' || rel === 'LOG.md') return false;
  const top = rel.split('/')[0];
  return !['raw', 'log', '.obsidian'].includes(top) && rel.includes('/');
}

/** Relative Markdown links in text whose target does not exist. Code blocks are skipped. */
export function brokenLinks(file, text) {
  const out = [];
  const stripped = String(text).replace(/```[\s\S]*?```/g, '');
  for (const m of stripped.matchAll(/\]\(([^)\s]+)\)/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    let target;
    try { target = decodeURI(href.split('#')[0]); } catch { target = href.split('#')[0]; }
    if (!target) continue;
    if (!fs.existsSync(path.resolve(path.dirname(file), target))) out.push(href);
  }
  return out;
}

/** Checks every in-scope page under wikiDir. */
export function checkWiki(wikiDir = path.join(WORKSPACE, '.wiki')) {
  const errors = [];
  const warnings = [];
  const claims = [];
  const pages = [];
  const indexPath = path.join(wikiDir, 'INDEX.md');
  const index = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
  for (const rel of walk(wikiDir, wikiDir)) {
    const file = path.join(wikiDir, rel);
    const text = fs.readFileSync(file, 'utf8');
    // Log archives keep entry text byte for byte, so a link written relative to LOG.md is not rewritten there.
    if (!/^(raw|log|\.obsidian)\//.test(rel)) {
      for (const href of brokenLinks(file, text)) errors.push({ page: rel, message: `broken link ${href}` });
    }
    if (!inScope(rel)) continue;
    const r = validatePage(rel, text);
    for (const message of r.errors) errors.push({ page: rel, message });
    for (const message of r.warnings) warnings.push({ page: rel, message });
    if (index && !index.includes(`](${rel})`)) errors.push({ page: rel, message: 'has no row in INDEX.md' });
    for (const c of listClaims(text)) claims.push({ page: rel, ...c });
    pages.push({ page: rel, ...(r.data || {}) });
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
