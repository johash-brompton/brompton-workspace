import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { assessShipWrite, targetRepositoriesOf } from './ship-scope.mjs';
import { decideScope } from './guard-scope.mjs';

// A throwaway workspace with one ticket manifest, and product repos next to it.
function fixture(manifest) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-scope-'));
  const workspace = path.join(root, 'workspace');
  fs.mkdirSync(path.join(workspace, '.scratch', 'work', 'BS-1'), { recursive: true });
  if (manifest !== undefined) {
    fs.writeFileSync(path.join(workspace, '.scratch', 'work', 'BS-1', 'manifest.json'), typeof manifest === 'string' ? manifest : JSON.stringify(manifest));
  }
  return { root, workspace, vsf: path.join(root, 'brompton-vsf', 'pages', 'index.vue'), corn: path.join(root, 'brompton-cornerstone', 'assets', 'a.js') };
}

const env = { BROMPTON_RUN_MODE: 'ship', BROMPTON_TICKET: 'BS-1' };

test('a ship write inside a target repository is allowed', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf'] });
  // Mutant: returning allowed:false for every product path would fail this.
  assert.deepEqual(assessShipWrite(f.vsf, { env, workspace: f.workspace }), { allowed: true });
});

test('a ship write in a repository the ticket does not target is denied and names both', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf'] });
  const v = assessShipWrite(f.corn, { env, workspace: f.workspace });
  // Mutant: dropping the includes() check would allow this.
  assert.equal(v.allowed, false);
  assert.match(v.reason, /BS-1 targets brompton-vsf, not brompton-cornerstone/);
});

test('a ticket may target several repositories', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf', 'brompton-cornerstone'] });
  assert.equal(assessShipWrite(f.corn, { env, workspace: f.workspace }).allowed, true);
});

test('a ship write to a product repository with no ticket is denied', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf'] });
  // Mutant: treating a missing ticket as "no limit" would allow this.
  const v = assessShipWrite(f.vsf, { env: { BROMPTON_RUN_MODE: 'ship' }, workspace: f.workspace });
  assert.equal(v.allowed, false);
  assert.match(v.reason, /needs its ticket/);
});

test('an unreadable, missing or empty manifest denies the write', () => {
  for (const manifest of [undefined, '{ not json', { targetRepositories: [] }, { title: 'no targets' }, { targetRepositories: 'brompton-vsf' }]) {
    const f = fixture(manifest);
    const v = assessShipWrite(f.vsf, { env, workspace: f.workspace });
    assert.equal(v.allowed, false, JSON.stringify(manifest));
    assert.match(v.reason, /manifest\.json could not be read or lists no targetRepositories/);
  }
});

test('a ticket id that is not a ticket id never reaches the file system', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf'] });
  // A manifest that "../BS-1" would reach from .scratch/work. Mutant: dropping the TICKET pattern reads it.
  fs.writeFileSync(path.join(f.workspace, '.scratch', 'BS-1.json'), '{}');
  fs.mkdirSync(path.join(f.workspace, '.scratch', 'BS-1'), { recursive: true });
  fs.writeFileSync(path.join(f.workspace, '.scratch', 'BS-1', 'manifest.json'), JSON.stringify({ targetRepositories: ['brompton-vsf'] }));
  assert.deepEqual(targetRepositoriesOf('BS-1', f.workspace), ['brompton-vsf']);
  assert.equal(targetRepositoriesOf('../BS-1', f.workspace), null);
  assert.equal(assessShipWrite(f.vsf, { env: { BROMPTON_TICKET: '../BS-1' }, workspace: f.workspace }).allowed, false);
});

test('a path outside every product repository is not this guard\'s business', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf'] });
  assert.equal(assessShipWrite(path.join(f.workspace, '.scratch', 'work', 'BS-1', 'note.md'), { env, workspace: f.workspace }), null);
});

test('guard-scope applies it in ship mode, and only in ship mode', () => {
  const f = fixture({ targetRepositories: ['brompton-vsf'] });
  const write = (file) => ({ tool_name: 'Write', tool_input: { file_path: file }, cwd: f.workspace });
  const opts = { workspace: f.workspace };
  assert.equal(decideScope(write(f.vsf), env, opts).permission, 'allow');
  const denied = decideScope(write(f.corn), env, opts);
  assert.equal(denied.permission, 'deny');
  assert.match(denied.user_message, /targets brompton-vsf/);
  // An IDE chat (no run mode) is unchanged: it may still edit any repository.
  assert.equal(decideScope(write(f.corn), { BROMPTON_TICKET: 'BS-1' }, opts).permission, 'allow');
  // The ship run still writes its own ticket notes.
  assert.equal(decideScope(write(path.join(f.workspace, '.scratch', 'work', 'BS-1', 'manual-test-checklist.json')), env, opts).permission, 'allow');
});
