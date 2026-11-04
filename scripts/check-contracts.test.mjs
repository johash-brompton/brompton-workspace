import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  ackTicket,
  computeContractState,
  hashContract,
  parseContracts,
  siblingSyncFor,
  writeSiblingSync,
} from './check-contracts.mjs';

const TABLE = (rows) => `# BS-1 spec

## 4. Exact Files to Modify & Create

### Cross-story contracts
| ID | Provides | Consumers | Contract |
| :--- | :--- | :--- | :--- |
${rows.join('\n')}

### Leave these files unchanged
- \`a.ts\`
`;

const C1 = '| C1 | `getParticipating(stores)` | BS-2 | Returns stores where the flag is true. |';
const C2 = '| C2 | Empty-list message | BS-2, BS-3 | Show the 300-mile sentence. |';

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contracts-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function ticket(dir, id, manifest = {}, spec = null) {
  fs.mkdirSync(path.join(dir, id), { recursive: true });
  fs.writeFileSync(
    path.join(dir, id, 'manifest.json'),
    JSON.stringify({ ticketId: id, workflowStage: 'READY_TO_IMPLEMENT', lastUpdated: '2026-11-03', ...manifest }, null, 2)
  );
  if (spec !== null) fs.writeFileSync(path.join(dir, id, 'agent-tech-spec.md'), spec);
}

function manifestOf(dir, id) {
  return JSON.parse(fs.readFileSync(path.join(dir, id, 'manifest.json'), 'utf8'));
}

function pendingTypes(state, id) {
  return siblingSyncFor(state, id).pendingChanges.map((c) => `${c.type} ${c.from}#${c.contract}`);
}

test('parses the contracts table and stops at the next heading', () => {
  const { rows, errors } = parseContracts(TABLE([C1, C2]));
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => [r.id, r.consumers]), [['C1', ['BS-2']], ['C2', ['BS-2', 'BS-3']]]);
  assert.equal(rows[0].provides, 'getParticipating(stores)');
});

test('a spec without the heading provides no contracts', () => {
  assert.deepEqual(parseContracts('# spec\n\n### Key contracts\n| ID | Provides | Consumers | Contract |\n| - | - | - | - |\n| C1 | x | BS-2 | y |\n'), {
    rows: [],
    errors: [],
  });
});

test('a duplicate contract ID is an error', () => {
  const { rows, errors } = parseContracts(TABLE([C1, C1.replace('flag', 'other flag')]));
  assert.equal(rows.length, 1);
  assert.match(errors[0], /C1 appears twice/);
});

test('the hash ignores the Consumers cell and whitespace but not wording', () => {
  const [a] = parseContracts(TABLE([C1])).rows;
  const [b] = parseContracts(TABLE([C1.replace('BS-2', 'BS-2, BS-9')])).rows;
  const [c] = parseContracts(TABLE([C1.replace('Returns stores', 'Returns   stores')])).rows;
  const [d] = parseContracts(TABLE([C1.replace('true', 'false')])).rows;
  assert.equal(a.hash, b.hash);
  assert.equal(a.hash, c.hash);
  assert.notEqual(a.hash, d.hash);
  assert.equal(a.hash, hashContract('`getParticipating(stores)`', 'Returns stores where the flag is true.'));
});

test('a consumer that has read the current row is not stale', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-1', {}, TABLE([C1]));
  const hash = parseContracts(TABLE([C1])).rows[0].hash;
  ticket(dir, 'BS-2', { consumes: [{ contract: 'BS-1#C1', hash, ackedAt: '2026-11-01' }] });
  const state = computeContractState(dir);
  assert.deepEqual(pendingTypes(state, 'BS-2'), []);
  assert.equal(siblingSyncFor(state, 'BS-2').stale, false);
});

test('a provider wording change flags the consumer', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-1', {}, TABLE([C1.replace('true', 'switched on')]));
  ticket(dir, 'BS-2', { consumes: [{ contract: 'BS-1#C1', hash: parseContracts(TABLE([C1])).rows[0].hash }] });
  const state = computeContractState(dir);
  assert.deepEqual(pendingTypes(state, 'BS-2'), ['SIBLING_CONTRACT_CHANGED BS-1#C1']);
  assert.equal(siblingSyncFor(state, 'BS-2').stale, true);
  assert.equal(siblingSyncFor(state, 'BS-2').pendingChanges[0].timestamp, '2026-11-03');
});

test('a row that newly names a consumer flags that consumer only', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-1', {}, TABLE([C1, C2]));
  const rows = parseContracts(TABLE([C1, C2])).rows;
  ticket(dir, 'BS-2', { consumes: rows.map((r) => ({ contract: `BS-1#${r.id}`, hash: r.hash })) });
  ticket(dir, 'BS-3');
  const state = computeContractState(dir);
  assert.deepEqual(pendingTypes(state, 'BS-2'), []);
  assert.deepEqual(pendingTypes(state, 'BS-3'), ['SIBLING_CONTRACT_ADDED BS-1#C2']);
});

test('a removed row flags the consumer that relied on it', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-1', {}, TABLE([C1]));
  const c1 = parseContracts(TABLE([C1])).rows[0].hash;
  ticket(dir, 'BS-2', { consumes: [{ contract: 'BS-1#C1', hash: c1 }, { contract: 'BS-1#C2', hash: 'abc' }] });
  const state = computeContractState(dir);
  assert.deepEqual(pendingTypes(state, 'BS-2'), ['SIBLING_CONTRACT_REMOVED BS-1#C2']);
});

test('a reference to a ticket without a spec is an error, not a pending change', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-2', { consumes: [{ contract: 'BS-7#C1', hash: 'abc' }, { contract: 'BS-1 C1' }] });
  const state = computeContractState(dir);
  assert.deepEqual(state.errors.map((e) => e.code), ['BAD_REFERENCE', 'BAD_REFERENCE']);
  assert.deepEqual(pendingTypes(state, 'BS-2'), []);
});

test('check writes siblingSync only where it changed', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-1', {}, TABLE([C1]));
  ticket(dir, 'BS-2');
  ticket(dir, 'BS-4');
  assert.deepEqual(writeSiblingSync(dir).written, ['BS-2']);
  assert.equal(manifestOf(dir, 'BS-2').siblingSync.stale, true);
  assert.equal('siblingSync' in manifestOf(dir, 'BS-4'), false);
  assert.deepEqual(writeSiblingSync(dir).written, []);
});

test('ack stores current hashes, adds named rows, drops removed rows, and clears the flag', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-1', {}, TABLE([C1.replace('true', 'on'), C2]));
  ticket(dir, 'BS-2', { consumes: [{ contract: 'BS-1#C1', hash: 'old' }, { contract: 'BS-1#C9', hash: 'gone' }] });
  writeSiblingSync(dir);
  const result = ackTicket('BS-2', dir, '2026-11-04');
  assert.deepEqual(result, { refreshed: ['BS-1#C1'], added: ['BS-1#C2'], removed: ['BS-1#C9'], errors: [] });
  const m = manifestOf(dir, 'BS-2');
  assert.deepEqual(m.consumes.map((e) => [e.contract, e.ackedAt]), [['BS-1#C1', '2026-11-04'], ['BS-1#C2', '2026-11-04']]);
  assert.deepEqual(m.siblingSync, { stale: false, pendingChanges: [] });
  assert.deepEqual(pendingTypes(computeContractState(dir), 'BS-2'), []);
});

test('ack keeps a bad reference and reports it', (t) => {
  const dir = scratch(t);
  ticket(dir, 'BS-2', { consumes: [{ contract: 'BS-7#C1', hash: 'abc' }] });
  const result = ackTicket('BS-2', dir, '2026-11-04');
  assert.equal(result.errors.length, 1);
  assert.deepEqual(manifestOf(dir, 'BS-2').consumes, [{ contract: 'BS-7#C1', hash: 'abc' }]);
});
