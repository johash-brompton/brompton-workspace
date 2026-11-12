import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { capture, slugOf, rawNameFor, sha256, readLedger, LEDGER } from './capture-inbox.mjs';

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'capture-'));
  const vault = path.join(root, 'vault');
  const inbox = path.join(vault, 'Inbox');
  const raw = path.join(root, 'raw');
  fs.mkdirSync(path.join(vault, '.obsidian'), { recursive: true });
  fs.mkdirSync(inbox, { recursive: true });
  fs.mkdirSync(raw, { recursive: true });
  return { root, vault, inbox, raw };
}
const run = (t, extra = {}) => capture({ vault: t.vault, raw: t.raw, date: '2026-11-13', ...extra });
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true }).sort().map((n) => {
  const p = path.join(dir, String(n));
  return [String(n), fs.statSync(p).isFile() ? fs.readFileSync(p, 'utf8') : '<dir>'];
}));

test('slug and raw name are date, slug, first 8 of the sha256, extension', () => {
  assert.equal(slugOf('Refinement call: Test Rides (BS-3799).md'), 'refinement-call-test-rides-bs-3799');
  assert.equal(slugOf('Café notes.TXT'), 'cafe-notes');
  assert.equal(slugOf('###.md'), 'note');
  const h = sha256(Buffer.from('x'));
  assert.equal(rawNameFor('Tech Lead Decision.PDF', '2026-11-13', h), `2026-11-13-tech-lead-decision-${h.slice(0, 8)}.pdf`);
});

test('captures a new file byte for byte and records provenance in the ledger', () => {
  const t = setup();
  const body = '# Refinement\nPO said the empty state shows three stores.\n';
  fs.writeFileSync(path.join(t.inbox, 'Refinement call.md'), body);
  const r = run(t);
  assert.equal(r.captured.length, 1);
  const c = r.captured[0];
  assert.match(c.file, /^2026-11-13-refinement-call-[0-9a-f]{8}\.md$/);
  assert.equal(fs.readFileSync(path.join(t.raw, c.file), 'utf8'), body);
  const ledger = readLedger(t.raw);
  assert.equal(ledger.entries.length, 1);
  assert.deepEqual(
    { file: ledger.entries[0].file, original: ledger.entries[0].original, inboxPath: ledger.entries[0].inboxPath, captured: ledger.entries[0].captured, sha256: ledger.entries[0].sha256 },
    { file: c.file, original: 'Refinement call.md', inboxPath: 'Inbox/Refinement call.md', captured: '2026-11-13', sha256: sha256(Buffer.from(body)) }
  );
});

test('never changes the inbox', () => {
  const t = setup();
  fs.writeFileSync(path.join(t.inbox, 'a.md'), 'alpha');
  fs.mkdirSync(path.join(t.inbox, 'sub'));
  fs.writeFileSync(path.join(t.inbox, 'sub', 'b.txt'), 'beta');
  const before = snapshot(t.inbox);
  run(t);
  assert.deepEqual(snapshot(t.inbox), before);
});

test('a second run skips files already captured, by hash, even after a rename', () => {
  const t = setup();
  fs.writeFileSync(path.join(t.inbox, 'a.md'), 'alpha');
  run(t);
  fs.renameSync(path.join(t.inbox, 'a.md'), path.join(t.inbox, 'renamed.md'));
  const r = run(t, { date: '2026-11-14' });
  assert.equal(r.captured.length, 0);
  assert.equal(r.skipped[0].reason, 'already captured');
  assert.equal(readLedger(t.raw).entries.length, 1);
});

test('a raw file with no ledger row still counts as captured', () => {
  const t = setup();
  fs.writeFileSync(path.join(t.raw, 'older-source.md'), 'alpha');
  fs.writeFileSync(path.join(t.inbox, 'a.md'), 'alpha');
  const r = run(t);
  assert.equal(r.captured.length, 0);
  assert.equal(r.skipped[0].rawFile, 'older-source.md');
});

test('never overwrites an existing raw file and keeps earlier ledger rows', () => {
  const t = setup();
  fs.writeFileSync(path.join(t.inbox, 'a.md'), 'alpha');
  const first = run(t).captured[0];
  const name = rawNameFor('b.md', '2026-11-13', sha256(Buffer.from('beta')));
  fs.writeFileSync(path.join(t.raw, name), 'something else');
  fs.writeFileSync(path.join(t.inbox, 'b.md'), 'beta');
  const r = run(t);
  assert.equal(r.captured.length, 0);
  assert.match(r.skipped.find((s) => s.inboxPath === 'b.md').reason, /not overwritten/);
  assert.equal(fs.readFileSync(path.join(t.raw, name), 'utf8'), 'something else');
  assert.deepEqual(readLedger(t.raw).entries.map((e) => e.file), [first.file]);
});

test('dry run reports the plan and writes nothing', () => {
  const t = setup();
  fs.writeFileSync(path.join(t.inbox, 'a.md'), 'alpha');
  const r = run(t, { dryRun: true });
  assert.equal(r.captured.length, 1);
  assert.deepEqual(fs.readdirSync(t.raw), []);
  assert.equal(fs.existsSync(path.join(t.raw, LEDGER)), false);
});

test('skips unsupported types, dot folders, empty files, and oversized files', () => {
  const t = setup();
  fs.writeFileSync(path.join(t.inbox, 'tool.exe'), 'MZ');
  fs.writeFileSync(path.join(t.inbox, 'empty.md'), '');
  fs.writeFileSync(path.join(t.inbox, 'big.pdf'), Buffer.alloc(2 * 1024 * 1024, 1));
  fs.mkdirSync(path.join(t.inbox, '.trash'));
  fs.writeFileSync(path.join(t.inbox, '.trash', 'old.md'), 'old');
  const r = run(t, { maxMb: 1 });
  assert.equal(r.captured.length, 0);
  assert.deepEqual(r.skipped.map((s) => s.inboxPath).sort(), ['big.pdf', 'empty.md', 'tool.exe']);
});

test('refuses a text file that looks like it holds a secret', () => {
  const t = setup();
  const key = ['AK', 'IA', 'ABCDEFGHIJKLMNOP'].join('');
  fs.writeFileSync(path.join(t.inbox, 'slack.txt'), `use ${key} for now`);
  const r = run(t);
  assert.equal(r.captured.length, 0);
  assert.match(r.skipped[0].reason, /AWS access key/);
});

test('reports a gap when there is no Inbox folder', () => {
  const t = setup();
  fs.rmSync(t.inbox, { recursive: true });
  const r = run(t);
  assert.equal(r.captured.length, 0);
  assert.match(r.gaps[0], /No Inbox\/ folder/);
});
