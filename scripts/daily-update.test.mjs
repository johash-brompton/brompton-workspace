import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeWindows, bucketOf, parseLog, ticketRegex, digestClaudeSession, findVault, ymd } from './daily-update-gather.mjs';
import { renderNew, mergeNote, validateItems, hash, linkTickets, linkItems, ticketsIn, renderHub, mergeHub, writeHubs, devopsState } from './daily-update-note.mjs';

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

// ---------- ticket links and hub notes ----------
const re = ticketRegex(['BS', 'SEC', 'CLEANUP']);
const JIRA = 'https://brompton.atlassian.net/browse/BS-1461';

test('bare ticket ids become Obsidian links; links and code spans stay as they are', () => {
  assert.equal(linkTickets('BS-3806 and SEC-CVE-2026-111497 wait', re), '[[BS-3806]] and [[SEC-CVE-2026-111497]] wait');
  assert.equal(linkTickets(`[[BS-1461]] ([Jira](${JIRA})): done`, re), `[[BS-1461]] ([Jira](${JIRA})): done`);
  assert.equal(linkTickets(`[BS-1461](${JIRA}): old style`, re), `[BS-1461](${JIRA}): old style`);
  assert.equal(linkTickets('see `BS-9` then CLEANUP-1', re), 'see `BS-9` then [[CLEANUP-1]]');
  const items = linkItems({ date: 'd', sections: { today: [{ id: 't-x', text: 'BS-1 next' }] } }, re);
  assert.equal(items.sections.today[0].text, '[[BS-1]] next');
  assert.deepEqual(items.sections.yesterday, []);
});

test('hub tickets come from the note body, not the footer or code spans', () => {
  const note = '- [[BS-1461]] ([Jira](x)): a ^y-bs-1461\n- see `BS-9`\n- SEC-2 too\n%% daily-update: y-bs-1461=00000000 q-bs-777=11111111 %%';
  assert.deepEqual(ticketsIn(note, re), ['BS-1461', 'SEC-2']);
});

const manifest = (over = {}) => ({ ticketId: 'BS-1461', title: 'Add missing translations: find a store', workflowStage: 'BLOCKED_ON_PO',
  openPoQuestionsCount: 3, workingFallbackAvailable: true, requirementsSummary: { total: 7, green: 6, red: 1 }, lastUpdated: '2026-11-12', ...over });
const facts = (over = {}, id = 'BS-1461') => ({ id, dir: path.join(os.tmpdir(), 'ws', id), manifest: manifest(over) });

test('a new hub has owned frontmatter, a hashed generated block and an empty My notes section', () => {
  const text = renderHub(facts(), '2026-11-13T09:00');
  assert.ok(text.startsWith(['---', 'ticket: BS-1461', 'title: "Add missing translations: find a store"', 'stage: BLOCKED_ON_PO',
    `jira: ${JIRA}`, 'openPoQuestions: 3', 'devops: none', 'updated: 2026-11-13T09:00', 'tags: [ticket]', '---'].join('\n')));
  assert.match(text, /%% ticket-hub start [0-9a-f]{8}: .*%%\n## Status\n- Stage: `BLOCKED_ON_PO`/);
  assert.ok(text.includes('- Open PO questions: 3, with a working fallback'));
  assert.ok(text.includes(`- Jira: [BS-1461](${JIRA})`));
  assert.match(text, /- Workspace: \[ticket folder\]\(file:\/\/\//);
  assert.ok(text.trimEnd().endsWith('## My notes'));
  const sec = renderHub(facts({ workflowStage: 'REFINING', devops: { owned: 'shared', approvedBy: null } }, 'SEC-2'), 's');
  assert.ok(!/^jira:/m.test(sec) && !sec.includes('- Jira:'), 'workspace-only tickets have no Jira link');
  assert.match(sec, /devops: "shared paths, ask DevOps first"/);
  assert.match(renderHub({ id: 'BS-5', dir: 'x', manifest: null }, 's'), /stage: untracked[\s\S]*no workspace folder yet/);
});

test('a re-run rebuilds the generated block and owned keys but never My notes or extra keys', () => {
  let text = renderHub(facts(), '2026-11-13T09:00');
  text = text.replace('tags: [ticket]', 'tags: [ticket]\naliases: [find a store copy]').replace('## My notes\n', '## My notes\n- PO said Friday.\n');
  const same = mergeHub(text, facts(), '2026-11-13T10:00');
  assert.equal(same.status, 'unchanged');
  assert.equal(same.changed, false);
  const r = mergeHub(text, facts({ workflowStage: 'READY_FOR_TECH_SPEC', openPoQuestionsCount: 0 }), '2026-11-13T15:40');
  assert.equal(r.status, 'updated');
  assert.ok(r.text.includes('stage: READY_FOR_TECH_SPEC') && r.text.includes('openPoQuestions: 0'));
  assert.ok(r.text.includes('- Stage: `READY_FOR_TECH_SPEC`'));
  assert.ok(r.text.includes('updated: 2026-11-13T15:40'));
  assert.ok(r.text.includes('aliases: [find a store copy]') && r.text.includes('- PO said Friday.'));
  assert.equal(mergeHub(r.text, facts({ workflowStage: 'READY_FOR_TECH_SPEC', openPoQuestionsCount: 0 }), 'later').status, 'unchanged');
});

test('an edited generated block is kept and a deleted one stays deleted, while frontmatter still refreshes', () => {
  const text = renderHub(facts(), '2026-11-13T09:00');
  const edited = text.replace('- DevOps: none', '- DevOps: none (checked with Sam)');
  const k = mergeHub(edited, facts({ workflowStage: 'REFINING' }), '2026-11-13T11:00');
  assert.equal(k.status, 'kept');
  assert.ok(k.text.includes('(checked with Sam)') && k.text.includes('stage: REFINING') && k.text.includes('updated: 2026-11-13T11:00'));
  const s = text.indexOf('%% ticket-hub start');
  const e = text.indexOf('%% ticket-hub end %%') + '%% ticket-hub end %%'.length;
  const d = mergeHub(text.slice(0, s) + text.slice(e), facts(), '2026-11-13T11:00');
  assert.equal(d.status, 'skipped');
  assert.ok(!d.text.includes('ticket-hub start'));
  const crlf = mergeHub(text.replace(/\n/g, '\r\n'), facts({ workflowStage: 'REFINING' }), 'x');
  assert.ok(!/[^\r]\n/.test(crlf.text));
});

test('devops state reads the manifest block', () => {
  assert.equal(devopsState({}), 'none');
  assert.equal(devopsState({ devops: { owned: true, approvedBy: null } }), 'owned paths, awaiting DevOps sign-off');
  assert.equal(devopsState({ devops: { owned: true, approvedBy: 'Sam' } }), 'approved by Sam');
});

test('writeHubs creates one hub per mentioned ticket and leaves unchanged hubs untouched', () => {
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-'));
  fs.mkdirSync(path.join(ws, '.scratch', 'work', 'BS-1461'), { recursive: true });
  fs.writeFileSync(path.join(ws, '.scratch', 'work', 'BS-1461', 'manifest.json'), JSON.stringify(manifest()));
  fs.writeFileSync(path.join(ws, '.scratch', 'work', 'BS-1461', 'brief.md'), '# brief');
  const ticketsDir = path.join(ws, 'vault', 'Tickets');
  const note = renderNew(linkItems(base(), re), '09:00').text;
  const first = writeHubs(note, { ticketsDir, workspace: ws, stamp: '2026-11-13T09:00', re });
  assert.deepEqual(first.created, ['BS-1461', 'SEC-1']);
  const hub = fs.readFileSync(path.join(ticketsDir, 'BS-1461.md'), 'utf8');
  assert.ok(hub.includes('[brief](file://') && !hub.includes('[PO questions]'));
  assert.ok(hub.includes('- Wiki: [BS-1461 in the wiki vault](obsidian://open?vault=.wiki&file=tickets%2FBS-1461)'), 'the hub opens the wiki ticket note in the .wiki vault');
  assert.ok(!fs.readFileSync(path.join(ticketsDir, 'SEC-1.md'), 'utf8').includes('obsidian://'), 'no wiki link without a workspace folder, because the wiki has no note for it');
  const dry = writeHubs(note.replace(' ^q-sec-1', ' and CLEANUP-1 ^q-sec-1'), { ticketsDir, workspace: ws, stamp: 'later', re, dry: true });
  assert.deepEqual(dry.created, ['CLEANUP-1']);
  assert.ok(!fs.existsSync(path.join(ticketsDir, 'CLEANUP-1.md')), 'a dry run writes nothing');
  assert.deepEqual(writeHubs(note, { ticketsDir, workspace: ws, stamp: 'later', re }).unchanged, ['BS-1461', 'SEC-1']);
  assert.equal(fs.readFileSync(path.join(ticketsDir, 'BS-1461.md'), 'utf8'), hub);
});
