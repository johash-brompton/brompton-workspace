import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { assessDevopsWrite, ticketFor } from './devops-scope.mjs';
import { decideScope } from './guard-scope.mjs';
import { loadOwnershipMap } from '../devops-ownership.mjs';

const map = loadOwnershipMap();

// A throwaway workspace with ticket manifests, and a product repo on a feature branch.
function fixture(branch = 'feature/SEC-4-https', devops = null) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devops-scope-'));
  const workspace = path.join(root, 'workspace');
  const repo = path.join(root, 'brompton-integrations');
  fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.git', 'HEAD'), `ref: refs/heads/${branch}\n`);
  fs.mkdirSync(path.join(workspace, '.scratch', 'work', 'SEC-4'), { recursive: true });
  if (devops) {
    fs.writeFileSync(path.join(workspace, '.scratch', 'work', 'SEC-4', 'manifest.json'), JSON.stringify({ ticketId: 'SEC-4', devops }));
  }
  return { workspace, repo };
}

const TF = 'terraform/dev/cloudfront/cloudfront.tf';
const owned = (approvedBy, p = TF) => ({ owned: true, paths: [{ repo: 'brompton-integrations', path: p, rule: 'terraform/**', level: 'owned' }], approvedBy });
const env = {};

test('owned path without approval is denied in an IDE chat', () => {
  const { workspace, repo } = fixture('feature/SEC-4-https', owned(null));
  const v = assessDevopsWrite(path.join(repo, TF), { mode: 'ide', env, workspace, map, home: '' });
  // Mutant: enforcing only in bot modes would allow this.
  assert.equal(v.permission, 'deny');
  assert.match(v.reason, /provisional map/);
});

test('owned path approved for another path is still denied', () => {
  const { workspace, repo } = fixture('feature/SEC-4-https', owned('DevOps lead', 'terraform/prod/core/main.tf'));
  // Mutant: approval by ticket alone, ignoring devops.paths.
  assert.equal(assessDevopsWrite(path.join(repo, TF), { mode: 'ide', env, workspace, map, home: '' }).permission, 'deny');
});

test('owned path approved and listed is allowed', () => {
  const { workspace, repo } = fixture('feature/SEC-4-https', owned('DevOps lead'));
  // Mutant: flipping the approvedBy check would deny this.
  assert.equal(assessDevopsWrite(path.join(repo, TF), { mode: 'ship', env, workspace, map, home: '' }).permission, 'allow');
});

test('the branch names the ticket; BROMPTON_TICKET overrides it', () => {
  const { repo } = fixture('feature/SEC-4-https');
  // Mutant: env-only lookup would return ''.
  assert.equal(ticketFor(repo, {}), 'SEC-4');
  assert.equal(ticketFor(repo, { BROMPTON_TICKET: 'BS-1' }), 'BS-1');
  const { repo: onDev } = fixture('dev');
  assert.equal(ticketFor(onDev, {}), '');
});

test('shared path asks in an IDE chat and warns in a bot ship run', () => {
  const { workspace, repo } = fixture('feature/SEC-1-form-data');
  const lock = path.join(repo, 'backinstock', 'functions', 'back-in-stock', 'package-lock.json');
  // Mutant: shared treated as owned (deny) or as unmatched (null -> allow silently).
  assert.equal(assessDevopsWrite(lock, { mode: 'ide', env, workspace, map, home: '' }).permission, 'ask');
  const ship = assessDevopsWrite(lock, { mode: 'ship', env, workspace, map, home: '' });
  // Mutant: asking in a headless run would stall it.
  assert.equal(ship.permission, 'allow');
  assert.match(ship.warning, /Tell DevOps/);
});

test('ordinary product code is not the DevOps guard\'s business', () => {
  const { workspace, repo } = fixture();
  // Mutant: an over-broad rule (**) would catch application code.
  assert.equal(assessDevopsWrite(path.join(repo, 'backinstock', 'functions', 'back-in-stock', 'src', 'index.ts'), { mode: 'ide', env, workspace, map, home: '' }), null);
});

test('an unreadable map fails closed on terraform and workflows only', () => {
  const { workspace, repo } = fixture();
  const broken = { mode: 'ide', env, workspace, home: '' };
  // Simulate an unreadable map by pointing the loader at nothing: pass map=undefined and break the file read.
  const real = fs.readFileSync;
  fs.readFileSync = (file, ...rest) => (String(file).endsWith('devops-ownership.json') ? (() => { throw new Error('gone'); })() : real(file, ...rest));
  try {
    // Mutant: failing open would allow this.
    assert.equal(assessDevopsWrite(path.join(repo, TF), broken).permission, 'deny');
    assert.equal(assessDevopsWrite(path.join(repo, 'src', 'a.ts'), broken), null);
  } finally {
    fs.readFileSync = real;
  }
});

test('guard-scope applies the DevOps rule to Claude and Cursor writes in IDE mode', () => {
  const { repo } = fixture('dev');
  const claude = decideScope(
    { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: path.join(repo, TF) } },
    { CLAUDE_PROJECT_DIR: path.dirname(repo) }
  );
  assert.equal(claude.permission, 'deny');
  const cursor = decideScope(
    { hook_event_name: 'preToolUse', tool_name: 'Write', cwd: path.dirname(repo), tool_input: { path: 'brompton-integrations/.github/workflows/seo_on_merge.yaml' } },
    {}
  );
  assert.equal(cursor.permission, 'deny');
  const plain = decideScope(
    { hook_event_name: 'preToolUse', tool_name: 'Write', cwd: path.dirname(repo), tool_input: { path: 'brompton-integrations/seo/functions/x.ts' } },
    {}
  );
  assert.equal(plain.permission, 'allow');
});
