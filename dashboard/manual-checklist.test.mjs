import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  MANUAL_CHECKLIST_FILE,
  applyVerification,
  checklistPathFor,
  parseVerifyRequest,
  writeVerification,
} from './manual-checklist.mjs';
import { checklistChipHtml, renderChecklistPanelHtml, summarizeChecklist } from './public/manual-checklist.js';
import { READ_ONLY_ARTIFACT_KEYS, TICKET_ARTIFACT_FILES } from './ticket-artifacts.mjs';
import { TOKEN_HEADER, checkRequest } from './request-guard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sampleChecklist() {
  return {
    _contract: 'kept as is',
    ticket: 'BS-1',
    generatedOn: '2026-11-16',
    items: [
      {
        id: 'happy-path',
        kind: 'happy',
        title: 'Book a test ride',
        steps: ['Open the store page', 'Book a slot'],
        expected: 'The confirmation shows',
        smoke: { status: 'PASS', url: 'http://localhost:3000/gb/en/store', localeKey: 'en-GB', seen: 'Confirmation panel' },
        verified: { checked: false, by: null, on: null, note: '' },
      },
      {
        id: 'edge-closed',
        kind: 'edge',
        title: 'Closed store',
        steps: ['Open a closed store'],
        expected: 'No booking button',
        smoke: { status: 'SKIPPED', url: null, localeKey: null, seen: 'not on local site' },
        verified: { checked: false, by: null, on: null, note: '' },
      },
      {
        id: 'market-de',
        kind: 'market',
        title: 'German market',
        steps: ['Switch to de-DE'],
        expected: 'German copy',
        smoke: { status: 'FAIL', url: 'http://localhost:3000/de/de/store', localeKey: 'de-DE', seen: 'English copy' },
        verified: { checked: true, by: 'Dev', on: '2026-11-15', note: 'checked on staging' },
      },
    ],
  };
}

function tempWorkDir(t, checklist = sampleChecklist()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mtc-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'BS-1'));
  fs.writeFileSync(path.join(dir, 'BS-1', MANUAL_CHECKLIST_FILE), JSON.stringify(checklist, null, 2) + '\n');
  fs.mkdirSync(path.join(dir, '_templates'));
  fs.writeFileSync(path.join(dir, '_templates', MANUAL_CHECKLIST_FILE), JSON.stringify(checklist, null, 2) + '\n');
  return dir;
}

const readBack = (dir, ticket = 'BS-1') => JSON.parse(fs.readFileSync(path.join(dir, ticket, MANUAL_CHECKLIST_FILE), 'utf8'));
const tick = { by: 'Johash Perera', on: '2026-11-16' };

test('the checklist is a registered ticket artifact that the whole-file PUT may not overwrite', () => {
  assert.equal(TICKET_ARTIFACT_FILES.manualTestChecklist, 'manual-test-checklist.json');
  assert.equal(READ_ONLY_ARTIFACT_KEYS.has('manualTestChecklist'), true);
  const template = JSON.parse(fs.readFileSync(path.join(ROOT, '.scratch', 'work', '_templates', 'manual-test-checklist.template.json'), 'utf8'));
  assert.deepEqual(Object.keys(template.items[0].verified), ['checked', 'by', 'on', 'note']);
});

test('the endpoint refuses any field other than ticket, id, checked and note', async (t) => {
  const dir = tempWorkDir(t);
  const before = fs.readFileSync(path.join(dir, 'BS-1', MANUAL_CHECKLIST_FILE), 'utf8');
  for (const extra of [{ smoke: { status: 'PASS' } }, { verified: { checked: true } }, { by: 'someone' }, { path: '../x' }]) {
    const result = await writeVerification({ workDir: dir, body: { ticket: 'BS-1', id: 'happy-path', checked: true, ...extra }, ...tick });
    assert.equal(result.status, 400, JSON.stringify(extra));
  }
  for (const body of [{ ticket: 'BS-1', id: 'happy-path', checked: 'yes' }, { ticket: 'BS-1', id: 'happy-path' }, [], null]) {
    assert.equal((await writeVerification({ workDir: dir, body, ...tick })).status, 400);
  }
  assert.equal(fs.readFileSync(path.join(dir, 'BS-1', MANUAL_CHECKLIST_FILE), 'utf8'), before);
});

test('the endpoint refuses paths outside .scratch/work/<ID>/ and unknown ids', async (t) => {
  const dir = tempWorkDir(t);
  for (const ticket of ['../BS-1', 'BS-1/../BS-2', '_templates', 'bs-1', 'BS-1/x', '..', 'C:\\BS-1', '']) {
    const result = await writeVerification({ workDir: dir, body: { ticket, id: 'happy-path', checked: true }, ...tick });
    assert.ok(result.status === 400 || result.status === 403, `${ticket} -> ${result.status}`);
    assert.equal(checklistPathFor(dir, ticket), null, ticket);
  }
  for (const id of ['../happy-path', 'missing-id']) {
    const result = await writeVerification({ workDir: dir, body: { ticket: 'BS-1', id, checked: true }, ...tick });
    assert.ok(result.status === 400 || result.status === 404, `${id} -> ${result.status}`);
  }
  assert.equal((await writeVerification({ workDir: dir, body: { ticket: 'BS-2', id: 'happy-path', checked: true }, ...tick })).status, 404);
  assert.equal(readBack(dir, '_templates').items[0].verified.checked, false);
});

test('a tick rewrites only that item\'s verified and leaves smoke and every other field alone', async (t) => {
  const dir = tempWorkDir(t);
  const result = await writeVerification({ workDir: dir, body: { ticket: 'BS-1', id: 'happy-path', checked: true, note: 'looks right' }, ...tick });
  assert.equal(result.status, 200);
  assert.equal(result.body.relPath, '.scratch/work/BS-1/manual-test-checklist.json');
  const after = readBack(dir);
  const expected = sampleChecklist();
  expected.items[0].verified = { checked: true, by: 'Johash Perera', on: '2026-11-16', note: 'looks right' };
  assert.deepEqual(after, expected);

  await writeVerification({ workDir: dir, body: { ticket: 'BS-1', id: 'happy-path', checked: false }, ...tick });
  assert.deepEqual(readBack(dir).items[0].verified, { checked: false, by: null, on: null, note: '' });
  assert.deepEqual(readBack(dir).items[0].smoke, sampleChecklist().items[0].smoke);
});

test('a smoke pass is highlighted but never counts as a tick', () => {
  const summary = summarizeChecklist(sampleChecklist());
  assert.deepEqual(summary, { total: 3, verified: 1, smokePass: 1, smokeFail: 1 });
  const html = renderChecklistPanelHtml({ ticketId: 'BS-1', checklist: sampleChecklist() });
  const passRow = html.match(/<li class="([^"]*)" data-mtc-item="happy-path">/);
  assert.ok(passRow[1].includes('mtc-smoke-pass'));
  assert.doesNotMatch(html, /data-mtc-id="happy-path" checked/);
  assert.match(html, /data-mtc-id="market-de" checked/);
});

test('the card chip counts developer ticks out of all items', () => {
  assert.equal(checklistChipHtml(null), '');
  assert.equal(checklistChipHtml(summarizeChecklist({ items: [] })), '');
  assert.match(checklistChipHtml(summarizeChecklist(sampleChecklist())), /badge-neutral[^>]*>1 of 3 verified</);
  const all = sampleChecklist();
  all.items.forEach((item) => (item.verified.checked = true));
  assert.match(checklistChipHtml(summarizeChecklist(all)), /badge-green[^>]*>3 of 3 verified</);
});

test('a re-render after a tick keeps every tick and every expanded row', () => {
  const openIds = new Set(['edge-closed']);
  const ticked = applyVerification(sampleChecklist(), { id: 'happy-path', checked: true, note: '' }, tick);
  const first = renderChecklistPanelHtml({ ticketId: 'BS-1', checklist: ticked, openIds });
  const second = renderChecklistPanelHtml({ ticketId: 'BS-1', checklist: ticked, openIds });
  assert.equal(first, second);
  const checkedIds = [...second.matchAll(/data-mtc-id="([^"]+)" checked/g)].map((m) => m[1]);
  assert.deepEqual(checkedIds, ['happy-path', 'market-de']);
  assert.match(second, /data-mtc-open="edge-closed" open/);
  assert.doesNotMatch(second, /data-mtc-open="happy-path" open/);
  assert.match(second, /2 of 3 verified/);
});

test('item text is escaped and an unparseable file shows an error, not an empty panel', () => {
  const evil = sampleChecklist();
  evil.items[0].title = '<img src=x onerror=alert(1)>';
  evil.items[0].smoke.url = 'javascript:alert(1)';
  const html = renderChecklistPanelHtml({ ticketId: 'BS-1', checklist: evil });
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(renderChecklistPanelHtml({ ticketId: 'BS-1', checklist: null, error: 'not valid JSON' }), /not valid JSON/);
  assert.equal(renderChecklistPanelHtml({ ticketId: 'BS-1', checklist: null }), '');
});

test('PUT /api/manual-checklist needs the same token as PUT /api/file', () => {
  const base = { method: 'PUT', port: 4321, token: 'secret', bindHost: '127.0.0.1', remoteAddress: '127.0.0.1' };
  const headers = { host: '127.0.0.1:4321', 'content-type': 'application/json', origin: 'http://127.0.0.1:4321' };
  for (const pathname of ['/api/manual-checklist', '/api/file']) {
    assert.equal(checkRequest({ ...base, pathname, headers }).ok, false, pathname);
    assert.equal(checkRequest({ ...base, pathname, headers: { ...headers, [TOKEN_HEADER]: 'secret' } }).ok, true, pathname);
  }
  for (const ticket of ['DASH-3', 'SEC-1', 'SEC-CVE-2026-111497']) {
    assert.equal(parseVerifyRequest({ ticket, id: 'happy-path', checked: true }).ok, true, ticket);
  }
});
