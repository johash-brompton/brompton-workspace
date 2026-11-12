import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { checkWiki, listClaims, parseFrontmatter, validatePage } from './check-wiki-frontmatter.mjs';

const GOOD = `---
category: domain
repos:
  - brompton-vsf
  - external
verifiedCommit:
  - brompton-vsf@0a068e28
verifiedOn: 2026-11-11
status: current
tickets:
  - BS-1461
aliases: [Store finder]
---
# Find a Store

Body text.
`;

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-fm-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function put(root, rel, text) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
}

test('block and flow lists both parse, and the body starts after the closing fence', () => {
  const { data, body, errors } = parseFrontmatter(GOOD);
  assert.deepEqual(errors, []);
  assert.deepEqual(data.repos, ['brompton-vsf', 'external']);
  assert.deepEqual(data.aliases, ['Store finder']);
  assert.equal(data.verifiedOn, '2026-11-11');
  assert.ok(body.startsWith('# Find a Store'));
});

test('a complete page passes', () => {
  const r = validatePage('domain/find-a-store.md', GOOD);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
});

test('a page with no frontmatter fails', () => {
  assert.match(validatePage('domain/x.md', '# X\n').errors[0], /no frontmatter/);
});

test('each required property is reported when missing', () => {
  const r = validatePage('domain/x.md', '---\ncategory: domain\n---\n');
  for (const key of ['repos', 'verifiedCommit', 'verifiedOn', 'status', 'tickets']) {
    assert.ok(r.errors.some((e) => e.includes(`"${key}"`)), `expected ${key} to be reported`);
  }
});

test('bad values fail: category vs folder, status, date, commit, ticket', () => {
  const bad = GOOD.replace('category: domain', 'category: decision')
    .replace('status: current', 'status: fresh')
    .replace('verifiedOn: 2026-11-11', 'verifiedOn: 2026-02-30')
    .replace('brompton-vsf@0a068e28', 'brompton-vsf 0a068e28')
    .replace('- BS-1461', '- 1461');
  const errors = validatePage('domain/x.md', bad).errors.join('\n');
  assert.match(errors, /does not match folder domain/);
  assert.match(errors, /status "fresh"/);
  assert.match(errors, /verifiedOn "2026-02-30"/);
  assert.match(errors, /is not <repo>@<sha>/);
  assert.match(errors, /ticket "1461"/);
});

test('every product repo in repos needs exactly one verifiedCommit entry', () => {
  const missing = GOOD.replace('  - external', '  - brompton-integrations');
  assert.match(validatePage('domain/x.md', missing).errors.join('\n'), /no entry for brompton-integrations/);
  const extra = GOOD.replace('  - brompton-vsf@0a068e28', '  - brompton-vsf@0a068e28\n  - brompton-cornerstone@25dff781');
  assert.match(validatePage('domain/x.md', extra).errors.join('\n'), /brompton-cornerstone, which is not in repos/);
});

test('a workspace-only page may have an empty verifiedCommit list', () => {
  const ws = GOOD.replace('  - brompton-vsf\n  - external', '  - workspace').replace('verifiedCommit:\n  - brompton-vsf@0a068e28', 'verifiedCommit: []')
    .replace('category: domain', 'category: architecture');
  assert.deepEqual(validatePage('architecture/robot.md', ws).errors, []);
});

test('unknown properties warn instead of failing, so Obsidian keys still pass', () => {
  const r = validatePage('domain/x.md', GOOD.replace('status: current', 'status: current\ncssclasses: wide'));
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings[0], /cssclasses/);
});

test('claim callouts are listed with reason and date, and a missing date fails', () => {
  const text = `${GOOD}\n> [!unverified] Deployed image not read (2026-11-10)\n> detail\n\n> [!contradicted] Two pages disagree\n`;
  assert.deepEqual(listClaims(text).map((c) => [c.state, c.reason, c.date]), [
    ['unverified', 'Deployed image not read', '2026-11-10'],
    ['contradicted', 'Two pages disagree', null],
  ]);
  assert.match(validatePage('domain/x.md', text).errors.join('\n'), /callout needs a date/);
});

test('checkWiki skips raw, log archives, INDEX and LOG, and flags orphans and broken links', (t) => {
  const root = scratch(t);
  put(root, 'INDEX.md', '| [find-a-store.md](domain/find-a-store.md) |\n');
  put(root, 'LOG.md', '# Log\n');
  put(root, 'raw/source.md', '# raw, no frontmatter\n');
  put(root, 'log/2026-10.md', '# archive, no frontmatter\n');
  put(root, 'domain/find-a-store.md', `${GOOD}\nSee [missing](../nowhere.md) and [index](../INDEX.md).\n`);
  put(root, 'domain/orphan.md', GOOD);
  const r = checkWiki(root);
  assert.deepEqual(r.pages.map((p) => p.page).sort(), ['domain/find-a-store.md', 'domain/orphan.md']);
  const messages = r.errors.map((e) => `${e.page}: ${e.message}`);
  assert.deepEqual(messages.sort(), ['domain/find-a-store.md: broken link ../nowhere.md', 'domain/orphan.md: has no row in INDEX.md']);
});

test('the checked-in .wiki pages pass', () => {
  const r = checkWiki();
  assert.deepEqual(r.errors, []);
  assert.ok(r.pages.length >= 15);
});
