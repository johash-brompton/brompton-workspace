import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ackPrototype,
  checkPrototypes,
  currentPrototypeUrl,
  diffPrototype,
  extractPrototypeLinks,
  hashPrototypeContent,
  mergePrototypeSync,
  normalizePrototypeUrl,
  prototypeVersion,
} from './check-prototype.mjs';

const V14 = 'https://bitmassive.github.io/mockups/online-booking-1.4.html';
const V18 = 'https://bitmassive.github.io/mockups/online-booking-1.8.html';

// The epic Feature Descriptions as BS-3798 held them on 27 Oct 2026, shortened.
const EPIC_TEXT = `Prototype (DO NOT USE) - ${V14}#future/testride
New prototype - ${V18}#future/testride.
Jira board: https://brompton.atlassian.net/browse/BS-3798`;

test('extractPrototypeLinks keeps prototype links only, without fragments or trailing punctuation', () => {
  assert.deepEqual(extractPrototypeLinks(EPIC_TEXT), [V14, V18]);
  assert.deepEqual(extractPrototypeLinks('see https://brompton.atlassian.net/browse/BS-1'), []);
  assert.deepEqual(extractPrototypeLinks(null), []);
});

test('prototypeVersion and currentPrototypeUrl pick the newest version the epic links', () => {
  assert.equal(prototypeVersion(`${V18}#x`), '1.8');
  assert.equal(prototypeVersion('https://www.figma.com/file/abc'), null);
  assert.equal(currentPrototypeUrl([V18, V14]), V18);
  assert.equal(currentPrototypeUrl(['https://x.github.io/a-1.10.html', 'https://x.github.io/a-1.9.html']), 'https://x.github.io/a-1.10.html');
  assert.equal(currentPrototypeUrl(['https://www.figma.com/file/a', 'https://www.figma.com/file/b']), 'https://www.figma.com/file/b');
  assert.equal(currentPrototypeUrl([]), null);
});

test('diffPrototype: a story refined against nothing while the epic links a prototype is flagged', () => {
  const changes = diffPrototype(undefined, { epicUrl: V18 }, 'T');
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, 'PROTOTYPE_NOT_READ');
  assert.match(changes[0].summary, /v1\.8/);
  assert.deepEqual(diffPrototype(undefined, { epicUrl: null }), []);
});

test('diffPrototype: a new version link on the epic is flagged before any content check', () => {
  const changes = diffPrototype({ url: V14, contentHash: 'aaa' }, { epicUrl: `${V18}#future/testride`, contentHash: 'bbb' }, 'T');
  assert.deepEqual(changes.map((c) => c.type), ['PROTOTYPE_LINK_CHANGED']);
  assert.match(changes[0].summary, /v1\.8.*v1\.4/);
});

test('diffPrototype: the same URL with a new file hash is flagged; equal hashes and fetch failures are not', () => {
  assert.deepEqual(diffPrototype({ url: V18, contentHash: 'aaa' }, { epicUrl: V18, contentHash: 'bbb' }).map((c) => c.type), ['PROTOTYPE_CONTENT_CHANGED']);
  assert.deepEqual(diffPrototype({ url: V18, contentHash: 'aaa' }, { epicUrl: V18, contentHash: 'aaa' }), []);
  assert.deepEqual(diffPrototype({ url: V18, contentHash: 'aaa' }, { epicUrl: null, contentHash: null }), []);
});

test('mergePrototypeSync keeps unacknowledged changes and drops exact repeats', () => {
  const c = { type: 'PROTOTYPE_LINK_CHANGED', summary: 's', timestamp: 'T1' };
  const first = mergePrototypeSync(null, [c], { nowIso: 'T1' });
  const second = mergePrototypeSync(first, [{ ...c, timestamp: 'T2' }], { nowIso: 'T2' });
  assert.equal(second.stale, true);
  assert.equal(second.pendingChanges.length, 1);
  assert.equal(mergePrototypeSync(null, []).stale, false);
});

// ---------------------------------------------------------------------------
// Filesystem: a fake workspace with an epic and two children

function workspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-'));
  const workDir = path.join(root, '.scratch', 'work');
  fs.mkdirSync(workDir, { recursive: true });
  const write = (id, manifest) => {
    fs.mkdirSync(path.join(workDir, id), { recursive: true });
    fs.writeFileSync(path.join(workDir, id, 'manifest.json'), JSON.stringify({ ticketId: id, ...manifest }, null, 2));
  };
  const read = (id) => JSON.parse(fs.readFileSync(path.join(workDir, id, 'manifest.json'), 'utf8'));
  return { root, workDir, write, read };
}

function fakeFetch(bodies, calls = []) {
  return async (url) => {
    calls.push(url);
    if (!(url in bodies)) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(bodies[url]).buffer };
  };
}

test('checkPrototypes flags every child of an epic that links a newer prototype, fetching each URL once', async () => {
  const ws = workspace();
  const h14 = hashPrototypeContent(Buffer.from('<v1.4>'));
  ws.write('BS-3798', { ticketType: 'EPIC', parentEpicId: null });
  // Refined against v1.4, then the epic moved to v1.8 (the BS-3804 case).
  ws.write('BS-3804', {
    ticketType: 'STORY',
    parentEpicId: 'BS-3798',
    prototype: { url: V14, version: '1.4', contentHash: h14 },
    jiraSync: { epicPrototypeUrls: [V14, V18] },
  });
  // Refined with no prototype baseline at all (the BS-3812 case).
  ws.write('BS-3812', { ticketType: 'STORY', parentEpicId: 'BS-3798', jiraSync: { epicPrototypeUrls: [V14, V18] } });
  // Shipped stories are left alone.
  ws.write('BS-3700', { ticketType: 'STORY', parentEpicId: 'BS-3798', shippedTo: 'dev', jiraSync: { epicPrototypeUrls: [V18] } });
  const calls = [];
  const r = await checkPrototypes({ workDir: ws.workDir, fetchImpl: fakeFetch({}, calls), now: 'T' });
  assert.deepEqual(r.stale.sort(), ['BS-3804', 'BS-3812']);
  assert.equal(ws.read('BS-3804').prototypeSync.pendingChanges[0].type, 'PROTOTYPE_LINK_CHANGED');
  assert.equal(ws.read('BS-3812').prototypeSync.pendingChanges[0].type, 'PROTOTYPE_NOT_READ');
  assert.equal(ws.read('BS-3700').prototypeSync, undefined);
  assert.equal(ws.read('BS-3798').prototypeSync, undefined);
  assert.deepEqual(calls, [], 'a story whose link changed needs no fetch');
});

test('checkPrototypes flags an in-place edit and leaves a clean manifest byte for byte', async () => {
  const ws = workspace();
  const h = hashPrototypeContent(Buffer.from('<v1.8>'));
  const base = { ticketType: 'STORY', parentEpicId: 'BS-1', prototype: { url: V18, version: '1.8', contentHash: h }, jiraSync: { epicPrototypeUrls: [V18] } };
  ws.write('BS-2', base);
  ws.write('BS-3', base);
  const before = fs.readFileSync(path.join(ws.workDir, 'BS-2', 'manifest.json'), 'utf8');
  const calls = [];
  let r = await checkPrototypes({ workDir: ws.workDir, fetchImpl: fakeFetch({ [V18]: '<v1.8>' }, calls) });
  assert.deepEqual(r.stale, []);
  assert.equal(fs.readFileSync(path.join(ws.workDir, 'BS-2', 'manifest.json'), 'utf8'), before);
  assert.equal(calls.length, 1, 'one fetch per distinct URL');

  r = await checkPrototypes({ workDir: ws.workDir, fetchImpl: fakeFetch({ [V18]: '<v1.8 with a Message field>' }) });
  assert.deepEqual(r.stale, ['BS-2', 'BS-3']);
  assert.equal(ws.read('BS-2').prototypeSync.pendingChanges[0].type, 'PROTOTYPE_CONTENT_CHANGED');
});

test('checkPrototypes reports a failed fetch without raising a change', async () => {
  const ws = workspace();
  ws.write('BS-2', { ticketType: 'STORY', parentEpicId: null, prototype: { url: V18, contentHash: 'x' } });
  const r = await checkPrototypes({ workDir: ws.workDir, fetchImpl: fakeFetch({}) });
  assert.deepEqual(r.stale, []);
  assert.match(r.errors[0].error, /404/);
  assert.match(ws.read('BS-2').prototypeSync.lastError, /404/);
});

test('ackPrototype refuses until the design inventory records the live hash, then baselines and clears', async () => {
  const ws = workspace();
  const body = '<v1.8>';
  const h = hashPrototypeContent(Buffer.from(body));
  const inventory = '.scratch/work/BS-1/design-inventory-v1.8.md';
  ws.write('BS-1', { ticketType: 'EPIC', parentEpicId: null });
  ws.write('BS-2', {
    ticketType: 'STORY',
    parentEpicId: 'BS-1',
    prototype: { inventory },
    prototypeSync: { stale: true, pendingChanges: [{ type: 'PROTOTYPE_NOT_READ', summary: 's' }] },
    jiraSync: { epicPrototypeUrls: [V14, V18] },
  });
  const fetchImpl = fakeFetch({ [V18]: body });
  await assert.rejects(() => ackPrototype('BS-2', { workDir: ws.workDir, fetchImpl }), /design inventory/);

  fs.writeFileSync(path.join(ws.root, inventory), `> **Prototype**: v1.8 | **Content hash**: \`${h}\`\n`);
  const r = await ackPrototype('BS-2', { workDir: ws.workDir, fetchImpl, now: 'T' });
  assert.equal(r.acknowledged, true);
  const m = ws.read('BS-2');
  assert.deepEqual(
    { url: m.prototype.url, version: m.prototype.version, contentHash: m.prototype.contentHash, inventory: m.prototype.inventory },
    { url: V18, version: '1.8', contentHash: h, inventory }
  );
  assert.equal(m.prototypeSync.stale, false);
});

test('normalizePrototypeUrl strips the fragment and trailing punctuation', () => {
  assert.equal(normalizePrototypeUrl(`${V18}#future/testride.`), V18);
  assert.equal(normalizePrototypeUrl(`${V18}).`), V18);
});
