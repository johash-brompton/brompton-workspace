import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeWindows, bucketOf, parseLog, ticketRegex, digestClaudeSession, findVault, ymd } from './daily-update-gather.mjs';
import { renderNew, mergeNote, validateItems, hash } from './daily-update-note.mjs';

const noon = (d) => new Date(`${d}T12:00:00`);

test('yesterday starts the day after the newest earlier note', () => {
  const w = computeWindows('2026-11-13', ['2026-11-09', '2026-11-13'], noon('2026-11-13'));
  assert.equal(ymd(new Date(w.yesterday.start)), '2026-11-10');
  assert.equal(ymd(new Date(w.yesterday.end)), '2026-11-13');
  assert.match(w.yesterday.label, /10 Nov to .*12 Nov/);
});

test('with no earlier note, a Monday looks back to Friday', () => {
  const w = computeWindows('2026-11-16', [], noon('2026-11-16'));
  assert.equal(ymd(new Date(w.yesterday.start)), '2026-11-13');
  assert.match(w.yesterday.basis, /previous working day/);
});

test('today runs from local midnight to now', () => {
  const now = new Date('2026-11-13T15:40:00');
  const w = computeWindows('2026-11-13', [], now);
  assert.equal(bucketOf(new Date('2026-11-13T00:05:00'), w), 'today');
  assert.equal(bucketOf(new Date('2026-11-12T23:55:00'), w), 'yesterday');
  assert.equal(bucketOf(new Date('2026-11-13T16:00:00'), w), null);
});

test('lookback is capped at 14 days', () => {
  const w = computeWindows('2026-11-13', ['2026-09-01'], noon('2026-11-13'));
  assert.equal(ymd(new Date(w.yesterday.start)), '2026-10-30');
});

test('LOG.md headings are bucketed by date and carry ticket ids', () => {
  const w = computeWindows('2026-11-13', [], noon('2026-11-13'));
  const re = ticketRegex(['BS', 'SEC', 'CLEANUP']);
  const log = parseLog('## [2026-11-12] sync | Auto-sync run: BS-3808, SEC-CVE-2026-111497\n## [2026-11-01] lint | old', w, re);
  assert.equal(log.length, 1);
  assert.deepEqual(log[0].tickets, ['BS-3808', 'SEC-CVE-2026-111497']);
});

test('Claude transcript digest keeps prompts, skills, recaps and skips sidechains', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'du-'));
  const f = path.join(dir, 's.jsonl');
  const ts = new Date('2026-11-13T09:00:00').toISOString();
  fs.writeFileSync(f, [
    { type: 'user', timestamp: ts, cwd: 'C:/ws', message: { role: 'user', content: '<command-name>/triage-bug</command-name><command-args>SEC-2</command-args>' } },
    { type: 'user', timestamp: ts, isSidechain: true, message: { role: 'user', content: 'subagent noise BS-9999' } },
    { type: 'assistant', timestamp: ts, message: { content: [{ type: 'tool_use', name: 'mcp__ccd_turn__wrap_up', input: { recap: 'SEC-2 triaged; axios bump is safe.', ask: 'Ship with SEC-1?' } }] } },
  ].map((o) => JSON.stringify(o)).join('\n'));
  const w = computeWindows('2026-11-13', [], new Date('2026-11-13T18:00:00'));
  const [s] = await digestClaudeSession(f, w, ticketRegex(['BS', 'SEC']), 'proj');
  assert.equal(s.bucket, 'today');
  assert.deepEqual(s.skills, ['triage-bug']);
  assert.deepEqual(s.tickets, ['SEC-2', 'SEC-1']);
  assert.equal(s.pendingAsk, 'Ship with SEC-1?');
  assert.match(s.prompts[0], /\/triage-bug SEC-2/);
});

test('findVault probes OneDrive Documents for an .obsidian folder', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  fs.mkdirSync(path.join(home, 'OneDrive - Co', 'Documents', 'Vault', '.obsidian'), { recursive: true });
  const prev = process.env.DAILY_UPDATE_VAULT;
  delete process.env.DAILY_UPDATE_VAULT;
  assert.equal(findVault(home), path.join(home, 'OneDrive - Co', 'Documents', 'Vault'));
  if (prev) process.env.DAILY_UPDATE_VAULT = prev;
});

const base = (over = {}) => ({
  date: '2026-11-13',
  yesterdayLabel: 'Thu 12 Nov',
  sections: { yesterday: [{ id: 'y-bs-1461', text: 'BS-1461: shipped fix' }], today: [], blockers: [], questions: [{ id: 'q-sec-1', text: 'Tech lead: SEC-1 alone?' }] },
  ...over,
});

test('a new note has all four sections, placeholders and a footer', () => {
  const { text } = renderNew(base(), '09:00');
  for (const h of ['## Yesterday (Thu 12 Nov)', '## Today', '## Blockers', '## Questions']) assert.ok(text.includes(h), h);
  assert.ok(text.includes('- BS-1461: shipped fix ^y-bs-1461'));
  assert.ok(text.includes('- [ ] Tech lead: SEC-1 alone? ^q-sec-1'));
  assert.ok(text.includes('- None'));
  assert.match(text, /%% daily-update: y-bs-1461=\w{8} q-sec-1=\w{8} %%/);
});

test('re-run adds new items, replaces unedited ones, keeps edited ones', () => {
  let { text } = renderNew(base(), '09:00');
  text = text.replace('- [ ] Tech lead: SEC-1 alone?', '- [ ] Tech lead: SEC-1 alone? (asked Asitha on Slack)');
  text = text.replace('## Today\n- Nothing recorded', '## Today\n- My own line\n- Nothing recorded');
  const next = base({ sections: {
    yesterday: [{ id: 'y-bs-1461', text: 'BS-1461: shipped fix to dev' }],
    today: [{ id: 't-sec-2', text: 'SEC-2: triaged axios' }],
    blockers: [],
    questions: [{ id: 'q-sec-1', text: 'Tech lead: ship SEC-1 alone or with SEC-2?' }],
  } });
  const r = mergeNote(text, next, '15:40');
  assert.deepEqual(r.updated, ['y-bs-1461']);
  assert.deepEqual(r.added, ['t-sec-2']);
  assert.deepEqual(r.kept, ['q-sec-1']);
  assert.ok(r.text.includes('(asked Asitha on Slack)'));
  assert.ok(r.text.includes('- My own line'));
  assert.ok(!r.text.includes('Nothing recorded'));
  assert.ok(r.text.includes('updated: 2026-11-13T15:40'));
});

test('an item the developer deleted is not brought back', () => {
  const { text } = renderNew(base(), '09:00');
  const r = mergeNote(text.replace('- BS-1461: shipped fix ^y-bs-1461\n', ''), base(), '10:00');
  assert.deepEqual(r.skipped, ['y-bs-1461']);
  assert.ok(!r.text.includes('^y-bs-1461'));
});

test('resolved blockers get a time stamp and resolved questions get ticked', () => {
  const items = base({ sections: { ...base().sections, blockers: [{ id: 'b-bs-1461-po', text: 'BS-1461: waiting on PO' }] } });
  const { text } = renderNew(items, '09:00');
  const r = mergeNote(text, { ...items, sections: {}, resolved: ['b-bs-1461-po', 'q-sec-1'] }, '14:10');
  assert.ok(r.text.includes('- BS-1461: waiting on PO (resolved 14:10) ^b-bs-1461-po'));
  assert.ok(r.text.includes('- [x] Tech lead: SEC-1 alone? ^q-sec-1'));
  const again = mergeNote(r.text, { ...items, sections: {}, resolved: ['b-bs-1461-po'] }, '15:00');
  assert.deepEqual(again.resolved, []);
});

test('merging into a hand-written note appends the missing sections in order', () => {
  const hand = '---\ndate: 2026-11-13\n---\n\n# My notes\n\n## Questions\n- [ ] mine\n';
  const r = mergeNote(hand, base(), '11:00');
  const y = r.text.indexOf('## Yesterday');
  const q = r.text.indexOf('## Questions');
  assert.ok(y > 0 && y < q);
  assert.ok(r.text.includes('- [ ] mine'));
  assert.ok(r.text.includes('^q-sec-1'));
});

test('CRLF notes stay CRLF', () => {
  const { text } = renderNew(base(), '09:00');
  const r = mergeNote(text.replace(/\n/g, '\r\n'), base(), '10:00');
  assert.ok(r.text.includes('\r\n') && !/[^\r]\n/.test(r.text));
});

test('a backfilled note is stamped with the real write time', () => {
  const { text } = renderNew({ ...base(), date: '2026-11-12' }, '01:31', '2026-11-13T01:31');
  assert.ok(text.includes('date: 2026-11-12'));
  assert.ok(text.includes('updated: 2026-11-13T01:31'));
  const r = mergeNote(text, { ...base(), date: '2026-11-12' }, '09:00', '2026-11-13T09:00');
  assert.ok(r.text.includes('updated: 2026-11-13T09:00'));
});

test('item validation rejects bad ids and multi-line text', () => {
  const errs = validateItems({ sections: { today: [{ id: 'Bad Id', text: 'x' }, { id: 'ok', text: 'a\nb' }, { id: 'ok', text: 'y' }] } });
  assert.equal(errs.length, 3);
  assert.equal(hash(' a '), hash('a'));
});
