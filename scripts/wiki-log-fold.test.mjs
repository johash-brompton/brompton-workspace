import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { defaultCutoff, fold, planFold, splitLog } from './wiki-log-fold.mjs';
import { parseLog } from './daily-update-gather.mjs';

const HEAD = '# Log\n\n> Format line.\n\n---\n\n';
const E1 = '## [2026-09-30] stow | BS-1 first\n- **Pages**: a\n\n---\n\n';
const E2 = '## [2026-10-02] lint | Wiki Health & Drift Check\n- body with a trailing space \n\n---\n\n';
const E3 = '## [2026-10-20] evolve | Add SEC-CVE-2026-1 guard\n- body\n\n---\n\n';
const E4 = '## [2026-11-05] stow | BS-9 recent\n- stays\n';
const LOG = HEAD + E1 + E2 + E3 + E4;

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wiki-fold-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'LOG.md'), LOG);
  return dir;
}

test('the default cutoff is the first day of the previous month', () => {
  assert.equal(defaultCutoff(new Date(2026, 10, 13)), '2026-10-01');
  assert.equal(defaultCutoff(new Date(2026, 0, 5)), '2025-12-01');
});

test('splitLog keeps each entry as the exact slice of the file', () => {
  const { head, entries } = splitLog(LOG);
  assert.equal(head, HEAD);
  assert.deepEqual(entries.map((e) => e.text), [E1, E2, E3, E4]);
  assert.equal(head + entries.map((e) => e.text).join(''), LOG);
});

test('entries before the cutoff move byte for byte into monthly archives', () => {
  const plan = planFold(LOG, {}, '2026-11-01');
  assert.equal(plan.movedCount, 3);
  assert.deepEqual(Object.keys(plan.newArchiveTexts), ['2026-09', '2026-10']);
  assert.ok(plan.newArchiveTexts['2026-09'].endsWith(E1));
  assert.ok(plan.newArchiveTexts['2026-10'].includes(E2 + E3));
  assert.ok(plan.newLog.startsWith(HEAD + '## Archived months\n'));
  assert.ok(plan.newLog.endsWith(E4));
  assert.ok(!plan.newLog.includes('first') && !plan.newLog.includes('Drift Check'));
});

test('the summary block has one line per month with counts, dates, and tickets', () => {
  const { newLog } = planFold(LOG, {}, '2026-11-01');
  assert.match(newLog, /^- \[2026-09\]\(log\/2026-09\.md\): 1 entry, 2026-09-30 to 2026-09-30 \(1 stow\)\. Tickets: BS-1\.$/m);
  assert.match(newLog, /^- \[2026-10\]\(log\/2026-10\.md\): 2 entries, 2026-10-02 to 2026-10-20 \(1 evolve, 1 lint\)\. Tickets: SEC-CVE-2026-1\.$/m);
});

test('dry run writes nothing; apply writes; a second apply changes nothing', (t) => {
  const dir = scratch(t);
  const dry = fold({ wikiDir: dir, cutoff: '2026-11-01' });
  assert.equal(dry.changed, true);
  assert.equal(dry.applied, false);
  assert.equal(fs.readFileSync(path.join(dir, 'LOG.md'), 'utf8'), LOG);
  assert.equal(fs.existsSync(path.join(dir, 'log')), false);

  assert.equal(fold({ wikiDir: dir, cutoff: '2026-11-01', apply: true }).applied, true);
  const afterLog = fs.readFileSync(path.join(dir, 'LOG.md'), 'utf8');
  const afterArchive = fs.readFileSync(path.join(dir, 'log', '2026-10.md'), 'utf8');
  const again = fold({ wikiDir: dir, cutoff: '2026-11-01', apply: true });
  assert.equal(again.changed, false);
  assert.equal(fs.readFileSync(path.join(dir, 'LOG.md'), 'utf8'), afterLog);
  assert.equal(fs.readFileSync(path.join(dir, 'log', '2026-10.md'), 'utf8'), afterArchive);
});

test('a later fold appends to an existing archive and rebuilds the summary line', (t) => {
  const dir = scratch(t);
  fold({ wikiDir: dir, cutoff: '2026-10-10', apply: true });
  let archive = fs.readFileSync(path.join(dir, 'log', '2026-10.md'), 'utf8');
  assert.ok(archive.includes(E2) && !archive.includes(E3));
  fold({ wikiDir: dir, cutoff: '2026-11-01', apply: true });
  archive = fs.readFileSync(path.join(dir, 'log', '2026-10.md'), 'utf8');
  assert.ok(archive.includes(E2 + E3));
  const log = fs.readFileSync(path.join(dir, 'LOG.md'), 'utf8');
  assert.equal((log.match(/^## Archived months$/gm) || []).length, 1);
  assert.match(log, /\[2026-10\]\(log\/2026-10\.md\): 2 entries/);
});

test('readers of LOG.md see only live entries after a fold', () => {
  const { newLog } = planFold(LOG, {}, '2026-11-01');
  // daily-update-gather buckets headings by date and never reads the summary block as an entry.
  const iso = (y, m, d) => new Date(y, m, d).toISOString();
  const windows = { yesterday: { start: iso(2026, 8, 1), end: iso(2026, 10, 5) }, today: { start: iso(2026, 10, 5), end: iso(2026, 10, 6) } };
  const out = parseLog(newLog, windows, /\b(?:BS|SEC)-[A-Z0-9-]+\b/g);
  assert.deepEqual(out.map((e) => e.date), ['2026-11-05']);
  // The dashboard's heading regex (dashboard/server.mjs parseWikiLogEntries) finds only the live entry.
  const dashboard = [...newLog.matchAll(/^##\s+\[([^\]]+)\]\s+([a-zA-Z0-9_-]+)\s+\|\s+(.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(dashboard, ['2026-11-05']);
});
