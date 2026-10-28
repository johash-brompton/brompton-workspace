import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCommand } from './guard-shell.mjs';

const decide = (cmd, mode) => assessCommand(cmd, mode).decision;

test('a scout run cannot change a repository or install packages from the shell', () => {
  for (const cmd of [
    'git checkout -b feature/BS-3799-participating-stores && git status -sb',
    'git -C brompton-vsf switch dev',
    'git branch feature/x',
    'git stash',
    'npm install lodash',
    'Set-Content brompton-vsf/pages/index.vue "x"',
    'echo hi > brompton-vsf/README.md',
  ]) {
    assert.equal(decide(cmd, 'scout'), 'deny', cmd);
  }
});

test('a scout run can still read, and a normal chat or ship run keeps branch commands', () => {
  for (const cmd of ['git status -sb', 'git branch --show-current', 'git log --oneline -5', 'git diff', 'npm test', 'node dashboard/jira-sync.mjs status']) {
    assert.equal(decide(cmd, 'scout'), 'allow', cmd);
  }
  assert.equal(decide('git checkout -b feature/BS-3799', 'ship'), 'allow');
  assert.equal(decide('git checkout -b feature/BS-3799', 'ide'), 'allow');
  assert.equal(decide('git push origin main', 'ship'), 'deny');
});

test('a scout run can fetch and read origin/dev but cannot pull or switch branches', () => {
  for (const cmd of ['git fetch --all --prune', 'git show origin/dev:package.json']) {
    assert.equal(decide(cmd, 'scout'), 'allow', cmd);
  }
  for (const cmd of ['git pull', 'git checkout dev']) {
    assert.equal(decide(cmd, 'scout'), 'deny', cmd);
  }
});
